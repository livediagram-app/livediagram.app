# Image element + per-owner gallery

Users can drop an image element on the canvas, upload the bytes, and reuse anything they've previously uploaded from a per-owner gallery. Images live in liveworkspace's media service ([liveworkspace/docs/specs/006-media/media.md](../../../../liveworkspace/docs/specs/006-media/media.md)), which keeps every app's uploads, so a person's gallery follows them across the suite; this api keeps who may see what and serves the bytes. See [Document structure](../006-document/document-structure.md) for the broader element model and [API app](../015-api/api.md) for the API conventions this spec extends.

## Element model

An element kind alongside `ShapeElement` / `TextElement` / `StickyElement` / `ArrowElement` (see [Document structure](../006-document/document-structure.md)). Canonical type in `@livedocuments/document` (declared in `src/element-types.ts` with the other boxed elements, re-exported through the package):

```ts
type ImageElement = {
  id: ElementId;
  type: 'image';
  x: number;
  y: number;
  width: number;
  height: number;
  // The image's id in the media service. Null when the user has
  // dropped a placeholder but not yet picked an image (the canvas
  // renders the empty-state thumbnail in that case). Once set, the
  // element renders `/api/images/<imageId>` via `<img>`.
  imageId: string | null;
  // Captured from the upload's natural dimensions so the renderer
  // can preserve aspect ratio when the user resizes via a corner
  // handle. Not load-bearing for layout (the element's own
  // width/height drive the box); just kept around for the "reset
  // to natural size" affordance and for the aspect-lock default.
  naturalWidth?: number;
  naturalHeight?: number;
  // Optional alt text: the picture's description, its accessible name and its
  // exports' description (see "Alt text" below).
  alt?: string;
  // The part of the picture kept, the box's shape and whether it draws in grey
  // (picture-crop-and-mask.md).
  crop?: ImageCrop;
  mask?: ImageMask;
  greyscale?: true;
  // Creator + licence credit of a picture picked from Image search
  // (image-search.md); absent for uploads.
  credit?: ImageCredit;
  // Inherited from the boxed-element shared fields:
  locked?: boolean;
  opacity?: number;
  link?: ElementLink;
};
```

`ImageElement` is treated as a boxed element by `isBoxed()`, so move / resize / lock / link / format-painter all work without per-kind branches. `supportsColours()` returns false: images don't carry fill / stroke / text colour fields.

