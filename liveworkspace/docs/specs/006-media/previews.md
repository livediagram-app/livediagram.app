# Previews

A preview is the picture of an item: the drawing on its first tab (or the one tab a link opens). It shows in the
Explorer's rows and cards, as the live image a share link embeds in a README or a wiki, and as the card a chat app
draws when someone pastes a share link. Every app had its own copy of this (its own bucket, routes, cache and card
renderer). It is one platform capability now, built once, in liveworkspace's media service.

```
liveworkspace/apps/media/src/previews/   the routes, the store, the access check, the share card
packages/media/src/previews.ts           the addresses and cache rules, for the Explorer, routers and apps
packages/media/src/share-page.ts         the share page's head, the same in every app (createSharePage)
packages/media/src/share-card.ts         the card door's answer, read by the share page and oEmbed
packages/media/src/oembed.ts             a pasted share link's embed, every app's router's GET /oembed (createOEmbed)
packages/media/src/embed-read-only.ts    the embed's readonly flag, read by every editor (embedOpensReadOnly)
packages/index-app/src/internal.ts       the export door each app answers (handlers.export), and the Drive mirror's import door
```

## Who does what

| The platform (the media Worker)                                    | The app                                              |
| ------------------------------------------------------------------ | ---------------------------------------------------- |
| One address for every app's previews, on every origin              | Drawing an item (or one tab) as SVG, on request      |
| Who may see a preview: the index's access rule, asked per request  | What a public link (a Community post's) may show     |
| When a preview is stale: the index's `updatedAt` for the item      | Its content's own version, answered with the drawing |
| Storing previews (one bucket), serving them with their cache rules | Telling the platform when an item is purged          |
| The share card: the drawing on a 1200 x 630 PNG                    |                                                      |

**Why the media Worker, not a Worker of its own.** It already owns an R2 bucket, serves image bytes, holds a key for
every app and has its own deploys. A previews Worker would add a Worker, a route, a set of keys and a deploy for the
same job. The index was the other candidate (it decides access and knows `updatedAt` without a hop), but it is the
busiest Worker on the platform, and the share card's rasteriser (resvg and two fonts, about 3 MB) would load with
every Explorer list. In media it loads only where cards are drawn, and it leaves all four app APIs.

**Why render on read, in the app.** Only the app can draw its items, and the content is in the item's Durable Object.
Rendering on save would draw on every autosave of every item, viewed or not; rendering on read draws an item at most
once per change, and only if someone looks. The apps had already measured this ([the old snapshot spec][old]), and
the platform keeps it.

[old]: ../../../../livediagram/docs/specs/006-document/document-snapshots.md

## The addresses

All under `/api/previews` on liveworkspace.app. Each app's router forwards the same paths on its own origin, so a
browser always calls its own origin (no CORS, no preflight), and the old share addresses keep working:

