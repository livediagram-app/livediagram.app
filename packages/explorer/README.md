# @liveworkspace/explorer

The One Explorer UI, built once. liveworkspace.app renders it at `/explorer` for every app
(`liveworkspace/apps/site/components/explorer/ExplorerShell.tsx`), and each app's editor panel uses its
parts. It lists one app's items or every app's, and its New button makes that app's kind (Canvas, Plan,
Document or Design). It looks and behaves like livediagram's Explorer, in the host's accent and words; its components were ported from
liveplanner's. Its data comes from the index
through `@liveworkspace/index-client`.

The plan is [one-explorer.md](../../liveworkspace/docs/specs/004-index/one-explorer.md). The calls it makes are in
[one-explorer-contracts.md](../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md).

## Use

```tsx
import { Explorer, viewFromLocation, explorerPath } from '@liveworkspace/explorer';
import { createIndexClient } from '@liveworkspace/index-client';
import Link from 'next/link';

const client = createIndexClient({ getToken });

export function ExplorerPage() {
  const router = useRouter();
  const view = viewFromLocation(usePathname(), useSearchParams());
  return (
    <Explorer
      app="liveplanner"
      client={client}
      view={view}
      onNavigate={(_view, href) => router.push(href)}
      itemHref={(item, at) => hrefInItsApp(item, at)}
      onCreate={(placement) => createAndOpen(placement)}
      Link={Link}
      teams={tokenTeams}
      viewerId={userId}
      renderThumbnail={(item, size) => <Thumbnail item={item} size={size} />}
    />
  );
}
```

The package never imports `next/*`. The host owns routing, and the Explorer reaches it in three ways:

- `onNavigate(view, href)`: go to another view.
- `itemHref(item, at?)`: an item's address.
- `Link`: the host's link component. Without one, links are plain `<a>` tags.

### Styling

The components use Tailwind utilities over `slate-*` and the host's `brand-*` ramp (`--color-brand-50…950`).
Each app's accent and chrome apply without the package knowing them. To let Tailwind see the package's
classes, add one line next to the host's Tailwind entry:

```css
@import '@liveworkspace/explorer/explorer.css'; /* @source './src' */
```

A host with a bar stuck to the foot of the page sets `--explorer-floor` to its height on an ancestor of the
Explorer; its fixed notices (the Drive reconnect notice) stand on it.

Dark mode follows the host's `.dark` variant. The empty-state art animates only if the host theme defines
`animate-empty-ring` and `animate-empty-float`; liveplanner's theme does. Without them it stands still.

Every list with nothing to show says so with that one empty state (`EmptyState` from `@liveworkspace/ui`): the views, the
panel's panes, and Home ("No <items> yet", once for the whole view), on a phone as on a desktop. No list draws an empty
box of its own.

## API

### `<Explorer>`