Resizing aspect-locks by default (the image's `naturalWidth:naturalHeight` ratio) so the user doesn't accidentally squash the picture. Shift does not break the lock: it only constrains a resize whose lock is off, matching the existing aspect-lock toggle convention. To stretch an image freely, turn its aspect lock off.

## Storage

- **The media service** holds the bytes, one row per image, the dedupe (per person and bytes, across every app), the per-person caps and the EXIF stripping ([media.md](../../../../liveworkspace/docs/specs/006-media/media.md) "Uploads"). The api calls it with `MEDIA_KEY` (`apps/api/src/media.ts`); a guest's id never leaves this api, which names a guest to the service by a hash of it.
- **Each document's own Durable Object** keeps what it needs to serve its images, in its own SQLite (`apps/api/src/document-room/document-schema.ts`): `image_refs` (which images each tab places, the [reference index](#reference-index)), `image_owners` (each placed image's owner as the media service names them, asked once and kept, `''` for an id it doesn't know) and `image_grants` (the [placement grants](#placement-grants)). The api has no database of its own.
- **No bucket of livedocuments' own**: a document's previews (its thumbnail, live image and share card) are liveworkspace's ([Previews](../../../../liveworkspace/docs/specs/006-media/previews.md)), drawn on request through the export door.

## Accepted formats and limits

### Format whitelist

| MIME                                     | Verdict | Why                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `image/png`                              | ✓       | Canonical for screenshots + UI mocks + anything needing transparency. Universal browser support in `<img>`.                                                                                                                                                                                                                                                                                          |
| `image/jpeg`                             | ✓       | Phone photos + any user export from another tool. Universal browser support in `<img>`. EXIF / JFIF / ICC / comment markers are stripped by the media service before it stores the bytes (see [Storage](#storage)) so GPS + camera-serial metadata never leaks to share-link visitors.                                                                                                               |
| `image/webp`                             | ✓       | Modern format the user might paste straight from a screenshot tool; ~30 % smaller than PNG / JPEG at the same quality. Supported in every browser livedocuments targets (Chrome 32+, Firefox 65+, Safari 14+).                                                                                                                                                                                       |
| `image/gif`                              | ✓       | Animated screen recordings + diagrams referencing existing memes / annotations. Renders fine via `<img>`; animation plays automatically. No special handling.                                                                                                                                                                                                                                        |
| `image/svg+xml`                          | ✗       | SVG is XML and can carry inline `<script>`, `foreignObject`, external `<image href>`, and `xlink:href` payloads that bypass `<img>`'s sandbox or fire side-effect network requests. Serving user-uploaded SVG would be an XSS / SSRF surface unless every upload were sanitised server-side, which is out of scope. Rejected with a "convert to PNG and re-upload" hint in the picker error message. |
| `image/avif`                             | ✗       | Best modern compression but Safari support landed only late 2022; a non-trivial subset of share-link visitors still on older Safari would see broken images. Revisit when the support baseline shifts.                                                                                                                                                                                               |
| `image/heic` / `image/heif`              | ✗       | iPhone photo default. No native `<img>` support outside Safari. Rejected with a "save as JPEG and re-upload" hint.                                                                                                                                                                                                                                                                                   |
| `image/bmp` / `image/tiff` / `image/ico` | ✗       | Not canvas-grade; uncompressed BMP can be 50 MB for a screen-sized image. Rejected.                                                                                                                                                                                                                                                                                                                  |

Server-side enforcement: the upload endpoint checks `Content-Type` against the whitelist + sniffs the first ~16 bytes against the expected magic numbers, so a malicious client can't slip an SVG through by lying about its `Content-Type`. Rejected requests return 415 with `{ error: 'unsupported_type', acceptedTypes: [...] }` so the client can rebuild its picker error copy without hardcoding the list.

### Size cap

- **Per-file cap: 10 MB.** Sits comfortably above typical phone JPEGs (2–4 MB) and 4K screenshots (~3–6 MB as PNG), while staying well below the Workers request-body limit (100 MB). Going higher hurts the picker UX (long uploads on slow networks) without serving real diagram content; canvas images render at thumbnail or modest sizes, so an 8K original is wasted bytes.
- **Per-person cap: 1 GB, across every app, however many images** (never a count of uploads, owner 2026-12-06), kept by the media service. When it is reached the upload answers 403 with `{ error: "gallery_full", reason: "bytes", limit, current }`, passed on as the service sent it, so the client can render an accurate message.
- Enforcement order on POST: this api checks the declared type and `Content-Length` against the per-file cap first, so a refused file never leaves the worker; the service then answers an early `X-Image-Sha256` dedupe without the body (sent only for the owner's own editor or a guest: a [workbench session](../013-workspace/workbench-embeds.md) or an API token uploads the body, which still dedupes on its real hash, because the shortcut would otherwise hand them the matching gallery row for nothing more than a hash), checks the caps, sniffs the bytes and stores them. The caps ride inside the row's insert, so uploads racing each other (the [Import image pipeline](../020-import-export/import-image-pipeline.md) sends three at once) cannot together pass one; a refused insert answers the same 403, or 409 `{ error: "upload_conflict" }` when the gallery has room again by then, and the client may retry.

## API endpoints

Extends the routes in [API app](../015-api/api.md). All JSON except where noted.

| Method | Path                 | Auth              | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------ | -------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/api/images`        | owner             | List the owner's gallery, newest first: every image they uploaded in any liveworkspace app, from the media service. Returns `{ images: ImageSummary[] }` where `ImageSummary = { id, contentType, byteSize, width, height, originalName?, createdAt }`. A document of theirs placing one uploaded in another app serves it, since the service names them its owner. Drives the "Pick from gallery" tab of the upload modal.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| POST   | `/api/images`        | owner             | Body: raw bytes. Headers: `Content-Type: <accepted>`, `Content-Length`, `X-Image-Sha256: <hex>`, `X-Image-Width: <px>`, `X-Image-Height: <px>`, optional `X-Image-Original-Name`. Client computes the sha + reads dimensions before posting. This api checks the declared type and length, then hands the upload to the media service, which answers an existing image of the same owner and bytes (from any app) without storing it again. Returns `{ image: ImageSummary, deduped: boolean }`, or the service's refusal as it sent it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| GET    | `/api/images/:id`    | owner / share     | Returns the image bytes. Authorisation checks, in order: (1) the image's owner (asked of the media service once per isolate and remembered) matches the caller's resolved owner; (2) the query param `?d=<documentId>` is present, the caller has read access to document `d` (owner or a valid X-Share-Code for it), AND one of document `d`'s tabs references image `id` (a tab-scoped visitor's tab only, [Tab-scoped share links](../013-workspace/tab-scoped-share-links.md)), AND document `d` may serve it: the image's owner owns `d`, the image's owner may place it there right now, or `d` holds a [placement grant](#placement-grants) for it. Both are the document's own to answer, in one call to its Durable Object (`servesImage`), from its [reference index](#reference-index) without reading a tab body, so an image placed a moment ago serves at once. Otherwise 404 (no existence leak). Only then are the bytes fetched from the media service and sent on, with `X-Content-Type-Options: nosniff` and `Cache-Control: private, max-age=31536000, immutable` so each authorised viewer caches their own copy on disk without leaking through a shared CDN. An image's bytes never change under its id, so the cache can't go stale. Bytes are never served unauthenticated; an attacker can't guess UUIDs out of the gallery. |
| DELETE | `/api/images/:id`    | owner             | Deletes the image from the owner's gallery in every app: the media service removes its row, then its bytes, and answers 403 when the caller is not its owner. This api forgets the owner it remembered. Returns 200 even if the image is still referenced by an `ImageElement` in some tab, here or in another app (the renderer's broken-image fallback covers that case). Documented as "deletes from gallery; existing references break."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| GET    | `/api/images/usage`  | owner             | Inverse index of which of the owner's items, in every app, reference each owned image. Returns `{ usage: Record<imageId, { id, name, app, trashed? }[]>, unchecked: imageId[], unknown? }`. The media service answers which documents, in which apps, place each of the owner's images (each document's set, pushed from its [reference index](#reference-index)); the api keeps the items the index answers as the owner's (one in the Trash still counts, marked `trashed`), named as the index has them, every one looked up in batches of 200, no tab body read, each document listed once per image. Images with no references are omitted from the map; a missing key is "unused" only when the image is not in `unchecked` (its items could not be checked: past 5,000, or a failed lookup) and `unknown` is not set (the service or the index unreachable). The gallery lists every app's images, so an image placed only in another app's items is used there ([Usage](../../../../liveworkspace/docs/specs/006-media/media.md#usage)). Drives the Explorer Image Gallery's "Used in N documents" badge ("N items" once another app's is among them) ([Folders](../013-workspace/folders.md)). Answers 503 when this deployment has no media service, so the explorer page renders an empty gallery instead of erroring.                      |
| GET    | `/api/images/unused` | owner (signed in) | `?d=<document>&ids=a,b` (at most 50): which of the caller's own pictures nothing but document `d` places, in any app, no Library item holds, no unconfirmed reference names and no kept snapshot or version of `d` names: `{ unused: imageId[] }`, from the media service in one read ([Deleting an unused picture](#deleting-an-unused-picture)). A guest, an API token and a document-scope workbench session are refused; 400 for a malformed list; 503 without the media service.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

`ImageSummary` lives in `packages/api-schema/src/index.ts` so the client and server can't drift on the shape.

## Frontend wiring

### Palette

The **Image** entry (`tools:image`) in the Palette's **Media** section (see [Canvas and palette](../008-canvas/canvas-and-palette.md)). Like the other draw-capable tools, picking it arms the draw-to-size gesture: a tap drops a default-size `ImageElement` (`imageId: null`) and a drag sizes it. The new image lands selected as its empty placeholder; no picker opens on its own. Its **Select Image** button, or a double-click, opens the picker when the person is ready (below).

### Placeholder rendering

When `imageId === null`, `<ImageElementView>` (`apps/editor/components/canvas/ImageElementView.tsx`) renders the app's [empty state](../004-interface-design/empty-states.md) on the canvas (`ImageEmptyFace`): a dashed-border box holding the image glyph in a badge with two soft rings, the heading **No image yet**, the line **Upload one, or pick from your gallery.** and a **Select Image** button. The button opens the image picker modal (below), as a double-click anywhere on the box does; a single click on the box selects it, so it can still be moved and resized, while a press on the button never starts a drag or a selection. A hover lifts the badge and tints the outline (held still under reduced motion).

- **Share roles.** An Editor (the document owner, an edit-role visitor) gets the button, the double-click and the hover tint. A Participant or a Viewer, who cannot change the element, sees the badge and **No image yet** only, with no button, no line and no hover tint.
- **Trimmed to the box.** The face is drawn at its regular empty-state size (a 40 px badge, a 13 px heading, a 12 px line, a 28 px button) and grows with the box up to three times that, filling no more than about three fifths of it so the box still reads as a frame. A box too small for the whole face drops the line, then the heading; one too small for the button shows the badge alone, and for an Editor the badge is then the button (named **Select Image**). A round box (`borderRadius: 'full'`, an avatar) fits its face inside the circle's inscribed square (`imageEmptyLayout`).

- **Inked for its paper, never the chrome.** The placeholder, the broken-image state (**Image unavailable**, rose) and the loading skeleton take the surface of the paper the element sits on: its page's where the page has a fill of its own ([Pages](../007-editor/pages-mode.md) "A dark page has light ink"), else the canvas's (`useElementSurface`). The app's light or dark appearance plays no part, so a cream or pastel-gradient page in dark chrome keeps a light box with dark ink, and a Midnight page in light chrome a dark box with light ink.
- **Dressed in the tab's theme.** On a tab whose theme has colours of its own (an element stroke, or a palette for a multi-colour theme), the empty placeholder looks like part of it: the body is the theme's element fill where that fill's lightness matches the paper, else the theme's accent (its element stroke, else its first palette colour) washed toward the paper (a pale tint on light paper, a deep shade on dark); the dashed outline, the badge and the button are the accent; the heading is the theme's element text (else the accent) and the line a softer shade of it; a hover deepens the outline toward the accent. The Default theme, and any theme without colours, leaves elements uncoloured and so keeps the neutral slate placeholder, its badge, button and hover outline in the app's own brand colour (`BRAND_RAMP`). The broken state stays rose: it is a warning, not content.
- **Opaque body, AA ink, whatever the theme.** Each state's body is opaque, so the ink's contrast is against the body alone and holds over any page fill, gradient or pattern. Where a theme colour falls short, it is pushed toward contrast keeping its hue, as the page re-inking does (`legibleOn`): lightened on a dark body, darkened on a light one, until the heading, the line and the hover outline reach 4.5:1 and the dashed outline and the accent 3:1; the button's label and the badge's glyph are white, the app's near-black or black, whichever reads best on the accent (always at least 4.5:1). The neutral tones are fixed values per surface (`IMAGE_PLACEHOLDER_TONE`, `IMAGE_BROKEN_TONE`, `IMAGE_SKELETON_BODY`), the themed ones derived by `imagePlaceholderTone` (both in `apps/editor/components/canvas/image-placeholder-look.ts`), never Tailwind theme tokens, which the chrome's `.dark` class redefines.
- **Only where the picker opens.** The Select Image button (and the badge as a button) shows only for someone who can pick a picture right now: an Editor, outside an embed. Everyone else, a Participant (who never places or swaps a picture), a Viewer, sees the same face with no button, never one that does nothing.
- **Locked images.** A lock holds an image's place, not its picture: an image locked on its own or on a locked tab keeps its Select Image button, its double-click and its menu's Change Image and Remove Image, and the pick lands, while the lock still stops it moving, resizing or being deleted (a locked tab keeps every other edit shut). A picture swap is the one edit a locked tab takes (`pictureBlocked`, the session's guard without the tab's lock, and `commit(…, { picture: true })`). An image on a locked layer stays inert like the rest of that layer ([Layers](../006-document/layers.md)).
- **In the tab's font.** The face's words are set in the element's font, else the tab's theme font, as its page's text is (the app's sans where neither is set).
- **The broken state is sized to the box.** It shows whenever the picture cannot be drawn: its bytes could not be fetched, or they arrived and will not decode (a truncated `data:` URL, a corrupt upload), never the browser's own broken-image glyph. Its label is a tenth of the box's shorter side, between 10 and 40 canvas px, and the icon twice the label (at least 16 px, at most 40% of the shorter side) (`imagePlaceholderMetrics`). A box too small to hold the label under the icon shows the icon alone and carries the label as its accessible name.
- **Telemetry.** Pressing Select Image tracks `Element / Used / ImagePlaceholder`.

### The white under a picture

A picture is drawn on white in every theme, so a transparent PNG and the bands a `contain` picture leaves keep the
white they were made on. Where the picture reaches the box's edge, the white stops 2 canvas px short of it (and of its
rounded corners), so at that edge only the picture meets what lies behind it; where the picture leaves a band, the
white runs to the edge, so a band's corner meets the picture's corner and the picture never pokes out past it (and meets the picture square, even in a rounded box)
(`imageBackingStyle`, `packages/element-model/src/image-backing.ts`, shared by every product). Were the white to reach
an edge the picture also reaches, a zoom that puts the edge between screen pixels (66%, say) would blend the picture's
edge pixels over part-white ones, and a picture that fills its box on a dark background (a logo on its own background)
would wear a faint light frame. The white stays at least one device pixel in from the edge at every zoom: 2 px does
that at 50% zoom and above on any screen, and further out the canvas widens it to the next power of two that does (4 px
below 50% on a 1x screen, 8 px below 25%, and so on; `imageBackingInsetPx`). The canvas's zoomed layer marks its step, and
a stylesheet rule hands it to the pictures under it alone, so no picture re-renders as the zoom changes and at those
few steps the pictures restyle and nothing else does (a variable on the layer restyled every node of the board); a frame
outside a canvas keeps 2 px. The rim it leaves under a transparent edge shows what lies behind, one or two screen
pixels at most, too thin to read as a gap. A picture
whose size is not stored learns it when it loads; until then its white is inset all round. The frame's clip (the corner
radius, or a mask's shape) still bounds the white, and a crop's part counts as the picture. Exports draw at whole
pixels and keep their full-size white backing.

### Shown at the size they are seen

A picture is kept whole in the gallery, and exports draw the original, but the editor shows a copy
no larger than a screen can use (`../packages/workbench/src/lib/image-display.ts`): at most 2048 px on its longest
side on a phone or tablet (a coarse pointer), 4096 px elsewhere, and 512 px in a gallery tile.
A camera photo or a retina screenshot decodes to 25 to 100 MB of pixels whatever size it is drawn
at, and a phone closes a tab that holds too many, so a slide deck of a dozen screenshots on an
iPhone was closed while moving between its pages.

- **Made once, one at a time.** The copy is made when the picture is first shown, in the browser
  (decoded off the main thread, drawn smaller, saved as JPEG for a JPEG and PNG otherwise, so a
  transparent picture stays transparent), one picture after another so two large decodes never
  overlap. A picture that already fits, a GIF (whose frames a still copy would lose) and a browser
  without `createImageBitmap` show the original.
- **Shared by every view.** The most recently shown copies are kept by picture and size, up to a byte budget (32 MB on a phone or tablet, 96 MB elsewhere; the least recently shown goes first), and every view of the
  same copy (an element used twice, a page background and an element) shows it through one URL,
  given back when its last view goes, so the browser decodes it once.
- **Never seen by others.** The copy lives in this browser's memory only; nothing about it is
  uploaded or stored.

### Image picker modal

`apps/editor/components/panels/ImagePicker.tsx`, lazy-loaded via `next/dynamic` (matches the other on-demand modals like `ExportTabDialog` and `ShareDialog`). Three-tab modal:

- **Upload tab.** Drag-and-drop zone + file-input fallback. On drop:
  1. Client checks the file's content type + size against the accepted list / cap. A file with no type or a generic one (a Finder copy pastes as `application/octet-stream`) is labelled by its first 16 bytes, with the same magic numbers the server sniffs, so a real PNG, JPEG, GIF or WebP goes through and anything else is refused.
  2. Client reads the file into an `ArrayBuffer`, computes the SHA-256 via `crypto.subtle.digest`, decodes width/height via a transient `<img>` + `URL.createObjectURL`.
  3. POSTs to `/api/images` with the sha + dimensions in headers. If `deduped: true`, the modal flashes "Already in your gallery" and selects the existing image.
  4. The element's `imageId` is set to the returned id; the modal closes.
- **Gallery tab.** Renders `apiListImages()` as a 4-column grid of thumbnails (re-uses `/api/images/:id` with native `<img>` lazy loading). Hovering a tile surfaces a small "Use" button + a trash icon for delete. Clicking a tile sets the element's `imageId` and closes.
- **Search tab.** Searches openly licensed pictures on Openverse and stores the picked one in the gallery, with a creator credit on the element. See [Image search](image-search.md).

The modal also surfaces the soft-cap usage as a tiny bar at the bottom ("3.2 MB / 1 GB used") so users see the cap before they hit it.

When the picker is opened for an element that already has an attached image, a **Remove Image** action sits in the modal footer. It clears the element's `imageId` (returning the canvas back to the placeholder state) and drops `naturalWidth` / `naturalHeight` so a later "Reset to natural size" doesn't snap to stale dimensions. The gallery copy is untouched; users can re-attach the same image (or a different one) without re-uploading.

### Imported images

Images an import brings in are
resized in the browser and stored through the same `POST /api/images`, under the same caps, by the
[Import image pipeline](../020-import-export/import-image-pipeline.md). Hitting the per-owner cap
there leaves placeholders and a count, never a failed import.

### Resize behaviour

`naturalWidth` / `naturalHeight` are captured on load and kept on the element; no menu entry resizes to them. Aspect lock defaults to true on first paint (the user can unlock it with the Shape section's aspect-lock toggle, which works on an image the same way it works on shapes).

### Alt text

An image's **alt text** (`alt`) is the words that describe its picture to someone who cannot see it. Without it a
screen reader hears only "Image".

- **Where it is set.** An Editor sets it in the element menu's **Image** section, under Change Image and Remove
  Image, in a field labelled **Alt Text** with the hint "Describes the picture for screen readers and exports." and
  a count of what is used ("12 / 250"). The field shows only once the image has a picture: a placeholder has nothing
  to describe. On a phone the element menu is a bottom sheet and the field is the same.
- **Typing it.** The field keeps a draft while you type and writes it when you leave the field (Tab, a click
  elsewhere, closing the menu) or press Enter. Escape puts the stored words back and leaves the field, and the menu
  stays open; a second Escape closes it. Nothing is written when the words did not change, and "Saved" shows
  briefly beside the count after a write that changed them.
- **Its first words.** Attaching a picture sets `alt` to its file name when the element has none (D41), so an
  Editor starts from something to correct rather than an empty field.
- **Roles.** An **Editor** sets it in the element menu. A **Participant** may change an image's alt text, as it may
  change any element's words ([Share roles](../013-workspace/share-roles.md) "What a Participant changes"; `alt` is in
  `PARTICIPANT_TEXT_FIELDS`): its element menu shows the same **Alt Text** field under its rows, unless the image is
  locked or someone else holds it. A **Viewer** only reads it: its element menu shows the alt text as words under an
  **Alt Text** heading, or "Not described yet", and offers no field. The server keeps the rule: a Viewer's change is
  refused, and a Participant's lands on `alt` and the other text fields only.
- **Clean words.** The stored text is one line of at most `IMAGE_ALT_MAX` (250) characters, cut between whole
  characters: bidi embeddings, overrides and isolates are removed, every run of white space (a pasted line break
  included) is one space, and spaces and invisible characters at either end are trimmed (`cleanImageAlt`, on
  `@liveworkspace/api-kit/typed-text`'s helpers). The editor cleans what it writes, and every element that reaches the
  server (an Editor's op, a Participant's op, a save, an agent's change, an import) is cleaned by the same function, in
  the stored-element migrations and the Participant merge, so a longer or dirtier `alt` from any path is stored clean.
- **Empty means none.** Words that clean to nothing remove `alt`. The image then goes by the name it had before alt
  text existed: `Image`, or `Image "<label>"` when it has a label.
- **The canvas.** The image's accessible name is its alt text: the element's wrapper (`role="img"`, or a named
  `group` when it shows indicator buttons) carries it as `aria-label`, and the `<img>` inside carries it as `alt`.
- **Exports.** Every export with a place for a description uses the alt text:
  - **SVG**: a `<title>` inside the picture's `<image>`, read by screen readers and shown as a tooltip.
  - **PowerPoint**: the picture's `descr` (PowerPoint's Alt Text pane).
  - **Word**: a drawn zone's `descr` on its `wp:docPr`, the alt texts of the pictures in the zone joined with "; ".
  - **PDF**: the picture is a tagged Figure whose alt text is its `/Alt`, read by a screen reader where the picture
    stands ([Vector PDF](../../../../liveworkspace/docs/specs/013-export/vector-pdf.md) "Tags"). A picture with no alt
    text is decoration a screen reader skips.
  - **PNG and GIF** are pictures of the page and carry no per-element description, so the alt text is not in them.
    There is no HTML export.
- **Undo and sync.** Each write is one undoable step, and undo puts the previous words back (or none). It travels as
  any other field change of the element, so a second client sees it as soon as the room relays it, and its canvas
  name follows.
- **Find and replace** does not search alt text ([Find and replace](../007-editor/find-and-replace.md)).

### Visual export (PNG / SVG / PDF)

The visual tab exporters embed the bitmap so an image / avatar element looks the same in a downloaded file as on the canvas, rather than a dashed placeholder. Because the bytes live behind the authenticated `GET /api/images/<id>` endpoint (a native `<img src>` can't send the owner / share headers), the export **prefetches** each referenced image as a base64 `data:` URL via `apiFetchImageDataUrl` (`apps/editor/lib/export-tab-images.ts` → `loadTabImages`), then threads a `imageId → bytes` map into the renderers:

- **SVG** inlines an `<image>` with the data URL (so the downloaded `.svg` stays self-contained), a per-element `clipPath` for the corner radius (a `full`-radius avatar clamps to a circle), and `preserveAspectRatio` mapping `objectFit` (`cover` → `slice`, `contain` → `meet`), over a white backing rect that matches the on-screen white background.
- **PNG / PDF** `ctx.drawImage` the decoded bitmap into the same rounded, clipped box (data URLs are same-origin, so the canvas isn't tainted and the PDF's `getImageData` read still works).

The decision is centralized in `describeBoxedExport` (`packages/document/src/svg-render-describe.ts`, re-exported through `svg-render.ts`), which carries `href` / `objectFit` / `radius` on the image `ExportShape` and takes an optional `resolveImageHref` resolver. A missing / failed image (or any caller that supplies no resolver) keeps the placeholder, so the snapshot degrades gracefully per-image.

### Preview / live image (server-rendered SVG)

The same `renderElementsToSvg` draws the document for liveworkspace's previews (the Explorer **preview** thumbnail, the public **live image** and the share card) through the export door (`drawDocument`, `apps/api/src/thumbnail.ts`), in the document's Durable Object where the content is ([Document previews](../006-document/document-snapshots.md), [Live image share link](../013-workspace/live-image-share.md)). That path embeds images too: it runs server-side (no DOM, no fetch-with-auth), so instead of the browser's `apiFetchImageDataUrl` it reads each referenced id that the document [may serve](#placement-grants) from the media service, the same store the byte endpoint reads (an id it may not serve keeps the placeholder), base64-encodes the bytes with their stored content type, and passes the `resolveImageHref` resolver to the renderer. A per-drawing **embed budget** (`IMAGE_EMBED_BUDGET_BYTES`, 3 MB raw) bounds how much bitmap is inlined so a photo-heavy document can't produce a multi-megabyte preview; images past the budget (or unknown to the media service) keep the placeholder. The drawing is versioned by `saved_at`, so swapping an element's image (an edit, which bumps `saved_at`) redraws with the new bytes.

## Degradation without the media service

Images need liveworkspace's media service. To keep [Open source + distribution](../002-project-scope/open-source-and-business-model.md)'s no-required-SaaS rule intact:

- `apps/api/src/types.ts`: `Env.MEDIA_KEY` is optional. When unset, every `/api/images*` endpoint returns 503 with `{ error: 'images_unavailable' }`, as it does when the service refuses this api's key or is down.
- `apps/editor/components/panels/ImagePicker.tsx`: a 503 response surfaces as a friendly "Image uploads aren't enabled on this deployment" notice instead of a generic error.
- The Image palette entry hides entirely when a probe `GET /api/images` returns 503, so a deployment without the media service shows no dead-end button.
- Every call to the service goes through `apps/api/src/media.ts`, so another store could be slotted in from there without changing the client.

## Reference index

Which images a tab places lives in its `tabs.data` body, and that stays the source of truth. `image_refs` is a projection of it that SQL can query without reading a single tab body, so the media service's references, the usage map and share-visitor image reads scale with the number of references, not with the bytes of every tab.

It lives in the document's own SQLite, beside the tabs ([API app, Storage](../015-api/api.md#storage)):

```sql
-- apps/api/src/document-room/document-schema.ts
CREATE TABLE image_refs (
  tab_id   TEXT NOT NULL REFERENCES tabs (id) ON DELETE CASCADE,
  image_id TEXT NOT NULL,
  PRIMARY KEY (tab_id, image_id)
) WITHOUT ROWID;
```

The media service holds each document's whole set, pushed by the document (below).

- **What is a reference.** An element in the tab's top-level `elements` array with `type: 'image'` whose `imageId` is a gallery id: a string of 1 to 128 characters that is not a `data:` URI. So is a page's picture: a page in the tab's top-level `pages` array whose `background.fill` has `kind: 'image'` and a gallery `imageId` ([Pages](../007-editor/pages-mode.md) "Image backgrounds"). A placeholder (`imageId: null`) references nothing, and neither does a data URI (an [Offline Mode](../006-document/offline-mode.md) document embeds its bytes that way; it names no gallery row). Undo history and offline copies are not references.
- **Keyed by tab, in the tab's document.** A document keeps its own copy of each of its tabs (a tab shared with other documents is a copy in each), so its references go with that copy: the foreign key to `tabs` drops them with the tab. Nothing ties `image_id` to a gallery row: a reference may name another owner's image, one this document has not asked about yet, or one deleted from its gallery.
- **Maintained in the body's own transaction.** Every write of `tabs.data` carries its index statements in the same batch, one transaction in the document's object, so the index can't drift from the body:
  - **Replace** (`upsertTab`: the autosave, which the realtime room and the MCP server reach through the tab PUT, and the comment / action routes; `seedTabs`: create, JSON import and Offline Mode's Sync Document): delete the tab's references not in the new set, then insert the new set, ignoring ones already there. A save that changes no image writes no index row.
  - **Copy** (`importDocumentCopy`, Copy to my files): the copy's references come from the copied body.
  - **Compare-and-swap** (`swapTabData`, a Participant's write): add only. The swap can lose to a concurrent save, and a delete would then remove references the winner wrote.
  - **Tab removal** (`deleteTabRow`) and **document removal** (the document's object deletes everything it stores): the references go with the tabs.
  - Any new writer of `tabs.data` maintains `image_refs` the same way. A census test fails when SQL writing `tabs` appears outside the known writers.
- **Pushed to the media service.** A change to `image_refs`, or a tab added to or removed from the document, keys the document's outbox in the same transaction; the object's alarm drains it on idle and at most once a minute, writing the [placement grants](#placement-grants) the set earns and sending the media service the document's whole set (`pushImageRefs`, `document-room/document-outbox.ts`). A drain that fails keeps its key and tries again after a wait that starts at a minute and doubles, at most an hour, parking it after 12 failures until the images change again ([one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md#when-a-push-fails)).
- **Trash.** A document in the Trash keeps its content, so its references stay live until the purge removes the document. The index needs nothing more for it.

## Placement grants

A reference alone does not let a document serve an image. Image ids are random, but anyone who can read a document sees the ids it places, and once they lose that access the id must not keep working because they wrote it into a document of their own. So a document serves an image only when **the image's owner owns the document**, or the document holds a **placement grant** for it.

```sql
-- apps/api/src/document-room/document-schema.ts, in the document's own SQLite
CREATE TABLE image_owners (
  image_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL
) WITHOUT ROWID;
CREATE TABLE image_grants (
  image_id   TEXT    PRIMARY KEY,
  created_at INTEGER NOT NULL
) WITHOUT ROWID;
```

The rules are `@liveworkspace/index-app`'s placement grants ([packages/index-app/src/image-grants.ts](../../../../packages/index-app/src/image-grants.ts)); livedocuments supplies how to ask the media service who owns an image, how the service names a person, and a team's joined people (`apps/api/src/db/image-grants.ts`).

- **Served while the image's owner may place it, and granted on the push.** A document serves an image whose owner is at that moment entitled to place it there, so a placement serves at once. The document's push (see [Reference index](#reference-index)) writes a grant for each image of its set whose owner is so entitled at that moment, so the placement keeps serving once the entitlement ends. Entitled means a joined member of the document's team, or someone who has written to the document since its last push (an edit key in its outbox: the index let them edit it). An image the document's owner owns needs no grant.
- **A team's pictures.** A picture in a team's gallery (`team:<teamId>`, [media.md](../../../../liveworkspace/docs/specs/006-media/media.md#team-galleries): the picture uploaded into a team's document) is served by every document of that team, as an owner's picture is by their own documents. Anywhere else it follows the rules above, with the team as its owner: it is entitled while an editor since the last push is a joined member of the team (and granted on the push), and a member's claim grants it. A member reads a team picture's bytes directly, as an owner reads their own. Uploads from a team's document go to the team's gallery; the picker shows the team's pictures first, then the person's own.
- **Kept when the tie ends.** A grant outlives the membership or link that earned it, so a teammate who leaves, or a collaborator whose link is revoked, does not break the pictures they added for everyone else.
- **Carried by a copy.** A copy (the index's copy door, `exportCopy` then `importCopy`: Copy to my files, a tab-scoped copy) grants the new document every image of the copied tabs that the source document may serve. A copy cannot launder an image its source could not serve.
- **Carried by a shared tab.** A body sent to the other documents holding a shared tab ([Tab ↔ document many-to-many](../006-document/tab-document-many-to-many.md)) carries the images it places that the sending document may serve, and each holder taking it in is granted those it places. An id pasted into a shared tab reaches no image its sender could not serve.
- **Not earned by pasting an id.** Placing another owner's image in a document that owner has no tie to (a pasted element, an imported file) writes no grant, so that document serves the placeholder. To reuse someone else's picture, copy their document or upload the picture.
- **Whose image it is** comes from the document's `image_owners` ([Storage](#storage)), as the media service names owners (a guest by a one-way hash of their id). An image the document has not asked about yet is looked up in the media service once and kept. A guest who becomes an account has their images moved to the account at the media service (the index's merge door, `personMerged`, `mergeOwner`).
- **Readers.** The byte endpoint (`GET /api/images/:id?d=`, `documentMayServeImage`) and the server-rendered snapshots (preview, live image, tab render; `servableImageIds`) apply the rule; both answer it in the document's own SQLite. A read through a Community post's link also asks the document whether the post still opens it, and one hidden or off the Community serves nothing. The image's owner always reads their own image directly.
- **Removal.** A purged document's object deletes everything it stores, its grants and owners with it, and the media service is told it places nothing (`forgetImageRefs`). A document in the Trash keeps them.
- **Refusals log** `[images] not servable by document` with the document and image ids, never an owner id.

## Retention (unused-image cleanup)

Images are swept by the media service ([media.md](../../../../liveworkspace/docs/specs/006-media/media.md) "Retention"): once a day it deletes those older than 30 days that no document in any app places, once every app has told it which images its documents place. This api keeps no image bytes of its own to sweep, and tells the service from the reference index:

- **Sent with the change.** Each document sends the media service its whole set from its own outbox, within about a minute of a change, as `complete` (each document reports every change of its set as it happens, so the app's report is always whole). A save that changes no image sends nothing, and a purged document sends an empty set.
- **Versions count.** The set is the pictures the tabs place and those the document's kept versions hold ([Version history](../006-document/version-history.md#pictures-a-version-holds)), the tabs' first, so restoring a version never meets a swept picture. A version that goes holding a picture keys the same push, so the sweep can have it once nothing else holds it.
- **Snapshots count.** The set holds the pictures the document's kept snapshots name too ([Snapshots](../../../../liveworkspace/docs/specs/014-snapshots/snapshots.md) "Pictures a snapshot holds"), after its own, so a revert never meets a swept picture. A snapshot that goes naming a picture keys the same push, so the sweep can have it once nothing else holds it.
- **One request's worth per document.** A document placing more than 1,000 images is sent with its first 1,000 and logs `[media] a document places more images than one sync carries`; the gallery cap of 100 makes that unreachable for one owner.
- **Without the service** nothing is sent: there is nobody to tell, and no image to serve.
- **Observability.** A failed send throws `media refs sync failed` with the service's answer, and the document's outbox keeps its key for the alarm's next try.
- **Tested against the real service.** The sends and the account calls run against the media service's own Worker over an in-memory database and bucket (`apps/api/src/test-media-service.ts`), and the index, its writers and the push against the document's real schema in SQLite (`test-sqlite-d1.ts`).

## Realtime

Image uploads / deletes don't go through the realtime room. The element's `imageId` change is just another field mutation, carried by the existing `update-element` op + the per-tab autosave (see [API app](../015-api/api.md) realtime model). Other participants pull the bytes lazily on next render. There is no "upload progress" broadcast.

## Deleting an unused picture

Deleting an image element leaves its picture in the gallery, as it always has. When nothing else uses that picture,
the editor offers to delete it from storage too, so a picture placed once and then deleted doesn't sit in the gallery
for good (the owner, 2026-11-20). The rule is the platform's
([media.md](../../../../liveworkspace/docs/specs/006-media/media.md) "Unused after a delete"); the prompt and its
decision are `@liveworkspace/workbench`'s `useUnusedImagePrompt`, the same in every editor.

- **Only a delete.** Delete or Backspace, the element or context menu's Delete, the selection toolbar's, a
  multi-selection's delete. Cut, a move to another tab, Select Image, Remove Image, the Eraser, and undo or redo never
  offer it.
- **Only the picture's owner.** Signed in, in a document saved to their account, with the whole document open to them as
  its owner or an Editor ([Share roles](../013-workspace/share-roles.md)). A Participant, a Viewer, a guest, a
  tab-scoped share link's visitor, an embed, a workbench session and an Offline document (its pictures are embedded, not in
  the gallery) never see it: their deletes ask nothing. The api answers only the caller's own pictures, so an
  Editor deleting a picture someone else uploaded is never asked either.
- **Used anywhere else** is any of: another element in this document still placing it, on any tab (tabs not opened
  here yet are loaded first, and a tab that fails to load means no offer); a reference from any other item in any app,
  one in the Trash included; a Library item holding it; an unconfirmed reference (a copy whose own report hasn't
  landed). The api answers the last three in one request, `GET /api/images/unused` (below), for at most 50 pictures a
  delete. This document's own reference is left out there, since its report trails the delete by up to a minute, and
  the editor reads the document itself instead. The editor sees only the live tabs, so the api also leaves out any
  picture a kept snapshot of this document or a kept version of one of its tabs still names
  ([snapshots](../../../../liveworkspace/docs/specs/014-snapshots/snapshots.md) "Pictures a snapshot holds", [version
  history](../006-document/version-history.md) "Pictures a version holds"): deleting it would break a restore, so it
  is used. When the request fails, the person is offline, or anything is unsure, there is no offer: a placed picture
  is never put at risk.
- **The offer is a toast** ([Toasts](../../../../liveworkspace/docs/specs/016-notifications/toasts.md)), after the
  delete has happened, never a blocking dialog: "This image isn't used anywhere else. Delete it from storage? It can't
  be undone." with **Keep** and **Delete from Storage** (the destructive answer). Several unused pictures in one
  delete make one toast with the count ("3 images aren't used anywhere else. Delete them from storage? It can't be
  undone."); a second delete while one is up replaces it with the newer delete's pictures. It stays up for 10 seconds
  like any toast with answers, paused while hovered or focused, and timing out, closing it or Keep keeps the
  pictures. With In-Editor Notifications off it does not pop up, and nothing is deleted.
- **Remember My Choice.** Under the message, an iOS-style switch, "Remember My Choice", off each time the toast
  appears. With it on, the answer pressed becomes the person's setting: Delete from Storage saves Always Delete, Keep
  saves Always Keep. Closing the toast or letting it time out never saves anything, switch on or not.
- **The setting**, Settings > Editor > "When I Delete an Unused Image" (`unusedImageChoice`): **Ask Every Time** (the
  default), **Always Delete** (from storage, after the checks) or **Always Keep**, a segmented control
  whose description says what each does. It is one setting in every app, a common setting kept
  in the account's `all` scope ([accounts.md](../../../../liveworkspace/docs/specs/003-accounts/accounts.md)
  "Common settings"), so a choice remembered in one app holds in the others and is changed back in any app's
  Settings. With Always Keep a delete asks nothing and sends no request. With Always Delete every check
  above still runs (only the owner, used nowhere else, every tab loaded, an answer from the api), and only then are
  the pictures deleted, followed by a brief notice, "The image wasn't used anywhere else, so it was deleted from
  storage." (or "3 images weren't used anywhere else, so they were deleted from storage."), shown even with In-Editor
  Notifications off, so it never happens silently. Anything unsure still keeps the picture. Changing the setting
  sends `UI`/`Changed`/`UnusedImagesAsk`, `UnusedImagesDelete` or `UnusedImagesKeep`.
- **Delete from Storage** sends `DELETE /api/images/:id` for each picture, first leaving out any this document places
  again by then (an undo in the meantime). The toast then reads "Image deleted from storage" (or "3 images deleted from
  storage"). A failure says "Couldn't delete the image from storage. Try again." and the pictures that didn't go
  stay in the gallery.
- **Undo after it** brings the element back showing the broken-image placeholder, which is why the offer says it
  can't be undone.
- **Cost.** Nothing is read on render or while editing: the check runs only when a delete removes an image element
  whose picture no other element here places, one request for the whole delete, and the tab loads only when the api
  has answered that a picture is unused elsewhere and some tab isn't loaded yet.

## Undo

Setting or clearing an image is one undoable step. Undo restores the prior `imageId` (which may resolve to a still-live image, a deleted one rendering broken, or `null`). Clearing the image doesn't delete the gallery row; gallery management is a separate gesture in the picker modal, and the offer after a delete ([Deleting an unused picture](#deleting-an-unused-picture)).

## Agents

An assistant places the user's own pictures through the MCP and the CLI, and adds or removes pictures of its own.

- **Finding a picture.** `list_images` (MCP, [MCP server §4.5b](../015-api/mcp-server.md#45b-list_images)) and
  `image ls` (CLI, [CLI](../015-api/cli.md)) list the caller's gallery (`GET /api/images`): each image's id, name,
  width, height, size and upload time, newest first, filtered by name. The MCP's `image: true` adds a contact sheet
  of the listed images, so an assistant can tell which screenshot is which without names that say so.
- **Placing it.** An `image` element takes the id as `imageId`, with optional `alt` and `objectFit`, on any write
  that takes elements (`create_document`, `add_tab`, `update_document`, a changeset). Before writing, the MCP checks
  every `imageId` the elements carry against the caller's gallery, in one gallery read for the whole call, and
  refuses one that is not there, naming the element and `list_images` (`imageId "…" on element "hero" is not in
your image gallery: list_images lists the pictures you can place`). That keeps the [placement
  grant](#placement-grants) rule honest: an id read from someone else's document would only draw a placeholder for
  everyone, so it is refused where it was typed rather than discovered later as a dashed box.
- **A placeholder on purpose.** An `image` element without `imageId` is the empty "pick an image" placeholder, which
  the user fills in the editor. An assistant laying out a page before the user has uploaded anything places
  captioned placeholders and says so.
- **Seeing it.** The MCP's preview embeds placed images ([Preview / live
  image](#preview--live-image-server-rendered-svg)), so the assistant's own picture of the page shows the
  screenshot, not a box.
- **Adding a picture.** `upload_image` (MCP, [MCP server §4.5c](../015-api/mcp-server.md#45c-upload_image)) and
  `image add <file|url>` (CLI) upload one picture the assistant made or found (a render, a chart, a logo from a
  repository) to the caller's gallery and answer its id, so it can go straight into an element. Base64 bytes (MCP), a
  file (CLI) or a public https URL the server fetches with SSRF checks; PNG, JPEG, WebP or GIF up to 10 MB, judged by
  their bytes, never SVG. An MCP upload is marked Made by AI in the Image Gallery; a CLI one is not, as with a file's
  source.
- **Removing pictures.** `delete_image` (MCP, [§4.5d](../015-api/mcp-server.md#45d-delete_image)) and `image rm
<ids…>` (CLI) remove the caller's own pictures. A picture still placed, one a Library item holds, and one whose uses could not
  be checked are kept, naming the items that use it, unless forced (`force: true`, `--force`), which leaves those
  elements showing a broken picture.

## Out of scope

- **EXIF on non-JPEG formats.** PNG / WebP / GIF can technically embed XMP / EXIF chunks too. The media service strips only JPEG metadata, because that's where ~all real-world leaks come from (phone-camera output). Stripping the other formats would require per-format chunk parsers; revisit if a leak case surfaces.
- **Editing the file.** The picker accepts the file as-is and the gallery keeps it whole. An image element crops, masks
  and greys its picture on the element alone ([Picture crop, mask and greyscale](picture-crop-and-mask.md)), and rotates
  as any element does.
- **Per-image share links.** The same image can be referenced by multiple documents of the same owner; the document-scoped `GET /api/images/:id?d=<documentId>` read endpoint covers cross-document sharing for visitors holding a share code, without any per-image plumbing.
- **CDN / image-optimisation.** Cloudflare's edge cache (via the `immutable` Cache-Control) is the only transform layer. No on-the-fly resize / format conversion. Future: Cloudflare Image Resizing or a custom transform Worker.
- **External-source image clipboard via `navigator.clipboard.read()`.** The Cmd+V image-paste path listens to the browser's native `paste` event and reads `clipboardData.items`, which is permissionless. The picker modal + drag-drop + the `paste` shortcut (Cmd/Ctrl+V on the canvas, image MIME on the clipboard data routes through `uploadImageFile` and lands as a new image element) are the entry paths today; `navigator.clipboard.read()` (which would let us probe the clipboard on a button click without requiring an actual paste gesture) needs the browser's clipboard-read permission prompt and is not used.
- **External-URL images.** No `imageId === 'https://...'` shape. Every image is internal so the bytes survive an upstream taking the source down + don't leak referrer headers. [Image search](image-search.md) copies a picked picture into the gallery for the same reason.