| On any origin                            | Forwarded to                          | Who                          |
| ---------------------------------------- | ------------------------------------- | ---------------------------- |
| `/api/previews/items/:id?v=&appearance=` | `/api/previews/items/:id`             | person or link (the index's) |
| `/api/share/:code/image.svg`             | `/api/previews/share/:code/image.svg` | anyone with the code         |
| `/api/share/:code/image.png`             | `/api/previews/share/:code/image.png` | anyone with the code         |
| `/api/share/:code/card`                  | `/api/previews/share/:code/card`      | anyone with the code         |

`@liveworkspace/sites/workspace-proxy` (`previewsTargetFor`, `routeToPreviews`) holds the mapping, so the four
routers can't drift. Each router names its environment's origin in `PREVIEWS_ORIGIN` (local `http://127.0.0.1:8792`,
staging `https://staging.liveworkspace.app`, production by default). `/api/share/:code` itself (what a link opens)
stays the app's. When the previews service can't be reached at all (locally, a stack started without
`dev:workspace`, so nothing listens on 8792), the router answers `502` (`no-store`) naming `PREVIEWS_ORIGIN`, where a
failed forward used to throw out of the router as a bare `500` ("Network connection lost"); a picture then falls back
as for any failed preview. Every other forward a router makes answers the same way (`forwardOr502`). A deployed
router stops waiting for a preview's headers after 30 s and answers `504` (`no-store`), as it does for every forward
to liveworkspace ([accounts.md](../003-accounts/accounts.md#when-the-accounts-site-doesnt-answer)). A deployed router
reaches the previews service over its `WORKSPACE_MEDIA` service binding (`liveworkspace-media`, `-staging` on staging),
the pasted link's embed (`/oembed`) too; without one (a local run) it fetches `PREVIEWS_ORIGIN`.

### `GET /api/previews/items/:id?v=<updatedAt>[&appearance=light|dark][&for=<reader key>]`

The Explorer's preview, for any app's item. The caller sends what the index takes (`Authorization: Bearer` with an
access or guest token, `X-Share-Code` and `X-Share-Password` for an item reached through a link). The platform asks
the index `GET /items/:id` with the same headers, so the preview is never more visible than the item: the same rule,
the same answer, in one indexed read. `v` only keys the browser's cache.

An archived item (an owner's Archived, [one-explorer-contracts.md](../004-index/one-explorer-contracts.md#items))
keeps its preview: the index refuses its grant, so no editor opens it, but `GET /items/:id` still answers its owner, so
its card draws in the Archived view and in Search. Nobody else reaches it, so nobody else sees the preview.

`appearance` is the viewer's (`light` or `dark`): the item is drawn as a person in that appearance sees it on
opening it, so a preview is right before anyone in that appearance has opened and saved the item. An app whose
drawing does not depend on it draws the same either way. Any other value is a `400`, before the index is asked.
Absent, the item is drawn as its app draws it with no viewer (as stored). Each appearance is its own stored preview
and its own browser cache entry, so switching appearance shows the other half without a stale picture first.

- `200 image/svg+xml`, `Cache-Control: private, max-age=86400`: the URL changes when the item does. Reached
  through a public link (a Community post's), `private, max-age=30`, so the picture can't outlive the post.
- **Only for the reader it names.** What a preview shows depends on who asks (the whole drawing, a public link's
  redacted one, or nothing), and a browser keeps an answer by its URL alone, so a copy kept for one person would be
  handed to the next one signed in on the same browser. So the cache rules above apply only when the URL carries
  `for`, the reader's key (`previewReaderKey` in `@liveworkspace/media`: 16 hex characters of the SHA-256 of the
  token's `sub`, or the whole token when it has none, and the share code the request sends), and it is the key of the
  request's own headers. Otherwise (no `for`, or another reader's) the answer is `private, no-cache`: the browser
  keeps the bytes but asks again every time, so nothing is shown that the service did not just allow. Every Explorer
  (each editor's and liveworkspace.app's), Settings › Calls, a connected tab's picture and the live embed's snapshot
  send it (`withPreviewReader`, `@liveworkspace/media/preview-reader`); a page from before that sends none, and its
  copy is simply not kept. Keys are derived from what the request already carries, so a reader whose token is renewed
  keeps the same key, and one day of caching still covers every reload.
- `404` with the same cache header: nothing to draw (an empty item, a tab with nothing on it). Version-keyed too.
  The Explorer's box then draws the item icon its rows and cards fall back to, as for an empty item, never a blank
  box (the same for a `503` or any other failure, and for a `200` the browser cannot draw as a picture: its `<img>`
  fails to decode, and the box shows the fallback, never a broken-image glyph).
- `404` with `Cache-Control: no-store`: no such item, or no access. Says nothing more.
- A reader whose link is confined to one tab gets that tab's picture, never the first tab's. A reader through a
  public link (a Community post's) gets what the app shows a public link (livediagram: the redacted drawing).

### `GET /api/previews/share/:code/image.svg[?tab=<id>]`

The live image: the link's drawing for a bare `<img>`. The code is the only credential; the index resolves it as an
anonymous visitor would, so an unknown, revoked or expired code, an item in the Trash and an item with a share
password (an `<img>` cannot send one) are all `404`. `?tab=` picks a tab; a link confined to one tab always draws its
own, and asking for another is a `404`. `Cache-Control: public, max-age=30, stale-while-revalidate=300`; a public
link's has no stale window (`public, max-age=30`), so it cannot linger once its post is hidden.

### `GET /api/previews/share/:code/image.png`

The share card: the same drawing, behind the same gate, fitted onto 1200 x 630 with a 48 px margin, grown at most
twice, on the drawing's own paper (`share-card.ts`), rasterised by `@liveworkspace/render-png/worker`.
`public, max-age=300, stale-while-revalidate=3600` (a public link's: `public, max-age=30`). An item with nothing to
draw answers `302` to the app's brand card (`Location: /opengraph-image`, relative, so it lands on the origin the
crawler asked), `public, max-age=300`.

### `GET /api/previews/share/:code/card`

`{ name }`: the item's title, for the app's share page, which writes it into the page's head
(`og:title`, and `og:image` pointing at `image.png`). Behind the same gate as the images (an unknown, revoked,
expired or password-protected link is `404`); a public link's name is answered only while its app still draws
the link anything, and any other link's without asking the app. `Cache-Control: no-store`.

## The share page's head

A crawler never runs a page's script, and each app's share page (`/<item>/shared?s=<code>`) is one static shell, so
the app's web Worker rewrites the shell's head before sending it: `createSharePage` in `@liveworkspace/media`, the
same code in every app. The app gives it only its share page's addresses, its untitled name and its pitch. It asks
`GET <PREVIEWS_ORIGIN>/api/previews/share/:code/card` (1.5 s at most, fetched beside the shell, the visitor's address
passed on) and, given `{ name }`, writes the title, description, `og:*` and `twitter:*` tags, the image being
`<the page's origin>/api/previews/share/:code/image.png`. Anything else, and the shell goes out as built with the
brand card. No app's web Worker needs its API bound for this any more.

Given a name, the head also gains the link's oEmbed discovery tag, so a tool that reads oEmbed (Notion through
Iframely, Slack, Medium, Ghost) finds the embed below:
`<link rel="alternate" type="application/json+oembed" href="<origin>/oembed?url=<the share link>&format=json" title="<name>">`.
The share link in it is `<origin><path>?s=<code>`, nothing else of the visited address. A link the card refuses gets
no tag, as it gets no name.

## Pasting a share link: `GET /oembed`

Most people never paste an iframe: they paste the share link and expect it to unfold. Every app's router answers
`GET /oembed?url=<share link>[&maxwidth=<px>][&maxheight=<px>][&format=json]` on its own address with
`createOEmbed` from `@liveworkspace/media`, the same code in every app. The app gives it only its name (`AppName`);
its share page and embed addresses come from `APP_ITEMS` in `@liveworkspace/sites`. The router passes its
`PREVIEWS_ORIGIN`, as it does for the previews forward, so it needs no new binding.

- **Which links.** `url` must be the app's share page (`<item path>shared?s=<code>`, or the old `/diagram/shared`) on
  the host asked, or its `www.` twin. A code that is not 4 to 64 letters and digits (the index's own rule) is `404`
  without a fetch. Any other address is `404`.
- **Who may unfold it.** The router asks the card door above, exactly as the share page does (1.5 s at most, the
  visitor's address passed on). Its `404` is ours: an unknown, revoked, expired, trashed or password-protected link
  answers `404 { error: 'not_found' }`, `no-store`, so nothing private leaks. The service failing or unreachable is
  `503`, `no-store`. The answer says no more than the public card door already says to anyone holding the code, so
  the endpoint adds no new way to probe codes; the zone's rate limits cover it as they cover the card door.
- **What it answers.** `200`, `type: "rich"`, `version: "1.0"`, `title` (the item's name, one tidy line, the app's
  untitled name when blank), `provider_name` (the app), `provider_url` (the origin), and `html`: an `<iframe>` of
  `<origin>/embed?s=<code>&readonly=1`, the link's embed, with the item's name as its `title`, no border and
  `allowfullscreen`. `width` and `height` are the Share dialog's 800 x 500, scaled down whole to fit `maxwidth` and
  `maxheight` when given (a blank, zero or unreadable one is ignored). `thumbnail_url` is the share card
  (`<origin>/api/previews/share/:code/image.png`, 1200 x 630), sent only when it fits inside `maxwidth` and
  `maxheight`, since oEmbed lets no thumbnail exceed them. No `author_name`: the card door answers only the name, and
  naming the owner would tell anyone holding a link more than it does today.
- **Read-only, whatever the link's role.** `readonly=1` makes the embed open as a viewer, so an edit link pasted into
  a public page never gives its readers edit rights there. The embed's session role is `view` when the flag is set
  (`embedOpensReadOnly`, `embedSessionRole`); the api still enforces the link's own role on every write. The code is in the iframe's
  address, as it is in the link the person pasted.
- **Caching.** `cache_age: 300` and `Cache-Control: public, max-age=300`, no stale window, so a host keeps a revoked
  link's unfurl five minutes at most; the frame itself checks the code on every load and shows the embed's own not
  found card once it is revoked.
- **Formats and methods.** `format` other than `json` is `501` (oEmbed's answer for an unsupported format); a method
  other than `GET` or `HEAD` is `405`. Every answer carries `Access-Control-Allow-Origin: *` and
  `X-Content-Type-Options: nosniff`.

Notion fetches embeds through Iframely, which lists each provider's domains; the owner asks Iframely to list the
apps' domains once this ships.

## Storage

One bucket, the media service's own (`liveworkspace-media`, `liveworkspace-media-staging`), under `previews/`. Image
ids never contain a slash, so the two never meet. The only listing is an item's own prefix, when its app purges
the item's previews (`deleteItemPreviews`).

```
previews/<app>/<itemId>/<view>-<tab>[-<appearance>].svg   view: full | public; tab: first | <tabId>;
                                                       appearance: light | dark, when the reader asked for one
previews/<app>/<itemId>/<view>-<tab>.png   the share card drawn from the SVG beside it
```

Each object carries `v` (the item version it is fresh for), `av` (the app's own content version it was drawn at)
and `e: '1'` for "nothing to draw" (a zero-byte object, so an empty item is asked of its app once per change, not on
every view). A card carries the `av` of the drawing it was made from.

## Staleness: the index's `updatedAt`

The index already learns when an item changes: each item's Durable Object pushes its summary and last save through
its outbox (`PUT /app/items/:id/summary`, at most once a minute), and `updatedAt` moves with it. The Explorer lists
carry `updatedAt` too. So:

- **Fresh** when the stored `v` is at least the item's `updatedAt`: streamed from R2, and the app is not called.
- **Stale or missing**: the app's export door draws it, the platform stores it with
  `v = max(updatedAt, the app's version)` (in `waitUntil`, after the response) and serves it.
- **A public link** (a Community post's) is always asked of its app, conditionally (`If-None-Match: "<av>"`): the
  app says whether the link may still show anything (a hidden post may not) and answers `304` when nothing changed,
  so the drawing is not redrawn. That is one Durable Object call per request on those links, as before.
- **If the app can't be reached**, a stale preview is served rather than none (not for a public link, whose app
  must say yes each time).

A preview can trail an edit by up to the outbox's minute; the Explorer's own `updatedAt` trails the same way, so a
list and its pictures always agree.

## The export door

Each app answers one door in the shared kit (`@liveworkspace/index-app`, `handleInternalItems`):

```
GET <app>/api/internal/items/:id/export?format=svg[&tab=<tabId>][&code=<public link code>][&appearance=light|dark]
GET <app>/api/internal/items/:id/export?format=file
Authorization: Bearer <INDEX_KEY, MEDIA_KEY or DRIVE_KEY>
If-None-Match: "<version>"            optional
```

| Format | What                                                                                      | Content-Type                     |
| ------ | ----------------------------------------------------------------------------------------- | -------------------------------- |
| `svg`  | the first tab (or `tab`) drawn: the platform's previews                                   | `image/svg+xml`                  |
| `file` | the whole-item envelope as JSON text, `exportedAt` its last save: the Drive mirror's file | the app's MIME type (`drive.md`) |

| Answer | Means                                                                                     |
| ------ | ----------------------------------------------------------------------------------------- |
| `200`  | the file, its `Content-Type`, and `ETag: "<version>"` (the content's last save, epoch ms) |
| `204`  | nothing to draw (`ETag` as above; `svg` only)                                             |
| `304`  | `If-None-Match` is the current version: unchanged, not drawn                              |
| `404`  | no such item or tab, or a link the app shows nothing through                              |

The app supplies `handlers.export(itemId, { format, tabId, code, appearance, ifVersion })`. `appearance` is the
reader's (`null` when none was asked, and for `file`); any other value is a `400`. It is answered in the item's Durable
Object, where the content is: no cache, no bucket, no card. It takes the app's `INDEX_KEY` (the index), `MEDIA_KEY`
(this service) or `DRIVE_KEY` (the Drive mirror, which also opens the import door and nothing else,
[drive.md](../005-drive/drive.md#the-apps)); a door with no handler is a `404`. `format` is `svg` (the default) or `file`, the
item's whole-item envelope (`{ kind, schemaVersion, exportedAt, <item> }`, built from the same read a copy makes, with
`exportedAt` the content's last save, so unchanged content is byte-identical and the mirror can skip it by ETag).

Each app's door draws as its old snapshot did, in the reader's appearance where its drawing depends on one
(livediagram: the tab as `tabAsSeen` draws it, [Document snapshots][old] "In the viewer's half"): the first tab (or the asked one) with its own DOM-free renderer, its
images inlined from the media service under a 3 MB budget, icons as their glyphs. livediagram's draws a Community
post's link from the redacted tab and refuses one whose post is hidden. An item's look that lives on the item
rather than on a tab is drawn too: liveknowledge draws a knowledgebase's first page in its Knowledgebase Style
(its theme's ground and accent, its fonts and article style, [page-surface.md][lk-style] "The preview follows the
style"), and a change of style moves the item's last save, so its preview goes stale as an edit's does. A web font
cannot load in a picture drawn into an `<img>`: each typeface falls back to its family's generic stack.

[lk-style]: ../../../../liveknowledge/docs/specs/030-knowledgebase/page-surface.md

## Purging

When the index purges an item, its app's purge handler tells the platform
(`DELETE /api/media/app/previews/:itemId`, the app's media key, `createMediaClient().deletePreviews`), which deletes
every object under `previews/<app>/<itemId>/`. An app can only delete its own items' previews. A preview the purge
misses is unreachable anyway: every read asks the index first, and a purged item has no row.

## Configuration

| Where          | Setting                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------- |
| media Worker   | route `liveworkspace.app/api/previews*`; `INDEX` service binding and `INDEX_URL`;                 |
|                | `APP_ORIGIN_<APP>` (where each app's `/api/internal` is); `MEDIA_KEY_<APP>` (already set)         |
| app api Worker | `MEDIA_KEY` (already set) opens the export door; nothing else (`DRIVE_KEY` is the Drive mirror's) |
| app router     | `PREVIEWS_ORIGIN` (unset is production's)                                                         |
| app web Worker | `PREVIEWS_ORIGIN` for the share page's head (unset is production's; staging sets its own)         |
| site (dev)     | `next dev` rewrites `/api/previews/*` to `MEDIA_DEV_ORIGIN` (default `http://localhost:8792`)     |

Locally it runs with media (`corepack pnpm dev:media`, port 8792, in `dev:workspace`).

## Cost and performance

- **Nothing runs while nobody looks.** No cron, no render on save, no per-person state. Storage is one SVG per viewed
  item (a few KB to a few hundred), a card per shared item (about 30 to 80 KB), and an empty marker for empty ones.
- **An Explorer page of 50 items** asks for at most 50 previews, 4 at a time, only as cards near the screen, once per
  item version (the browser keeps each a day). Every request is same-origin now: no CORS preflight, which a
  cross-origin request with `Authorization` needed per item before, and livedocuments' items have previews at all.
- **The page's preview cache** holds 200 previews (blob URLs, least recently used out), grown to every mounted card
  while more than that are on the page and shrunk back as they unmount, so a long grid never evicts and refetches its
  own pictures. It never holds more than 1,000; past that a card asks once and stays empty rather than ask again.
- **A picture arriving redraws its own cards only**, never the rest of the grid, so a grid of N cards filling in costs
  N redraws, not N for every picture.
- **A preview on the hit path** is one index read (a service binding, one D1 lookup by id) and one R2 read. The old
  path also woke the item's Durable Object to learn its last save, and minted and signed a grant.
- **A miss** is one call to the app's door: one Durable Object call, one render, as before.
- **The share card's** rasteriser loads in the media Worker only, on a card miss.

The measured numbers are in the commit that moved previews here.
