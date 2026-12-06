# Media and previews: blueprint

Derived from [media.md](../media.md) and [previews.md](../previews.md). The spec decides; this file only adds
engineering precision, read from the code. Defaults applied where the spec is silent are ledgered in
[DEFAULTS.md](DEFAULTS.md) and cited as `MEDn`. Paths are relative to the repository root.

Scope, by file:

| File                                                          | Role                                                                                                                                                                                                                                      |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/media/src/index.ts`                       | The Worker: `/api/previews*` to `handlePreviews` (404 when off); `/api/media/app*` to `handleApp`; 404 elsewhere; `scheduled` runs the sweep                                                                                              |
| `liveworkspace/apps/media/src/config.ts`                      | `API_PATH`, `PREVIEWS_PATH`, `MAX_JSON_BYTES`, `UNUSED_IMAGE_AGE_MS`, `SWEEP_PAGE`, the tripwire                                                                                                                                          |
| `liveworkspace/apps/media/src/env.ts`                         | `Env`, `appKey`, `keyedApps`, `mediaEnabled`, `parsePositiveCap`, `appDoor`, `indexAppOf`                                                                                                                                                 |
| `liveworkspace/apps/media/src/http.ts`                        | `ok`, `notFound`, `badRequest`, `forbidden`, `unauthorized`, `unavailable`                                                                                                                                                                |
| `liveworkspace/apps/media/src/routes.ts`                      | `handleApp`: images, previews purge, usage, refs, owner merge and delete; `upload`; `originalNameOf`                                                                                                                                      |
| `liveworkspace/apps/media/src/images.ts`                      | `images` reads and writes: `listImages`, `getImage`, `findBySha`, `ownerTotals`, `insertImage` (atomic caps), `deleteImageRow`, `usageOf`, `mergeOwner`, `deleteOwnerRows`                                                                |
| `liveworkspace/apps/media/src/release.ts`                     | `releaseImage`: a document's release of a picture it claimed, re-checked in one statement, then the bytes                                                                                                                                 |
| `liveworkspace/apps/media/src/refs.ts`                        | `syncRefs` (with unconfirmed references), `claimRef`, `pendingApps`                                                                                                                                                                       |
| `liveworkspace/apps/media/src/retention.ts`                   | `sweepUnusedImages`, `sweepTripped`, `reap`                                                                                                                                                                                               |
| `liveworkspace/apps/media/src/jpeg-strip.ts`                  | `stripJpegMetadata`: drop every APPn and COM segment but the ICC profile and Adobe ones (between scans too) and everything after EOI, write back the Exif Orientation alone, keep the image bit-identical                                 |
| `liveworkspace/apps/media/src/previews/routes.ts`             | `handlePreviews`: the item preview and the three share doors                                                                                                                                                                              |
| `liveworkspace/apps/media/src/previews/access.ts`             | `reachItem`, `reachLink`: the index decides who sees a preview                                                                                                                                                                            |
| `liveworkspace/apps/media/src/previews/store.ts`              | Bucket keys, freshness, `drawing`, `svgText`, `deleteItemPreviews`                                                                                                                                                                        |
| `liveworkspace/apps/media/src/previews/door.ts`               | `callDoor`: the app's export door, `DOOR_TIMEOUT_MS`                                                                                                                                                                                      |
| `liveworkspace/apps/media/src/previews/share-card.ts`         | `shareCardSvg`: fit a drawing on the 1200 x 630 card                                                                                                                                                                                      |
| `liveworkspace/apps/media/src/previews/share-card-png.ts`     | `shareCardPng`: resvg, imported on first use                                                                                                                                                                                              |
| `liveworkspace/apps/media/scripts/e2e-media.mjs`              | An end-to-end run against a local Worker                                                                                                                                                                                                  |
| `liveworkspace/apps/media/migrations/0001_media.sql`          | `images`, `refs`, `ref_sync`                                                                                                                                                                                                              |
| `liveworkspace/apps/media/migrations/0002_image_document.sql` | `images.document`, the document an image was uploaded for                                                                                                                                                                                 |
| `liveworkspace/apps/media/migrations/0003_image_source.sql`   | `images.source`, the tool that uploaded an image (`mcp` or `cli`)                                                                                                                                                                         |
| `liveworkspace/apps/media/migrations/0007_pending_refs.sql`   | `pending_refs`, the unconfirmed references a document's source vouched for (media.md "Unconfirmed references")                                                                                                                            |
| `packages/media/src/*`                                        | The contract: `MEDIA_APPS`, limits, `sniffImageType`, owners, wire headers, `createMediaClient`, previews' paths and caches, `createSharePage`, `fetchShareCard`, `createOEmbed`, `embedOpensReadOnly`, `embedSessionRole`, gallery usage |

## Domain and naming

| Term        | Identifier                                                                                                       | Meaning                                                                                                         |
| ----------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| App         | `MediaApp`: `livediagram.app`, `liveplanner.app`, `livedocuments.app`, `livedesign.app`, `livehuddle.app`        | Every registered app; the index's `App` is the name without `.app` (`indexAppOf`)                               |
| Image       | `images` row; id `crypto.randomUUID()`; R2 key = id                                                              | One stored picture                                                                                              |
| Owner       | account id, or `guest:<sha256(app + "\n" + guestId)>` (`mediaGuestOwner`)                                        | Who uploaded it                                                                                                 |
| Reference   | `refs (app, document, image_id)`                                                                                 | A document that places an image, as its app last said                                                           |
| Complete    | `ref_sync (app, completed_at)`                                                                                   | The app has reported every document at least once                                                               |
| Claim       | `images.document`; `X-Media-Document` (`MEDIA_DOCUMENT_HEADER`) on upload                                        | The document a new image was uploaded for; null for older and Offline uploads                                   |
| Source      | `images.source`; `X-Image-Source` (`IMAGE_SOURCE_HEADER`) on upload; `MediaImage.source`                         | The tool that uploaded a new image (`mcp`, `cli`); null for a person's. `mcp` is Made by AI                     |
| Preview     | `previews/<app>/<itemId>/<view>-<tab>[-<appearance>].svg`                                                        | An item's drawing; `view` `full` or `public`, `tab` `first` or the tab id, `appearance` the reader's when asked |
| Appearance  | `PreviewAppearance` (`light` \| `dark`, `@liveworkspace/media`); `ExportAppearance` (`@liveworkspace/index-app`) | The reader's appearance a preview is drawn in; `null` when none was asked                                       |
| Share card  | the same key with `.png`                                                                                         | The 1200 x 630 raster drawn from the SVG beside it                                                              |
| Subject     | `Subject { app, itemId, version, tabId, code, appearance }`                                                      | What one preview is drawn for                                                                                   |
| Export door | `<APP_ORIGIN_<APP>>/api/internal/items/:id/export?format=svg`                                                    | The only place an item is drawn                                                                                 |

## Behaviour and state

### Upload (`upload`), cheapest refusal first

1. `Content-Type` lowercased must be one of `ACCEPTED_IMAGE_TYPES` (`image/png`, `image/jpeg`, `image/webp`,
   `image/gif`) or `ACCEPTED_FILE_TYPES` (`application/pdf`), else `415 { error: 'unsupported_type', acceptedTypes }`
   (both lists).
2. `Content-Length` must be a positive number (`400 missing_length`) and at most `MAX_IMAGE_BYTES` (10 MiB), else
   `413 { error: 'file_too_large', limitBytes }`.
3. `X-Media-Document` (`documentOf`): absent or empty is none; longer than `MEDIA_ID_MAX` (200) is
   `400 { error: 'invalid_document' }`. Every answer with an image below (deduped or new) first records the ref
   `(app, document, image)` with `INSERT OR IGNORE` (`claimRef`).
   3a. `X-Image-Sha256` (64 hex): the owner's image with that hash answers `200 { image, deduped: true }` unread.
4. Caps (`IMAGE_MAX_PER_OWNER`, `IMAGE_MAX_BYTES_PER_OWNER`, each null when unset, blank, 0 or not a number): count
   at the cap, or bytes plus the declared length over it, is `403 { error: 'gallery_full', reason: 'count' | 'bytes',
limit, current }`.
5. A picture's `X-Image-Width` and `X-Image-Height` positive integers, else `400 invalid_dimensions`; a PDF's are
   not read and it is stored 0 by 0.
6. `X-Image-Original-Name`: percent-decoded when it decodes, cut to `ORIGINAL_NAME_MAX` (200) code points; null when
   absent.
   6a. `X-Image-Source` (`sourceOf`): `mcp` or `cli` is kept; anything else, or none, is null.
7. Read the body; over 10 MiB is `413`. `sniffMediaType` of the first 16 bytes (`sniffImageType`, else `%PDF-` as
   `application/pdf`) must equal the declared type, else `415 unsupported_type` (SVG never passes).
8. SHA-256 of the body as sent; the owner's image with it answers `deduped: true`.
9. A JPEG goes through `stripJpegMetadata`; a malformed one is `415 { error: 'malformed_jpeg' }`.
10. `bucket.put(uuid, stored, { httpMetadata: { contentType }, customMetadata: { owner, app } })`.
11. `insertImage`: `INSERT OR IGNORE … SELECT … WHERE` both caps still hold, in one statement, with `document` (the
    claim) and `source` (a deduped image's row is never changed, so its source stays as it was). A throw deletes the
    bytes and rethrows. No row inserted: delete the bytes; the raced image with that hash answers `deduped: true`;
    else a cap answer, else `409 { error: 'upload_conflict' }`.
12. `200 { image: MediaImage, deduped: false }`, logged `[media] stored`.

### Delete

- **One image** (`DELETE /app/images/:id?owner=`): no row is `200 { ok: true }`; another owner's is `403 forbidden`;
  otherwise the row first, then the R2 object (a failed R2 delete is logged, never undone).
- **A release** (`POST /app/images/:id/release?document=`, `releaseImage`): `document` must be an id (`400
invalid_document`). `DELETE FROM images WHERE id = ?1 AND app = <caller> AND document = ?2 AND NOT EXISTS (SELECT 1
FROM refs WHERE image_id = ?1) AND NOT EXISTS (SELECT 1 FROM pending_refs WHERE image_id = ?1) RETURNING id`: the
  claim and every app's references, confirmed and unconfirmed, re-checked at that instant, the document's own
  reference included. A row gone: the R2 object (a failure logged, never undone), `200 { released:
true }`, logged `[media] released`. None: `getImage` says why, `200 { released: false, reason }` with `missing`, a
  claim by another document or app (`not_claimed`), a confirmed reference (`referenced`), else `unconfirmed`; logged
  `[media] release kept` with the reason.
- **An owner** (`DELETE /app/owners/:owner`): `DELETE … RETURNING id`, then R2 deletes in pages of 1000.
- **An item's previews** (`DELETE /app/previews/:itemId`): every object under `previews/<caller's app>/<itemId>/`,
  listed and deleted page by page; `200 { deleted }`.

### Guest merge (`mergeOwner`)

`UPDATE images SET owner = to WHERE owner = from AND NOT EXISTS (to holds the same sha256) RETURNING id`; the rest
stay on the guest. `200 { moved, kept }` (ids, sorted); `400 invalid_body` when `from === to` or either is not an id.

### References (`syncRefs`)

In one batch: first each `pending` entry, `INSERT OR IGNORE INTO pending_refs (app, document, image_id, created_at)`
for its images, only while `refs` holds nothing for that app and document (`WHERE NOT EXISTS`). Then per listed
document: delete its refs not in the new list, `INSERT OR IGNORE` the new ones (an empty list clears it), and delete
its `pending_refs` (its own report confirms it). `complete: true` adds the app to `ref_sync` once (`ON CONFLICT DO
NOTHING`). `parseRefsSync` holds `documents` and `pending` together to `MEDIA_REFS_SYNC_MAX` (500), each to
`MEDIA_REFS_PER_DOCUMENT_MAX` (1000) ids; a `pending` that is not a list is `400 invalid_body`.

### The daily sweep (`41 3 * * *`)

1. Off or no bucket: nothing.
2. `pendingApps(keyedApps)`: the keyed apps not in `ref_sync`. Two or more: log `sweep paused` and stop.
3. Count images older than `UNUSED_IMAGE_AGE_MS` (30 days) and how many of them are **sweepable**: no ref names them,
   no unconfirmed reference names them, and either nothing is pending, or the image is claimed (`document` not null)
   and the one pending app is the app it was uploaded in (`SWEEPABLE`). The same count reads how many old images
   only an unconfirmed reference keeps (`UNCONFIRMED`); above zero it logs `[media] sweep kept <n> images awaiting a
document's own report`.
4. None unplaced: stop. `sweepTripped`: more than `SWEEP_TRIPWIRE_MIN` (20) and over `SWEEP_TRIPWIRE_RATIO` (0.5) of
   the old ones: log an error and reap one page of `SWEEP_PAGE` (1000), oldest first.
5. Otherwise page by id (`id > after`, 1000 at a time) and reap each page.
6. `reap`: `DELETE … WHERE id IN (page) AND sweepable RETURNING id` (re-checked at that instant), then R2 delete;
   an R2 failure leaves bytes with no row, never a row with no bytes.
7. Logs `[media] sweep: deleted <n> images older than <iso>`.

### A preview (`drawing`)

| Stored object                                                                | Subject     | Effect                                                                                |
| ---------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------- |
| present, `v >= version`, no `code`                                           | private     | served from the bucket (`e: '1'` is empty)                                            |
| missing or stale, or a public link (`code`)                                  | any         | `callDoor` with `If-None-Match: exportEtag(av)` when a public link holds one          |
| door `ok`                                                                    |             | the SVG served; stored after the response with `v = max(version, door version)`, `av` |
| door `empty` (`204`)                                                         |             | a zero-byte object stored with `e: '1'`; served as empty                              |
| door `unchanged` (`304`)                                                     |             | the stored object; none stored is unavailable                                         |
| door `not_found` (`404`)                                                     |             | missing                                                                               |
| door `error` (timeout 15 s, no `ETag` version, other status, not configured) | private     | the stale object if any, else unavailable; logged `export door failed`                |
| door `error`                                                                 | public link | unavailable (its app must say yes each time)                                          |

### Who may see it (`access.ts`)

- **Item preview**: `GET <INDEX_URL>/items/:id` through the `INDEX` binding (or fetch), 5 s timeout, with the
  caller's `Authorization`, `X-Share-Code` and `X-Share-Password` only. A 5xx, a throw or bad JSON is unavailable;
  any other non-2xx is denied.
- **Share doors**: an anonymous `GET /share/:code` (nothing recorded). Unknown, revoked, expired, trashed and
  password-gated links are denied. `public` in the answer makes the code the subject's `code`.

### The share doors (`shareDoor`)

- `card`: for a public link the drawing is checked first (missing is 404, unavailable is 503); then
  `{ name: item.title }`, `no-store`.
- `image.svg`: `?tab=` picks a tab; a link confined to one tab refuses another (`404`); empty with no tab is `404`;
  else the SVG.
- `image.png`: empty is a `302` to `/opengraph-image` (`BRAND_CARD_PATH`, relative, cached 300 s); a stored PNG whose
  `av` matches the drawing is served; otherwise `shareCardPng`, stored after the response with `av`; a failure or a
  drawing with no sized root falls back to the brand card.

## Interfaces and contracts

### The media API (`/api/media/app`, app Workers only)

Every request: `X-Media-App: <app>` and `Authorization: Bearer <MEDIA_KEY_<APP>>` (`timingSafeEqual`), else
`401 { error: 'unauthorized' }`; no bucket is `503 { error: 'media_unavailable' }`; off is `404`. Path segments are
percent-decoded (a guest owner arrives as `guest%3A…`). Ids are 1 to `MEDIA_ID_MAX` (200) characters.

| Route                                | Request                                                                                                                                                                  | Answers                                                                                                                                                                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /images?owner=`                 |                                                                                                                                                                          | `200 { images: MediaImage[] }`, `created_at DESC, id`, pictures only (`listImages(env, owner, 'pictures')`; the export's read lists PDFs too); `400 invalid_owner`                                                                         |
| `POST /images?owner=`                | the bytes; `Content-Type`, `Content-Length`, `X-Image-Width`, `X-Image-Height`, optional `X-Image-Original-Name`, `X-Image-Sha256`, `X-Media-Document`, `X-Image-Source` | `200 { image, deduped }`; `400`, `403 gallery_full`, `409 upload_conflict`, `413`, `415`                                                                                                                                                   |
| `GET /images/:id`                    |                                                                                                                                                                          | `200 { image, owner }`; `404`                                                                                                                                                                                                              |
| `GET /images/:id/bytes`              |                                                                                                                                                                          | the bytes; `Content-Type`, `Content-Length`, `X-Media-Owner`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`; a non-picture (PDF) also `Content-Disposition: attachment`, `Content-Security-Policy: sandbox`; `404` |
| `DELETE /images/:id?owner=`          |                                                                                                                                                                          | `200 { ok: true }`; `403 forbidden`; `400 invalid_owner`                                                                                                                                                                                   |
| `POST /images/:id/release?document=` |                                                                                                                                                                          | `200 { released: true }` or `{ released: false, reason: 'missing' \| 'not_claimed' \| 'referenced' \| 'unconfirmed' }`; `400 invalid_document`                                                                                             |
| `DELETE /previews/:itemId`           |                                                                                                                                                                          | `200 { deleted }`                                                                                                                                                                                                                          |
| `GET /usage?owner=`                  |                                                                                                                                                                          | `200 { usage: { [imageId]: [{ app, document }] } }`                                                                                                                                                                                        |
| `POST /refs`                         | `{ documents: [{ document, images }], pending?: [{ document, images }], complete? }`, ≤ 500 entries in all, ≤ 1000 images each, body ≤ 2 MiB                             | `200 { ok: true }`; `400 invalid_body`                                                                                                                                                                                                     |
| `POST /owners/merge`                 | `{ from, to }`                                                                                                                                                           | `200 { moved, kept }`; `400 invalid_body`                                                                                                                                                                                                  |
| `DELETE /owners/:owner`              |                                                                                                                                                                          | `200 { deleted }`                                                                                                                                                                                                                          |

`MediaImage`: `{ id, contentType, byteSize, width, height, originalName?, createdAt, app, source? }`; never the owner or
hash. `source` is present only for a tool's upload.

### Team galleries (each app's `/api/images`, media.md "Team galleries")

The service is unchanged: a team's gallery is the owner `team:<teamId>` on every route above. Each app's api decides
who acts for it, with `@liveworkspace/media`'s `team-gallery.ts`:

| Function                                      | What it answers                                                                                                                                                                                  |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `teamGalleryOwner(teamId)`                    | `team:<teamId>`                                                                                                                                                                                  |
| `teamOfGalleryOwner(owner)`                   | The team id of a `team:` owner, else null                                                                                                                                                        |
| `galleryTeamIn(teams, teamId)`                | `{ id, name, admin }` when `teams` (the caller's, claim then accounts) holds `teamId`, else null                                                                                                 |
| `uploadGalleryOf({ own, team, item, teams })` | The owner an upload goes to: `?team=` (a member), else the item's team (a member, grant `edit`/`participate`, not trashed), else `own`; `null` for `?team=` of a team the caller is not in (404) |

| App route                             | Who                                       | Answers                                                                                                |
| ------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `GET /api/images?team=<id>`           | a member                                  | `{ images, storage? }` of `team:<id>`; `404` for anyone else                                           |
| `GET /api/images?d=<item>`            | the caller                                | `{ images, storage?, team?: { id, name, images } }`, `team` when the item is a team's the caller is in |
| `POST /api/images?team=<id>` or `?d=` | a member / the uploader                   | `{ image, deduped, team? }`, stored under `uploadGalleryOf`                                            |
| `GET /api/images/usage?team=<id>`     | a member                                  | the gallery usage of `team:<id>`; items kept: the team's own                                           |
| `DELETE /api/images/<id>?team=<id>`   | an admin                                  | `{ ok: true }`; `403 admin_only` for a member; `404` for anyone else                                   |
| `GET /api/images/<id>`                | the owner, or a member of the owning team | the bytes (no `?d=` needed)                                                                            |

Placement (`packages/index-app/src/image-grants.ts`): `servableImageIds` serves `team:<T>`'s picture in an item whose
`teamId` is `T`; `entitled` counts a `team:<T>` picture when an editor since the last push is one of `T`'s joined
members; `grantOwn` grants one to a member of `T`. Each team's members are read once per isolate per
`teamTtlMs` (30 s), as for an item's own team.

### The one-off team gallery move (the daily cron, `moveTeamPictures`, media.md "Team galleries")

`src/team-move.ts`. Runs after the deleted-team sweep and before the unused-image sweep. Needs the `INDEX` and
`ACCOUNTS` bindings, `INDEX_KEY_MEDIA` and `ACCOUNTS_KEY_MEDIA`; any unset, it logs `[media] team move skipped` and
does nothing. Its place is one row of `team_gallery_backfill` (migration `0008_team_gallery_backfill.sql`):
`{ id = 1, started_at, cursor, finished_at }`. `finished_at` set, the run does nothing.

1. The first run writes `started_at` (now). Each run reads up to `TEAM_MOVE_PAGES` (10) pages of
   `TEAM_MOVE_PAGE` (100) pictures: `owner` not `team:` nor `guest:`, `created_at < started_at`, `id > cursor`, in
   `id` order, with their confirmed `refs` (`app`, `document`).
2. A picture with no reference, or one a `liveplanner` reference, a Library reference or a document id the index
   could never hold (not `[A-Za-z0-9_-]{1,128}`, which would refuse the whole call) places, stays. The others' items are asked in
   chunks of 100: `POST https://index/api/index/internal/item-teams { items: [{ app, id }] }`, `Bearer
INDEX_KEY_MEDIA`, 10 s.
3. A picture whose items all answered with the one team `T` is a candidate. Its `(T, owner)` pairs are asked in
   chunks of 100: `POST https://accounts/api/account/media/team-members { pairs: [{ team, person }] }`, `Bearer
ACCOUNTS_KEY_MEDIA`, 10 s.
4. Each candidate whose uploader is a member: `UPDATE images SET owner = 'team:T' WHERE id = ? AND owner = ? AND NOT
EXISTS (the same sha256 under 'team:T')`, all of a page in one batch, then `cursor` moves to the page's last id.
5. Any answer but `200` stops the run where it is (logged `[media] team move not answered`); the page is asked
   again tomorrow. A page shorter than `TEAM_MOVE_PAGE` sets `finished_at`. A run that moved any logs `[media] team
move` once, with counts, never ids.

The index's side (`liveworkspace/apps/index/src/item-teams.ts`): `POST` only (else `404`), the bearer compared with
`INDEX_KEY_MEDIA` (else `401`), `items` an array of at most `ITEM_TEAMS_MAX` (100) `{ app, id }` (else `400`);
answers `{ items: [{ app, id, team }] }` for the items it holds, trashed ones too, `team` null for a person's.

Accounts' side (`media-door.ts`, `handleMediaTeamMembers`): as `teams-deleted`; `pairs` at most
`MAX_TEAM_MEMBER_PAIRS` (100) `{ team, person }`; answers `{ members: [{ team, person }] }`, the pairs with a
`team_member` row `status = 'joined'` in a team not deleted.

### Previews (`/api/previews`, browsers)

Only `GET` and `HEAD` (`405`, `Allow: GET, HEAD`). A bad path is a `404 { error: 'not_found' }` with `no-store`.

| Route                                               | Auth                                | Answers                                                                                                     | Cache                                                                                                                                                      |
| --------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /items/:id?v=<updatedAt>[&appearance=][&for=]` | the caller's token or share headers | SVG; `400` an appearance not `light` or `dark` (before the index is asked); `404` empty or no access; `503` | with `for` the request's own reader key: `private, max-age=86400`, a public link's `private, max-age=30`; otherwise `private, no-cache`; denied `no-store` |
| `GET /share/:code/image.svg[?tab=]`                 | the code                            | SVG; `404`; `503`                                                                                           | `public, max-age=30, stale-while-revalidate=300`; public link `public, max-age=30`                                                                         |
| `GET /share/:code/image.png`                        | the code                            | PNG; `302` brand card; `404`; `503`                                                                         | `public, max-age=300, stale-while-revalidate=3600`; public link `public, max-age=30`                                                                       |
| `GET /share/:code/card`                             | the code                            | `{ name }`; `404`; `503`                                                                                    | `no-store`                                                                                                                                                 |

SVGs carry `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com;
font-src https://fonts.gstatic.com; img-src data:; sandbox` and `nosniff`; the share doors add
`Access-Control-Allow-Origin: *`. `503 { error: 'previews_unavailable' }` is `no-store`. Each app's router forwards
`/api/previews/*` and `/api/share/<code>/image.svg|image.png|card` here (`@liveworkspace/sites/workspace-proxy`).

### oEmbed (each app's router, `createOEmbed`)

`GET|HEAD /oembed?url=<share link>[&maxwidth=][&maxheight=][&format=json]` on every app's origin, answered by the
router itself (not forwarded), after its status, telemetry, old form and bare-domain redirects. It reads the card door
through `fetchShareCard` (`PREVIEWS_ORIGIN`, `SHARE_CARD_TIMEOUT_MS`).

| Answer | When                                                                                                         | Cache                 |
| ------ | ------------------------------------------------------------------------------------------------------------ | --------------------- |
| `200`  | `{ version, type: 'rich', title, provider_name, provider_url, html, width, height, cache_age, thumbnail_* }` | `public, max-age=300` |
| `400`  | no `url`, or one that is not a URL                                                                           | `no-store`            |
| `404`  | not this app's share page on this host (or its `www.` twin), a malformed code, or the card door's `404`      | `no-store`            |
| `405`  | not `GET` or `HEAD` (`Allow: GET, HEAD`)                                                                     | `no-store`            |
| `501`  | `format` other than `json`                                                                                   | `no-store`            |
| `503`  | the card door failing or unreachable                                                                         | `no-store`            |

`html` is `<iframe src="<origin>/embed?s=<code>&readonly=1" width height title="<name>" style="border:0"
allowfullscreen></iframe>`, every value HTML-escaped. Sizes: 800 x 500 scaled by `min(1, maxwidth/800, maxheight/500)`,
rounded, at least 1. The thumbnail (1200 x 630) only when it fits both. The share page's head gains the discovery
`<link>` from `oembedDiscoveryTag` whenever it gains a name.

### The export door (each app, `@liveworkspace/index-app`)

`GET /api/internal/items/:id/export?format=svg[&tab=][&code=][&appearance=]`, `Authorization: Bearer <the app's
MEDIA_KEY>`, optional `If-None-Match`. `appearance` other than `light` or `dark` is a `400`; it reaches the handler as
`ExportQuery.appearance` (`null` when absent). `200` SVG, `204` nothing to draw, `304` unchanged, `404` gone; every answer but `404`
must carry an `ETag` that `etagVersion` reads.

## Data and persistence

| Table                 | Key                                   | Columns                                                                                                                                                    | Indexes                                                                                                                                 |
| --------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `images`              | `id` TEXT PK                          | `owner`, `app`, `content_type`, `byte_size`, `width`, `height`, `sha256`, `original_name` null, `created_at`, `document` null (0002), `source` null (0003) | `images_owner_sha_idx` UNIQUE `(owner, sha256)`; `images_owner_created_idx (owner, created_at DESC)`; `images_created_idx (created_at)` |
| `refs`                | `(app, document, image_id)`, no rowid | no foreign key: a document may place a deleted image                                                                                                       | `refs_image_idx (image_id)`                                                                                                             |
| `ref_sync`            | `app`, no rowid                       | `completed_at`                                                                                                                                             |                                                                                                                                         |
| `pending_refs` (0007) | `(app, document, image_id)`, no rowid | `created_at`; no foreign key, as `refs`                                                                                                                    | `pending_refs_image_idx (image_id)`                                                                                                     |

Written by: `images` upload, delete, release, merge, owner delete, sweep; `refs` `syncRefs` and a claimed upload; `pending_refs` `syncRefs` (inserted by a `pending` entry, deleted by the document's own entry); `ref_sync` a complete sync.
Read by: galleries, dedupe, caps, usage (refs joined to images), the sweep; `pending_refs` only by a release and the sweep.

R2 (`MEDIA`, `liveworkspace-media`): image bytes at `<uuid>` (`customMetadata { owner, app }`); previews under
`previews/` with `customMetadata { v, av, e? }`. Image ids never hold a slash, so the two never meet.

## Errors and edge cases

| Case                                    | Behaviour                                                                                     |
| --------------------------------------- | --------------------------------------------------------------------------------------------- |
| `MEDIA_ENABLED` `false`/`0`/`off`       | every route `404`; the cron does nothing                                                      |
| No bucket                               | media `503 media_unavailable`; previews `503`; sweep returns 0                                |
| The same bytes twice (any app)          | the one image, `deduped: true`                                                                |
| Two uploads race the caps               | the insert re-checks atomically; the loser's bytes deleted                                    |
| A row insert throws                     | the bytes deleted, the error rethrown                                                         |
| R2 delete fails after the row went      | logged; bytes stay unreferenced                                                               |
| Two or more keyed apps not complete     | the sweep pauses                                                                              |
| One keyed app not complete              | only that app's claimed, unplaced images can go                                               |
| A copy's own report hasn't landed       | its source's unconfirmed reference keeps the picture (release `unconfirmed`, sweep counts it) |
| A source's word after its copy reported | not recorded: the copy's own set stands                                                       |
| A reference gap looks like mass unuse   | the tripwire: one page, oldest first, logged as an error                                      |
| The app cannot draw (timeout, error)    | a stale private picture, else `503`                                                           |
| No door configured for an app           | its items have no previews (`app_not_configured`)                                             |
| Share password                          | the share doors answer `404` (an `<img>` can't send one)                                      |

## Security and trust

- The media API is server to server: no CORS, a key per app, constant-time checks. Any app may read any image's bytes
  (reuse across apps); each app decides who sees them.
- A guest's id never leaves its app: only `mediaGuestOwner`'s hash does, so a guest's images stay in that app.
- Uploads are sniffed against the declared type; SVG is never accepted; JPEG metadata (GPS, serials, comments) is
  stripped before storage; bytes are served `nosniff`.
- Previews: the index decides, with the caller's own credentials; stored SVGs are served under a sandboxing CSP on
  every origin; a public link's app is asked each time, so a withdrawn post stops showing within 30 s.

## Performance and limits

Per-owner caps (both environments): 500 images, 1,073,741,824 bytes (1 GiB). A full gallery is at most 1 GiB of R2
storage a person (about $0.015 a month at R2's standard rate). One D1 statement checks both caps at
insert. The gallery's usage looks up every distinct document in batches of 200 ids, 4 at a time, up to
5,000 documents. Measured over a fake index answering in 50 ms: 200 documents are 1 request (52 ms, 1.0 ms CPU),
1,000 are 5 in 2 rounds (104 ms, 1.3 ms CPU) and 5,000 are 25 in 7 rounds (366 ms, 9.5 ms CPU). A ref sync is three statements per document, and one per unconfirmed entry, in one batch. The sweep is bounded by pages of 1000. Previews: one
index read per request (5 s), the app's door only on a miss (15 s), stores after the response. Figures are in
[previews.md "Cost and performance"](../previews.md#cost-and-performance).

## Observability

| Level   | Line                                                                 | Where                |
| ------- | -------------------------------------------------------------------- | -------------------- |
| `log`   | `[media] stored { app, id, bytes }`                                  | `routes.ts`          |
| `log`   | `[media] deleted { app, id }`                                        | `routes.ts`          |
| `log`   | `[media] released { app, id }`                                       | `release.ts`         |
| `log`   | `[media] release kept { app, id, reason }`                           | `release.ts`         |
| `error` | `[media] R2 delete failed after a release`                           | `release.ts`         |
| `log`   | `[media] merged a guest { app, moved, kept }`                        | `routes.ts`          |
| `log`   | `[media] forgot an owner { app, deleted }`                           | `routes.ts`          |
| `error` | `[media] R2 delete failed after the row went`                        | `routes.ts`          |
| `error` | `[media] R2 delete failed for a deleted owner`                       | `routes.ts`          |
| `log`   | `[media] sweep: deleted <n> images older than <iso>`                 | `index.ts`           |
| `log`   | `[media] sweep paused: not every app has reported its documents yet` | `retention.ts`       |
| `log`   | `[media] sweep kept <n> images awaiting a document's own report`     | `retention.ts`       |
| `error` | `[media] sweep tripwire: <u> of <o> old images unplaced; …`          | `retention.ts`       |
| `error` | `[media] sweep: R2 delete failed`                                    | `retention.ts`       |
| `warn`  | `[previews] index unreachable`                                       | `previews/access.ts` |
| `warn`  | `[previews] export door failed { app, itemId, reason }`              | `previews/store.ts`  |
| `warn`  | `[previews] write failed { key }`                                    | `previews/store.ts`  |
| `warn`  | `[previews] share card failed { itemId }`                            | `previews/routes.ts` |
| `warn`  | `[previews] card write failed { key }`                               | `previews/routes.ts` |
| `warn`  | `[previews] appearance refused { itemId, appearance }`               | `previews/routes.ts` |

## Testing

| Test                                         | Pins                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/media/src/index.test.ts`               | key auth; off and outside paths; 503 without a bucket; store and list newest first; dedupe across apps; the hash shortcut unread; type, size and dimension refusals; JPEG stripping; caps across apps; bytes with the owner header; one image with owner; owner-only delete; owner delete everywhere; refs per document and usage; malformed sync; guest merge keeping held bytes                                                    |
| `apps/media/src/release.test.ts`             | a claimed, unreferenced image goes with its bytes; kept for another document's claim, another app's, an unclaimed upload, another document's or the Library's reference, the document's own reference, a copy's unconfirmed one (until its own report lands); missing; key auth; a bad document                                                                                                                                      |
| `apps/media/src/retention.test.ts`           | waits for every keyed app; a claimed image waits only for the other apps; an unconfirmed reference keeps an image, logged and counted; an unclaimed one, and a claim whose document never reported, survive; keeps young and placed images; the tripwire page; no bucket; the tripwire bounds                                                                                                                                        |
| `apps/media/src/jpeg-strip.test.ts`          | no SOI unchanged; clean JPEG unchanged; APP0 to APP15 and COM dropped but ICC profile chunks and Adobe kept; Exif Orientation written back alone (both byte orders, first Exif only, nothing for 1 or a broken Exif); a real phone photo keeps profile and orientation and loses camera, GPS, XMP and comment; SOS and scan copied verbatim; segments between scans walked; nothing after EOI kept; RST kept; truncated input throws |
| `apps/media/src/previews/previews.test.ts`   | draw on a miss then serve fresh; the caller's own credentials, no access as missing; redraw after a change; empty items; one-tab links; stale on failure, 503 without; no door; public links asked each time; share image caching and tabs; unknown codes ask no app; one card per drawing and the brand card; the card's name; purge per app; an appearance drawn and stored on its own key, passed to the door, a bad one refused  |
| `apps/media/src/previews/share-card.test.ts` | fit wide and tall, aspect kept, upscale cap, nested viewBox, the drawing's paint, white fallback, prolog and size-only roots, null with no sized root                                                                                                                                                                                                                                                                                |
| `packages/media/src/media.test.ts`           | every app site listed; SVG never accepted; sniffing; guest hashing; the client's headers and refusals                                                                                                                                                                                                                                                                                                                                |
| `packages/media/src/previews.test.ts`        | the doors match the routers'; item paths keyed by version and appearance                                                                                                                                                                                                                                                                                                                                                             |
| `packages/media/src/share-page.test.ts`      | the share page head: name and card, budgets, fallbacks                                                                                                                                                                                                                                                                                                                                                                               |
| `packages/media/src/usage.test.ts`           | the gallery's usage names, per app, every document in bounded batches; unchecked past the bound or on a failed batch; Trash uses                                                                                                                                                                                                                                                                                                     |

## Constants and configuration

| Constant                                     | Value                                                | Where                                  | Used by                       |
| -------------------------------------------- | ---------------------------------------------------- | -------------------------------------- | ----------------------------- |
| `MEDIA_API_PATH`                             | `'/api/media'`                                       | `packages/media/src/wire.ts`           | routing                       |
| `PREVIEWS_API_PATH`                          | `'/api/previews'`                                    | `packages/media/src/previews.ts`       | routing                       |
| `MEDIA_APP_HEADER`                           | `'X-Media-App'`                                      | `wire.ts`                              | `callerApp`                   |
| `IMAGE_WIDTH_HEADER` / `IMAGE_HEIGHT_HEADER` | `'X-Image-Width'` / `'X-Image-Height'`               | `wire.ts`                              | upload                        |
| `IMAGE_NAME_HEADER`                          | `'X-Image-Original-Name'`                            | `wire.ts`                              | upload                        |
| `IMAGE_SHA256_HEADER`                        | `'X-Image-Sha256'`                                   | `wire.ts`                              | upload shortcut               |
| `MEDIA_OWNER_HEADER`                         | `'X-Media-Owner'`                                    | `wire.ts`                              | bytes route                   |
| `MAX_IMAGE_BYTES`                            | `10 * 1024 * 1024`                                   | `packages/media/src/limits.ts`         | upload                        |
| `ACCEPTED_IMAGE_TYPES`                       | png, jpeg, webp, gif                                 | `limits.ts`                            | upload                        |
| `ORIGINAL_NAME_MAX`                          | `200`                                                | `limits.ts`                            | `originalNameOf`              |
| `MEDIA_ID_MAX`                               | `200`                                                | `limits.ts`                            | every id                      |
| `MEDIA_REFS_SYNC_MAX`                        | `500`                                                | `limits.ts`                            | `parseRefsSync`               |
| `MEDIA_REFS_PER_DOCUMENT_MAX`                | `1000`                                               | `limits.ts`                            | `parseRefsSync`               |
| `MEDIA_GUEST_PREFIX`                         | `'guest:'`                                           | `owner.ts`                             | guest owners                  |
| `MAX_JSON_BYTES`                             | `2 * 1024 * 1024`                                    | `apps/media/src/config.ts`             | `readJson`                    |
| `UNUSED_IMAGE_AGE_MS`                        | `30 * 24 * 60 * 60 * 1000`                           | `config.ts`                            | the sweep                     |
| `SWEEP_PAGE`                                 | `1000`                                               | `config.ts`                            | the sweep                     |
| `SWEEP_TRIPWIRE_RATIO` / `_MIN`              | `0.5` / `20`                                         | `config.ts`                            | `sweepTripped`                |
| `INDEX_TIMEOUT_MS`                           | `5_000`                                              | `previews/access.ts`                   | the index read                |
| `DOOR_TIMEOUT_MS`                            | `15_000`                                             | `previews/door.ts`                     | the export door               |
| `PREVIEW_ITEM_CACHE`                         | `'private, max-age=86400'`                           | `packages/media/src/previews.ts`       | item previews                 |
| `PREVIEW_UNNAMED_READER_CACHE`               | `'private, no-cache'`                                | `packages/media/src/previews.ts`       | item previews, unnamed reader |
| `PREVIEW_READER_PARAM`                       | `'for'`                                              | `packages/media/src/preview-reader.ts` | item previews' reader key     |
| `PREVIEW_PUBLIC_ITEM_CACHE`                  | `'private, max-age=30'`                              | `previews.ts`                          | public-link item previews     |
| `PREVIEW_DENIED_CACHE`                       | `'no-store'`                                         | `previews.ts`                          | denials                       |
| `SHARE_IMAGE_CACHE`                          | `'public, max-age=30, stale-while-revalidate=300'`   | `previews.ts`                          | live images                   |
| `SHARE_CARD_CACHE`                           | `'public, max-age=300, stale-while-revalidate=3600'` | `previews.ts`                          | share cards                   |
| `PUBLIC_LINK_CACHE`                          | `'public, max-age=30'`                               | `previews.ts`                          | public links' doors           |
| `BRAND_CARD_REDIRECT_CACHE`                  | `'public, max-age=300'`                              | `previews.ts`                          | the brand redirect            |
| `BRAND_CARD_PATH`                            | `'/opengraph-image'`                                 | `previews.ts`                          | the brand redirect            |
| `SHARE_CARD_WIDTH` / `_HEIGHT`               | `1200` / `630`                                       | `previews/share-card.ts`               | the card                      |
| `SHARE_CARD_MARGIN`                          | `48`                                                 | `share-card.ts`                        | the card                      |
| `SHARE_CARD_MAX_UPSCALE`                     | `2`                                                  | `share-card.ts`                        | the card                      |
| `SHARE_CARD_TIMEOUT_MS`                      | `1500`                                               | `packages/media/src/share-page.ts`     | the apps' share page head     |
| `GALLERY_USAGE_DOCUMENTS_MAX`                | `5000`                                               | `packages/media/src/usage.ts`          | the apps' gallery             |
| `GALLERY_USAGE_LOOKUP_IDS`                   | `200`                                                | `packages/media/src/usage.ts`          | the apps' gallery             |
| `GALLERY_USAGE_LOOKUPS_AT_ONCE`              | `4`                                                  | `packages/media/src/usage.ts`          | the apps' gallery             |

| Setting                     | Production                                                                                | Staging                                                  |
| --------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Name                        | `liveworkspace-media`                                                                     | `liveworkspace-media-staging`                            |
| Routes                      | `www.liveworkspace.app/api/media*`, `/api/previews*`, and the same on `liveworkspace.app` | `staging.liveworkspace.app/api/media*`, `/api/previews*` |
| D1 `MEDIA_DB`               | `liveworkspace-media`                                                                     | `liveworkspace-media-staging`                            |
| R2 `MEDIA`                  | `liveworkspace-media`                                                                     | `liveworkspace-media-staging`                            |
| Service `INDEX`             | `liveworkspace-index`                                                                     | `liveworkspace-index-staging`                            |
| Cron                        | `41 3 * * *`                                                                              | `41 3 * * *`                                             |
| `IMAGE_MAX_PER_OWNER`       | `500`                                                                                     | `500`                                                    |
| `IMAGE_MAX_BYTES_PER_OWNER` | `1073741824`                                                                              | `1073741824`                                             |
| `INDEX_URL`                 | `https://www.liveworkspace.app/api/index`                                                 | `https://staging.liveworkspace.app/api/index`            |
| `APP_ORIGIN_LIVEDIAGRAM`    | `https://www.livediagram.app`                                                             | `https://staging.livediagram.app`                        |
| `APP_ORIGIN_LIVEPLANNER`    | `https://www.liveplanner.app`                                                             | `https://staging.liveplanner.app`                        |
| `APP_ORIGIN_LIVEDOCUMENTS`  | `https://www.livedocuments.app`                                                           | `https://staging.livedocuments.app`                      |
| `APP_ORIGIN_LIVEDESIGN`     | `https://www.livedesign.app`                                                              | `https://staging.livedesign.app`                         |
| `APP_ORIGIN_LIVEHUDDLE`     | `https://www.livehuddle.app`                                                              | `https://staging.livehuddle.app`                         |
| Secrets                     | `MEDIA_KEY_LIVEDIAGRAM`, `_LIVEPLANNER`, `_LIVEDOCUMENTS`, `_LIVEDESIGN`, `_LIVEHUDDLE`   | the same                                                 |

`[[rules]]` bundles `.ttf` and `.otf` as data (the card renderer's fonts). Locally (`.dev.vars.example`):
`dev-<app>-media-key`, `INDEX_URL=http://localhost:8793/api/index`, the four app routers on 3100, 3200, 3300, 3400;
`wrangler dev --port 8792`. `MEDIA_ENABLED` is unset (on) everywhere.

## Assets and external resources

R2, D1, the `INDEX` binding, each app's export door, `@liveworkspace/render-png` (resvg wasm, loaded on first card),
Google Fonts referenced from drawn SVGs (allowed by the CSP).

## Defaults ledger

- `MED1`: the same bytes uploaded twice by one owner are one image, answered `deduped: true`.
- `MED2`: when the app can't draw a picture, a stale private picture is served before a `503`.
- `MED3`: the unused-image sweep pauses until every keyed app has reported its references.

## With Pro on

From [media.md](../media.md) "With Pro on". With `PRO_ENABLED` off none of this runs: `payerLimits` answers null
before any request, and every caller keeps the path it had.

| File                                               | Role                                                                                                                                                                                                                                       |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/media/src/payer.ts`                      | `uploaderScope` (account, `team:` gallery, null for a guest), `knownItemOwnerScope` (a grant's owner, or nobody said), `betterLimits`, `payerLimits(client, uploader, itemOwner)`, `imageAllowance`, `imageTooLargeBody`                   |
| `packages/media/src/tier-limits.ts`                | `IMAGE_UPLOAD_CEILING_BYTES`, `WALKTHROUGH_CEILING_MS`: the most any tier allows, from `TIER_LIMITS`                                                                                                                                       |
| `packages/media/src/wire.ts`                       | `MEDIA_ITEM_OWNER_HEADER` (`X-Media-Item-Owner`), `MediaStorage`, `MediaFileTooLarge`, `owner` on `MediaGalleryFull`                                                                                                                       |
| `liveworkspace/apps/media/src/tier.ts`             | `subscriptionOf(env)` (the service's client, as `liveworkspace.app`), `uploadLimits(env, request, owner)` (reads the header), `ownLimits`                                                                                                  |
| `liveworkspace/apps/media/src/routes.ts`           | `upload`: `uploadLimits` before the declared-length check; caps `{ maxImages: null, maxBytes: imageStorageBytes }` (the uploader's own tier's). The list answers `storage`. The subscription service's read is handed to `owners-usage.ts` |
| `liveworkspace/apps/media/src/library/pictures.ts` | A copy into a gallery is held to that gallery's own tier (`ownLimits`)                                                                                                                                                                     |
| `packages/api-kit/src/image-upload.ts`             | For an app's api: `imageGateBytes(env)`, `leavesImageUploadUnread(env, method, segments)`, `imageUploadAllowance(env, app, uploader, itemGrant)`, `readImageUpload(request, allowance)`, `galleryStorageOf(listed)`                        |
| `<product>/apps/api/src/index.ts`                  | The gate before the routes: bound `imageGateBytes(env)`, and an upload left unread with Pro on                                                                                                                                             |
| `<product>/apps/api/src/routes/images.ts`          | `POST /api/images?d=`: the allowance (the `?d=` item's grant, when the caller may add to it), the declared length, `readImageUpload`, `itemOwner` to the service. `GET` passes `storage` on                                                |
| `packages/subscription-ui/src/images/`             | `imageLimitRefusalOf`, `imageStorageOf`, `imageUploadCeiling`, `imageSizeHint`, `imageCeilingLabel`, `imageLimitSentence`, `imageUploadQuery`; `ImageLimitNotice`                                                                          |
| `packages/explorer/src/library/`                   | `GalleryHost.storage()` (the last list's), `UploadLimitError`, the meter and the notice in `GalleryPane`                                                                                                                                   |

- **Order in the service's upload.** Type, a missing length, `uploadLimits` (at most two entitlement reads, each on
  the client's 60 s cache; none for a guest uploading for no item), the declared length against `imageMaxBytes`, the
  hash shortcut, the storage check, then the body. The insert repeats the byte cap inside its statement.
- **Two rules, one function.** `betterLimits(own, item)` takes the larger of `imageMaxBytes` and of
  `walkthroughMaxMs` (what one upload may be), and the uploader's own `imageStorageBytes` and `walkthroughsStored`
  alone (what they keep). `owner` is the item's owner when its tier ranks above the uploader's, else the uploader's
  own scope, and names whose tier an offer at Largest Image or Walkthrough Length is for; `storageOwner` is always
  the uploader's own scope (null for a guest), for an offer at Image Storage or Walkthroughs Stored and for the
  `owner` of a `gallery_full` or `walkthroughs_full` refusal and of the list's `storage`.
- **The header.** Read with `isOwnerScope`; the uploader's own scope, or anything that is not a scope, is dropped.
  An app's api builds it from `itemPayerScope(grant)` and only for a grant that lets the caller add to the item
  (`participate` or `edit`, not in the Trash).
- **What Subscription shows** (`liveworkspace/apps/media/src/owners-usage.ts`). Nothing is reported. `handleApp`
  hands a request whose `X-Media-App` is `subscription` to `isSubscriptionCaller` (Pro on, and the bearer equal, in
  constant time, to this Worker's `SUBSCRIPTION_KEY`) before any app's key is tried, and then to `handleOwnersUsage`,
  which answers `POST /usage/owners` and nothing else (anything else is 404; a wrong key 401). Each scope maps to a
  media owner (`p:<id>` to `<id>`, `t:<id>` to `team:<id>`), and one batch reads `SUM(byte_size)` from `images`
  (`images_owner_created_idx`) and `COUNT(*)` from `walkthroughs` (`walkthroughs_owner_idx`), each `GROUP BY owner`
  over at most 60 owners. An owner with no rows is absent from the answer.
- **liveplanner.** Its api (`liveplanner/apps/api/src/routes/images.ts` and its body gate) works as the others do,
  the item being plan `?p=`: one grant read serves the limit and who may upload. A card's attachment may state a
  size up to the most any tier uploads (`ITEM_ATTACHMENT_BYTES_MAX`, `liveplanner/packages/items/src/limits.ts`).
- **Kept at 10 MB on every tier.** Email to Board's pictures, an agent's upload (`packages/agent-verbs`: an MCP
  Worker holds the whole body; its refusal says the limit the api named, which a tier can set under 10 MB) and an
  imported file's pictures (`packages/workbench/src/lib/import-images`).

Cost of an upload. Pro off: unchanged. Pro on, at an app's api: one grant read when `?d=` is sent (the grant the
editor already holds is reused where sent), up to two entitlement reads; at the service: the same two reads (its own
cache), and nothing after the answer. A person reading their usage costs the service one batch of two indexed
reads.
