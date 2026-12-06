# liveworkspace.app: blueprint

Derived from [site.md](../site.md) and [site-switcher.md](../site-switcher.md). The spec decides; this file only adds engineering precision, read from the code. Defaults are cited as `SITEn`. Paths are relative to the repository root.

## Domain and naming

| Term          | Identifier                         | Meaning                                                   |
| ------------- | ---------------------------------- | --------------------------------------------------------- |
| Site          | `@liveworkspace/site`              | A static Next.js export, served as Worker assets          |
| Explorer page | `/explorer/*`                      | The One Explorer, also served on each app's address       |
| Community     | `/community`, `/community/post`    | Every app's posts, also served on each app's address      |
| Sign-in pages | `/sign-in`, `/sign-up`, `/consent` | Accounts' pages, drawn by the site                        |
| Site switcher | `@liveworkspace/sites`             | Every site, in the public, Explorer and Community headers |

## Behaviour and state

### Who is signed in (`lib/session.ts`)

One `GET /api/auth/get-session` per page load, however many parts ask (`useSession`): `checking`, then `out` or `in
{ name, fullName, colour, picture, email, joined }`. The Explorer on an app's own address skips it: there the app's
session is the one that counts (`components/explorer/AppAccountControl.tsx`). A colour picked in Settings repaints the
avatar at once (`setSessionColour`). `signOut` resolves false when the API refused. `AppAccountControl` wraps the
control in a positioned box with `SignedOutHereNotice` (`@liveworkspace/account-menu`) named by `pageApp()`, so after a
sign-out of that app alone the reloaded page says so (`components/explorer/app-account-control.test.tsx`; Work Tracker
1283, accounts.md "Signed out of this app only"); on liveworkspace.app (`pageApp()` null) it draws none.

Signing out from the Explorer leaves it (Work Tracker 1443, accounts.md "From the Explorer"). On liveworkspace.app,
`useExplorerIdentity` sees the session go `in` then `out` and, instead of asking for a token again (which made a
guest and reloaded a team's page as that guest), forgets the cached token, sets `identity` to null (the Explorer's
skeleton, none of the old account's teams or items) and replaces the page with `SIGNED_OUT_HREF` (`/`,
`lib/explorer/signed-out.ts`); after that the hook asks nothing, Try Again included. On an app's address the site's
`appSignOut` passes `returnTo: SIGNED_OUT_HREF` to the account menu's, so the hop (or the straight return) lands on
the app's landing page rather than the Explorer, whose reload would take a guest hand-off. Pinned by
`components/explorer/explorer-sign-out.test.tsx` (the real session and token modules: after `POST …/sign-out`, no
request at all), `useExplorerIdentity.test.tsx` and `lib/explorer/app-sign-out.test.ts`.

### Opening from an open item (`components/explorer/useItemArrival.ts`)

`/explorer?item=<id>` ([one-explorer.md](../../004-index/one-explorer.md#opening-from-an-open-item)): `pending` while
the person is unknown and the place is looked up (Offline's list, else one `GET /items/:id` through
`resolveItemView`), during which ExplorerShell shows the skeleton; then `router.replace` to the place, or, when the
index can't answer, the address without `item`. From the answer until the address first shows the place, the hook
hands back the place as `view`, and ExplorerShell renders the Explorer on it rather than on the address's view, so
the Explorer draws without waiting for the router's move (its lists key on the view's path, so the move fetches
nothing again); once the address has shown the place the hook hands back the address's view, wherever the person
goes. `arrivedItem` is the id while the view shown is that place (whatever the lens), handed to the Explorer, whose
list views bring it into their window and mark it.

### Signing in (`components/account/SignInFlow.tsx`, `lib/accounts.ts`)

Steps `email` → `code` → `name` (only when the account has no name) → `done`:

1. `GET /sign-in-options` says whether Google is on and Turnstile's site key.
2. `POST /email-otp/send-verification-otp { email, type: 'sign-in' }` with the Turnstile answer in
   `x-captcha-response`; `POST /sign-in/email-otp` with the 6 digits.
3. `GET /get-session`; with no name, `POST /update-user` with the first and last name.
4. With an app's OAuth request on the URL (`signedOAuthQuery`), `POST /oauth2/continue` (`created: true` when
   registering) and the browser goes where it answers; without one, back to the `return` path, kept only when it is a
   path on this site (`returnPath`).
5. Google: `POST /sign-in/social`; a mark in the tab's `sessionStorage` (`liveworkspace:google`) tells the return trip.

`busy` is set at the press and cleared only on a failure, on the `done` step, or on `pageshow` with `persisted`
(Back into a page the browser kept); steps 3 and 4 and the navigation run under the same busy label.

The API is `/api/auth` on liveworkspace.app and `/api/workspace/auth` on an app's address (`accountsApi`). There, the
last step asks `POST /handoff/start { return, bind }` and goes top level to liveworkspace.app, which sends the browser
on to the app's callback; `bind` is the nonce hash from `?handoff=` (43 base64url characters), kept for the tab so a
consent step after signing in still has it ([sign-in.md](../../003-accounts/blueprints/sign-in.md)).

### The Explorer's host (`lib/explorer/host.ts`)

The app the person came from: `?from=<app>`, else the referrer's site, else none (every app's work). The last app is
kept in `localStorage` (`liveworkspace:explorer-app`): what New makes and whose welcome Home shows in no app; it never
filters the lists. On an app's address the app is the host's. Settings opens through `?settings=<section>`.

### Appearance (`lib/appearance/`)

One store for the whole site (`SITE_APPEARANCE_STORE`, `createAppearanceStore` from `@liveworkspace/ui`), under the
key `appearanceKeyForHost` names for the page's own address when the module loads: the app's own
(`APP_APPEARANCE_KEYS`, each the `APPEARANCE_STORAGE_KEY` of `<app>/packages/ui/src/appearance/appearance-storage.ts`)
when `appOfPageHost` finds one, else `PLATFORM_APPEARANCE_KEY` (`livediagram:v2:ui-mode`). The root layout inlines
`siteAppearanceBootScript()` at the top of `<body>`: a `{host: key}` map built from `appHosts()`, the bare host
looked up, or locally `localhost:` plus the first port of its block (`PORT_BLOCK`), falling back to the platform's
key, then the shared rule (`dark` paints dark, `light` stays light, anything else follows `DARK_MEDIA_QUERY`), all in
one `try`. The rail's and the Explorer bar's `SiteAppearanceToggle`, `useSiteAppearance` (previews, telemetry
colours) and the root error page read this store alone; no product UI package's store is read
(`appearance-guard.test.ts`). The boot does not read an E2E stack's `liveworkspace-app` meta; the store does
(through `appOfPageHost`) and repaints on hydration.

### The site switcher's logo tap (`packages/ui/src/SiteSwitcher.tsx`, `packages/ui/src/touch-tap.ts`)

The switcher wraps the header's logo in a `display: contents` span with a capture-phase click handler. A click on a
link inside it, while the card is shut, is a tap when `isTouchTap(event, pressedWith)` says so: never a keyboard
click (`detail === 0`), else the `pointerType` of the `pointerdown` that started it (`pressedWith`, kept by a
capture-phase `pointerdown` handler on the same span and cleared by each click, since iOS Safari's click from a tap
can name a `mouse` pointer), else the click's own `pointerType` when the browser gives one, and otherwise
`matchMedia('(pointer: coarse)')` (SITE4). A tap cancels the navigation, keeps the link's `href` and opens the card
(`openMenu('checked')`, as a chevron click does). While that `href` is kept, the current site's row links to it in
place of its usual address, so home is still reachable; until then (and always, with a mouse or the keyboard) every
row is unchanged. With the card
open, a tap on the logo is not intercepted and follows the link. Outside taps close it through `useClickOutside`, as
before.

### Old addresses

`/account`, `/account/settings…` and `/account/tokens` send the browser to `/explorer?settings=<section>`, the anchor
(`#profile`, `#notifications`, `#privacy`, `#accessibility`, `#tokens`) choosing it (`lib/account-redirect.ts`). The
retired Explorer addresses in the table below render the Explorer from the address.

### The status page holding still (`components/status/`)

