# Explorer Home

**Home** is the shared Explorer's landing view (`/explorer`, `/explorer/home`), read from liveworkspace's index. It
answers the question a returning person brings, in one screen: "what was I working on?". Its sections are the hero, then a dashboard ([One Explorer "Home's dashboard"](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#homes-dashboard)): **Continue** (the item you last opened or made, large) and **Pinned** (up to six pins, from Pin to Home in any item's menu) side by side, then four movable widgets, **Recent**, **Inbox**, **Live Now** and **Most Used**, arranged with **Edit Layout**, where **Add Widget** also adds **My Cards**, a **Folder** or **Ask Knowledge** (none shown until added) and saved to your account (a guest's, to this browser). Each item shows once. Home has no timeline, no New section, no Spaces panel and no Shared With You Recently. Home's What Happened is retired
([History](history.md)): what happened to one item is its History. The view, its states and its telemetry are the package's
([`@liveworkspace/explorer`](../../../../packages/explorer/README.md)).

## What livediagram gives it

- **Its words.** On livediagram's address the hero greets by the reader's local hour, then asks "what are you
  drawing today?" (`heroWords` for the Canvas kind), its status pill counts canvases in every space the person is in (My Work and each team, each canvas once), and its search field's button
  is **New Canvas**, the `/new` flow ([Explorer structure](explorer-structure.md#what-livediagram-lends-it)).
- **What it makes.** The hero shows livediagram's four kinds of work, a **Flowchart**, a **Mind Map**, a
  **Whiteboard** and a **Workshop**, each a small picture in livediagram's blue that starts one (`/new?template=`
  `flowchart`, `mindmap`, `whiteboard`, `blank-session`), laid out as every app's are ([one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md) "What you can make, on Home's hero").
- **The first run.** When Home finds nothing yet, the shared Explorer shows its welcome in place of empty lists, from
  livediagram's welcome manifest (`packages/templates/welcome.json`, the package's `./welcome.json` export: the blanks and Popular templates it offers
  to start from), loaded once, only then. The manifest is written beside the template catalogue by
  `packages/template-previews/src/welcome-manifest.test.ts` (`WELCOME_WRITE=1` writes it; without, the test fails
  when the file has drifted).
- **Its Help article.** Home's Help button opens livediagram's Home article (`explorerHelpHref`).

## Hiding the banner

In the workbench frame the hero can be closed. The close is reported (`UI·Toggled·HomeBannerOff`), then written to
the synced `homeBanner` preference, so the hero stays hidden for the person on every device until they turn it back
on in Settings.

## Opens

What livediagram does is say when a canvas is opened. The editor's first-tab read carries `X-Document-Open: 1`
(never in an embed; `DOCUMENT_OPEN_HEADER` in `packages/api-schema/src/home.ts`, beside the 90-day use window), and the api records the open with the index (`POST /items/:id/open`, debounced there to one
write a minute; `apps/api/src/routes/document-subresource-routes.ts`). Making a canvas is a use of it too, recorded
beside the create unless it came in a bulk import. The index keeps the time for Recent and counts the open on that day
for Most Used (opens over the last 14 days), and Most Used and Recent reads both in one request. A canvas opened from Offline is recorded in this browser
only (`apps/editor/lib/offline/offline-opens.ts`), in the Offline list the Explorer reads, so Most Used and Recent can
show it too ([Offline Mode](../006-document/offline-mode.md)).

The document is [one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md); the calls and types are in
[one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "Items". The Explorer that shows
it is the shared package, [`@liveworkspace/explorer`](../../../../packages/explorer/README.md).