| Prop                               | Type                                   | What                                                                                                                                                                                                                                                     |
| ---------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app`                              | `App`                                  | The host app. Its kind is what New makes and what the "this app" filter shows.                                                                                                                                                                           |
| `client`                           | `IndexClient`                          | From `createIndexClient`.                                                                                                                                                                                                                                |
| `view`                             | `ExplorerView`                         | What to show, usually `viewFromLocation(pathname, search)`.                                                                                                                                                                                              |
| `onNavigate`                       | `(view, href, options?) => void`       | Go to another view. `href` is `explorerPath(view, basePath)`. `options.replace` asks for the current history entry to be replaced (the lens's writes).                                                                                                   |
| `itemHref`                         | `(item, at?) => string`                | An item's address in its own app. `at` (`ItemPlace`) holds the tab and element when opened from the Inbox, the popover to open (`open`) and a card (`cardId`).                                                                                           |
| `onCreate`                         | `(placement, app?) => void`            | New: make this app's kind (or the chosen `app`'s, from `newApps`) at `{ folderId, teamId }`, then open it.                                                                                                                                               |
| `newApps?`                         | `App[]`                                | Under All, New offers each of these apps' kind as a menu (liveworkspace.app passes every app).                                                                                                                                                           |
| `renderThumbnail?`                 | `(item, 'row' \| 'card') => ReactNode` | A preview. Without it, rows show the kind's icon.                                                                                                                                                                                                        |
| `prefetchItem?`                    | `(href) => Promise \| null`            | Fetches ahead what opening an item's address needs, on intent (How it loads). Without it nothing is prefetched.                                                                                                                                          |
| `Link?`                            | `ComponentType<LinkProps>`             | The host's link. Defaults to `<a>`.                                                                                                                                                                                                                      |
| `onOpenItem?`                      | `(href, item) => void`                 | Open an item from a menu. Defaults to a page load.                                                                                                                                                                                                       |
| `basePath?`                        | `string`                               | Where the Explorer lives. Defaults to `/explorer`.                                                                                                                                                                                                       |
| `teams?`                           | `{ id, name }[]`                       | The person's joined teams, from the token's `teams` claim. The index keeps no teams. Accounts' fresher list replaces it once read (`teamsHost`).                                                                                                         |
| `teamsHost?`                       | `TeamsHost`                            | Teams, made and run in place ([Teams](#teams)): `createTeamsHost(…)`. Without it (a guest, a workbench frame) there is no New Team, Invites or team card.                                                                                                |
| `accounts?`                        | `ExplorerAccounts`                     | People's names (the Owner column, History), from `createExplorerAccounts`.                                                                                                                                                                               |
| `viewerId?`                        | `string`                               | The person's id, for the Inbox's "Assigned to You".                                                                                                                                                                                                      |
| `shareUrl?`                        | `(link, item) => string`               | A share link's address. Defaults to `${origin}/s/<code>`.                                                                                                                                                                                                |
| `share?`                           | `ShareHost`                            | The Share dialog's extras per item: `loadTabs`, `handOver` (embed, live image), `helpHref` and `onTelemetry`.                                                                                                                                            |
| `inbox?`                           | `InboxHost`                            | The Inbox's extras: `localRows` (rows the index never sees, shown with Offline), `cardGlyph`, `actionsHelpHref` and `onTelemetry`.                                                                                                                       |
| `filter?`/`onFilterChange`         | `'app' \| 'all'`                       | Controls the filter from outside. Without them the Explorer keeps it, remembered per app. The header's scope toggle is the one control that changes it.                                                                                                  |
| `toolbar?`                         | `ReactNode`                            | The host's own controls, beside the search field.                                                                                                                                                                                                        |
| `header?`                          | `({ search, scope }) => ReactNode`     | The host's header, drawn above the hero and given the search box (null on Home with the hero) and the scope toggle (null where `showAppFilter` is false) to place; the toggle stands beside the account menu. Without it the Explorer draws a plain bar. |
| `onOpenSearch?`/`onPrepareSearch?` | `() => void`                           | Opens the host's Search panel, and fetches its code ahead (pointed at, focused). The header's and the hero's search boxes are launchers of it; without `onOpenSearch` they are not drawn.                                                                |
| `templateHref?`                    | `(app, template) => string \| null`    | Where Home's hero tiles start a kind of work: the app's New route with the template (`/new?template=`). Defaults to `/new?template=<t>` on this origin for the host app and on its own site for another; null draws a picture with no link.              |
| `heroWords?`                       | `{ question, lead }`                   | The hero's words after the greeting. Defaults to the app kind's.                                                                                                                                                                                         |
| `heroHidden?`/`onHideHero`         | `boolean` / `() => void`               | Controls the hero from the host's setting. Without them the close is remembered per app in this browser.                                                                                                                                                 |
| `helpHref?`                        | `(view) => string \| undefined`        | A Help article for a view. Shows a Help button in that view's header and the hero's corner.                                                                                                                                                              |
| `onHome?`                          | `(action, type) => void`               | Home's reports for telemetry: `Loaded` (`Retry`).                                                                                                                                                                                                        |
| `welcome?`                         | `WelcomeOptions`                       | Home's first run: the app's welcome manifest (loaded lazily on `onFirstRun`) in place of empty lists, and the hero's welcome. Each start shows its whole name and description, wrapped, never clamped.                                                   |
| `sidebarLinks?`                    | `SidebarLink[]`                        | The host's own rows in the sidebar's More group, after the Library, each leaving for its page. Offline is never one: it is a Space, shown only while it holds something.                                                                                 |
| `allLabel?`                        | `string`                               | The filter's every-app choice. "All" by default; "All Apps" on liveworkspace.app.                                                                                                                                                                        |
| `renderAppLogo?`                   | `(app: App \| 'all') => ReactNode`     | The filter's logos: the app's on its choice, the platform's on the every-app one (the Explorer page and the panel). The host draws them, since the brands are its.                                                                                       |
| `archivedOnArrival?`               | `{ id, title } \| null`                | An item the host archived just before landing here (the item open in its editor): said once, as a success toast, with no Undo.                                                                                                                           |
| `arrivalNotice?`                   | `string \| null`                       | A sentence said once on arrival, as a warning toast (a revoked link, say).                                                                                                                                                                               |
| `lensTemplates?`                   | `{ value, label }[]`                   | The template families the lens's Template chip offers, matched to the last word of an item's intent. Without them there is no Template chip.                                                                                                             |
| `lensModes?`                       | `{ value, label }[]`                   | The editor modes the lens's Mode chip offers, matched to the mode an item's summary reports (`summary.mode`). Without them there is no Mode chip. No host names any today.                                                                               |
| `onLensSelected?`                  | `(type) => void`                       | The lens's report for telemetry: a facet (`Text`, `OpensIn`, `Mode`, `Template`, `MadeBy`, `Edited`, `People`, `Space`) gained a value.                                                                                                                  |
| `gallery?`                         | `GalleryHost`                          | Images on a space's Assets tab, `/explorer/images` (list, usage, upload, delete). `appLibraryHosts` builds it over an app's API.                                                                                                                         |
| `shapeLibraries?`                  | `ShapeLibrariesHost`                   | Shapes on a space's Assets tab, `/explorer/shape-libraries` (rename, delete, show and delete shapes). `renderShape?` draws a shape; without it shapes are plain tiles.                                                                                   |
| `imports?`                         | `ImportHost`                           | Import from: a toolbar beside New in My Work and its folders, on Home's first run, and on Shape Libraries for sources that bring libraries.                                                                                                              |
| `itemMenu?`                        | `(item) => ItemMenuVerb[]`             | The host's own verbs on an item's menu, before the destructive ones (an editor's Take Offline and Sync).                                                                                                                                                 |
| `history?`                         | `boolean`                              | History on an item's menu: the item's last 30 days of events (`GET /items/:id/history`), paged; for its owner and team members. On by default.                                                                                                           |

Views (`ExplorerView`) and their addresses under `basePath`. A list view's `q` is its filter lens, written as `?q=`:

| View                                  | Address                         | Shows                                                                            |
| ------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------- |
| `{ kind: 'home' }`                    | `/explorer` or `/explorer/home` | The hero, then the dashboard: Continue, Pinned and four movable widgets          |
| `{ kind: 'all', q? }`                 | `/explorer/all`                 | My Work: your root folders and your items that are in no folder                  |
| `{ kind: 'recent', q? }`              | `/explorer/recent`              | By last opened                                                                   |
| `{ kind: 'shared', q? }`              | `/explorer/shared`              | Shared With Me: items reached through a link                                     |
| `{ kind: 'trash' }`                   | `/explorer/trash`               | The Trash, grouped by owner: Restore, Delete permanently, Empty Trash            |
| `{ kind: 'archived' }`                | `/explorer/archived`            | Archived: closed documents, out of every other list; Change Folder moves one out |
| `{ kind: 'inbox' }`                   | `/explorer/inbox`               | `GET /inbox`: actions, cards, forms and threads, each linking to its app         |
| `{ kind: 'invites' }`                 | `/explorer/invites`             | The team invitations waiting for you, each with Accept and Decline               |
| `{ kind: 'gallery' }`                 | `/explorer/images`              | The Image Gallery, from the host's `gallery`                                     |
| `{ kind: 'shape-libraries' }`         | `/explorer/shape-libraries`     | Shape Libraries, from the host's `shapeLibraries`                                |
| `{ kind: 'search', q }`               | `/explorer/search?q=`           | Everything you can open, narrowed by the lens (`view=search`)                    |
| `{ kind: 'folder', id, q? }`          | `/explorer/folder?id=`          | A folder                                                                         |
| `{ kind: 'team', id, folderId?, q? }` | `/explorer/team?id=[&folder=]`  | A team's card over its library; or a folder                                      |
| `{ kind: 'offline', folder?, q? }`    | `/explorer/offline?folder=`     | Offline: the host's items kept only here, at its root or a local folder          |

There is no Unsorted view: My Work's root, and a team's, list the items in no folder (the index's `view=unsorted`).
The old `/explorer/unsorted` reads as My Work, and the Explorer page replaces it with `/explorer/all`.

### `<MoveToFolderDialog>`

liveplanner's move dialog. It takes plain data, so a host can open it without the Explorer:
`subjectName`, `subjectKind` (`'item' | 'folder'`), `personalFolders?`, `teams?` (each with its folders),
`currentTeamId?`, `currentFolderId?`, `onCreateFolder?`, `onCreateTeam?` (New Team among the spaces, which are
then shown even before the person has a team), `onPick({ teamId, folderId })` and `onClose`.

### `appLibraryHosts(app, { token, origin? })`

The `gallery` and `shapeLibraries` hosts over an app's API, from the sites registry's `imagesPath` and
`shapeLibrariesPath`, with `token()` as the bearer. `origin` defaults to the app's site (liveworkspace.app reads
cross-origin with the workspace token); an app's editor passes its own. One set per app, origin and token reader, so
the Explorer's reads key on stable objects.

### `<ShareDialog>`

An item's share links, each drawn as a pass: `client`, `item` (with `teamId?`), `tabs?` or `loadTabs?`, `shareUrl`,
`onClose`, and the host's extras: `handOver?` (`embedUrl`, `liveImageUrl`, `liveImageAlt`), `helpHref?` (`sharing`,
`shareLinkExpiry`, `sharePasswords`, `requestApproval`), `onTelemetry?`, `notify?` (its toasts) and, for a guest, `identity?`.

- A status line says who can open the item now: only you, the team, or anyone holding a pass, with the password.
- A new pass starts as an Editor's. It can be a Participant's or a Viewer's instead, open every tab or one, and last
  forever, a week, a month or six months. Create Pass copies it at once, says so, and rings the new pass for a moment.
- The Passes list carries a count. Each pass can be copied, moved to another tab, or revoked after a confirmation.
  An expiring pass counts down as the dialog stays open, in whole days (a new 1-week pass reads 7d left, never 8d:
  a few minutes over a whole day count as that day), then in hours for its last day and minutes for its last hour.
- Where the host serves them, a pass offers Embed (its address or an iframe) and Live image (its address, Markdown or
  HTML, of any tab). The live image is hidden while a password is set, since an image can't send one.
- Expired passes sit apart, with Extend and Delete.
- Password Protection guards every link at once. Spaces around it are trimmed. Passes show a Password tag. Password Set
  (with Replace and Remove), the new password's field and the lock's reason sit inside the Password Protection card,
  under a hairline, lined up with its words.
- Show Me runs a short tour over the dialog. A guest sees "Sharing as" with their name in the footer.
- A copy the browser refuses says so. Every refusal from the index is a note.
- A pass's changes show at once. A refused one takes back only the fields it was still the newest change to, and a
  refused revoke puts the pass back where it was in the list.
- A host can add a tab of its own beside Passes (`appTab`: its label, a badge, its panel; livediagram's Community), or a
  section below Password Protection (`appSection`).

Its look is livediagram's Share dialog from before the Explorer split (`dca5eae12^`), the same in every app:
the `lg` panel with a scrolling body between a fixed header and footer, centred at a steady height (`sm:h-[min(48rem,calc(100%-2rem))]`), so unfolding the role picker or adding a pass
scrolls the body and never moves the panel, `DialogHeader` from `@liveworkspace/ui`,
the one-card role picker that unfolds the three levels, the sliding Valid pill, hover cards on the pass controls,
the revoke confirmation beside the bin, Password Protection as a settings card, and a status line that leads with a
glyph (never a coloured dot). The words are each app's own (Share This Plan, only you can open this design).

The Explorer opens it from an item's menu with the host's `share` prop (`ShareHost`): `loadTabs(item)`,
`handOver(item)`, `helpHref`, `onTelemetry(action, type, item)` and `community(item)`, asked per item since the
Explorer may list every app's; the item lets a host count a dialog's events for that item's app.

### `<ShareDialogWithCommunity>`

The Share dialog with the Community tab beside Passes (liveworkspace/docs/specs/007-community/community.md "The
Share dialog's Community tab"): the `ShareDialog` props plus `community` (`CommunityShareInput`: a
`CommunityShareHost` from `@liveworkspace/community-ui/share`, the owner, the document's name, signed in, the
Community's switch, the sign-in link, the author). While a listing is being written the publish dialog takes the
Share dialog's place. The Explorer uses it for an item whose `ShareHost.community(item)` answers; an app's editor
uses it for the open document.

### `<ExplorerPanel>`

The content of the editor's floating Explorer panel. The host wraps it in its own movable panel. It shows:

- the current item, which can be renamed and has the item menu;
- a rail with Home, Inbox, Shared With Me, My Work, each team, New Team (with a `teamsHost`),
  Offline (with a `thisBrowser` host, its count beside it, while this browser keeps any), Library (where the host
  has a `gallery` or `shapeLibraries`) and Trash, plus New and Open Explorer. Every entry opens its pane in place;
  there is no Open Page;
- each pane's header: the section's name in full (it wraps, never truncates), then quiet glyphs, each named by its
  `aria-label` and tooltip: New Folder (New Subfolder inside a folder) in a space, a team's Members, the ⋯ menu, and
  the app switch with the hosts' logos;
- a team's pane, whose Members button opens the team card in a dialog (with a `teamsHost`);
- the Library's pages as tabs;
- Offline's pane: the live items kept only in this browser, each opening with the host's `open`, with Sync
  (`sync`, for a person signed in) and Delete, asked first (`remove`) where the host gives them;
- the chosen section as compact rows, paged.

My Work carries the sidebar's own menu (`MyWorkMenu`): from the ⋯ in its pane's header, or a right-click on its
rail entry. Folders carry the folder menu, and items the item menu, as on the page.

Props: `app`, `client`, `itemHref`, `onCreate`, `current?`, `onOpenExplorer?(view)`, `thisBrowser?` (a
`ThisBrowserHost`: `items` from `useThisBrowserList(app)`, `itemHref`, and the panel's `open`, `sync` and `remove`),
`onTrashCurrent?(item)` (the
host trashes the item open in its editor itself, from any of the panel's menus or a drop on its Trash),
`onArchivedCurrent?(item)` (the item open in its editor went to Archived, from any of the panel's menus or Change
Folder's Archived: the panel says nothing and the host leaves for the Explorer, which says it with `archivedOnArrival`),
`onRenameCurrent?(title)` (the open item was renamed, from its pencil or any menu's Rename, so the editor's title
follows), `renameCurrentRequest?` with `onRenameCurrentHandled?()` (a number above 0 opens the current card's name
field once, for the editors' Rename command; the host clears it when told it was taken, one-explorer.md "Rename from
the search"), and the same optional props as `<Explorer>`.

Its size: `EXPLORER_POPOVER_WIDTH` (`w-[56rem]`) and `EXPLORER_POPOVER_HEIGHT` (`45rem`) are the editors' popover,
passed to each editor's movable panel so the size lives once. In it the rail is 15rem, headed by the current item's compact card, and the pane's preview cards
(Home's Recent cards and folders) are compact: two across, three from a 24rem pane, four from 44rem (so in the 56rem popover, whose pane is about 40rem, three: each card keeps room for its name and its "Offline" chip with the time beside it)
(liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: its size and the scrim"). Each card's picture
is the host's `renderThumbnail`, which should load only once it scrolls into view, as every editor's does.

Rename works in place wherever an item shows: list rows, cards, Details rows, Home's Recent and the panel.

Lists that span places (Recent, Search, Shared With Me) carry a location chip on each row and card: its
folder, its team for a team item in no folder, or My Work for one of yours in none; an item reached through a link
lives in someone else's library and has none. Recent and Search add an Owner column (and a line on each card): You,
the team's name, or Shared with you (the index keeps no names, so a sharer is not named).

### `<SearchPanel>` (`@liveworkspace/explorer/search-panel`)

The Search panel a host's Search button, Cmd/Ctrl+K or Cmd/Ctrl+. and the Explorer's own search boxes open (liveworkspace/docs/specs/010-site/site.md "The Explorer", Search): one field
over the person's items, folders and teams and the host's own entries, in groups of at most 8 (`SEARCH_GROUP_MAX`). Each editor's own Search panel finds work in every app through `@liveworkspace/explorer/item-search`: the same
index search (`useItemSearch`, every app when no app is named), `everyAppResults` (what the panel does not list itself,
at most 8), and `AppMark` and `appLabel` to mark each result with its app's logo, name and colour.
Its own entry point, so a host loads it (`React.lazy`) only when it first opens.

- **Items** come from the index's `search` view (the words in the title or folder name), only `app`'s when given,
  asked 200 ms after the typing pauses with the request before cancelled.
- **Folders** are read once per opening (the first page, up to 200) and matched by name; **teams** by name.
- **Entries** are the host's (`SearchEntry`: help articles, which open in a new tab, and settings sections).

- **More** is the host's (`moreFor(q)`: All Results for the words, and Filter This List where the page's list takes a
  filter), after the rest.
- **Focus.** Its field takes the focus as it mounts (a layout effect, before the dialog's trap would place it on the
  frame on a touch screen), holding whatever was typed before it opened, the caret at the end. A tap that opens it
  calls `holdSearchFocus(field?)` first (`@liveworkspace/explorer`): the tapped box, or a hidden stand-in field, takes
  the focus inside the tap, so iOS raises its keyboard, and the panel takes the focus and the typed words from it
  (`takeSearchSeed`, `releaseSearchHold`). `searchClosed()` after it closes leaves no field focused on a touch screen.

Props: `client`, `app?`, `itemHref`, `teams?`, `entries?`, `moreFor?`, `basePath?`, `renderAppLogo?`, `onOpen(href)`,
`onClose`.

The Explorer's own boxes (`SearchField`, the header's and Home's hero's) are launchers: a click, a tap, Enter or typing
calls the host's `onOpenSearch` (Explorer prop, with `onPrepareSearch` to fetch the panel's code when pointed at). A host
without `onOpenSearch` draws no box.

`useSearchShortcut(onOpen)` (`@liveworkspace/explorer/search-shortcut`) binds the chords that open it, Cmd/Ctrl+K and
Cmd/Ctrl+. (the editors' command palette's, livediagram/docs/specs/007-editor/command-palette.md "Shortcut"). It stands
aside for a chord with Alt, one another handler already took, one pressed while typing (an input, a text area, a select
or editable text) and one pressed while a dialog is open (an `aria-modal` element in the page).

## Teams

A team is the account's, the same in every app, and it is made and run here, wherever the Explorer shows: the page
and the editor's panel ([one-explorer.md](../../liveworkspace/docs/specs/004-index/one-explorer.md#teams-are-run-in-the-explorer)
has the journeys). The host hands over the operations as a `TeamsHost`, as it does `share` and `inbox`:

```ts
import { createTeamsHost } from '@liveworkspace/explorer';

