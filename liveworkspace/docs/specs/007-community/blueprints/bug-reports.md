# Bug reports: blueprint

Derived from [bug-reports.md](../bug-reports.md). The spec decides; this file adds engineering precision. Defaults
applied where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md) and cited as `COMn`. Paths are relative to
the repository root.

## Files

| File                                                           | Role                                                                                                                                              |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/bug-report/src/limits.ts`                            | every number below, named                                                                                                                         |
| `packages/bug-report/src/report.ts`                            | the wire shape (`BugReportInput`), `readBugReport` (every door's one check), `isReportEmail`, `screenshotBytes`                                   |
| `packages/bug-report/src/context.ts`                           | `browserOf(userAgent)`, `reportPageUrl(href)` (origin and path only)                                                                              |
| `packages/bug-report/src/details.ts`                           | `reportDetails` (the parts beside the text, in order) and `reportDescription` (the words, then Details lines for parts the type has no field for) |
| `packages/bug-report/src/ui/BugReportButton.tsx`               | the footer's glyph button and its tooltip; mounts the dialog lazily; starts the queue's flush                                                     |
| `packages/bug-report/src/ui/BugReportDialog.tsx`               | the form, its phases and messages                                                                                                                 |
| `packages/bug-report/src/ui/ScreenshotField.tsx`               | the dashed tile: Pick an Element, Whole Screen, the preview with Retake and Remove                                                                |
| `packages/bug-report/src/ui/ElementPicker.tsx`                 | the picker overlay, its bar and keys                                                                                                              |
| `packages/bug-report/src/ui/capture.ts`                        | `captureRedacted(target)`: modern-screenshot, loaded on demand, text transparent, then `redact.ts`, then the encode and the size cap              |
| `packages/bug-report/src/ui/redact.ts`                         | pure geometry: `textBoxes(root, origin)`, `mediaBoxes(root, origin)`, `paintBars(ctx, …)`, `pixelate(ctx, …)`                                     |
| `packages/bug-report/src/ui/send.ts`                           | `sendBugReport` (the request and its outcomes) and the browser's queue (`queueReport`, `flushQueue`)                                              |
| `packages/bug-report/src/ui/BugReportControl.tsx`              | the footer's mount: the person's account from `useDeferredAuth`, the app, the Community base                                                      |
| `<product>/apps/<editor>/components/chrome/ChromeControls.tsx` | each app's footer cluster places `BugReportControl` before the bell pair                                                                          |
| `packages/ui/src/dialog/hero/art/bug-report.tsx`               | the dialog's hero art                                                                                                                             |
| `liveworkspace/apps/community/src/bug-reports/route.ts`        | `POST /api/community/bug-reports`: origin, limits, body, the person, then the write                                                               |
| `liveworkspace/apps/community/src/bug-reports/work-tracker.ts` | liveplanner's three calls: the plan's outline (cached), the picture, the card                                                                     |
| `liveworkspace/apps/community/src/bug-reports/config.ts`       | the configuration read from the Worker's env                                                                                                      |

## Constants

| Name                              | Value                             | Why                                                                                         |
| --------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------- |
| `BUG_REPORT_TITLE_MAX`            | 120                               | a card title fits on a card face (liveplanner's `ITEM_TITLE_MAX` is 200)                    |
| `BUG_REPORT_DESCRIPTION_MAX`      | 4,000                             | room for steps; well under a card description's cap                                         |
| `BUG_REPORT_EMAIL_MAX`            | 254                               | RFC 5321's longest path                                                                     |
| `BUG_REPORT_PAGE_URL_MAX`         | 2,000                             | a practical URL cap; longer is cut                                                          |
| `BUG_REPORT_BROWSER_MAX`          | 120                               | "Chrome 131 on macOS" and room                                                              |
| `BUG_REPORT_VERSION_MAX`          | 64                                | a build id                                                                                  |
| `BUG_REPORT_SCREENSHOT_BYTES_MAX` | 1,500,000                         | under the media service's 10 MB image cap, small enough for the browser's queue             |
| `BUG_REPORT_BODY_BYTES_MAX`       | 2,200,000                         | the screenshot as base64 (4/3) plus the text                                                |
| `BUG_REPORT_SCREENSHOT_EDGE_MAX`  | 1,600 px                          | the long side; enough to read a layout                                                      |
| `BUG_REPORT_REDACT_BLOCK_PX`      | 16                                | pixelation block: no 16 px glyph survives it                                                |
| `BUG_REPORT_QUEUE_MAX`            | 3                                 | reports kept offline in one browser                                                         |
| `BUG_REPORT_QUEUE_KEY`            | `liveworkspace:bug-reports:queue` | localStorage, per origin                                                                    |
| `BUG_REPORT_OUTLINE_TTL_MS`       | 300,000                           | the plan's outline kept per isolate                                                         |
| rate limit                        | 5 a 60 s per key                  | `BUG_REPORT_RATE_LIMITER` (namespace 1113, staging 2113); keys `net:<network>`, `acct:<id>` |

## Interfaces and contracts

`POST /api/community/bug-reports`, `Content-Type: application/json`, optional `Authorization: Bearer <access token>`:

```ts
type BugReportInput = {
  app: AppName; // checked against the Origin's app outside development
  title: string; // 1..120 after trim
  description?: string; // 0..4000 after trim
  email?: string; // a guest's; ignored when an account token is sent
  pageUrl: string; // origin + path
  browser?: string;
  appVersion?: string;
  screenshot?: { type: 'image/png' | 'image/jpeg' | 'image/webp'; data: string /* base64 */ };
};
```

Refusals, each a JSON `{ error, field? }`: 400 `invalid_bug_report` (`field` names the part), 403
`origin_not_allowed`, 413 `bug_report_too_large`, 429 `rate_limited`, 502 `bug_report_not_saved`, 503
`bug_reports_unavailable`. Success: 201 `{ ok: true }`.

The card write (`work-tracker.ts`), all with `Authorization: Bearer ${BUG_REPORT_KEY}` against `LIVEPLANNER_API_URL`:

1. `GET /api/projects/${plan}/plan` → `{ statuses: {status, name}[], types: ItemTypeDef[] }`; the type whose `label`
   is `BUG_REPORT_TYPE` (case and spacing ignored), the status whose `name` is `BUG_REPORT_STATUS`. Missing either: 503. Kept `BUG_REPORT_OUTLINE_TTL_MS` per isolate; a 4xx on step 3 that names a field or type clears it once and
   retries (COM6).
2. With a screenshot: `POST /api/images?p=${plan}`, the raw bytes, its `Content-Type`, → `{ image: { id } }`.
3. `POST /api/projects/${plan}/items` with `{ type, fields }`: `title`, `description` (the person's text, then the
   Details lines), `status`, and each custom field whose `label` matches a part (`Screenshot` an `image` field takes
   the image id; `Reporter Email` an `email` field; `App` a `choice` field takes the option matching the app's name, a
   `multichoice` a list of it, a `text` field the name; `Page URL` a `url` or `text`; `Browser`, `App Version` a
   `text`). A part with no matching field, or a field of another kind, goes to Details instead.

## Behaviour and state

The dialog's phase: `editing` → (`picking` → `capturing` → `editing`) → `sending` → `sent` | `queued` | `failed`
(`failed` carries the message). `capturing` keeps Send Report waiting. `sending` refuses every close. `queued` and
`sent` show Done.

The queue: a JSON list in localStorage; `queueReport` refuses (returns false) past `BUG_REPORT_QUEUE_MAX` or on a
storage error. `flushQueue` runs on `online` and once on the button's mount when the browser is online; it sends the
oldest first, drops one answered 201 or a permanent refusal (400, 403, 413), and stops at the first transient one
(429, 5xx, network). One flush runs at a time per page.

## Security and trust

- The Origin decides the app outside development; a write from any other origin answers 403 before the body is read.
- The email of an account is its token's verified `email`, never the body's; a guest's typed address must pass
  `isReportEmail` (one `@`, a dot in the domain, no space, `<`, `>`, `,`, `;`, quotes or brackets: the characters a mail
  header could misread), lower-cased.
- The screenshot is decoded and sniffed (`sniffMediaType` from `@liveworkspace/media`); its declared type must match.
- `BUG_REPORT_KEY` is a Worker secret; it is sent only to `LIVEPLANNER_API_URL`. The plan id is configuration
  (`BUG_REPORT_PLAN`), not a credential.
- Logs: `[bug-report] sent { app, screenshot }`, `[bug-report] refused { reason }`, `[bug-report] not-saved { step, status }`.
  Never the title, text, email or page.

## Redaction (capture.ts, redact.ts)

1. Measure, on the live page, every text node's line boxes (`Range.getClientRects`), every `input`, `textarea`,
   `select` and `[contenteditable]` box, and every `img`, `video`, `canvas`, `picture`, `iframe` and SVG `image` box,
   relative to the target's box. Boxes outside the target or under 2 px are dropped.
2. Render the target with `domToCanvas` (`font: false`: no font is fetched, text is not drawn; `scale` so the long
   side is at most 1,600 px), its `onCloneNode` adding one style to the clone: `*, *::before, *::after { color:
transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important;
caret-color: transparent !important; text-decoration-color: transparent !important }` and SVG `text`, `tspan`,
   `textPath` `{ fill: transparent !important; stroke: transparent !important }`, and `::placeholder` transparent; and
   its `filter` leaving out the picker, the dialog and anything marked `data-bug-report-ui`.
3. On the canvas: pixelate each media box (draw it down to one pixel per 16 px block, then back up without
   smoothing), then fill each text box with a rounded bar (radius 3 px) in slate 300 (light) or slate 600 (dark,
   when the page's `html` has `dark`).
4. Encode `image/webp` at 0.82; if the browser gives PNG back, keep PNG. Past 1.5 MB, scale by 0.75 and encode again,
   at most 4 times; still past it, the capture fails.

## Testing

| Rule                                                                                    | Test                                                         |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| every part's check and limit                                                            | `packages/bug-report/src/report.test.ts`                     |
| browser words and page URL stripping                                                    | `packages/bug-report/src/context.test.ts`                    |
| the Details lines                                                                       | `packages/bug-report/src/details.test.ts`                    |
| text and media boxes measured, painted and pixelated                                    | `packages/bug-report/src/ui/redact.test.ts`                  |
| capture: transparent-text style, filter, size cap                                       | `packages/bug-report/src/ui/capture.test.ts`                 |
| send outcomes and the offline queue                                                     | `packages/bug-report/src/ui/send.test.ts`                    |
| the form: title required, signed-in email read only, guest email, sent, queued, refused | `packages/bug-report/src/ui/BugReportDialog.test.tsx`        |
| the picker: hover outline, click and tap pick, Arrow Up, Escape, Whole Screen           | `packages/bug-report/src/ui/ElementPicker.test.tsx`          |
| the button's name, tooltip and lazy dialog                                              | `packages/bug-report/src/ui/BugReportButton.test.tsx`        |
| the route: origin, limits, body, the person's email, the card it writes                 | `liveworkspace/apps/community/src/bug-reports/route.test.ts` |
| the art's rules                                                                         | `packages/ui/src/dialog/hero/art/art-rules.test.tsx`         |
