# Bug reports

Owner, 2026-12-03 (Work Tracker 1583): "I want a bug icon in the footer of all the editor and explorer pages, where
people can click it and fill in a bug report, they can enter a title, description and even select an element on
screen to keep a screenshot", "remember to redact any text in the selected elements, and also record the app it was
sent for and page". Each report lands as a **Bug Report** card in the owner's Work Tracker plan, **Under Review**, for
the owner to read and move on; when the card reaches **Done** the person who sent it is emailed that it was fixed.

A bug report is the people who use the apps talking back to the people who make them, as a Community report is, so
the Community service takes it ([community.md](community.md)): it already answers every app's own pages, and only
them, for a write; it already checks an account's access token offline (the Forum); and it already rate-limits
people's writes at Cloudflare's edge. Telemetry stays anonymous, and accounts stays the session's.

## Where it is

- **Report a Bug** is a bug glyph in the footer cluster (`ChromeControls`) of every app's editor and of every app's
  Explorer bottom bar, the same control everywhere (`BugReportButton`, `@liveworkspace/bug-report/ui`, through
  `BugReportControl` in `@liveworkspace/workbench`). It sits just before the notification list and the appearance
  toggle, and unlike them it stays on a phone, where it is the one way to report.
- It is an icon alone at every width, as the bell is, with the shared tooltip: **Report a Bug**, "Tell us what went
  wrong. Text on screen is blocked out of any screenshot." A pointer cursor, a 40 px target on a phone, named
  "Report a Bug" for a screen reader.
- Anyone may use it: signed in, a guest, signed out, on an item of their own or one shared with them, whatever their
  role (Editor, Participant, Viewer). It reads nothing of the open item, so a role changes nothing about it.

## The dialog

A centred modal (a sheet from the bottom on a phone) wearing the [dialog hero header](../004-index/dialog-hero-header.md)
(art `bug-report`), titled **Report a Bug**, its line "Tell us what went wrong, and we'll look into it.". Its body, top
to bottom:

1. **Title** (required, up to 120 characters): "What went wrong?" as its placeholder.
2. **What Happened** (optional, up to 4,000 characters, a growing text area): "What were you doing, and what did you
   expect to happen?".
3. **Screenshot** (optional). With none, a dashed tile holds **Pick an Element** (the primary way) and **Whole
   Screen**, and the line "Every bit of text is blocked out before it leaves your browser.". With one, the tile shows
   the redacted image the report will send (fitted, at most 200 px tall, on a checkered ground so its edges read), its
   size in pixels, and **Retake** and **Remove**.
4. **Email**. Signed in with an account: the account's address, read only, and "We'll email you here when it's
   fixed.". A guest or signed out: an optional **Email** field, "Only to tell you when it's fixed.". Nothing else
   about the person is sent.
5. **What's sent**, a quiet line: "With your report: the app, this page's address, your browser and the app's version."
6. **Cancel** and **Send Report**. Send Report waits for a title; while a screenshot is being taken it waits for it.

The dialog keeps what was typed while the picker is open, and until it is sent or closed. Nothing closes it while a
report is sending.

### Pick an Element

**Pick an Element** steps the dialog aside (hidden, its state kept) and lays a picker over the page:

- The element under the pointer is outlined in the brand with a soft tint, following the pointer. A click picks it.
  On a touch screen a tap picks what is under the finger (nothing hovers there).
- A bar at the top centre says "Click the part of the page that shows the bug" ("Tap …" on a touch screen), with
  **Whole Screen** and **Cancel**. **Arrow Up** grows the outline to the parent element, **Arrow Down** back again;
  **Enter** picks the outlined one; **Escape** cancels. The bar and outline are never themselves picked.
- Picking, or Whole Screen, takes the screenshot and brings the dialog back with its preview. Cancel brings it back
  unchanged.

**Whole Screen** (in the dialog or the picker's bar) takes the window as it is, without the dialog or the picker.

### Redaction

No readable text leaves the browser. The screenshot is drawn from the page itself, never from the screen, so the
browser asks for no permission, and:

- **Every piece of text is painted transparent** before the drawing is made: the page's text, form fields' values and
  placeholders, SVG text, and the text of `::before` and `::after`. The bytes never hold a letter.
- **Each line of text is then blocked out** with a solid rounded bar where it stood, so the image still shows where
  words were and how they were laid out.
- **Pictures, videos and canvases are pixelated** into 16 px blocks, because text inside a picture cannot be found;
  a frame from another site draws blank.
- The preview is the image itself, the very bytes that will be sent, so the person sees exactly what goes.

The image is at most 1,600 px on its long side, WebP where the browser can make one (PNG elsewhere), and at most
1.5 MB: a bigger one is made again smaller until it fits. Taking it may take a moment on a busy page: the tile says
"Taking the screenshot and blocking out text…" meanwhile. If it cannot be taken: "That part of the page couldn't be
captured. You can still send the report without it.".

## What a report holds

| Part           | From                                                                                          |
| -------------- | --------------------------------------------------------------------------------------------- |
| Title          | the person, trimmed, 1 to 120 characters                                                      |
| Description    | the person, trimmed, up to 4,000 characters                                                   |
| Screenshot     | the redacted image, when the person kept one                                                  |
| Reporter Email | signed in: the account's verified address, from its access token; otherwise the typed address |
| App            | the app whose page sent it: its own site's origin decides, never the body                     |
| Page URL       | the page's address without its query or anything after `#` (a share link's code never goes)   |
| Browser        | the browser and system, read from the user agent ("Chrome 131 on macOS")                      |
| App Version    | the app's build id, when the build has one                                                    |