// liveworkspace.app: its own /api/account, by the session cookie.
const teamsHost = createTeamsHost({ fetch: accountFetch, onTeamsChanged: renewToken });
// An app's editor: liveworkspace's account API through the app's router, by the app's access token.
const teamsHost = createTeamsHost({
  baseUrl: '/api/workspace/account',
  token: currentBearer,
  onTeamsChanged: renewToken,
});
```

`TeamsHost` is `myTeams`, `team(id)` (its members and, for an admin, its join link), `create`, `update`, `remove`,
`invite`, `setRole`, `removeMember` (leaving is removing your own row), `resetInviteLink`, `clearInviteLink`,
`answer(invitation, accept)`, and `onTeamsChanged?` (renew the token after a team is made, joined, renamed, left or
deleted). Each write answers `{ ok: true, value }` or `{ ok: false, error }`, the account API's code, which the
Explorer words (`teamErrorMessage`). One client, `data/teams.ts`; no host writes its own.

- **New Team.** A plain plus at the far right of the sidebar's Spaces heading (signed in, with a `teamsHost`); the
  panel's rail has New Team under Spaces. It opens the team dialog (`teams/TeamFormDialog.tsx`: name, optional organisation) and,
  made, opens the team. The Move dialog's New Team tile is the same `create`, name only, filing the item into it.
  A guest sees the sign-in nudge in New Team's place.
- **A team's page** (`teams/page/TeamView.tsx`, lazy from `explorer/TeamPane.tsx`): the header (badge, name, plan,
  headline, member discs, Copy Link, Invite People, the ⋯ menu), the tabs Library (the default), People and (admins) Audit Log, in
  the address as `tab`. People: Invite by Email (`InviteComposer.tsx`, one or many addresses as chips), the Everyone,
  Admins, Members and Pending chips with Find a person, the member table and Waiting to Join (`PeopleList.tsx`:
  Resend, Withdraw, Invite Again, Remove), and the side cards (`TeamSideCards.tsx`: Invite Link, Plan, What Each
  Role Can Do, Leave Team). The sums and words are pure (`teams/page/people.ts`). Library: `ItemsPane` draws the
  list under a toolbar of kind chips and Sort (`explorer/team/`). Actions and their questions are one hook,
  `teams/useTeamActions.tsx`, shared with the panel's members card.
- **The members card** (`teams/TeamCard.tsx`), in the panel's Members dialog: a header line (organisation, joined
  members, invited), Invite by Link and the ⋯ menu, one row per member, the admins' role selects and ×, and the
  admins' invite footer. The last-admin rule shapes both as the server keeps it (`teams/rules.ts`): the only joined
  admin's row is pinned, and Leave is offered to them only when they are alone (it then deletes the team, and says
  so). Removing words itself by who goes: Remove Member, Withdraw Invite, Remove from List, Leave Team. A team the
  person is not in is a not-found card.
- **The Audit Log** (`explorer/audit/AuditLog.tsx`), a team page's tab, for its admins alone
  ([team-audit-log.md](../../liveworkspace/docs/specs/004-index/team-audit-log.md#the-audit-log-on-a-teams-page)):
  read when the tab opens, then the Person, Event, From and To filters, the rows by day with Show Older Events, and
  Export CSV, which follows `X-Next-Cursor` and saves one file (`downloadBlob` from `@liveworkspace/ui/download-blob`).
- **Invite by Link** (`teams/InviteLinkDialog.tsx`): Turn On, then the link with Copy (it says Copied, or selects the
  field when the clipboard refuses), when it ends, New Link (the old stops working) and Turn Off.
- **Invites** (`explorer/InvitesPane.tsx`): Accept opens the team, Decline takes the card away; each says so in a toast.
- **What loads.** The page reads `myTeams` once as it opens (member counts, Invites and its badge, and the team
  list, which then replaces the token's). A team's card reads `team(id)` when its view opens and after each change
  there. The panel reads nothing about teams until its Members dialog opens. A team made, joined, renamed, left or
  deleted is laid over the list at once for the page's life (`data/teamChanges.ts`), shared by the page and the
  panel, until the host's renewed token says the same.

## Drag and drop

On the page and in the panel, an item the person manages (their own or a team's; never one reached through a
link, nor one being renamed) drags from its row, card or Details row.

- **Onto a place.** It drops on a folder (in the sidebar, as a row or card in the pane, or a card in the panel),
  on My Work (the root) or on a team, in the sidebar or the panel's rail. The drop takes Change Folder's path (the
  same optimistic move, rollback and toast: "Moved “X” to Y." with an Undo). Dropping where it already is does
  nothing. The place wears a brand ring while the drag is over it, and a closed sidebar row (or a rail entry) opens
  once a drag rests on it for 800 ms.
- **Onto the Trash.** While anything drags, the Trash wakes as a target: dashed, reading "Drop to Trash"; filled
  with the brand colour, its bin's lid tipped and reading "Let go to trash it" while the drag is over it; one short
  bounce as it swallows an item. An item goes through its own Delete (with the Trash's Undo); one of the person's
  own folders, which also drags, goes through Delete Folder and its confirmation. Never red: the Trash is undoable.
  A live region reads the Trash's words as they change.
- **An item kept only in this browser.** Its card on Home drags too, through Offline's own verbs
  (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on Home"). On the Trash it is deleted for good after a
  confirmation where the host has `remove`; elsewhere a toast says to open it to delete it. On a folder, My Work or
  a team it asks to sync it to the account first: in place with `sync` (then moved there), or the page's hand-over
  with `syncHref`; with neither, a toast says to sign in and sync it first. Its menu (`ThisBrowserItemMenu`) has
  Open, Sync and, with `remove`, Delete.
- **From the keyboard.** Every drop has a menu twin: Change Folder and Delete on the row's menu (`⋯`,
  right-click or Shift+F10).

Drags carry their own types (`application/x-liveworkspace-item`, `-folder`, `-this-browser`), so a drop outside any target does
nothing and a drag from another tab is never taken. Rows and cards do not re-render as a drag starts or ends;
only the targets do (`drag.test.tsx` holds a 2,000-row page to two commits).

Also exported: `explorerPath`, `viewFromLocation`, `kindWords`, and the types above.

## Home's dashboard

Under the hero, Home is `HomeDashboard` (`src/explorer/home/`): Continue and Pinned side by side, then Recent, Inbox, Live Now and Most Used in a main and a side column, arranged with Edit Layout, where Add Widget adds My Cards, a Folder or Ask Knowledge. The rules (each item shows once, Pin to Home, the six-pin limit, the saved layout) are in [one-explorer.md](../../liveworkspace/docs/specs/004-index/one-explorer.md) "Home's dashboard".

| File                                                                                                        | Holds                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HomeDashboard.tsx`                                                                                         | Home's read, the pass and the columns; Edit Layout. Every panel and the Edit Layout bar is lazy (its own chunk, fetched as the dashboard mounts, beside Home's read), keeping them out of the Explorer's first load |
| `dashboard.ts`                                                                                              | `homeDashboard`, the pure pass that gives each item to one section; run once per change of its inputs                                                                                                               |
| `ContinuePanel.tsx`, `PinnedPanel.tsx`                                                                      | The two fixed panels                                                                                                                                                                                                |
| `RecentWidget.tsx`, `InboxWidget.tsx`, `LiveNowWidget.tsx`, `MostUsedWidget.tsx`                            | The four movable widgets                                                                                                                                                                                            |
| `AddedWidget.tsx`, `MyCardsWidget.tsx`, `FolderWidget.tsx`, `AskKnowledgeWidget.tsx`, `AddWidgetDialog.tsx` | The widgets a person adds ("Widgets you add"), one chunk loaded only once one is added, and Add Widget with its folder and knowledgebase pickers and the add and change logic                                       |
| `my-cards.ts`, `knowledge-host.ts`                                                                          | My Cards' list from the Inbox read; Ask Knowledge's search and pages through the host's `InboxActions.api('liveknowledge')`                                                                                         |
| `DashPanel.tsx`, `HomeItem.tsx`, `WidgetEditBar.tsx`, `PinsFullDialog.tsx`                                  | The panel frame, one item's card or row, the Edit Layout buttons, "Pinned is full"                                                                                                                                  |
| `pins.tsx`                                                                                                  | `PinsProvider` / `usePins`: the pins, Pin to Home and Unpin from Home in every item's menu                                                                                                                          |
| `useHomeDash.ts`, `useHomeLayout.ts`                                                                        | The dashboard's read, and the layout (the account's, or this browser's for a guest)                                                                                                                                 |
| `motion.ts`, `home-icons.tsx`                                                                               | Row motion, the widgets' icons                                                                                                                                                                                      |

