# Media

Every liveworkspace app keeps the images people upload in one service, whose API is
**liveworkspace.app/api/media**. The images are indexed in its own D1 database and stored in its own R2
bucket. Because a signed-in person is the same liveworkspace account in every app, their gallery
follows them: a picture uploaded in livediagram can be placed in livedocuments or livedesign without
uploading it again. liveknowledge is one of the apps it serves (`MEDIA_APPS`, its key `MEDIA_KEY_LIVEKNOWLEDGE`), and
so is livehuddle, as it was while registered before its launch
([Registered before launch](../002-architecture/integrating-an-app.md#registered-before-launch)).

```
packages/media               @liveworkspace/media: apps, upload limits, sniffing, dimensions, guest owners, wire shapes, a client
liveworkspace/apps/media     the API Worker (@liveworkspace/media-service) and its D1 migrations
```

The service starts empty. Nothing was carried over from the apps' own image buckets.

## What lives where

The service holds the **pictures**; each app holds the **documents** and decides who sees what.

| The service (liveworkspace)                                  | The app                                                              |
| ------------------------------------------------------------ | -------------------------------------------------------------------- |
| The bytes, in R2, and one row per image                      | The documents, their tabs, and which images each tab places          |
| Whose each image is: the person who uploaded it              | Who may read a document: its owner, team, share links, tab scope     |
| Dedupe, the per-person caps, EXIF stripping, the type checks | Placement grants: which documents may serve another person's picture |
| Which documents, in which apps, place each image             | Reporting those references to the service                            |
| The daily sweep of images nothing places                     | Serving the bytes to the people it lets in                           |
| Moving a guest's images to their account on sign-up          | Telling the service when a guest signs up or an account is deleted   |

A browser never calls the service. It asks its app, the way it always has (`GET /api/images/<id>?d=`
on livediagram), and the app checks access exactly as before: the image's owner reads it directly;
anyone else needs to be able to read a document that places it, and that document must be allowed to
serve it (its owner owns the image, or it holds a placement grant). Only then does the app fetch the
bytes from the service and send them on, with its own `Cache-Control: private`.

The app writes a placement grant only at a trusted moment: an Editor's write (the document's push), a copy,
or a **placement claim**. A Participant's element ops reach the document through its room, which knows no
person, so their editor first asks the app to let the document serve the pictures those ops place
(`POST /api/images/grants?d=<document>`, `{ ids }`, at most `IMAGE_GRANT_IDS_MAX` = 100 a request). The app
grants only the caller's own images, and only while the index lets the caller add to the document (a
Participant or an Editor, not a Viewer). `@liveworkspace/media`'s `placement-claims.ts` holds the rule both
sides share (`placedImageIds`, `parseImageGrantIds`, `createImageClaims`, and `isGalleryImageId` in
`gallery-id.ts`); `@liveworkspace/index-app`'s `grantOwn` writes the grant. A claim is not liveplanner's
claim at upload ([References](#references)), which keeps a reference at this service.

## Owners

An image belongs to the person who uploaded it, whichever app they were in, or to a team: one uploaded into a team's
item, or copied into the team's Library ([Team galleries](#team-galleries)).

- **A signed-in person** is their liveworkspace account id, the same in every app.
- **A guest** has no account, and their app's guest id is their credential, so it never leaves the app.
  The app sends `mediaGuestOwner(app, guestId)` instead: `guest:` and a SHA-256 of the app and the guest
  id. A guest's images therefore stay in the app they were added in.
- **Signing up** moves a guest's images to the account (`POST /app/owners/merge`), except an image whose
  bytes the account already holds, which stays on the guest so every reference to its id keeps working.
- **Deleting an account** deletes every image it uploaded, in every app (`DELETE /app/owners/<owner>`). A team's
  pictures stay the team's, whoever uploaded them.
- **A team** is `team:<teamId>` ([Team galleries](#team-galleries)).

## Team galleries

Each team has a gallery of its own, so a team has one shared set of pictures (Work Tracker 1541; owner, 2026-11-30:
"everybody in a team should be able to see the stuff in the image gallery for that team"). It is the media owner
`team:<teamId>`, the one the Library already copies a team item's pictures into ([libraries.md](libraries.md#pictures)),
so nothing in the service's tables changes: no migration, no new column. The service keeps treating an owner as a
name; each app's api decides who may act for a team, from the caller's teams (the token's `teams` claim, and accounts
for a team joined since, as the Library does: [libraries.md](libraries.md#who-may-do-what)).

| Action                                 | My Work (the person's own) | A team's gallery                         |
| -------------------------------------- | -------------------------- | ---------------------------------------- |
| See its pictures, and read their bytes | its owner                  | every member (admin or member)           |
| Upload to it                           | its owner                  | every member                             |
| Place its pictures in an item          | its owner                  | every member (the placement rules below) |
| Delete a picture                       | its owner                  | the team's admins                        |

There is no rename: a picture keeps the name its file had. A team the caller is not in answers `404`, as missing; a
member deleting answers `403 { error: "admin_only" }`. A guest has no teams.

- **Which gallery an upload goes to.** An upload for an item (`?d=`) of a team the caller is in, which they may add to
  (a Participant or an Editor), goes to the team's gallery: a picture added to a team's document is the team's, and
  every member sees it. Any other upload goes to the uploader's own gallery, as before, and so does an upload a
  caller sends with `?team=` for a team they are not in (refused, 404). An explicit `?team=<id>` (the Explorer's team
  Gallery) uploads to that team's. The editor names the item on every upload (`?d=`), whether Pro is on or off.
- **Pictures from before team galleries move once** (owner, 2026-12-01: a team document's pictures sat in its
  uploader's My Work). The service's daily run looks at every picture a person uploaded before the move first ran, a
  page at a time, until it has seen each once (`team_gallery_backfill` keeps its place and when it finished). A
  picture moves to a team's gallery when every item that places it (its confirmed references) is that one team's,
  its uploader is a joined member of the team, and no liveplanner plan places it (liveplanner keeps its pictures in
  their uploader's gallery, below). Anything else stays its uploader's, in My Work: a picture a personal item places
  too, or two teams' items, or a Library item, or nothing; a guest's; one whose bytes the team's gallery already holds (one copy of the
  same bytes per gallery); and one the index or accounts gave no answer for, which the next day's run asks about
  again. A moved picture keeps its id, so every placement keeps loading, and it counts against the team's Image
  Storage from then on, past the team's caps if need be (they limit uploads, not this move). The run asks the index
  which team each placing item is (`POST /api/index/internal/item-teams`, `INDEX_KEY_MEDIA`, through the `INDEX`
  binding) and accounts which uploaders are members (`POST /api/account/media/team-members`, `ACCOUNTS_KEY_MEDIA`).
  Without `INDEX_KEY_MEDIA` it does nothing. Pictures uploaded after it first ran follow the upload rule above alone.
- **Placed.** A team's picture is served by an item when the item is the team's (its team owns it, as the uploader's
  own item serves theirs), and otherwise by the rules every picture follows: a placement grant, written while an
  editor of the item is a member of that team (`grantPlaced`), or a member's own claim (`grantOwn`, a Participant's
  placement). So a member may place a team picture in their own item, and anyone who can read that item sees it.
  `@liveworkspace/index-app`'s `image-grants.ts` holds the rule.
- **Read.** A member reads a team picture's bytes directly (`GET /api/images/<id>`), as an owner reads their own;
  anyone else only through an item that serves it.
- **Who pays.** A team picture counts against the team's Image Storage (`team:<id>` is the team's tier, "With Pro on"
  below), never the uploader's, and the gallery's storage meter shows the team's.
- **Each app's api**: `GET /api/images?team=<id>` (the team's gallery, with its storage, and `space: { id, name, admin }`
  so the Explorer offers Delete to admins alone), `POST /api/images?team=<id>`,
  `GET /api/images/usage?team=<id>`, `DELETE /api/images/<id>?team=<id>` (admins). `GET /api/images?d=<item>` answers,
  beside the caller's own `images`, `team: { id, name, images }` when the item is a team's the caller is in, for the
  editor's picker ("In the editors", below). `@liveworkspace/media`'s `team-gallery.ts` holds the shared rules
  (`teamGalleryOwner`, `uploadGalleryOf`).
- **liveplanner** keeps its Image fields' pictures in their uploader's gallery: a plan records each picture it was
  given (its own grants), so everyone who may read the plan already sees it, and its picker lists the person's own.
- **A team deleted** takes its gallery with it ([libraries.md](libraries.md#account-and-guest-lifecycle)). A member
  leaving, or being removed, moves nothing: the pictures they added stay the team's.
- **In the editors.** An image picker opened on a team's item shows the team's pictures first, under the team's
  name, then the person's own under My Work; another team's pictures are not offered there. A member's picker offers
  no Delete on a team's picture (an admin deletes it in the Explorer). On a person's own item the picker shows only
  their own, as before.

## The API

Every route is under `/api/media/app` and is for an app's own Worker, never a browser. Each request names
the app in `X-Media-App` and carries that app's key as `Authorization: Bearer <key>`, checked in constant
time; a key speaks only for its own app. Answers are JSON except the bytes; errors are `{ "error" }`.
`@liveworkspace/media`'s `createMediaClient` wraps each route.

| Route                                 | What it does                                                                        |
| ------------------------------------- | ----------------------------------------------------------------------------------- |
| `GET /images?owner=`                  | The owner's pictures from every app, newest first: `{ images: MediaImage[] }`       |
| `POST /images?owner=`                 | Upload (below): `{ image, deduped }`                                                |
| `GET /images/<id>`                    | The image and whose it is: `{ image, owner }`                                       |
| `GET /images/<id>/bytes`              | The bytes, with their `Content-Type` and the owner in `X-Media-Owner`               |
| `DELETE /images/<id>?owner=`          | Its owner deletes it, row then bytes. Documents that place it show a broken picture |
| `POST /images/<id>/release?document=` | A document no longer places it: deleted at once when nothing else could (below)     |
| `GET /usage?owner=`                   | Which documents, in which apps, place each of the owner's images: `{ usage }`       |
| `GET /unused?owner=&document=&ids=`   | Which of those images nothing but that document places (below): `{ unused }`        |
| `POST /refs`                          | `{ documents: [{ document, images }], pending?, complete? }`, at most 500 (below)   |
| `POST /owners/merge`                  | `{ from, to }`: a guest signed up. `{ moved, kept }`                                |
| `DELETE /owners/<owner>`              | An account deleted: every image it uploaded goes. `{ deleted }`                     |

`MediaImage` is `{ id, contentType, byteSize, width, height, originalName?, createdAt, app, source? }`, `app` being
where it was uploaded and `source` the tool that uploaded it (below), absent for a person's own upload. The owner and the hash never appear in it. The bytes route names the owner in a
header so an app can apply its "the image's owner owns this document" rule from the one request.

The data export's service ([data-export.md](../003-accounts/data-export.md#the-media-service)) calls with
`X-Media-App: export` and `MEDIA_KEY_EXPORT`, which opens `GET /images?owner=` and `GET /images/<id>/bytes` alone: an
owner's gallery and its bytes, for their download. Any other route answers it `404`, as missing; a wrong key `401`.

Any app may read any image's bytes: reuse across the suite depends on it, and each app guards its own
doors. Without a bucket every route answers `503 { error: "media_unavailable" }`; with `MEDIA_ENABLED`
set to `false`, `0` or `off`, every route answers 404.

## Uploads

The body is the file's raw bytes. Headers: `Content-Type`, `Content-Length`, `X-Image-Width`,
`X-Image-Height`, optionally `X-Image-Original-Name` (percent-encoded, cut to 200 characters),
`X-Image-Sha256`, `X-Media-Document` and `X-Image-Source`. The service refuses, cheapest first:

1. A declared type not in `ACCEPTED_IMAGE_TYPES` (PNG, JPEG, WebP, GIF; never SVG) or `ACCEPTED_FILE_TYPES` (PDF):
   `415 unsupported_type` with `acceptedTypes`.
2. A missing length (`400 missing_length`), or one over 10 MB (`413 file_too_large` with `limitBytes`).
3. A known `X-Image-Sha256` answers with the owner's existing image without reading the body. An app
   sends this header only for the owner's own editor or a guest: for an API token or a workbench session
   a bare hash would let them probe the gallery, so they upload the body and still dedupe on its real
   hash.
4. A full gallery: `403 gallery_full` with `reason` (`count` or `bytes`), `limit` and `current`. The caps
   are per person across every app (`IMAGE_MAX_PER_OWNER`, `IMAGE_MAX_BYTES_PER_OWNER`; 500 images and
   1 GB in production and staging: a full-window screenshot is 0.3 to 1.1 MB, so 1 GB holds the 500 with
   room to spare).
5. Missing or invalid dimensions for a picture: `400 invalid_dimensions`. A PDF has none: it is stored 0 by 0.
6. Bytes whose first bytes aren't the declared format: `415 unsupported_type`. The declared type is never
   trusted alone: a PDF's bytes start `%PDF-`.

The same owner uploading the same bytes, in any app, gets the one image back (`deduped: true`), keyed on
the hash of the file as picked. A JPEG loses its APPn and comment segments (Exif with its GPS and camera serial,
XMP, maker notes) before it is stored, without re-encoding. Only what changes how it looks stays: its ICC colour
profile (APP2), its Adobe colour transform (APP14) and its Exif Orientation, written back as an Exif segment of that
one tag, so a phone's portrait photo still stands up. The segments between a progressive JPEG's scans go the same
way, and whatever follows its end of image (a phone's second picture with its own Exif and GPS, a motion photo's
video) is dropped: only the first picture is shown. A malformed JPEG is refused (`415 malformed_jpeg`) rather than
stored with what it should have lost. The row's insert repeats both caps inside the statement, so
uploads racing each other can't together pass one; a refused insert deletes the bytes it just wrote and
answers `gallery_full`, or `409 upload_conflict` when there is room again by then.

**PDFs.** A PDF of up to 10 MB is stored as a picture is, with the same caps, dedupe and references, for an app that
keeps files beside its pictures (liveplanner's Email to Board, which attaches a mailed PDF to its card). It is never a
picture: the gallery route lists pictures alone, so no app's image picker or Image Gallery offers one, while the data
export's read of the same route lists both, so a person's download keeps their files. Its bytes are served as any
image's are, `nosniff`, and also `Content-Disposition: attachment` and `Content-Security-Policy: sandbox`, so it is
never active content wherever an app passes them on; the app that shows it serves it the same way.

**Uploaded for a document.** `X-Media-Document` (the document's id, at most 200 characters; longer is
`400 invalid_document`) names the document the picture is uploaded for. The service records a reference
from that document to the image at once, new or deduped, so the image is placed from the moment it exists,
and a new image remembers that document as the one it was **claimed** by (a deduped image keeps whatever it
had, so an older image is never claimed after the fact). Only that document's own report can then take the
reference away (References, below). An app sends it whenever it knows the document; an upload for a
document the server never sees (an offline plan) leaves it out.

**Uploaded by a tool.** `X-Image-Source` names the tool that uploaded the picture: `mcp` (an AI assistant, through
an app's MCP server) or `cli` (the app's command line). Any other value, or none, is a person's upload. The service
keeps it on a new image's row (`images.source`) and answers it as `MediaImage.source`; a deduped image keeps what it
had, so a picture a person uploaded first never turns into one an AI made. It is the same rule a document's source
follows (`isMadeByAiSource` in `@liveworkspace/api-schema`): only `mcp` counts as **Made by AI**, and the Explorer's
Image Gallery shows those pictures with the Made by AI chip it shows on documents. An app sends the header only from
its MCP's and CLI's uploads, which reach it with an API token; its own editor never sends one.

The MCP's `upload_image` reads a picture's width and height from its bytes, as the editor reads them from the
browser's decode: `@liveworkspace/media`'s `imageDimensions` parses the PNG `IHDR`, a JPEG's first frame header, the
GIF screen descriptor and the WebP `VP8 `, `VP8L` and `VP8X` headers, without decoding a pixel. A picture whose
size it cannot read is refused before it is sent.

## With Pro on

With `PRO_ENABLED` off (the default) everything above is as written: 10 MB a file, and the two per-person caps from
`[vars]`. With it on ([subscription.md](../019-subscription/subscription.md) "Tiers and limits") two limits come from
a tier instead, and the service works both out itself, from entitlements it reads with its own key:

| Limit         | Free   | Pro   | Pro for Teams | In place of                                                 |
| ------------- | ------ | ----- | ------------- | ----------------------------------------------------------- |
| Largest Image | 25 MB  | 25 MB | 25 MB         | The 10 MB cap (a PDF follows the same limit)                |
| Image Storage | 500 MB | 50 GB | 50 GB a seat  | `IMAGE_MAX_BYTES_PER_OWNER`; `IMAGE_MAX_PER_OWNER` is unset |

**Who pays.** A picture lives in its uploader's gallery, so storage is counted against the uploader, as it always
was, and the two limits follow two rules:

- **Image Storage is the gallery's own tier's, always** (`p:<account>`; a guest, `guest:<hash>`, is Free; a team's
  gallery, `team:<id>`, is the team's, whoever uploads to it). The item an upload is for never changes it: the gallery is the uploader's in
  every app, so a bigger one lent by one item's owner would be storage charged to nobody.
- **Largest Image is the better of two tiers:** the uploader's own and, when the upload is for an item, that item's
  owner's (a person or a team), the larger number. Every tier takes 25 MB (owner, 2026-11-23), so today the two are
  the same; the rule stays so a tier could differ again.
- **Who is lent the owner's Largest Image.** Only a caller who may add to the item: the app's api names the item's
  owner for a grant of `edit` or `participate` (the owner's own, a team member's, or a share link the owner made at
  that level) and for nothing else (`imageUploadAllowance`). A `view` grant, which is all a Community post's public
  link ever gives, lends nothing, and neither does an item in the Trash.

- The app's Worker, which knows the item, names its owner in `X-Media-Item-Owner` (`p:<accountId>` or `t:<teamId>`),
  from the index's grant, never from the browser. The service trusts the app's key for it, as it does for the
  uploader, and reads the tier itself. No tier is ever sent to the service, and any header or field that claims one
  is ignored. A value that is not an owner scope is ignored too.
- Both entitlements are read before the body (60 s cache, [subscription.md](../019-subscription/subscription.md)
  "Entitlement"), so a declared length over the limit is refused before a byte is read, by the service and by each
  app's api, which works out the same limit the same way (`imageAllowance` in `@liveworkspace/media`). An app's api
  with Pro on does not buffer an upload before that check, and then reads no more than the limit.
- The count cap no longer applies; bytes do. Pictures already over a new limit stay: nothing is deleted because a
  tier or a team's seats changed, and the gallery takes no more until it is under. A team's gallery keeps 50 GB for
  each of its seats (owner, 2026-12-01), from the seats its entitlement answers.
- **What Subscription shows.** The service reports nothing. The subscription service asks it, when a person reads
  their usage: `POST /app/usage/owners` with `{ owners }` (up to 60 owner scopes), `X-Media-App: subscription` and
  the key the two share (this service's `SUBSCRIPTION_KEY`), answered `{ usage: { <scope>: { imageStorageBytes,
walkthroughsStored } } }` from the rows the caps are enforced on, in one batch of two indexed reads. A team's scope
  is its gallery (`team:<id>`); an owner that holds nothing is absent. So the figure shown is the figure enforced,
  whatever changed it: an upload, a delete, a release, the retention sweep, a copy, a guest signing up, an account
  deleted. Only with Pro on; that caller reaches no other route.

The refusals say what the limit is, for the editor to word:

- `413 file_too_large`: `limitBytes` as before, and with Pro on also `limit` (the same number), `current` (the
  declared size) and `owner` (the scope whose tier set the limit, for the offer; null for a guest).
- `403 gallery_full`: `reason`, `limit`, `current` as before, and with Pro on also `owner`: the gallery's own owner
  (null for a guest), whoever owns the item.

`GET /app/images?owner=` also answers `storage: { used, limit, maxImageBytes, owner }` with Pro on (the uploader's own
tier: a gallery is one person's), which each app's `GET /api/images` passes on, and the image library draws as its
storage meter: Storage and "312 MB of 500 MB", then "Each image up to 5 MB. Your images in every app count here.", and
on Free a ProNote, "Free keeps 500 MB, each image up to 5 MB. Pro keeps 50 GB, up to 25 MB each." with See Pro
(owner, 2026-11-22). With Pro off there is no `storage`.

**What still uses the 10 MB cap.** An email's pictures and PDFs (liveplanner's Email to Board), a picture fetched by
URL for an agent, an imported file's pictures, and every check with Pro off. An editor's own check before an upload
is the 25 MB ceiling with Pro on (`IMAGE_UPLOAD_CEILING_BYTES`): the server's answer, not the browser, says what the
person's limit is.

**In the editors.** The server's refusal is drawn by one shared notice (`ImageLimitNotice`, `@liveworkspace/workbench`):
"This Image Is Over 5 MB" over "Free takes images up to 5 MB. Pro takes 25 MB." with **See Pro**, and "Image Storage
Is Full" over "Your images are all safe. Delete some to upload more, or get 50 GB with Pro." with **Upgrade to Pro**
and **Manage Images**. The offer is only for someone who may upgrade the owner named; anyone else reads the limit and
nothing more. With Pro off the editors' messages are as they were.

## References

Each app reports which images its documents place, so the service can tell an image no app places any
more. `POST /app/refs` replaces each listed document's set; an empty list means it places none or is
gone. The app's own index stays the source of truth (on livediagram, `image_refs` through
`document_tabs`); the service's `refs` table is a copy of it per app and document, with no foreign key
to the images, so a reference to a deleted image is harmless.

`complete: true` says the app has now sent every document it holds at least once. Until every app with
a key has said so, the sweep deletes nothing that app could be placing: an app that hasn't reported reads
as placing nothing.

An app whose documents report one by one, as they wake, never says `complete` (liveplanner: a plan that has
not woken since reporting began has sent nothing). It claims its pictures instead, at upload (above): a
claimed picture keeps its reference until its own document reports a set without it, so a document that
never reports never loses one. Its unclaimed pictures (older uploads, and Offline documents') wait for
`complete` like any other app's, which it never sends, so the sweep never reaches them.

### Unconfirmed references

A copy of a document places its source's pictures from the moment it is made, but its own report can lag: it is
sent on idle and retried when it fails, for as long as it takes. Until it lands the service would see no reference
from the copy, so the source dropping a picture could let it go while the copy still shows it (Work Tracker 1190).
So the source, which already reports, vouches for its copy: `POST /app/refs` takes `pending: [{ document, images }]`
beside `documents`, each one the pictures a document **will** report but has not yet (at most 500 entries in all,
1000 images each). They are kept as **unconfirmed** references (`pending_refs`), apart from the confirmed ones.

- **Confirmed by the document's own report.** A report for a document (an entry in `documents`, an empty one
  included) drops every unconfirmed reference to it: from then on its own set is the truth.
- **Never over a report that landed.** An unconfirmed reference is recorded only for a document with no confirmed
  reference yet, so a source's late word never overrides its copy's own newer report. A copy that reports an empty
  set before its source's word lands keeps the picture until it reports again (storage kept, never a broken picture).
- **Holds like a reference.** A release and the sweep keep any picture an unconfirmed reference names, and say so
  (below). Neither the Gallery's usage nor anything else reads them: a picture is "Used in" a document once that
  document reports it.

liveplanner sends one for every copy of a plan (a duplicate, a tab copied into a new plan, a copy through a link),
from the source plan's own report, before that plan can ask for any of the copy's pictures to be released (its
`docs/specs/026-plan/items.md` "Images in use"), and one for every plan made from a plan file, from the import
itself, before the new plan's content lands.

### Releases

A document that stops placing a picture it was uploaded for can ask for it to go at once, rather than wait for the
daily sweep: `POST /app/images/<id>/release?document=<document>`. The service never takes the caller's word that
nothing else uses it. In one statement, at that instant, it deletes the row only when all of these hold, then the
bytes:

- the image was **claimed by that document** (`images.document`) and uploaded in the calling app (the key names it);
- **no reference** in any app names it: not another document's, not the Library's, and not the document's own (its
  own report must have dropped it first, so a document whose report hasn't landed keeps the picture);
- **no unconfirmed reference** names it: a copy whose own report hasn't landed keeps the picture its source vouched
  for (above).

Anything else is kept and answered `200 { released: false, reason }`, `reason` being `missing` (no such image),
`not_claimed` (another document's upload, an unclaimed one, or another app's), `referenced`, or `unconfirmed` (only an
unconfirmed reference names it), and logged with that reason; the daily sweep stays
the backstop for what is kept. A release answers `200 { released: true }`. Only an app's own Worker can call it, with
its key; a browser never can. A failed R2 delete after the row went leaves bytes with no row, as the sweep's does.

liveplanner releases a picture a card no longer holds after a 15-minute grace, so an undo brings it back whole
(its `docs/specs/026-plan/items.md` "Images in use").

### Usage

An image is **used** when any app's document places it, as the apps last reported. The Explorer's Image
Gallery lists the owner's images from every app, so its "Used in" badge counts every app's documents too:
an image uploaded in livediagram and placed only in a livedocuments document reads "Used in 1 file" (the Explorer's word for a mix of apps; in no app every count says "file") in any
app's Gallery, never "Not used". A picture a Library item holds is used too (libraries.md "Pictures"): `GET /usage`
answers those apart, as `library`, and the Gallery shows them **In Library**, never "Not used" or Unused.
`GET /usage` answers every app's references; each app's
`GET /api/images/usage` names them through the index (one index holds every app's items) with
`@liveworkspace/media`'s `galleryUsage`, as `{ id, name, app }`, keeping its own rule on whose items show.
The names come from the index in requests of 200 ids (`POST /api/index/items/lookup`), at most 4 at a time,
never a read per document. Every distinct document is looked up, up to a safety bound of 5,000 (25 requests).

The Gallery never calls an image unused without having checked. The answer is
`{ usage, unchecked }`: `unchecked` lists the images that have references but none named, because their
documents were past the 5,000 bound or in a lookup that failed. Such an image is neither "Used in" nor "Not
used": its card says "Couldn't check", and the Unused filter leaves it out. When the usage can't be read at
all (the service or the index is down, so the answer says `unknown: true`, or the request fails), every image is
unchecked. A document the index
answers as gone, or not the caller's to open, is not a use. A document in the owner's Trash is: its
references stay (the sweep keeps its pictures too), and deleting the picture would leave a broken one on
restore, so the badge counts it and names it "in the Trash", without a link. An older client that reads only
`usage` sees the same badges as before. An item saved only Offline has no references: its
pictures are embedded in it, not placed from the gallery, so it never makes a gallery image used.

A document reports its set from its outbox on idle, at most once a minute, so an image placed a moment
ago can read "Not used" until that push lands. The Gallery reads the usage each time it opens.

### Unused after a delete

When a person deletes an image element in an editor and nothing else uses its picture, the editor offers to delete
the picture from storage too (each product's `docs/specs/009-elements/images.md` "Deleting an unused picture"). The
offer may only be made when nothing could break, so the service answers it from its own tables, at that instant,
by the rule a release keeps (above): `GET /app/unused?owner=&document=&ids=a,b`, at most 50 ids
(`UNUSED_IMAGE_IDS_MAX`), answers `200 { unused: [ids] }`, the ids that are **all** of:

- **the owner's**: an id another person uploaded, or one that is not there, is never in it;
- **named by no reference but that document's own** in the calling app: not another document's in any app (one in
  the Trash keeps its references, so it counts), not the Library's (libraries.md "Pictures"). The document's own is
  left out because its report trails its edits by up to a minute: the editor that asks reads the document itself,
  every tab of it, for that;
- **named by no unconfirmed reference** but that document's own (a copy whose own report hasn't landed holds what its
  source vouched for).

One indexed read, whatever the count, and no index lookup: it never needs to name a document, only to know there is
one. A malformed id list or a missing owner or document answers `400`. Each app's api opens it to the image's owner
as `GET /api/images/unused?d=<document>&ids=a,b` (owner only, never a document-scope workbench session, never a
guest's), passing the answer on less what the document itself still keeps: the service leaves the document's own
reference out, and that reference counts the pictures its kept snapshots and versions name ("Retention"), which the
editor, reading only the live tabs, never sees. So the api asks the document's own room which of the unused ids a
kept snapshot or version names, and those are not unused (a restore would bring them back broken). A room that
can't answer means no offer. Without the service it answers `503`, and an editor that gets anything but `200` makes
no offer. The person still deletes through `DELETE /images/<id>?owner=`, so the offer never deletes anything
the person did not choose to.

## Retention

Once a day (03:41 UTC) the service deletes the images that are **older than 30 days** and **placed by no
document in any app**. It keeps bytes whenever in doubt:

- An unclaimed image waits until every app with a key has reported complete (above). A claimed image
  (uploaded for a document) waits until every keyed app other than the one it was uploaded in has: its
  own app vouches for it per document, since only its document's own report removed its last reference
  there. While two or more keyed apps have not reported complete, nothing is deleted.
- **Tripwire.** When over half of the old images, and more than 20, look unplaced, the run deletes at
  most one page of 1000, oldest first, and logs `[media] sweep tripwire` as an error. A gap in the
  references looks exactly like that.
- **Versions are references.** An app with version history (livedocuments, liveknowledge) reports, in a document's
  set, the pictures its kept versions hold as well as those its tabs place, so a version that can still be restored
  keeps its pictures, and they go only once no version kept holds them (each app's
  `docs/specs/006-document/version-history.md` "Pictures a version holds").
- **Snapshots are references.** Every app reports, in an item's set, the pictures its kept snapshots name as well
  ([snapshots.md](../014-snapshots/snapshots.md) "Pictures a snapshot holds"), so a revert to a snapshot still kept
  never meets a swept picture, and the pictures go only once no snapshot kept names them.
- **Unconfirmed references.** An image an unconfirmed reference names is never swept, however old the reference.
  Each run logs how many old images it kept only for one (`[media] sweep kept <n> images awaiting a document's own
report`).
- Each page is deleted by a statement that re-checks the references at that instant, rows first, then
  the bytes. A failed R2 delete leaves bytes with no row (storage kept, never a broken picture).

## Configuring an app

| Where      | Setting                                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------------- |
| api Worker | `MEDIA_URL` var (default `https://www.liveworkspace.app/api/media`), `MEDIA_KEY` secret               |
| Service    | `MEDIA_KEY_<APP>` secret, the same value: `LIVEDIAGRAM`, `LIVEPLANNER`, `LIVEDOCUMENTS`, `LIVEDESIGN` |
| Export     | `MEDIA_KEY_EXPORT` secret, the data export service's own (read only, above)                           |

An app without a key can't use the service, and the sweep doesn't wait for it. The same key lets the service ask
the app's export door for a drawing: every app's previews (Explorer thumbnails, live images, share cards) live here
too, under `previews/` in the same bucket ([previews.md](previews.md)), so no app keeps a bucket of pictures.

## Running it locally

```sh
cd liveworkspace/apps/media
corepack pnpm dev                     # the API, http://localhost:8792/api/media
```

Its `dev` script makes `.dev.vars` from `.dev.vars.example` when there is none (never over one) and applies the
local migrations before it starts ([sign-in.md](../003-accounts/sign-in.md#local-clients)).

`corepack pnpm dev:workspace` from the repo root runs it with the other liveworkspace APIs, and
`corepack pnpm dev:media` runs it alone. Each app's `apps/api/.dev.vars.example` already sets
`MEDIA_URL=http://localhost:8792/api/media` and `MEDIA_KEY=dev-<app>-media-key` (the value in the media Worker's
`MEDIA_KEY_<APP>`), so a fresh checkout uploads images with no manual step; a `.dev.vars` made before these lines
existed needs them added by hand.

## Deploys

CI's deploy ships it ([docs/ci.md](../../../../docs/ci.md#deploys) at the repository root): staging on every push to `main`, production through the manual gate, both on the liveworkspace Cloudflare account. The Worker is in the first tier, so its D1 migrations apply before its code. Production
`liveworkspace-media` and staging `liveworkspace-media-staging` each have their own D1 database
(`liveworkspace-media`, `liveworkspace-media-staging`) and R2 bucket of the same name, both in `wrangler.toml`.
Each app's key, `MEDIA_KEY_<APP>`, is generated once per environment with the same value as that app's api Worker's
`MEDIA_KEY`, by `corepack pnpm keys install` or a deploy's top-up (liveworkspace/docs/specs/001-platform-scope/service-keys.md); secrets survive every deploy.
`INDEX_KEY_MEDIA` is set the same way, once per environment, with the same value as the index Worker's
`INDEX_KEY_MEDIA`: the one-off move of pictures from before team galleries asks the index with it
([Team galleries](#team-galleries)). Unset, the move waits.