No document content beyond the redacted screenshot: no item title, no tab name, no element text.

## Sending

`POST /api/community/bug-reports` on the Community service (`NEXT_PUBLIC_COMMUNITY_API`, production's by default),
JSON, from an app's own page. Signed in, the request carries the account's access token; a guest's or none
otherwise.

- **Who may send.** An app's own page only (its origin, or a localhost page in development); any other origin is
  refused (403 `origin_not_allowed`), as every Community write is.
- **Rate limits.** At most 5 reports a minute from one network and 5 a minute from one account, counted at the edge
  (`BUG_REPORT_RATE_LIMITER`); past either, 429 `rate_limited`, and the dialog says "You've sent a few reports in a
  short while. Please wait a minute and try again.".
- **Size.** A body of at most 2.2 MB; a screenshot of at most 1.5 MB once decoded, that is a PNG, JPEG or WebP by its
  first bytes. Past either, 413 `bug_report_too_large`; anything else malformed, 400 `invalid_bug_report` naming the
  part.
- **Where it lands.** The service writes the card into the plan the deployment names (`BUG_REPORT_PLAN`), with a
  credential only the service holds (`BUG_REPORT_KEY`, an API token of the plan's owner, made in Settings › API
  Tokens): the browser never holds anything that can write to the plan. It reads the plan's card types, statuses and
  fields through liveplanner's API (`GET /api/projects/:id/plan`, kept 5 minutes), uploads the screenshot as a
  picture for the plan (`POST /api/images?p=`, so it goes through the media service's caps), and makes one card
  (`POST /api/projects/:id/items`): of the type named `BUG_REPORT_TYPE` (**Bug Report**), in the status whose column
  is named `BUG_REPORT_STATUS` (**Under Review**), its title and description the report's, and each other part in
  the type's field of that name (Screenshot, Reporter Email, App, Page URL, Browser, App Version). A part whose field
  the type lacks is written under a **Details** heading at the end of the description, so nothing is lost when the
  type changes.
- **Answers.** 201 `{ ok: true }` once the card is made. Without the configuration, or when the plan has no such
  type, 503 `bug_reports_unavailable` ("Bug reports aren't available right now. Please try again later."); when
  liveplanner refuses or cannot be reached, 502 `bug_report_not_saved` ("We couldn't send your report. Please try
  again.").

### Offline

Offline, or when the request never reaches the service, the report is kept in this browser (up to 3 reports, the
screenshot with it) and the dialog says "You're offline. Your report is saved in this browser and sends itself when
you're back online.". It goes the moment the browser is back online, or the next time any page of that app with the
footer opens, oldest first; one the service refuses for good (400, 403, 413) is dropped. If the browser cannot keep it
(its storage is full), the dialog says "You're offline, and this report couldn't be saved. Please try again when
you're back online." and keeps the form as it was.

## When it's fixed

The Work Tracker has an Automations rule ([liveplanner automations](../../../../liveplanner/docs/specs/026-plan/automations.md)
"Send Email"): when a **Bug Report** card moves into **Done**, Send Email to **the card's Reporter Email** (the Email
field recipient), subject "Fixed: {{card.title}}", body "Thanks for reporting this bug. It's fixed now, and the fix
is live in the app.". A card with no Reporter Email sends nothing. Each email carries the plan's unsubscribe link and
counts toward its 50 a day, as typed-in addresses do. The rule is made on the board, not in code.

## Privacy

- The person sees and chooses everything that is sent: the screenshot is optional, shown before it goes, and
  removable; the email is optional for a guest and shown for an account.
- The service keeps nothing: it passes the report to the plan and forgets it. Its logs name the outcome and the app,
  never the title, the text, the address or the page.
- The card lives in the owner's own plan, private to them; the screenshot is that plan's picture at the media service.

## Performance

- The footer's button is a few hundred bytes; the dialog's code loads the first time it opens, and the screenshot's
  renderer (`modern-screenshot`, about 14 KB gzipped) only when a screenshot is taken. Nothing is fetched on page
  load but the queue check, which reads one localStorage key.
- Taking a screenshot reads every element's style once, so its cost grows with the part picked: a whole editor of a
  few thousand elements takes about a second; a picked element far less. It never runs in the background.
- The service reads the plan's outline once per 5 minutes per isolate, and a report costs it two or three calls to
  liveplanner.