## What you can make, on Home's hero

Home's hero pictures the kinds of work the filtered app makes (`WorkKinds`, `src/hero/WorkKinds.tsx`), from one table,
`WORK_KINDS` (`src/hero/work-kinds.tsx`): four per app, each a name, the template that starts it and its picture from
`@liveworkspace/ui/work-art`. Under All, one per app (its first). Each tile wears its own app's brand ramp
(`BRAND_APPS[app].ramp` from `@liveworkspace/brand`, set as `--wk-*` on the tile and mapped onto `--color-brand-*` by
`.lw-work-art` in `explorer.css`, which also turns the pictures' paper and ink for dark), so the colours are right on
any host and under All. The layout is the same for every app: two by two in the hero's right column from `lg`, four
across under the search field below that, a phone included. All's five tiles (one per app) keep the tile and spacing:
one row of five below `lg`, three over two (the two centred) from `lg`. The rules are in
[one-explorer.md](../../liveworkspace/docs/specs/004-index/one-explorer.md) "What you can make, on Home's hero".

## The sidebar

The sidebar is one keyboard tree (the WAI-ARIA tree pattern, as livediagram's):

- **One tab stop.** Tab lands on the row focus last sat on, else the current view's row. Up and Down move a row,
  Home and End go to the first and last, Right opens a folded row or steps into an open one, Left folds an open row
  or steps out to its parent, Enter and Space go there, and a typed letter moves to the next row starting with it.
- **The chevron** is a labelled button ("Expand My Work", "Collapse Projects"), so a click or Enter on it folds or
  opens the row too.
- **Menus.** Each folder row has the folder menu (Open, Rename, New Subfolder, Move Folder, Delete Folder) and My
  Work its own (Open, New Folder, Use as Default for…), from the row's ⋯, a right-click, or Shift+F10 / the Menu key on the focused row.
- **Rename in place.** Rename, and the name of a folder just made from the sidebar, are typed in the row itself:
  Enter or a press outside keeps it, Escape leaves it.
- **Open rows.** Which rows are open is remembered in this browser and read as the sidebar first renders, so the
  tree paints the way it was left. Making a folder (New Subfolder, New Folder) opens the rows above it, so the new
  row is in sight. A Library page opens the Library.

A key press stays cheap however big the tree: `sidebar.test.tsx` holds 2,000 open folder rows to a budget per
Down Arrow (about 9 ms in jsdom).

## How it loads

Every list is one request per page of at most 200 (`LIST_LIMIT_MAX`). The next page loads as the end of
the list scrolls near. If that read fails, the list is not marked complete: a "Couldn’t load the rest of this
list. Try again" row shows under it (the panel says "Couldn’t load more." beside **Try Again**), and each press
reads that page once. Scrolling never asks again on its own.

| Data                  | When it loads                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Folders               | Once, paging if needed. The sidebar, breadcrumbs, folder rows and Move all read this copy.                                                                                                                                                                                                                                                                                                                                                                                                        |
| Default folders       | Once per page (`GET /placement-defaults`), shared by the markers, Use as Default for… and the delete warning. A dev server shows two: React StrictMode runs effects twice; a production build asks once.                                                                                                                                                                                                                                                                                          |
| Inbox                 | Once per filter, and again on returning to the browser tab (at most every 30 s). The sidebar's Inbox count and the Inbox view share it.                                                                                                                                                                                                                                                                                                                                                           |
| Home                  | One items read: Recent's page, carrying Most Used's via `used`, Continue's newest made via `newest`, Live Now and the pins and saved layout via `dash=<minutes>`, the hero's count of every space via `mine` and the first-run question via `any` (`data/homeReads.ts`; `homeReads.test.tsx` counts them). Changing Live Now's window asks again; the Inbox widget reuses the sidebar's Inbox read. Pins are read on their own (`GET /pins`) only where an item's menu needs them away from Home. |
| Folder cards and rows | One `GET /folders/previews` per batch of up to 60 cards (or list rows on screen) not yet answered, for their mosaics and counts ("1 folder · 5 plans"); again after an item changes place.                                                                                                                                                                                                                                                                                                        |
| Home's hero           | The count of every space the person is in (My Work and each team) while it shows, counted by the index up to 200 ("200+" past that) beside Home's items read, so no request of its own, plus the live items this browser keeps where the host can read them (they are never in the index, so none counts twice). The Inbox pill reuses the sidebar's Inbox. None when the hero is hidden.                                                                                                         |
| Teams                 | The page: the person's teams and invitations once as it opens (`myTeams`), with a `teamsHost` and signed in, and again when the person comes back to the tab (at most once in 30 s, `useReturnToTab`), so a team they were removed from elsewhere leaves the sidebar. A team's members and join link when its card shows, and after a change there. The panel: nothing until its Members dialog opens.                                                                                            |

Nothing is fetched per row, or per folder.

Changes are optimistic: rename, hide from Recent, move, Trash, restore and dismiss.

- A change is laid over every loaded list at once, through a shared overlay.
- A change lasts only until the index has answered for it: once the index took it, the first list read that
  started after that retires the patch and keeps that read's values for the fields it touched, so a list still
  holding an older copy shows the newer one. A later change made elsewhere (a folder deleted, its items moved up
  a level) shows without a refresh. A move into a folder that is then deleted is dropped at once. A newer change
  on the same field still wins over an older one, whichever settles first. The latest values are kept for at most
  500 items (`OVERLAY_BASE_MAX`).
- A list whose read raced a move cannot show what the move brought in: an item moved into a folder (or to the
  Trash) is missing from that folder's read if the read started while the move was still on its way. So a list
  whose read started after a move, Trash or restore was laid and before the index took it reads itself again,
  quietly, its rows staying on screen until the new read lands (`overlay.raced`). Only that race re-reads: a list
  read before the change, or after the index took it, does not.
- If the index refuses, the change is taken back and a toast says why.
- Toasts name what they acted on: a move ("Moved “X” to Y.") and a delete ("Moved “X” to the Trash.") each carry an
  Undo, a restore says "“X” restored.". They are the shared toast (`@liveworkspace/ui/toast`,
  liveworkspace/docs/specs/016-notifications/toasts.md): every one can be closed, one with an Undo stays 10 s
  (`TOAST_ANSWER_MS`) and the rest go by their tone's time, each clock stopped while it is hovered or focused, and
  each is kept in the Explorer's notification list (the bell). Inside an editor they join the editor's stack. Delete Forever is always confirmed. Deleting the folder on screen,
  or one holding it, goes to My Work or the team's library.
- A copy or an emptied Trash cannot be guessed, so those reload the lists instead.
- Rows are memoised and keep their identity unless their own item changed, so one change re-renders one row.

Opening an item is fetched ahead (`prefetchItem`, `src/explorer/intent-prefetch.ts`): a pointer resting on an item
link for 80 ms (`INTENT_DELAY_MS`), or focus reaching one, hands the host the link's address. One link waits at a
time, one prefetch runs at a time, and each address is asked for once per page (`PREFETCH_SEEN_MAX`, 500). Nothing
is asked with Save-Data on, on a 3g or slower connection, on a device with no hovering pointer, or for a touch. The
host answers null for an address it fetches nothing for (liveworkspace/docs/specs/004-index/one-explorer.md "Cost
and performance"). The Explorer itself holds only the listeners (`src/explorer/use-intent-prefetch.ts`); the
prefetcher's code loads with the first intent.

Long lists stay small in the DOM:

- **List and Details** use 48 px rows, windowed against whichever element scrolls.
- **Details** is a table whose columns are headed by their names and whose cells say their values in words: the
  item's glyph in its app's colour before its name, its type as a chip in that colour ("Plan"), its comments as a
  bubble and a count, what the person may do ("Can edit"), its size, when it was made (the day) and when it last
  changed ("2 hours ago"), each with its exact value in the title. Columns show by the list's own width (container
  queries, since the pane sits beside the sidebar): Name and Updated always; Type and Size from 36rem; Comments and
  Access from 48rem; Created from 64rem. A header press sorts, its arrow showing the direction.
- **Cards** are revealed 60 at a time, and of those only the rows of item cards on screen (and three either side)
  are in the DOM (`useCardWindow`): every item card in a view is the same height, so the rows follow by arithmetic
  from where the run of item-only rows starts, with spacers above and below. Folders, and the items sharing the
  last folder row, always draw. Without layout (tests) every revealed card draws.

The filter lens (`q` on a list view; liveplanner/docs/specs/013-workspace/explorer-filters.md) is parsed on the
reader's side (`src/lens/`) and sent to the index as filters (`q`, `apps`, `source`, `since`, `owner`, `intent`, `space`;
`deep=1` on a folder), so the index narrows each page. The address follows the field at most every 250 ms, replacing
the history entry, and a newer list read cancels the older one.

## Tests

`corepack pnpm --filter @liveworkspace/explorer test` (vitest with jsdom).

- The hooks' optimistic paths are tested against an in-memory fake index (`src/test/fakeClient.ts`).
- `welcome/first-run.test.tsx` covers Home's first run: the starts, the template search, the way back, and each start's name and description shown whole (no `truncate` or `line-clamp`).
- `HomeHero.test.tsx` covers the hero: greeting, pills, what the app makes, Help and close, and its count asked beside Home's items read.
- `hero/WorkKinds.test.tsx` covers what the hero pictures: each app's kinds, one per app under All, the same structure for every app, the template links, and the brand colours.
- `explorer/home/` holds the dashboard's tests: `homeDashboard`'s each-item-once rule and its CPU-time guard, Continue and Pinned (pin, unpin, the full dialog, reorder), the widgets, Edit Layout and the saved layout.
- `data/homeReads.test.tsx` counts Home's requests (one items read, one Shared page) and holds the folding: one request a tick, cancelled only when every asker lets go, and the old reads from an index that answers no fold.
- `perf.test.tsx` renders 2,000 items in each layout under a time budget, and holds the Cards layout to a screenful
  of cards after all 2,000 are revealed.
- `explorer/audit/audit-log.test.tsx` covers the Audit Log: admins only, closed until opened, every filter as the
  read takes it, Show More and its failure, the empty, no-match, refused and failed states, and Export CSV across
  files, its cap and a failure, with 50,000 rows joined under a CPU budget. `explorer/audit/rows.test.ts` holds
  what each row says.