`StatusBoard` passes `historyPending` (the history's read still out, `stored === undefined`) to each
`ServiceGroupCard`, whose rows then draw `PendingHistory`: the cloud line, a flat strip (`h-7`) and its footer, in the
same classes as `HourlyLine` and `UptimeBars`, `aria-hidden` and marked `data-hourly="pending"`. The hero's title and
line, and each jump link's `StateBadge` (`hold="Checking"`), stack an invisible copy of the checking words under the
live ones (`HOLD`, a one-cell grid whose `::after` takes `content: attr(data-hold)`), so they never shrink below the
checking state's size; so does the "Checked by liveworkspace …" footer (`CHECKED_HOLD`, its longest within the hour),
and a browser line keeps its label's room once the shorter answer replaces it. Measured with a `layout-shift`
PerformanceObserver in Chromium: production scored 0.22 at 1316x860 (the jump links' second row going) and 0.39 at
1316x2000 (the history growing the cards too); held, 0.001 or less at 1316x860, 1316x2000, 1440x1600, 450 px and
390x844, whichever of the round and the history lands first.

### Settings' Delete Account on liveworkspace.app (`components/settings/SiteSettingsDialog.tsx`)

The site's `AccountHost` on liveworkspace.app carries `closeAccountHelp`: the help article "Deleting your account" of
the app the panel was opened for, else livediagram's (`${site.url}/help/account-and-data/deleting-your-data/#deleting-your-account`).
`profileRows` (`@liveworkspace/settings-ui`) adds the `closeAccount` row under Sign Out with it, a `SettingsRowShell`
whose `link` opens the article in a new tab. An editor and an app's address hand none, so no second row appears
beside an editor's own Delete Account.

### Settings' Sign Out and Delete Account on an app's address (Work Tracker 1228)

On an app's address (`pageApp()`), the site's `AccountHost` carries `onSignOut: () => appSignOut()` (`lib/explorer/
app-session.ts`, the account menu's own app sign-out: `POST /api/auth/sign-out?return=/` (the app's landing page) on the page's own
origin, then the accounts site's hop it answers; `lib/explorer/app-sign-out.test.ts` pins that it signs out
everywhere, as the row's copy says, and `site-settings-app-account.test.tsx` pins the copy, Work Tracker 1283; when
the accounts site didn't answer it notes "Signed out of this app only" for the landing page, see above) and
`deleteAccount`, which opens
`components/settings/AppDeleteAccountDialog.tsx`, loaded with `next/dynamic` the first time it is asked for. That
dialog is `DeleteAccountDialog` from `@liveworkspace/workbench/components/dialogs/DeleteAccountDialog`, unchanged,
bound to the app: `appName` the app's name, `localItems` its `APP_ITEMS[app].nouns`, `sendCode` a `POST
/api/account/deletion-code` and `deleteAccount(code)` a `DELETE /api/account { code }` on the page's own origin (the
app's router sends both to the app's api) with `Authorization: Bearer` the app account's token (`appAccount()`), read
through the workbench's `deletionCodeSentOf` and `accountDeletionOf`; no token is `failed`. It reads the person through
a `DeferredAuthContext` the site provides: `user.email` the app account's address, `deleteAccount` (ending the session
once the data is gone) `appSignOut` with no navigation and `noteHereOnly: false` (no app is left signed in, so no
notice), throwing when the app refuses so the dialog says "Sign out to
finish". `onDeleted` goes to `/`, the app's landing page; `onDataDeleted` counts `Session Deleted Account` in the app's
name (`trackAppEvent`). `profileRows` (`@liveworkspace/settings-ui`) draws the `deleteAccount` row under Sign Out from
`AccountSection.deleteAccount`: a `SettingsRowShell` with the editors' description and a secondary **Delete Account**
button; the `closeAccount` pointer row is liveworkspace.app's alone, so a host hands one or the other. A guest's
`AccountHost` is `{ guest }`, which has neither.

## Interfaces and contracts

The site has no server code: every page is static and calls the services on its own origin.

## Security and trust

No secrets: the site's Worker serves assets only. Pages read the session through accounts' routes.

## Performance and limits

Every page is prebuilt; first-load JavaScript is the cost to watch (each page's budget is in the products' perf
rules).

**Chunk split after the Webhooks rework (2026-11-02, Work Tracker #207).** Commit `ad24a3eec8` (Settings › Webhooks
reworked) took first-load gzip on `/` from 209,145 to 210,152 B (+1,007 B) and on `/explorer` from 397,581 to 398,661 B
(+1,080 B), and one more script request on each (9 to 10 and 17 to 18 files). Comparing the first-load chunks of the
builds before and after, the same 45 modules sit in the changed chunks. One module grew: the vendored Lucide glyph
table (`packages/icons/src/lucide.generated.ts`), by about 1.2 KB raw, because the panel's lazy chunk imports up to 13 more
glyphs from it (`lucideBraces`, `lucideHash`, `lucideUsers`, `lucideSend`, `lucidePause`, `lucidePlay` and others).
Turbopack keeps that table as one module, so every glyph any chunk uses is in the copy the first load fetches, and the
largest shared chunk (62.9 KB) grew past the size Turbopack keeps a chunk under and was cut in two. No webhook code is in first-load;
the cost is the glyphs' path data plus the extra chunk's framing. The split is Turbopack's own choice and is left as
it is: the extra chunk is fetched in parallel, and a glyph added to the table will move the cut again. Watch the
table's size when adding glyphs to a lazy panel.

**Lucide a module per glyph (2026-11-09).** Since then each glyph is a module of its own (`packages/icons/src/lucide/`,
re-exported by `lucide.generated.ts`), so a first load carries only the glyphs its own code imports and a lazy panel's
glyphs stay in its chunk. `/` went from 223.1 to 220.3 KiB gzipped and every editor page lost 6 to 12 KiB.

**The error card loads on demand, and a budget (2026-11-12, Work Item 341).** Next ships `app/error.tsx` and
`app/global-error.tsx` in every page's first load, and Turbopack gives each its own copy of what they import, never
sharing it with the page's chunks. Both drew `PageError` statically (the shared empty state, `Button` and a
`lucideGlyph`, whose optical centring brings `svgpath` and `svg-path-bbox`), so since the browser bug hunt that added
them (`6a798b4b49`, #1181) every page carried three copies of the glyph maths. Both now draw
`components/LazyPageError.tsx`, a `lazyPanel` (`@liveworkspace/ui/lazy-panel`) whose chunk is fetched only when a
page fails; a failed fetch draws `PlainPageError`, the same words without the card. Measured with each build's own
export (every script the page's HTML asks for, gzip level 9):

| Page        | `ad24a3eec8^` | main before (`3236ee3d97`) | now       |
| ----------- | ------------- | -------------------------- | --------- |
| `/`         | 204.2 KiB, 9  | 223.2 KiB, 12              | 208.7, 11 |
| `/explorer` | 388.3 KiB, 17 | 385.7 KiB, 18              | 371.1, 17 |

(KiB gzipped, script files.) What `/` still carries over `ad24a3eec8^`, from the two builds' source maps: about
3 KiB was `global-error.tsx`'s own copy of the appearance store and the app list it resolves the address with
(the page stands in for the layout and must be light or dark as the site is; cut on 2026-11-14, below); about 2 KiB is the lazy
card's wrapper, the plain card, the title hook and Turbopack's async-import runtime, a copy in each error file; about
1.5 KiB is the app list itself growing with livehuddle (#1186, #1251) and each app's logo on sign-in (#1333); 0.5 KiB
is the account menu's dark-mode hover (#1606); 0.4 KiB is Next 16.4.2 to 16.4.5's runtime. Against that, the
glyph-per-module split (#1525) saved 2.8 KiB. `/explorer` is below its baseline because Settings and the Explorer's
panels moved out of its first load. The page's HTML (51.7 KiB gzipped on `/`) is not part of this budget.

The site's `build` ends with `scripts/first-load-budget.ts` (`lib/first-load/budget.ts`): it sums the same numbers
from `out/` and fails the build when `/` passes 216 KiB or `/explorer` 388 KiB. `app/first-load-lazy.test.ts` keeps
the error files' imports light and the check in the build.

**The root error boundary reads light or dark off the page it replaces (2026-11-14, Work Tracker 772).**
`global-error.tsx` no longer imports the Appearance store: its first render, which runs before its own `<html>`
replaces the page's, reads the `dark` class the layout's pre-paint script and store keep on `<html>`
(`useState(wasDark)`) and renders its `<html>` with it, so it is light or dark as the failed page was. Measured the
same way, from production builds before and after: `/` 208.9 to 206.2 KiB and `/explorer` 374.2 to 371.4 KiB, 2,782
bytes gzipped off every page (2,890 off five). Against import-free `error.tsx` and `global-error.tsx`, the two files
now add 2,110 bytes to every page: the lazy card's wrapper, the plain card and the title hook, a copy in each.
`app/first-load-lazy.test.ts` holds `global-error.tsx` to `react` and `LazyPageError`. The editors' root error
boundaries were measured the same day and add 327 to 414 bytes each (what they import is already in their layouts'
chunks; each product's `docs/specs/016-platform/web-performance.md`).

**The team Audit Log loads on demand (2026-11-17, Work Tracker 1240).** `/explorer` had crept back to 389,113 bytes
gzipped on main, 7 under its 380 KiB budget, so the archived-arrival toast (+128 bytes) put it over. The team view
(`packages/explorer/src/explorer/TeamPane.tsx`) imported the Audit Log statically, so every first load carried its
rows, filters and CSV export, which only a team's admins ever draw. It is now a `lazy` import inside `Suspense`, as
History is (`Dialogs.tsx`). Measured the same way: 389,241 to 379,814 bytes (380.1 to 370.9 KiB), the
same 19 scripts. The budget stays at 380 KiB.

**The team card loads with the team view (2026-11-19, Work Tracker 1315).** Holding the Inbox's done rows across a
reload (`packages/explorer/src/data/inbox-settled.ts`) took `/explorer` to 380.5 KiB, over its budget. The team view
imported the team card (`packages/explorer/src/teams/TeamCard.tsx`) statically, and Home's spaces and Invites took
`initialsOf` from the same module, so every first load carried the card's member rows, menus and Invite by Link
dialog. What the view needs before the card (`useTeamDetails`, `teamHeadline`, `initialsOf`) is now
`teams/team-details.ts`, and the card is a `lazy` import inside `Suspense`, its members skeleton standing in, fetched
by the Explorer's idle preload with the lazy sections. Measured the same way: 380.5 to 377.5 KiB (386,555 bytes), the
same 19 scripts. `panes-lazy-load.test.ts` keeps the card out of a static import. The budget stays at 380 KiB.

**Suggested edits in the Inbox (2026-11-22, Work Tracker 1362).** The Inbox's suggested edits and the toasts' page
column took `/explorer` to 389,325 bytes (380.2 KiB), over its budget. The Inbox pane is already its own chunk, so the
growth was what loads up front: the sidebar's count (`sections.ts`), the Inbox's actions and the shared toast stack.
A refused Accept or Dismiss now reads its error from `packages/explorer/src/inbox-refusal.ts`, imported only when an
app refuses; the Inbox's total sums every section rather than naming each; and inside the Inbox's chunk, a
suggestion's verbs, failure line and body load only when one is opened (`SuggestionPane.tsx`, with what the reader
needs first in `suggestion-answer.ts`). Measured the same way: 389,116 bytes (380.0 KiB), the same 19 scripts, 4 bytes
under. The budget stays at 380 KiB; the next addition to the Explorer's first load needs its own saving.

**The Inbox's count leaves its list model (2026-11-22).** The sidebar's badge, the rail's and Home's pill imported
`packages/explorer/src/explorer/inbox/sections.ts`, and with it the whole list model (filters, labels, entries), into
every first load. The count and its sections are now `inbox/inbox-count.ts`, and the row keys and settling
`inbox/inbox-keys.ts`; `sections.ts` re-exports both for the Inbox itself. Measured the same way: 389,116 to 387,795
bytes (378.7 KiB), 18 scripts, 1,325 bytes under. The budget stays at 380 KiB.

**Pro's account menu raises `/explorer` to 382 KiB (2026-11-22, Pro).** The Explorer's account menu now sits inside
the site's subscription provider (`SiteSubscription`, `packages/subscription-ui/src/provider/SubscriptionProvider.tsx`),
so its Pro badge and Upgrade to Pro read the person's tier. The provider's first-load half is its context and the
dialogs' open state; everything that asks the service or draws is the lazy driver, and the menu's Pro parts are their
own chunk. Measured from production builds on main at #2131: 387,795 bytes (378.7 KiB), 18 scripts, then 390,160
(381.0 KiB), 19 scripts, with Pro on or off in the build, since the flag is read at run time. Building without the
provider gives 379.6 KiB, so 1.4 KiB is the provider and 0.9 KiB the menu's lazy Pro parts and the Library's Pro
reads. Moving the Library's parsing into its panes was tried and cost 0.8 KiB more (a shared chunk). The budget is
382 KiB; the next addition to the Explorer's first load needs its own saving.

**Add Widget raises `/explorer` to 384 KiB (2026-12-02, Explorer Home "Widgets you add").** Home's three added
widgets (My Cards, Folder, Ask Knowledge) are one lazy chunk and the Add Widget dialog another, holding the add and
change logic; what stays eager is the layout's new ids and their checks (`packages/index-client/src/home-dash.ts`),
the widgets' names and the Add Widget button. Measured from production builds: main at #2421 380.8 KiB in 23 scripts,
then 382.3 KiB in 24. Most of the 1.5 KiB is the bundler splitting existing shared code into one more script, not
new code: the first cut, with each widget its own chunk and the dialog's logic eager, measured 382.5 KiB. The budget
is 384 KiB.

**Next 16.5 raises `/` to 216 KiB and `/explorer` to 388 KiB (2026-12-06, Work Tracker 1601).** The upgrade from
Next 16.4.6 to 16.5.0 changes no site code. Measured from production builds of main at #2470 before and after: `/`
211.7 to 214.3 KiB (12 to 13 scripts) and `/explorer` 382.0 to 384.4 KiB (23 to 22 scripts). On `/`, 1.8 KiB is
Next's own runtime (its React and router chunks and Turbopack's runtime) and 0.7 KiB is Turbopack 16.5 splitting one
shared chunk of 20.7 KiB in two. Neither is site code to make lazy, so the budgets move by the same few KiB of room
they had: 216 and 388 KiB.

**Closing a toast stays inside the budget (2026-11-20, #2058).** Closing a toast now dismisses it (it fades in place
and leaves the notification list) and a popover risen from the bottom chrome is a toast floor. The toast provider,
stack and floor hook are in `/explorer`'s first load, and the first cut added 135 bytes gzipped (389,052 to 389,187,
over 380 KiB by 67). The close now runs through the same `answer` and `retire` path as an offer, with how a toast
left kept in `leaving` (`'closed'`) and the record removed by `settleToast(id, 'closed')` rather than a new export, and
the floor hook marks the rect it already measures (`rises`) instead of copying it: 389,119 bytes, the same 19 scripts.
On top of the lazy team card above it measures 386,312 bytes. The budget stays at 380 KiB.

**The dialogs leave the first load (2026-11-23).** Main had grown back to 388,681 bytes (379.6 KiB) gzipped, 19
scripts, so every PR that added to the Explorer tripped the 380 KiB budget. The Explorer's dialog switch
(`packages/explorer/src/explorer/Dialogs.tsx`) drew every confirmation, Change Folder's spaces and This Browser's
dialogs from static imports, and took two constants from `dialogs/PlacementBrowser.tsx`, so the whole placement
browser came too; the sidebar's, Home's and the rail's New Team imported the team form; and Trash and Shared With Me
imported `ConfirmDialog`, which with the rest kept the dialog frame and focus trap up front. The switch is now
`OpenDialog.tsx`, a `lazyPanel` that `Dialogs.tsx` draws only while a dialog is open; New Team's dialog and the
lists' confirmation (`@liveworkspace/ui/confirm-dialog`) are `lazyPanel`s too (`lazy-dialogs.ts`). All three are
fetched once the page is idle, and the open dialog's as a ⋯ menu opens, so a press still opens its dialog in its
own commit. Measured the same way: 388,681 to 375,932 bytes (379.6 to 367.1 KiB), 19 to 18 scripts, 12,749 bytes
saved and 13,188 under. `/` is unchanged at 212,832 bytes. `dialogs-lazy-load.test.ts` keeps them out of a static
import. The budget stays at 380 KiB.

**The header's menus and Pro leave `/` (2026-11-23, Pro).** Pro took `/` from 212,832 bytes on main to 216,995
(211.9 KiB, 13 scripts; 212.1 KiB in CI, over its 212 KiB budget). Two things in the header, which is on every
page, did it. The Product and Support menus (`components/HeaderMenus.tsx`) replaced four links the server drew, and
as a client component brought their rows, seven glyphs and the open menu into the first load. And the account
control (`components/AccountControl.tsx`) imported `SiteSubscription` statically, so a visitor's page carried the
provider's shell, its hooks and `lib/subscription.ts`. Now `HeaderMenus.tsx` is the two buttons alone, with the
pages each leads to (`header-menu-pages.ts`) so a button still reads as current; the open menu is
`HeaderMenuSurface.tsx`, a `lazyPanel` fetched as a pointer or focus reaches a button, so a press opens it in its
own commit. The account control fetches `SiteSubscription` only once someone is known to be signed in, and only
with Pro on: the unseen Guest button holds the place until it lands, a failed fetch draws the menu without a
provider, and in the Explorer, whose shell already has the provider around the page, the control adds none
(`subscribed`). Measured the same way: 216,995 to 214,699 bytes (211.9 to 209.7 KiB), 13 to 12 scripts, 2,296 bytes
saved; `/explorer` 370.9 to 370.7 KiB (379,623 bytes). What `/` still carries over main, about 1.9 KiB, is the two
menu buttons as client code, the Pro flag and the account menu's lazy Pro parts. `app/first-load-lazy.test.ts`
keeps both imports dynamic. The budget stays at 212 KiB.

**A team's Usage tab stays with the team card (2026-11-25).** The tab's list (`UsageList`, its app logos and the
comparison rows' app line) first came in through `teams/TeamPlan.tsx`, which the sidebar also draws, and from the
`@liveworkspace/subscription-ui` barrel: `/explorer` went from 380.2 to 387.4 KiB (21 to 23 scripts), over its 382 KiB
budget. Now the tab and the hook that finds the team are `teams/page/TeamUsage.tsx`, imported only by the lazy team
card, and the list is its own entry, `@liveworkspace/subscription-ui/usage-list`, out of the barrel. Measured with
each build's own export: 381.2 KiB in 22 scripts. None of the tab's code is in the first load; the extra script is
Turbopack cutting the largest subscription chunk (69.6 KB raw on main, byte-identical modules after) in two, as after
the Webhooks rework above, and its framing is the 1 KiB.

**The lens's chips, Offline's view and the Details layout leave the first load (2026-11-25).** Main failed its own
`/explorer` budget: 391,177 bytes against 391,168 (382.0 KiB), so any addition to the Explorer was over. Three things
only some screens draw were static imports of every first load: the lens's chip row and the filtered list's empty
card (`packages/explorer/src/explorer/Lens.tsx`), Offline's own view (now `ThisBrowserPane.tsx`, with its folder
cards and the lens matching for this browser's items) and the Details layout (`DetailsView.tsx`). Each now loads from
its own chunk (`lazy-lens.tsx`, `lazy-panes.ts`), fetched by the Explorer's idle preload with the other sections. The
search box (`SearchField.tsx`, since Work Tracker 1574 a launcher of the Search panel), the lens's parsing and the list's filtering stay in the first load, so a lens in the address
filters the list as it loads; the chip row's place is kept at its height until its code lands, a list that opens in
Details fetches that layout while its items load, and the live region (`LensAnnouncer.tsx`) stays in the page.
Measured with each build's own export: 391,192 to 384,884 bytes (382.0 to 375.9 KiB), the same 22 scripts; `/` is
unchanged. `panes-lazy-load.test.ts` keeps all three out of a static import anywhere in the package, and
`app/first-load-lazy.test.ts` keeps the chips' import dynamic. The budget stays at 382 KiB.

**A space's tabs replace its Library rows (2026-12-02).** Every space's page carries Files, Assets and Trash tabs
(`packages/explorer/src/explorer/space-tabs/`), and the sidebar's Library rows (`sidebar/SpaceLibraryRows.tsx`,
`useDragHoverOpen.ts`) are gone. The page's head and tab bar, with the Trash tab's drop target, are their own chunk
(`space-tabs/lazy.ts`, fetched once idle with the other panes): a block of their height stands in while they land, so
the open tab never moves; the team view's copy rides its own lazy chunk. Measured with the site's own export:
`/explorer` 381.7 KiB gzipped in 23 scripts (main 380.8 KiB in CI the same day), inside its 382 KiB budget. Drawn up
front, the tab bar took it to 382.6 KiB. `panes-lazy-load.test.ts` keeps the head, the bar and their hooks out of every
first-load module.

**Each space's Library holds its Trash (2026-12-01, Work Tracker 1551).** The one Trash, grouped by space, became
one Trash per space: My Work's at `/explorer/trash`, a team's at `?team=<id>`, Offline's at `?space=offline`, each a
row of its space's Library in the sidebar (`sidebar/SpaceLibraryRows.tsx`) and a tab of the Library behind the
space pane's Library button in the editor panel (`panel/LibraryButton.tsx`, `panel/PanelLibrary.tsx`). The index's
`GET /trash?team=` already scoped a Trash, so nothing changed below the package. Offline's Trash is its own lazy
chunk (`OfflineTrashPane` in `lazy-panes.ts`). Measured with the site's own export: `/explorer` 380.1 KiB gzipped
in 24 scripts, against 380.0 KiB recorded below, inside its 382 KiB budget.

**The Trash's view and Archived's band leave the first load (2026-11-27, Work Tracker 1492).** The redrawn Trash
(`packages/explorer/src/explorer/TrashPane.tsx`: its band, group headers and days-left meters) and Archived's band
(`ShelfIntro.tsx`) came in as static imports of every list and took `/explorer` to 382.4 KiB gzipped, over its 382 KiB
budget. Both now load from their own chunks (`lazy-panes.ts`), fetched by the idle preload with the other sections;
the Trash's skeleton rows stand in while its code lands. Its plain helpers (`trash-days.ts`) stay shared with the
editor panel's Trash, and the Trash's Offline group moved into `TrashPane.tsx`, so Offline's rows no longer pull the
Trash in. Measured with each build's own export: 382.4 to 380.0 KiB, main's figure, 23 scripts. `panes-lazy-load.test.ts`
keeps both out of a static import anywhere in the package.

**Opening an item ahead loads with the first intent (2026-11-25, Work Tracker 1437).** The intent prefetch first
came in whole: the prefetcher (`packages/explorer/src/explorer/intent-prefetch.ts`) and the site's warm with its
`parseInert` took `/explorer` from 391,177 bytes (382.0 KiB) to 383.3 KiB gzipped (22 scripts), over its 382 KiB budget.
Now the Explorer's first load holds only the listeners (`use-intent-prefetch.ts`) and the host's route check and
once-per-app record (`lib/explorer/item-prefetch.ts`); the prefetcher arrives with the first link pointed at or
focused, and the warm (`lib/explorer/item-warm.ts`) with the first editor actually warmed, so on liveworkspace.app,
where every item is another site's, the warm never loads. Its +~0.7 KiB lands on top of the lens change above:
measured with each build's own export, 384,884 to 385,600 bytes (375.9 to 376.6 KiB, +716 bytes), the same 22
scripts, under the 382 KiB budget.

## Presentation and UX

The pages, their layout and their states are in [site.md](../site.md); the shared components come from
`@liveworkspace/explorer`, `@liveworkspace/settings-ui` and `@liveworkspace/account-menu`.

## Pages

| Address                     | File                                                            | Role                                                                                                                                                                        |
| --------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/.well-known/security.txt` | `liveworkspace/apps/site/app/.well-known/security.txt/route.ts` | The RFC 9116 file, `securityTxt` from `@liveworkspace/sites/security` with `SECURITY_POLICY_URL` as its Policy, built at build time                                         |
| `/account`                  | `liveworkspace/apps/site/app/account/page.tsx`                  |                                                                                                                                                                             |
| `/account/settings`         | `liveworkspace/apps/site/app/account/settings/page.tsx`         |                                                                                                                                                                             |
| `/account/tokens`           | `liveworkspace/apps/site/app/account/tokens/page.tsx`           |                                                                                                                                                                             |
| `/ai`                       | `liveworkspace/apps/site/app/ai/page.tsx`                       | Build with AI: the shared BuildWithAi bound to the one MCP (lib/ai.ts), with its cross-app art and app cards (components/ai/).                                              |
| `/community`                | `liveworkspace/apps/site/app/community/page.tsx`                | The Community, every app's posts; each app's router serves it at its own `/community`.                                                                                      |
| `/community/post`           | `liveworkspace/apps/site/app/community/post/page.tsx`           | A post's shell; its head is filled by the post's app's router.                                                                                                              |
| `/compare`                  | `liveworkspace/apps/site/app/compare/page.tsx`                  |                                                                                                                                                                             |
| `/consent`                  | `liveworkspace/apps/site/app/consent/page.tsx`                  |                                                                                                                                                                             |
| `/drive/connect`            | `liveworkspace/apps/site/app/drive/connect/page.tsx`            |                                                                                                                                                                             |
| `/drive/connected`          | `liveworkspace/apps/site/app/drive/connected/page.tsx`          |                                                                                                                                                                             |
| `/drive/open`               | `liveworkspace/apps/site/app/drive/open/page.tsx`               |                                                                                                                                                                             |
| `/explorer/activity`        | `liveworkspace/apps/site/app/explorer/activity/page.tsx`        | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with the Inbox (lib/explorer/host.ts).              |
| `/explorer/all`             | `liveworkspace/apps/site/app/explorer/all/page.tsx`             |                                                                                                                                                                             |
| `/explorer/dynamic`         | `liveworkspace/apps/site/app/explorer/dynamic/page.tsx`         | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with My Work (lib/explorer/host.ts).                |
| `/explorer/favourites`      | `liveworkspace/apps/site/app/explorer/favourites/page.tsx`      | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with My Work (lib/explorer/host.ts).                |
| `/explorer/folder`          | `liveworkspace/apps/site/app/explorer/folder/page.tsx`          |                                                                                                                                                                             |
| `/explorer/generated`       | `liveworkspace/apps/site/app/explorer/generated/page.tsx`       | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with Search, filtered to what AI made (lib/explore… |
| `/explorer/home`            | `liveworkspace/apps/site/app/explorer/home/page.tsx`            |                                                                                                                                                                             |
| `/explorer/images`          | `liveworkspace/apps/site/app/explorer/images/page.tsx`          |                                                                                                                                                                             |
| `/explorer/inbox`           | `liveworkspace/apps/site/app/explorer/inbox/page.tsx`           |                                                                                                                                                                             |
| `/explorer/invites`         | `liveworkspace/apps/site/app/explorer/invites/page.tsx`         | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with the account's Teams page (lib/explorer/host.t… |
| `/explorer/offline`         | `liveworkspace/apps/site/app/explorer/offline/page.tsx`         | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with the app's own view of what it keeps in this b… |
| `/explorer`                 | `liveworkspace/apps/site/app/explorer/page.tsx`                 | The Explorer's Home: ExplorerShell (the layout) renders it from the address.                                                                                                |
| `/explorer/profile`         | `liveworkspace/apps/site/app/explorer/profile/page.tsx`         | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with Settings, on Notifications (lib/explorer/host… |
| `/explorer/recent`          | `liveworkspace/apps/site/app/explorer/recent/page.tsx`          |                                                                                                                                                                             |
| `/explorer/search`          | `liveworkspace/apps/site/app/explorer/search/page.tsx`          |                                                                                                                                                                             |
| `/explorer/shape-libraries` | `liveworkspace/apps/site/app/explorer/shape-libraries/page.tsx` |                                                                                                                                                                             |
| `/explorer/shared`          | `liveworkspace/apps/site/app/explorer/shared/page.tsx`          |                                                                                                                                                                             |
| `/explorer/tags`            | `liveworkspace/apps/site/app/explorer/tags/page.tsx`            | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with Home (lib/explorer/host.ts).                   |
| `/explorer/team`            | `liveworkspace/apps/site/app/explorer/team/page.tsx`            |                                                                                                                                                                             |
| `/explorer/timeline`        | `liveworkspace/apps/site/app/explorer/timeline/page.tsx`        | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with Home (lib/explorer/host.ts).                   |
| `/explorer/trash`           | `liveworkspace/apps/site/app/explorer/trash/page.tsx`           |                                                                                                                                                                             |
| `/explorer/unsorted`        | `liveworkspace/apps/site/app/explorer/unsorted/page.tsx`        | A retired Explorer address, kept so links already out there land somewhere real: ExplorerShell (the layout) replaces it with My Work, whose root lists what is in no folde… |
| `/join/decline`             | `liveworkspace/apps/site/app/join/decline/page.tsx`             |                                                                                                                                                                             |
| `/join`                     | `liveworkspace/apps/site/app/join/page.tsx`                     |                                                                                                                                                                             |
| `/kits`                     | `liveworkspace/apps/site/app/kits/page.tsx`                     | Start a Project: the kits, the setup and a run (components/kits/, [kits.md](../../004-index/kits.md)).                                                                      |
| `/licences`                 | `liveworkspace/apps/site/app/licences/page.tsx`                 |                                                                                                                                                                             |
| `/`                         | `liveworkspace/apps/site/app/page.tsx`                          |                                                                                                                                                                             |
| `/privacy`                  | `liveworkspace/apps/site/app/privacy/page.tsx`                  |                                                                                                                                                                             |
| `/robots`                   | `liveworkspace/apps/site/app/robots.ts`                         |                                                                                                                                                                             |
| `/sign-in`                  | `liveworkspace/apps/site/app/sign-in/page.tsx`                  |                                                                                                                                                                             |
| `/sign-up`                  | `liveworkspace/apps/site/app/sign-up/page.tsx`                  |                                                                                                                                                                             |
| `/sitemap`                  | `liveworkspace/apps/site/app/sitemap.ts`                        |                                                                                                                                                                             |
| `/status`                   | `liveworkspace/apps/site/app/status/page.tsx`                   |                                                                                                                                                                             |
| `/telemetry`                | `liveworkspace/apps/site/app/telemetry/page.tsx`                |                                                                                                                                                                             |
| `/terms`                    | `liveworkspace/apps/site/app/terms/page.tsx`                    |                                                                                                                                                                             |
| `/workbench/pair`           | `liveworkspace/apps/site/app/workbench/pair/page.tsx`           |                                                                                                                                                                             |

## Libraries

| File                                                             | Role                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `liveworkspace/apps/site/lib/account-api.ts`                     | The account pages' side of the account API (liveworkspace/apps/accounts src/account-api.ts), on this same origin under /api/account: the signed-in person's teams and API …                                                                                              |
| `liveworkspace/apps/site/lib/account-metadata.ts`                |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/account-redirect.ts`                | The old account pages (liveworkspace/docs/specs/010-site/site.md "Your account"): `/account`, `/account/settings…` and `/account/tokens` are no longer pages, but emails and bookmarks ca…                                                                               |
| `liveworkspace/apps/site/lib/account-security.ts`                |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/account-settings.ts`                | The account's own settings on this site (liveworkspace/docs/specs/010-site/site.md "Settings", accounts.md "Settings")                                                                                                                                                   |
| `liveworkspace/apps/site/lib/accounts.ts`                        | The sign-in pages' side of the accounts API (liveworkspace/apps/accounts), which answers on this same origin under /api/auth                                                                                                                                             |
| `liveworkspace/apps/site/lib/app-settings.ts`                    | The Settings panel's reach into the account's settings from this site (liveworkspace/docs/specs/010-site/site.md "Settings"): `/api/account/settings…` with the session on liveworkspace.…                                                                               |
| `liveworkspace/apps/site/lib/appearance/appearance-keys.ts`      | Whose Appearance setting a page reads (liveworkspace/docs/specs/010-site/site.md "Behaviour"): each app's key, the platform's, the key for a host and the pre-paint boot script                                                                                          |
| `liveworkspace/apps/site/lib/appearance/appearance-store.ts`     | The site's one Appearance store, under the page's address's key                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/appearance/appearance-hooks.tsx`    | `useSiteAppearance` and `SiteAppearanceToggle` on the site's store                                                                                                                                                                                                       |
| `liveworkspace/apps/site/lib/apps.ts`                            | The page's own words for each app (liveworkspace/docs/specs/010-site/site.md "The apps"): what the card says beyond the shared name and pitch in @liveworkspace/sites                                                                                                    |
| `liveworkspace/apps/site/lib/drive/client.ts`                    | The Drive service as this site's pages call it (liveworkspace/docs/specs/005-drive/drive.md "The service"): `/api/drive` on this origin, liveworkspace.app or an app's router, with the pe…                                                                              |
| `liveworkspace/apps/site/lib/drive/pages.ts`                     | What liveworkspace's three Drive pages decide (liveworkspace/docs/specs/005-drive/drive.md "Connecting", "Open with"), pure so every outcome is tested: /drive/connect asks for a consent …                                                                              |
| `liveworkspace/apps/site/lib/explorer/app-session.ts`            | The app's own session, for the Explorer shown on that app's address (page-app.ts): its signed-in account from the app's API, its sign-in and sign-out, and its guest token                                                                                               |
| `liveworkspace/apps/site/lib/explorer/signed-out.ts`             | Where signing out from the Explorer goes (`SIGNED_OUT_HREF`, `/`), never the Explorer again (Work Tracker 1443)                                                                                                                                                          |
| `liveworkspace/apps/site/lib/explorer/daily-return.ts`           | The app's returning visitor (liveworkspace/docs/specs/008-telemetry/telemetry.md "The Explorer on liveworkspace.app"), counted by the Explorer on the app's own address the way the app's edit…                                                                          |
| `liveworkspace/apps/site/lib/explorer/host.ts`                   | What liveworkspace.app hands the shared Explorer (@liveworkspace/explorer) to be its host (liveworkspace/docs/specs/010-site/site.md "The Explorer"): which app the person came from, and…                                                                               |
| `liveworkspace/apps/site/lib/explorer/imports.tsx`               | "Import from" on liveworkspace.app's Explorer: the shared Import From host (@liveworkspace/explorer/imports), over each app's own address                                                                                                                                |
| `liveworkspace/apps/site/lib/explorer/inbox.tsx`                 | The Inbox's extras (@liveworkspace/explorer `InboxHost`): a Plan card's type glyph, from the Plan glyph set liveplanner's own Inbox draws, and the help article on actions…                                                                                              |
| `liveworkspace/apps/site/lib/explorer/library.ts`                | The Library on liveworkspace.app's Explorer: each app's Image Gallery and Shape Libraries, read from the app's API by the workspace token (@liveworkspace/explorer's appLi…                                                                                              |
| `liveworkspace/apps/site/lib/explorer/new-team.ts`               | After a team is made, joined, renamed, left or deleted in the Explorer (its TeamsHost's onTeamsChanged; liveworkspace/docs/specs/004-index/one-explorer.md "Teams are run in the Explorer"…                                                                              |
| `liveworkspace/apps/site/lib/explorer/offline-moves.tsx`         | Take Offline and Sync in the Explorer on an app's own address (liveworkspace/docs/specs/004-index/one-explorer.md "The Explorer on each app's address")                                                                                                                  |
| `liveworkspace/apps/site/lib/explorer/page-app.ts`               | Where the Explorer page is being shown (liveworkspace/docs/specs/010-site/site.md "The Explorer")                                                                                                                                                                        |
| `liveworkspace/apps/site/lib/explorer/item-prefetch.ts`          | Opening an item, ahead (liveworkspace/docs/specs/004-index/one-explorer.md "Cost and performance"): the Explorer's `prefetchItem`, warming the editor an item's address opens on this origin, once per app per page                                                      |
| `liveworkspace/apps/site/lib/explorer/item-warm.ts`              | Opening an item, ahead: the warm itself (the editor page's scripts, styles and fonts into the browser's cache), loaded by the first warm so its HTML parsing stays out of the Explorer's first load                                                                      |
| `liveworkspace/apps/site/lib/explorer/previews.tsx`              | Item previews in the Explorer (liveworkspace/docs/specs/006-media/previews.md): one address for every app's items, `/api/previews/items/<id>` on the page's own origin (liveworkspace.app'…                                                                              |
| `liveworkspace/apps/site/lib/explorer/search.ts`                 | The Search panel's own entries on the Explorer (liveworkspace/docs/specs/010-site/site.md "The Explorer", Search): the Explorer's help articles in the app's help centre (in no app, liveworkspace.app's own, `lib/help/platform-help.ts`), and, signed in,…             |
| `liveworkspace/apps/site/lib/explorer/settings.ts`               | The person's synced settings the Explorer on liveworkspace.app follows (liveworkspace/docs/specs/003-accounts/accounts.md "Settings"): whether Home's banner is hidden (`homeBanner`, a commo…                                                                           |
| `liveworkspace/apps/site/lib/explorer/share.ts`                  | The Share dialog's extras on liveworkspace.app (@liveworkspace/explorer `ShareHost`), for every app's items without any of the apps' code: each app says in the sites regi…                                                                                              |
| `liveworkspace/apps/site/lib/explorer/silent.ts`                 | Signing in without a click on an app's own address (liveworkspace/docs/specs/003-accounts/accounts.md "Signing in without a click"), for the Explorer served there (page-app.ts)                                                                                         |
| `liveworkspace/apps/site/lib/explorer/telemetry.ts`              | The Explorer's telemetry on liveworkspace.app (liveworkspace/docs/specs/008-telemetry/telemetry.md "The Explorer on liveworkspace.app"): the reports @liveworkspace/explorer hands its host, s…                                                                          |
| `liveworkspace/apps/site/lib/explorer/token.ts`                  | Who the Explorer asks the index as (liveworkspace/docs/specs/010-site/site.md "The Explorer"): the token accounts hands this site for its session's account, or for the browser's guest (…                                                                               |
| `liveworkspace/apps/site/lib/explorer/welcome.ts`                | Home's first run on liveworkspace.app: the starting points of the app the person came from, from that app's welcome manifest (`@<app>/templates/welcome.json`, generated f…                                                                                              |
| `liveworkspace/apps/site/lib/first-load/budget.ts`               | The first-load budget ("Performance and limits"): the scripts each watched page asks for, their gzipped total and its budget, checked by `scripts/first-load-budget.ts` at the end of the site's build                                                                   |
| `liveworkspace/apps/site/lib/help/platform-help.ts`              | The Explorer's platform help articles by name and address (no text, so the Explorer's bundle never carries it), the article each view's Help button opens: read by `lib/explorer/host.ts` `platformHelpHref`, `lib/explorer/search.ts` and the sitemap.                  |
| `liveworkspace/apps/site/lib/legal.ts`                           | What the legal pages share (liveworkspace/docs/specs/010-site/site.md "Privacy and terms").                                                                                                                                                                              |
| `liveworkspace/apps/site/lib/licences/apps.ts`                   |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/licences/embedded-works.ts`         |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/licences/generate.ts`               | Generates liveworkspace.app's /licences data (liveworkspace/docs/specs/010-site/site.md "Licences") with the monorepo's one generator and liveworkspace's own tables                                                                                                     |
| `liveworkspace/apps/site/lib/licences/overrides.ts`              |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/location-search.ts`                 |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/session.ts`                         |                                                                                                                                                                                                                                                                          |
| `liveworkspace/apps/site/lib/settings-telemetry.ts`              | Settings changed on liveworkspace.app, counted for the app they belong to (liveworkspace/docs/specs/008-telemetry/telemetry.md "The Explorer on liveworkspace.app"): each change once, where i…                                                                          |
| `liveworkspace/apps/site/lib/status/history.ts`                  | The status page's stored history (liveworkspace/docs/specs/010-site/site.md "Status", liveworkspace/docs/specs/009-status/status.md): one read of the status Worker's `/api/status/history`, and what the …                                                              |
| `liveworkspace/apps/site/lib/status/probe.ts`                    | Running the status page's checks (liveworkspace/docs/specs/010-site/site.md "Status") and reading them: each service's state, each group's, and the page's                                                                                                               |
| `liveworkspace/apps/site/lib/teams.ts`                           | What the join and decline landings need (liveworkspace/docs/specs/010-site/site.md "Joining and declining"): where a team and the invitations are in the Explorer, the token a join link …                                                                               |
| `packages/marketing-site/src/lib/together.ts`                    | How work moves between the apps (liveworkspace/docs/specs/010-site/site.md "How work moves between them"): the cross-app features, one card each, with the apps they join and a help link; `togetherFor`, `handoffSpans`, `routeFor` lay out the band                    |
| `liveworkspace/apps/site/lib/turnstile.ts`                       | Cloudflare Turnstile on the sign-in pages: the one script this site loads from another origin (the Trusted Types boot in app/layout.tsx allows it)                                                                                                                       |
| `packages/sites/src/app-origins.ts`                              | Every address an app answers on, per environment (liveworkspace/docs/specs/003-accounts/accounts.md "Signing in on the app's own address")                                                                                                                               |
| `packages/sites/src/index.ts`                                    | liveworkspace's sites (liveworkspace/docs/specs/010-site/site-switcher.md): the platform first, then each app                                                                                                                                                            |
| `packages/sites/src/network.ts`                                  | Visitors' addresses, for the platform's per-network limits and counts: the address a request came from, as the app's router names it when it forwarded the request, and th…                                                                                              |
| `packages/sites/src/open-explorer.ts`                            | Automatically Open Explorer (liveworkspace/docs/specs/004-index/one-explorer.md "Opening on the Explorer"): the homepage's redirect, the cookie sync, the static site's boot script                                                                                      |
| `packages/sites/src/picture.ts`                                  | A profile picture URL as it may be stored, sent to other people and drawn (liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures"): Google's own `picture` claim, an https URL …                                                                           |
| `packages/sites/src/workspace-proxy.ts`                          | liveworkspace pages served under an app's own address (liveworkspace/docs/specs/004-index/one-explorer.md "The Explorer on each app's address")                                                                                                                          |
| `packages/account-menu/src/AccountMenu.tsx`                      |                                                                                                                                                                                                                                                                          |
| `packages/account-menu/src/AppAccountMenu.tsx`                   |                                                                                                                                                                                                                                                                          |
| `packages/account-menu/src/app-account.ts`                       | Who is signed in on an app's own pages (liveworkspace/docs/specs/003-accounts/accounts.md "An app's signed-in cookies"), for the marketing header's account menu                                                                                                         |
| `packages/account-menu/src/face.tsx`                             | What the account control's trigger looks like, shared by the menu (AccountMenu) and the Guest stand-in a marketing page shows before the menu's code is wanted (DeferredAc…                                                                                              |
| `packages/account-menu/src/index.ts`                             | The account control, one for liveworkspace.app and every app, signed in or as Guest (liveworkspace/docs/specs/010-site/site.md "The header").                                                                                                                            |
| `packages/account-menu/src/initials.ts`                          |                                                                                                                                                                                                                                                                          |
| `packages/account-menu/src/palette.ts`                           | The account control's colours, light and dark, as custom properties its root sets: no later stylesheet can repaint it (liveworkspace/docs/specs/010-site/site.md "The header")                                                                                           |
| `packages/account-menu/src/placeholder.tsx`                      | The account control's light entry (`/placeholder`): what a header can show without loading the menu.                                                                                                                                                                     |
| `packages/account-menu/src/site-account.tsx`                     |                                                                                                                                                                                                                                                                          |
| `packages/account-menu/src/test/setup.ts`                        |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/AccordionSection.tsx`                  | A single-open accordion section: an uppercase header with the shared disclosure ChevronIcon, and a body that eases open on a grid-rows transition (which animates from not…                                                                                              |
| `packages/settings-ui/src/CatalogueSettingsView.tsx`             | The Settings panel's view over what it reads from the accounts API (liveworkspace/docs/specs/010-site/site.md "Settings"): one app's settings from its plain-data catalogue (liveworkspac…                                                                               |
| `packages/settings-ui/src/catalogue-panel-model.tsx`             | The Settings panel's model: one app's categories or All's, with the rail's headings (`panelModel`, `ACCOUNT_GROUP`, `APPS_GROUP`)                                                                                                                                        |
| `packages/settings-ui/src/SettingsCategoryList.tsx`              |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/app-marks.tsx`                         | The apps a setting applies to, as their logos left of its name, drawn under All only: one app's mark, several side by side, liveworkspace's for every app; tooltip and aria label                                                                                        |
| `packages/settings-ui/src/SettingsCategoryPane.tsx`              |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/SettingsGroup.tsx`                     |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/SettingsPanel.tsx`                     |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/SettingsRowShell.tsx`                  |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/SettingsView.tsx`                      |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/account-model.tsx`                     | The Settings panel's Account section (liveworkspace/docs/specs/010-site/site.md "Settings"): what belongs to the person in every app rather than to one, built once here and shown in the…                                                                               |
| `packages/settings-ui/src/account-panels/account-ui.tsx`         | The account panels' buttons, field, card and error note, as liveworkspace.app's join, decline, Drive and pairing pages use them too                                                                                                                                      |
| `packages/settings-ui/src/account-panels/data-export/`           | Settings › Your Data, in every app's Settings and liveworkspace.app's: `DataExportPanel`, `ExportRow`, `data-export-copy`                                                                                                                                                |
| `packages/settings-ui/src/account-panels/errors.ts`              | The accounts API's refusals in words, as every account panel and liveworkspace.app's own account pages say them                                                                                                                                                          |
| `packages/settings-ui/src/account-panels/host.tsx`               | What the account panels reach their services with (AccountPanelsHost): the account API's request and the index client                                                                                                                                                    |
| `packages/settings-ui/src/account-panels/lazy.tsx`               | accountPanels: API Tokens and Your Data drawn in place, each panel its own chunk fetched when its category first shows                                                                                                                                                   |
| `packages/settings-ui/src/account-panels/tokens-in-place.ts`     | Whether the Account section draws the API tokens, so an editor's own API Tokens row leaves out its link to liveworkspace.app                                                                                                                                             |
| `packages/settings-ui/src/account-panels/tokens/TokensPanel.tsx` | Settings › API Tokens, in every app's Settings and liveworkspace.app's: making one, its secret shown once, revoking one                                                                                                                                                  |
| `packages/settings-ui/src/connections/`                          | an item's Connections list and dialog (`@liveworkspace/settings-ui/connections`; `packages/settings-ui/src/webhooks/` keeps the old names as aliases), reached from inside Automations (liveworkspace/docs/specs/004-index/blueprints/webhooks.md)                       |
| `packages/settings-ui/src/bind.ts`                               |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/catalogue-model.tsx`                   | One app's settings as plain data (its derived catalogue, @liveworkspace/settings/catalogues/<app>, and its stored scopes) as the Settings view's model, so the Settings pa…                                                                                              |
| `packages/settings-ui/src/cloud-sync/GoogleDriveRow.tsx`         | Google Drive's row in Settings > Account > Cloud Sync (liveworkspace/docs/specs/005-drive/drive.md "Connecting")                                                                                                                                                         |
| `packages/settings-ui/src/cloud-sync/cloud-sync-copy.ts`         | The Google Drive row's words in Settings > Account > Cloud Sync (liveworkspace/docs/specs/005-drive/drive.md "Connecting": the statuses, the problem lines, layout stability)                                                                                            |
| `packages/settings-ui/src/cloud-sync/cloud-sync-host.tsx`        | Settings > Account > Cloud Sync (liveworkspace/docs/specs/005-drive/drive.md "Connecting"): a catalogue of cloud providers, one row each, Google Drive the first                                                                                                         |
| `packages/settings-ui/src/common-model.ts`                       | The panel's common settings (liveworkspace/docs/specs/010-site/site.md "Settings"): every editor setting two or more apps have, once, each row naming the apps that have it                                                                                              |
| `packages/settings-ui/src/device-store.ts`                       | A guest's settings for the Settings panel (liveworkspace/docs/specs/010-site/site.md "Settings", "A guest"): the copy the app's editor keeps in this browser on the app's own address, re…                                                                               |
| `packages/settings-ui/src/fold-account.ts`                       | The account's categories show once: an app's own account rows join them, each section once, marked with the app's logo; one the account lacks becomes a top-level category with its tile                                                                                 |
| `packages/settings-ui/src/reset-settings/`                       | Reset All Settings: the row an editor draws above Delete Account (ask in place, Settings Reset, a refusal with Try Again), `resetAccountSettings` (one `DELETE /settings`, the page's kept scopes set to the answer) and the signal that has the panel draw itself again |
| `packages/settings-ui/src/frame.ts`                              | The Settings dialog's frame (every app's Settings and liveworkspace.app's): wide enough on desktop for the rail and a readable pane side by side (the Dialog's `3xl`, 60re…                                                                                              |
| `packages/settings-ui/src/glyphs.tsx`                            |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/groups.ts`                             | Filing one source's categories under a heading of the All view (the Account section, or an app): each category and row id is prefixed with the heading's, so two apps' "Ed…                                                                                              |
| `packages/settings-ui/src/index.ts`                              | The one Settings panel every liveworkspace app's Settings and liveworkspace.app open (SettingsPanel: this app's settings or All, each app's docs/specs/007-editor/user-pre…                                                                                              |
| `packages/settings-ui/src/kit.tsx`                               |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/merge-categories.ts`                   | The panel's one set of categories: Common's and every app's merged by their place, each setting and section once, every row's apps, `only` for This App                                                                                                                  |
| `packages/settings-ui/src/section-order.ts`                      | `bySection`: rows from several apps laid out by section, each section once where it first appears                                                                                                                                                                        |
| `packages/settings-ui/src/model.ts`                              |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/own-toggle.ts`                         | An editor's Account section writes its shared switches through the editor's own rows (each app's docs/specs/007-editor/user-preferences.md "This app or All")                                                                                                            |
| `packages/settings-ui/src/profile/ProfileEditor.tsx`             |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/profile/ProfileHeader.tsx`             |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/profile/bearer-security.ts`            | Sign-in Methods and Where You're Signed In over the account API's bearer door, for an editor and an app's Explorer                                                                                                                                                       |
| `packages/settings-ui/src/profile/SecurityRows.tsx`              |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/profile/TimeZonePicker.tsx`            | Settings › Profile › Time Zone: the zone the emails that can wait keep to, picked from a searchable list in place                                                                                                                                                        |
| `packages/settings-ui/src/profile/time-zones.ts`                 | The zones the Time Zone list offers, each with its city, region and offset, built once per page when first asked for                                                                                                                                                     |
| `packages/settings-ui/src/profile/profile-events.ts`             | A profile just saved in the Settings panel's Profile (liveworkspace/docs/specs/010-site/site.md "Settings", "Profile"), told to whatever on the page shows the person: an editor's own pr…                                                                               |
| `packages/settings-ui/src/profile/profile-host.ts`               | How the Settings panel's Profile reaches the person's profile (liveworkspace/docs/specs/003-accounts/accounts.md "Profiles"): the host loads it and saves a patch, over whatever door it has                                                                             |
| `packages/settings-ui/src/profile/profile-rows.tsx`              |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/request.ts`                            | How the Settings panel reaches the accounts API (liveworkspace/docs/specs/003-accounts/accounts.md "Who calls what")                                                                                                                                                     |
| `packages/settings-ui/src/rows/ChoiceRow.tsx`                    |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/rows/SimpleRows.tsx`                   |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/rows/SliderRow.tsx`                    |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/rows/ToggleGroupRow.tsx`               |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/rows/ToggleRow.tsx`                    |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/saver.ts`                              | Saving what the Settings panel changes over the accounts API (liveworkspace/docs/specs/010-site/site.md "Settings")                                                                                                                                                      |
| `packages/settings-ui/src/scope.tsx`                             |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/settings-scroll-anchor.ts`             |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/settings-search.ts`                    |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/settings-view-memory.ts`               | Where the Settings dialog was left: the category open and the scroll anchor in its pane (docs/specs/007-editor/user-preferences.md, "It reopens where                                                                                                                    |
| `packages/settings-ui/src/store.ts`                              | Reading and writing the account's settings for the Settings panel (liveworkspace/docs/specs/003-accounts/accounts.md "Settings", "Who calls what"), over the accounts API wherever the panel …                                                                           |
| `packages/settings-ui/src/test/fixture.ts`                       |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/test/kit.tsx`                          |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/test/setup.ts`                         |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/useFollowingDraft.ts`                  |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/useSavedFlash.ts`                      |                                                                                                                                                                                                                                                                          |
| `packages/settings-ui/src/useSettingsViewMemory.ts`              |                                                                                                                                                                                                                                                                          |

## Components

`apps/site/components/`, by folder (file counts, tests left out):

| Folder        | Files |
| ------------- | ----- |
| `(top level)` | 12    |
| `account`     | 4     |
| `drive`       | 5     |
| `explorer`    | 6     |
| `kits`        | 5     |
| `landing`     | 10    |
| `settings`    | 7     |
| `status`      | 5     |
| `teams`       | 3     |
| `workbench`   | 1     |

## Data and persistence

The site keeps nothing on a server. In the browser:

| Key                                 | Storage          | Written by                   | Holds                                                 |
| ----------------------------------- | ---------------- | ---------------------------- | ----------------------------------------------------- |
| `liveworkspace:explorer-app`        | `localStorage`   | `lib/explorer/host.ts`       | the last app the person came from                     |
| the device preferences key per host | `localStorage`   | `@liveworkspace/settings-ui` | device settings (read by `lib/explorer/telemetry.ts`) |
| `liveworkspace:handoff`             | `sessionStorage` | `lib/accounts.ts`            | the hand-off bind for this tab                        |
| `liveworkspace:google`              | `sessionStorage` | `sign-in-flow-model.ts`      | the Google return-trip mark                           |
| `liveworkspace:drive-consent`       | `sessionStorage` | `lib/drive/pages.ts`         | the Drive consent's state and return path             |

Every access is wrapped so a blocked storage reads as empty.

## Errors and edge cases

| Case                                       | What the page shows                                                                     |
| ------------------------------------------ | --------------------------------------------------------------------------------------- |
| An address that isn't one                  | "Please enter a valid email address."                                                   |
| Too many code requests (429)               | "Too many codes requested. Wait a minute and try again."                                |
| A send that fails otherwise                | "We could not send a code. Check the address and try again."                            |
| A wrong or expired code                    | "That code is wrong or has expired."; the boxes cleared                                 |
| Too many wrong codes (`TOO_MANY_ATTEMPTS`) | "Too many wrong codes. Request a new one."                                              |
| Too many attempts (429)                    | "Too many attempts. Wait a minute and try again."                                       |
| The name not saved                         | "We could not save your name. Please try again."                                        |
| An expired OAuth request                   | "That sign-in has expired. Go back to the app and try again."                           |
| A `return` that leaves the site            | ignored; the page goes home                                                             |
| A page that throws while rendering         | `app/error.tsx`: the `PageError` card (`ErrorCard`), Try Again calls `reset`            |
| The root layout throws                     | `app/global-error.tsx`: its own `<html lang="en-GB">`, the same card, Try Again reloads |
| The card's chunk can't load (offline)      | `LazyPageError` draws `PlainPageError`: the same title, words and actions               |
| An address with no page (404)              | `app/not-found.tsx`: `ErrorCard` drawn on the server, Go to the Home Page and Status    |
| No hand-off possible on an app's address   | straight to `next`; the app still signs in                                              |

## Constants and configuration: the Worker

`liveworkspace/apps/site/wrangler.toml`, account `851be7d244b76a6557bcbe6c4ded80f5`, main `worker/index.ts`, compatibility date `2026-05-29`.

The script ([Markdown for agents](../markdown-for-agents.md)) is `negotiatePage` from `@liveworkspace/agent-markdown/negotiate`
over the `ASSETS` binding. It runs first only on the Markdown pages; `agent-markdown.test.ts` pins `run_worker_first`
in both environments to the sitemap's pages but the build's `--skip` (`/community`, `/status`, `/telemetry`), plus
`/pricing`. The build writes the Markdown after `scripts/first-load-budget.ts`
(`packages/agent-markdown/scripts/agent-markdown.ts --out out --name liveworkspace --skip … --link 'Help Centre=/help/llms.txt'`).

**Production**

| Setting     | Value                                                                 |
| ----------- | --------------------------------------------------------------------- |
| Worker name | `liveworkspace-site`                                                  |
| Route       | `liveworkspace.app` (custom domain)                                   |
| Route       | `www.liveworkspace.app` (custom domain)                               |
| Assets      | `./out`, binding `ASSETS`                                             |
| Runs first  | `/`, `/ai`, `/compare`, `/pricing`, `/privacy`, `/terms`, `/licences` |

**`env.staging`**

| Setting     | Value                                       |
| ----------- | ------------------------------------------- |
| Worker name | `liveworkspace-site-staging`                |
| Route       | `staging.liveworkspace.app` (custom domain) |
| Assets      | `./out`, binding `ASSETS`                   |
| Runs first  | the same six paths                          |

## Constants and configuration: named constants

| Constant                        | Value                                                           | File                        |
| ------------------------------- | --------------------------------------------------------------- | --------------------------- |
| `ACCOUNT_API`                   | `'/api/account'`                                                | `account-api.ts`            |
| `ACCOUNT_PAGE_METADATA`         | `(object or list, see file)`                                    | `account-metadata.ts`       |
| `SETTINGS_CONTENTS`             | `(object or list, see file)`                                    | `account-settings.ts`       |
| `ACCOUNTS_API`                  | `'/api/auth'`                                                   | `accounts.ts`               |
| `EMAIL_PATTERN`                 | `/^[^@\s]+@[^@\s]+\.[^@\s]+$/`                                  | `accounts.ts`               |
| `RETURN_PARAM`                  | `'return'`                                                      | `accounts.ts`               |
| `HANDOFF_PARAM`                 | `'handoff'`                                                     | `accounts.ts`               |
| `APP_COPY`                      | `(object or list, see file)`                                    | `apps.ts`                   |
| `TOGETHER`                      | `(object or list, see file)`                                    | `together.ts`               |
| `DRIVE_SETTINGS_PARAM`          | `'profile'`                                                     | `client.ts`                 |
| `SIGNED_IN_HINTS`               | `(object or list, see file)`                                    | `app-session.ts`            |
| `LAST_APP_KEY`                  | `'liveworkspace:explorer-app'`                                  | `host.ts`                   |
| `SETTINGS_PARAM`                | `'settings'`                                                    | `host.ts`                   |
| `SECTION_PARAM`                 | `'section'`                                                     | `host.ts`                   |
| `NOTIFICATIONS_SETTINGS`        | `/explorer?${SETTINGS_PARAM}=notifications`                     | `host.ts`                   |
| `ENDED_PARAM`                   | `'ended'`                                                       | `host.ts`                   |
| `RETIRED_TARGETS`               | `(object or list, see file)`                                    | `host.ts`                   |
| `PREVIEW_CACHE_MAX`             | `200`                                                           | `previews.tsx`              |
| `PREVIEW_CACHE_CEILING`         | `1000`                                                          | `previews.tsx`              |
| `PREVIEW_CONCURRENCY`           | `4`                                                             | `previews.tsx`              |
| `WARM_ASSETS_MAX`               | `80`                                                            | `item-warm.ts`              |
| `WARM_TIMEOUT_MS`               | `8000`                                                          | `item-prefetch.ts`          |
| `WORKSPACE_TOKEN_URL`           | `'/api/auth/workspace-token'`                                   | `token.ts`                  |
| `LEGAL_UPDATED`                 | `'25 October 2026'`                                             | `legal.ts`                  |
| `CONTACT_URL`                   | `'https://www.liveplanner.app/form/90Bgj5sY9eTpVrjhx9tTZj'`     | `legal.ts`                  |
| `LICENCE_APPS`                  | `(object or list, see file)`                                    | `apps.ts`                   |
| `EMBEDDED_WORKS`                | `(object or list, see file)`                                    | `embedded-works.ts`         |
| `OVERRIDES`                     | `(object or list, see file)`                                    | `overrides.ts`              |
| `HISTORY_REFRESH_MS`            | `5 * 60_000`                                                    | `history.ts`                |
| `OVERALL_COPY`                  | `(object or list, see file)`                                    | `probe.ts`                  |
| `INVITES_PATH`                  | `'/explorer/invites'`                                           | `teams.ts`                  |
| `AVATAR_TONES`                  | `(object or list, see file)`                                    | `teams.ts`                  |
| `TURNSTILE_ORIGIN`              | `'https://challenges.cloudflare.com'`                           | `turnstile.ts`              |
| `LOCAL_PORTS`                   | `(object or list, see file)`                                    | `index.ts`                  |
| `PLATFORM_SITE`                 | `(object or list, see file)`                                    | `index.ts`                  |
| `APP_SITES`                     | `(object or list, see file)`                                    | `index.ts`                  |
| `SITES`                         | `[PLATFORM_SITE, ...APP_SITES]`                                 | `index.ts`                  |
| `APP_ITEMS`                     | `(object or list, see file)`                                    | `index.ts`                  |
| `APP_NAMES`                     | `Object.keys(APP_ITEMS) as AppName[]`                           | `index.ts`                  |
| `EXPLORER_PATH`                 | `'/explorer'`                                                   | `index.ts`                  |
| `EXPLORER_FROM_PARAM`           | `'from'`                                                        | `index.ts`                  |
| `TERMS_LABEL`                   | `'Terms of Use'`                                                | `index.ts`                  |
| `PROFILE_PICTURE_HOST`          | `'lh3.googleusercontent.com'`                                   | `picture.ts`                |
| `PROFILE_PICTURE_ORIGIN`        | `https://${PROFILE_PICTURE_HOST}`                               | `picture.ts`                |
| `MAX_PICTURE_URL_LEN`           | `512`                                                           | `picture.ts`                |
| `DEFAULT_PICTURE_PX`            | `96`                                                            | `picture.ts`                |
| `PRODUCTION_WORKSPACE_ORIGIN`   | `'https://www.liveworkspace.app'`                               | `workspace-proxy.ts`        |
| `WORKSPACE_PROXY_HEADER`        | `'X-Liveworkspace-Proxy'`                                       | `workspace-proxy.ts`        |
| `WORKSPACE_CLIENT_IP_HEADER`    | `'X-Liveworkspace-Client-IP'`                                   | `workspace-proxy.ts`        |
| `WORKSPACE_PROXY_SECRET_HEADER` | `'X-Liveworkspace-Proxy-Secret'`                                | `workspace-proxy.ts`        |
| `STATUS_PATH`                   | `'/status'`                                                     | `workspace-proxy.ts`        |
| `EXPLORER_ROUTE`                | `(object or list, see file)`                                    | `workspace-proxy.ts`        |
| `ACCOUNT_ROUTE`                 | `(object or list, see file)`                                    | `workspace-proxy.ts`        |
| `SIGN_IN_PAGE_ROUTES`           | `(object or list, see file)`                                    | `workspace-proxy.ts`        |
| `ACCOUNTS_ON_APP_PATH`          | `'/api/workspace/auth'`                                         | `workspace-proxy.ts`        |
| `ACCOUNTS_ROUTE`                | `(object or list, see file)`                                    | `workspace-proxy.ts`        |
| `FLOW_COOKIE_MAX_AGE_SECONDS`   | `900`                                                           | `workspace-proxy.ts`        |
| `FLOW_COOKIE_PREFIX`            | `'lw_flow.'`                                                    | `workspace-proxy.ts`        |
| `SITE_ASSET_PREFIX`             | `'/_liveworkspace'`                                             | `workspace-proxy.ts`        |
| `SITE_ASSETS_ROUTE`             | `(object or list, see file)`                                    | `workspace-proxy.ts`        |
| `WORKBENCH_ROUTE`               | `(object or list, see file)`                                    | `workspace-proxy.ts`        |
| `PRODUCTION_INDEX_ORIGIN`       | `'https://www.liveworkspace.app'`                               | `workspace-proxy.ts`        |
| `PRODUCTION_DRIVE_ORIGIN`       | `'https://www.liveworkspace.app'`                               | `workspace-proxy.ts`        |
| `DRIVE_PATH`                    | `'/api/drive'`                                                  | `workspace-proxy.ts`        |
| `PRODUCTION_PREVIEWS_ORIGIN`    | `'https://www.liveworkspace.app'`                               | `workspace-proxy.ts`        |
| `PREVIEWS_PATH`                 | `'/api/previews'`                                               | `workspace-proxy.ts`        |
| `SETTINGS_HREF`                 | `'/explorer?settings=all'`                                      | `AccountMenu.tsx`           |
| `ACCOUNT_TRIGGER_CLASS`         | `'relative touch-target-y inline-flex max-w-56 cursor-pointer…` | `face.tsx`                  |
| `GUEST_LABEL`                   | `'Guest'`                                                       | `face.tsx`                  |
| `ACCOUNT_GROUP`                 | `'account'`                                                     | `catalogue-panel-model.tsx` |
| `APPS_GROUP`                    | `'apps'`                                                        | `catalogue-panel-model.tsx` |
| `SETTINGS_CARD`                 | `'rounded-xl border border-slate-200 bg-white dark:border-sla…` | `SettingsGroup.tsx`         |
| `SETTINGS_CARD_SLOT`            | `'border-t border-slate-100 first:rounded-t-xl first:border-t…` | `SettingsGroup.tsx`         |
| `SETTINGS_ROW_BUTTON`           | `'shrink-0 cursor-pointer rounded-lg border border-slate-200 …` | `SettingsRowShell.tsx`      |
| `DRIVE_ROW_REFRESH_MS`          | `5_000`                                                         | `GoogleDriveRow.tsx`        |
| `DRIVE_NOT_SYNCED_YET`          | `'Not synced yet'`                                              | `cloud-sync-copy.ts`        |
| `DRIVE_CONNECT_FAILED`          | `'Couldn’t reach Google. Check your connection and try again.'` | `cloud-sync-copy.ts`        |
| `DRIVE_CONNECT_CANCELLED`       | `'Connection cancelled. Connect whenever you’re ready.'`        | `cloud-sync-copy.ts`        |
| `DRIVE_OFFLINE`                 | `'Can’t reach Google Drive. Trying again automatically.'`       | `cloud-sync-copy.ts`        |
| `DRIVE_NEEDS_RECONNECT`         | `'Google Drive needs reconnecting. Your files are safe.'`       | `cloud-sync-copy.ts`        |
| `DRIVE_NOTICE_TEXT`             | `'Moved to a Drive folder liveworkspace can’t see.'`            | `cloud-sync-copy.ts`        |
| `DRIVE_NOT_CONNECTED_TEXT`      | `'Your work from every app, copied to your Google Drive in ma…` | `cloud-sync-copy.ts`        |
| `DRIVE_SINCE_STEPS_MS`          | `[DRIVE_JUST_NOW_MS, DRIVE_UNDER_A_MINUTE_MS] as const`         | `cloud-sync-copy.ts`        |
| `CLOUD_SYNC_PROVIDERS`          | `(object or list, see file)`                                    | `cloud-sync-host.tsx`       |
| `COMMON_GROUP`                  | `'common'`                                                      | `common-model.ts`           |
| `SETTINGS_DIALOG_SIZE`          | `'3xl' as const`                                                | `frame.ts`                  |
| `SETTINGS_DIALOG_CLASS`         | `'max-h-[calc(100%-2rem)] sm:h-[min(44rem,calc(100%-6rem))] s…` | `frame.ts`                  |
| `NAME_SAVE_DELAY_MS`            | `800`                                                           | `ProfileEditor.tsx`         |
| `SETTINGS_INPUT`                | `'w-full rounded-xl border border-slate-300 bg-white px-3 py-…` | `ProfileEditor.tsx`         |
| `PROFILE_SECTIONS`              | `(object or list, see file)`                                    | `profile-rows.tsx`          |
| `SETTINGS_ROW_ATTRIBUTE`        | `'data-settings-row'`                                           | `settings-scroll-anchor.ts` |
| `SETTINGS_APP_IDS`              | `APP_SITES`' ids that have a catalogue (livehuddle's included)  | `store.ts`                  |
| `TEST_KIT`                      | `(object or list, see file)`                                    | `kit.tsx`                   |

## Observability

The site sends its own telemetry through `@liveworkspace/telemetry-client` (`lib/explorer/telemetry.ts`,
`lib/settings-telemetry.ts`), honouring the device's opt-out. Its Worker serves assets only and logs nothing of its own.

## Testing

| Area                                                                                                                                                                                                                   | Files    | Pins                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `app/telemetry/**`                                                                                                                                                                                                     | 51       | the telemetry dashboard: each app's emitters, series, funnels, rankings, retired events, shared views                                  |
| `lib/explorer/**`                                                                                                                                                                                                      | 15       | the Explorer's host: arrival, addresses, app sessions, telemetry                                                                       |
| `lib/*.test.ts`                                                                                                                                                                                                        | 10       | sign-in helpers, session, redirects, settings, teams, apps                                                                             |
| `lib/appearance/**`                                                                                                                                                                                                    | 2        | the site's Appearance: each app's key on its address, the boot script, the store                                                       |
| `lib/status`, `components/status`                                                                                                                                                                                      | 4        | the status page                                                                                                                        |
| `lib/drive`, `components/drive`                                                                                                                                                                                        | 2        | Drive connect pages and switch dialog                                                                                                  |
| `components/kits`                                                                                                                                                                                                      | 2        | Start a Project: its words, and the page in every state                                                                                |
| root guards (`appearance-guard`, `dark-pair-guard`, `hover-tie-guard`, `optical-guard`, `touch-target-guard`, `trusted-types-guard`, `motion-budget`, `asset-prefix`, `cache-headers`) and `e2e/trusted-types.spec.ts` | 9        | site-wide rules: themes, dark pairs across stylesheets, optics, touch targets, Trusted Types, motion, the asset prefix and its caching |
| `packages/sites`, `packages/account-menu`, `packages/settings-ui`                                                                                                                                                      | the rest | the shared pieces the site renders                                                                                                     |

131 test files:

- `liveworkspace/apps/site/app/error.test.tsx`
- `liveworkspace/apps/site/app/first-load-lazy.test.ts`
- `liveworkspace/apps/site/app/global-error.test.tsx`
- `liveworkspace/apps/site/app/not-found.test.ts`
- `liveworkspace/apps/site/app/seo-pages.test.ts`
- `liveworkspace/apps/site/app/telemetry/AllApps.test.tsx`
- `liveworkspace/apps/site/app/telemetry/_all/apps-compared.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/CardColumns.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/LeaderTag.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/MetricBreadcrumb.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/MetricCloud.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/MetricPicker.test.tsx`
- `liveworkspace/apps/site/app/telemetry/_shared/StickyWindowBar.test.tsx`
- `liveworkspace/apps/site/app/telemetry/_shared/TimingsView.test.tsx`
- `liveworkspace/apps/site/app/telemetry/_shared/appearance-colours.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/colour-maths.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/dashboard-maths.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/display-logic.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/event-vocab.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/stack-colours.test.ts`
- `liveworkspace/apps/site/app/telemetry/_shared/tabs.test.tsx`
- `liveworkspace/apps/site/app/telemetry/_shared/timing-stats.test.ts`
- `liveworkspace/apps/site/app/telemetry/apps.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/computed-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/cta-funnel.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/event-explanation.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/metric-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/metric-series.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/page-views.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/ranking-rules.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedesign/retired-events.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/computed-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/cta-funnel.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/event-explanation.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/metric-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/metric-series.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/page-views.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/ranking-rules.test.ts`
- `liveworkspace/apps/site/app/telemetry/livediagram/retired-events.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/computed-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/cta-funnel.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/event-explanation.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/metric-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/metric-series.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/page-views.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/ranking-rules.test.ts`
- `liveworkspace/apps/site/app/telemetry/livedocuments/retired-events.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/computed-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/cta-funnel.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/event-explanation.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/metric-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/metric-series.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/page-views.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/ranking-rules.test.ts`
- `liveworkspace/apps/site/app/telemetry/livehuddle/retired-events.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/cta-funnel.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/event-explanation.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/metric-emitters.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/metric-series.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/page-views.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/ranking-rules.test.ts`
- `liveworkspace/apps/site/app/telemetry/liveplanner/retired-events.test.ts`
- `liveworkspace/apps/site/app/telemetry/page.test.tsx`
- `liveworkspace/apps/site/app/telemetry/platform-emitters.test.ts`
- `liveworkspace/apps/site/appearance-guard.test.ts`
- `liveworkspace/apps/site/asset-prefix.test.ts`
- `liveworkspace/apps/site/cache-headers.test.ts`
- `liveworkspace/apps/site/dark-pair-guard.test.ts`
- `liveworkspace/apps/site/hover-tie-guard.test.ts`
- `liveworkspace/apps/site/lib/stylesheet-scan.ts`
- `liveworkspace/apps/site/components/LazyPageError.test.tsx`
- `liveworkspace/apps/site/components/drive/drive-switch-dialog.test.tsx`
- `liveworkspace/apps/site/components/kits/kit-words.test.ts`
- `liveworkspace/apps/site/components/kits/kits-page.test.tsx`
- `liveworkspace/apps/site/components/settings/site-settings-dialog.test.tsx`
- `liveworkspace/apps/site/components/status/StatusBoard.test.tsx`
- `liveworkspace/apps/site/components/teams/teams-ui.test.tsx`
- `liveworkspace/apps/site/components/workbench/PairWorkbench.test.tsx`
- `liveworkspace/apps/site/e2e/trusted-types.spec.ts`
- `liveworkspace/apps/site/lib/account-redirect.test.ts`
- `liveworkspace/apps/site/lib/account-settings.test.ts`
- `liveworkspace/apps/site/lib/accounts.test.ts`
- `liveworkspace/apps/site/lib/app-settings.test.ts`
- `liveworkspace/apps/site/lib/appearance/appearance-keys.test.ts`
- `liveworkspace/apps/site/lib/appearance/appearance-store.test.ts`
- `liveworkspace/apps/site/lib/apps.test.ts`
- `liveworkspace/apps/site/lib/comparison-redirects.test.ts`
- `liveworkspace/apps/site/lib/drive/pages.test.ts`
- `liveworkspace/apps/site/lib/explorer/daily-return.test.ts`
- `liveworkspace/apps/site/lib/first-load/budget.test.ts`
- `liveworkspace/apps/site/lib/explorer/guest-consent.test.ts`
- `liveworkspace/apps/site/lib/explorer/host.test.ts`
- `liveworkspace/apps/site/lib/explorer/imports.test.tsx`
- `liveworkspace/apps/site/lib/explorer/inbox-local.test.ts`
- `liveworkspace/apps/site/lib/explorer/inbox.test.tsx`
- `liveworkspace/apps/site/lib/explorer/library.test.ts`
- `liveworkspace/apps/site/lib/explorer/new-team-app.test.ts`
- `liveworkspace/apps/site/lib/explorer/offline-moves.test.tsx`
- `liveworkspace/apps/site/lib/explorer/page-app.test.ts`
- `liveworkspace/apps/site/lib/explorer/platform-welcome.test.ts`
- `liveworkspace/apps/site/lib/explorer/previews.test.tsx`
- `liveworkspace/apps/site/lib/explorer/search.test.ts`
- `liveworkspace/apps/site/lib/explorer/share.test.ts`
- `liveworkspace/apps/site/lib/explorer/telemetry.test.ts`
- `liveworkspace/apps/site/lib/explorer/welcome.test.ts`
- `liveworkspace/apps/site/lib/licences/licences.test.ts`
- `liveworkspace/apps/site/lib/session.test.tsx`
- `liveworkspace/apps/site/lib/settings-telemetry.test.ts`
- `liveworkspace/apps/site/lib/status/history.test.ts`
- `liveworkspace/apps/site/lib/status/no-app-status.test.ts`
- `liveworkspace/apps/site/lib/status/probe.test.ts`
- `liveworkspace/apps/site/lib/teams-redirects.test.ts`
- `liveworkspace/apps/site/lib/teams.test.ts`
- `liveworkspace/apps/site/motion-budget.test.ts`
- `liveworkspace/apps/site/optical-guard.test.ts`
- `liveworkspace/apps/site/touch-target-guard.test.ts`
- `liveworkspace/apps/site/trusted-types-guard.test.ts`
- `packages/sites/src/app-origins.test.ts`
- `packages/sites/src/explorer.test.ts`
- `packages/sites/src/index.test.ts`
- `packages/sites/src/network.test.ts`
- `packages/sites/src/open-explorer.test.ts`
- `packages/sites/src/picture-csp.test.ts`
- `packages/sites/src/picture.test.ts`
- `packages/sites/src/previews-proxy.test.ts`
- `packages/sites/src/status-redirect.test.ts`
- `packages/sites/src/workspace-proxy.test.ts`
- `packages/account-menu/src/AppAccountMenu.test.tsx`
- `packages/account-menu/src/initials.test.ts`
- `packages/settings-ui/src/SettingsCategoryList.test.tsx`
- `packages/settings-ui/src/SettingsPanel.test.tsx`
- `packages/settings-ui/src/SettingsView.test.tsx`
- `packages/settings-ui/src/store-open-explorer.test.ts`
- `packages/settings-ui/src/account-model.test.tsx`
- `packages/settings-ui/src/account-panels/account-panels.test.tsx`
- `packages/settings-ui/src/account-panels/data-export/data-export-panel.test.tsx`
- `packages/settings-ui/src/account-panels/tokens/tokens-panel.test.tsx`
- `packages/settings-ui/src/connections/connections.test.tsx`
- `packages/settings-ui/src/bind.test.ts`
- `packages/settings-ui/src/catalogue-model.test.tsx`
- `packages/settings-ui/src/cloud-sync/GoogleDriveRow.test.tsx`
- `packages/settings-ui/src/cloud-sync/cloud-sync-copy.test.ts`
- `packages/settings-ui/src/device-store.test.ts`
- `packages/settings-ui/src/app-marks.test.tsx`
- `packages/settings-ui/src/merge-categories.test.tsx`
- `packages/settings-ui/src/no-duplicates.test.tsx`
- `packages/settings-ui/src/profile/bearer-security.test.ts`
- `packages/settings-ui/src/profile/profile.test.tsx`
- `packages/settings-ui/src/profile/security-rows.test.tsx`
- `packages/settings-ui/src/rows.test.tsx`
- `packages/settings-ui/src/saver.test.ts`
- `packages/settings-ui/src/settings-scroll-anchor.test.ts`
- `packages/settings-ui/src/settings-search.test.ts`
- `packages/settings-ui/src/settings-view-memory.test.ts`

## Defaults ledger

- `SITE1`: a sign-in's `return` path is honoured only when it is a path on this site; anything else goes home.
- `SITE2`: the site asks who is signed in once per page load.
- `SITE3`: the last app a browser came from picks what New makes, never what the lists show.
- `SITE4`: a click is a touch tap when the press that started it was a `touch` pointer, else when the click names a `touch` pointer, or on a coarse primary pointer when neither names one; a keyboard click never is.
