// The index's wire shapes (liveworkspace/docs/specs/004-index/one-explorer-contracts.md). Times are epoch milliseconds,
// except in tokens, which keep JWT seconds.

import type {
  AccountEventType,
  App,
  AppEventType,
  EventApp,
  EventType,
  ItemAgentVia,
  ItemOwner,
  ItemSource,
  ItemView,
  Kind,
  Level,
  ShareLinkExpiry,
  TeamAuditEventType,
} from './constants';
import type { InboxAccessRequest, InboxShare } from './access-requests';
import type { InboxUpdate } from './updates';
import type { InboxCallInvite } from './item-calls';

export type ItemSummary = {
  elements?: number;
  comments?: number;
  bytes?: number;
  mode?: string;
  // Nothing to draw: no tab, or an empty first tab (no preview is asked for, liveworkspace/docs/specs/006-media/previews.md).
  empty?: boolean;
  // Whether any tab holds anything (an element, a page, a form). False, the index's daily clean-up moves the item to
  // the Trash once it has been unchanged for EMPTY_ITEM_STALE_MS.
  hasContent?: boolean;
  // Anyone can find it: listed in a public gallery (livediagram's Community). The Explorer's Public badge.
  public?: boolean;
  [k: string]: unknown;
};

export type TrashReason = 'deleted' | 'empty';

export type Item = {
  id: string;
  app: App;
  kind: Kind;
  title: string;
  // The person who owns it.
  ownerId: string;
  // Owned by a team when set: every joined member edits.
  teamId: string | null;
  folderId: string | null;
  source: ItemSource | null;
  // App-defined creation intent (e.g. "plan:board"), for filters and defaults.
  intent: string | null;
  createdAt: number;
  // Last content or title change.
  updatedAt: number;
  trashedAt: number | null;
  trashReason: TrashReason | null;
  // In the Trash: when the daily sweep purges it, by its space's owner's tier (one-explorer-contracts.md "How long the
  // Trash keeps an item"); null out of it. Always sent by the index; absent (an older index) reads as trashedAt + 30
  // days (`trashPurgeDueAt` in @liveworkspace/api-schema/trash).
  purgeAt?: number | null;
  // In its owner's Archived since (one-explorer-contracts.md "Archived"): it opens nowhere until moved out. Always
  // sent by the index; absent reads as not archived.
  archivedAt?: number | null;
  summary: ItemSummary;
  // For the person asking:
  access: Level;
  lastOpenedAt: number | null;
  // Hidden from the person's Recent (and Most Used) by Hide from Recent. Always sent by the index.
  hiddenFromRecent?: boolean;
  // The share code, when they reach it only through a link.
  sharedVia: string | null;
  // For an item the person manages (owner or team): it has a live share link. Always sent by the index.
  hasLinks?: boolean;
  // Most Used only: the distinct days in the window the person opened it.
  useDays?: number;
  // Most Used only: how many times the person opened it in the window (what Most Used ranks by).
  useOpens?: number;
  // Most Used only: the opens on each of the window's UTC days, the oldest first and today last (Home's day chart).
  useHistory?: number[];
};

export type Folder = {
  id: string;
  name: string;
  parentId: string | null;
  teamId: string | null;
  ownerId: string;
  createdAt: number;
  updatedAt: number;
};

export type ShareLink = {
  code: string;
  itemId: string;
  level: Level;
  // The one tab it opens, or null for every tab.
  tabId: string | null;
  // The lifetime chosen when it was made, kept so Extend re-applies it.
  expiry: ShareLinkExpiry;
  // When it stops working; null for never. A past one is listed but opens nothing.
  expiresAt: number | null;
  createdAt: number;
  // A public link (a Community post's): it never asks for the item's share password; while one is set it opens
  // nothing (404), as if the post were closed. Absent from an older index: false.
  public?: boolean;
  // A connected tab's pass (connected-tabs.md): the item whose tab it was made for, for the Share dialog's
  // "Connected from <host>". Only on the item's own share list; absent for any other link.
  connection?: ShareLinkConnection;
};

export type ShareLinkConnection = { hostItemId: string; hostApp: App; hostTitle: string };

// An item shared with me through a link I opened.
export type SharedWithItem = {
  item: Item;
  code: string;
  level: Level;
  tabId: string | null;
  lastSeenAt: number;
};

export type PlacementDefault = { key: string; folderId: string };

// What an item pushes about one comment thread (`PUT /app/items/:id/collab/:tabId`).
export type CollabThreadInput = {
  elementId: string;
  elementLabel: string;
  resolved: boolean;
  commentCount: number;
  // Who wrote in it themselves.
  participantIds: string[];
  mentionedIds: string[];
  // Who wrote in it only through an agent (an API token): they reach the thread as a participant does, but it is
  // not "you commented", so an agent's question waits on them. Absent: none.
  agentIds?: string[];
  latestText: string;
  latestAuthorName: string;
  // The latest author's colour (a CSS colour), for their avatar; '' for none.
  latestAuthorColor?: string;
  // Who wrote the latest comment, and who resolved the thread, when the app knows: the event log's
  // `commented` and `comment_resolved` say who. Unknown, the card names `latestAuthorName` or no one.
  latestAuthorId?: string | null;
  resolvedById?: string | null;
  // Who mentioned each person in `mentionedIds`: the author of the latest comment that mentioned them (a comment
  // mentioning its own author names no one), so a later reply never changes it. Absent: unknown.
  mentionedBy?: Record<string, CollabMentioner>;
  // The assistant's name when the latest comment is an agent's (an API token's); absent for a person's
  // (inbox-reading.md "AI comments").
  latestAgent?: string;
  // `quiet`: only agents wrote in it and none asked (listed in nobody's Inbox); `ask`: an agent's comment asking for a
  // response is newer than every person's. Absent: neither, or an app from before.
  aiState?: 'quiet' | 'ask';
  firstAt: number;
  latestAt: number;
  // A card's thread rather than an element's (pushed under COLLAB_CARDS_TAB, `elementId` the card's id).
  card?: CollabCard | null;
};

/** A card in an item (a Plan card), as the Inbox lists it: its number, type and title, and the board that shows
 *  it, where its row opens it (null: no board shows it, and the row opens the item at the card). */
export type CollabCard = {
  // The card's id, when the row's `elementId` is not the card's own: one of its comment threads, whose element is the
  // thread (one-explorer-contracts.md "What an item pushes").
  id?: string;
  key: number | null;
  // Its number as its plan shows it, with its card type's prefix ("WI-100"), worked out by the app from the plan's
  // card types as it pushes: readers across items have none. Absent from an older push, or for an app with no
  // prefixes: readers show `cardNumber(card)` ("#100" then).
  ref?: string;
  // The card type's id, and its name as the app shows it ("Task").
  type: string;
  typeLabel: string;
  title: string;
  board: { tabId: string; elementId: string; title: string; tabName: string } | null;
  // The column on that board holding the card's status as of the item's latest push (it pushes again when the card
  // moves or the board changes): its name, its colour (#rrggbb) when it has one, whether it is a done column. Null
  // or absent when no column holds it (an All Cards board, a deleted column), or from an older push.
  column?: CardColumn | null;
  // The card's Start and Due days (`YYYY-MM-DD`), on an assigned card's action: what the person's calendar feed shows
  // (one-explorer-contracts.md "Calendar feeds"). Absent when the card has none, or from an older push.
  start?: string;
  due?: string;
};

export type CardColumn = { name: string; color?: string; done: boolean };

/** Who mentioned someone in a thread: their id (null when the comment had none), name and avatar colour. */
export type CollabMentioner = { id: string | null; name: string; color?: string };

export type ActionStatus = 'open' | 'done' | 'wont-do';

export type CollabActionInput = {
  elementId: string;
  actionId: string;
  elementLabel: string;
  name: string;
  // The action's notes, one line of which the Inbox shows; '' for none.
  description?: string;
  status: ActionStatus;
  assigneeId: string | null;
  // The names shown on the row ("Assigned by Ada"); null when unknown.
  assigneeName?: string | null;
  assignerId: string;
  assignerName?: string | null;
  teamId: string | null;
  // Who closed it, when the app knows (the event log's `action_done`); unknown, its assignee.
  doneById?: string | null;
  // The action's due day (`YYYY-MM-DD`, a calendar day with no zone), which its Inbox row says; absent when it has
  // none. A card's due day rides in `card.due`.
  due?: string;
  createdAt: number;
  updatedAt: number;
  // An open card assigned to someone rather than an element's action (pushed under COLLAB_CARDS_TAB, `elementId`
  // and `actionId` the card's id).
  card?: CollabCard | null;
};

// `tabName`: the tab's name, shown on its rows ("Board · Sprint 4"); omitted under COLLAB_CARDS_TAB.
export type CollabPush = {
  tabName?: string;
  threads: CollabThreadInput[];
  actions: CollabActionInput[];
  // The tab's pending suggested edits (at most COLLAB_MAX_SUGGESTIONS), replacing its suggestion rows as `threads`
  // replace its threads; absent is none, so an app without suggestions never sends it.
  suggestions?: CollabSuggestionInput[];
};

/** How a suggested edit changes its page: `replace` swaps the passage `before` for `after`; `append` adds `after` at
 *  the page's end (`before` empty). */
export type CollabSuggestionKind = 'replace' | 'append';

/** A suggested edit waiting on a page (one-explorer-contracts.md "What an item pushes"): an agent's change a person
 *  accepts or dismisses in the app. `ownerId` is the person it waits on, null for the item's owner; `agent` who
 *  suggested it as the app names them ("Claude"); `before` and `after` cut to COLLAB_SUGGESTION_TEXT_MAX, `reason` to
 *  COLLAB_SUGGESTION_REASON_MAX. */
export type CollabSuggestionInput = {
  id: string;
  ownerId: string | null;
  agent: string;
  reason: string;
  kind: CollabSuggestionKind;
  before: string;
  after: string;
  createdAt: number;
};

/** A form on one tab of an item and how many responses it has taken (`PUT /app/items/:id/forms/:tabId`); `form:
 *  null` takes it off the Inbox (unpublished, or the tab gone). */
export type CollabFormInput = {
  heading: string;
  // The tab of the board its responses land on, where its row opens; null opens the form's own tab.
  boardTabId: string | null;
  responses: number;
  latestAt: number;
  // The live link's public code, so `formByCode` finds this form. Left out, the form keeps the code it has.
  code?: string;
};

/** Where a live form's public code points (`GET /app/forms/:code`). */
export type CollabFormPlace = { itemId: string; tabId: string };

/** A person has seen a form's first `seen` responses (`PUT /app/items/:id/forms/:tabId/seen`). */
export type CollabFormSeen = { personId: string; seen: number };

// An Inbox row: where it is, so opening it goes to that app; `itemTeamId` is the team whose library holds the item.
type InboxPlace = {
  app: App;
  itemId: string;
  itemTitle: string;
  itemTeamId: string | null;
  tabId: string;
  tabName: string;
};

export type InboxThread = InboxPlace &
  Omit<
    CollabThreadInput,
    | 'participantIds'
    | 'mentionedIds'
    | 'agentIds'
    | 'latestAuthorColor'
    | 'card'
    | 'mentionedBy'
    | 'latestAgent'
    | 'aiState'
  > & {
    latestAuthorColor: string;
    card: CollabCard | null;
    // Who mentioned the reader, when they are mentioned and the app said who; absent or null otherwise.
    mentionedBy?: CollabMentioner | null;
    // Why the person sees it: they are @-mentioned in it, they commented in it, the item is theirs.
    mentionsYou: boolean;
    youCommented: boolean;
    onYourItem: boolean;
    // The assistant's name when the latest comment is an agent's; absent or null for a person's.
    latestAgent?: string | null;
    // An agent's comment asks for a response and no person has written since (inbox-reading.md "AI comments").
    asks?: boolean;
  };
export type InboxAction = InboxPlace &
  Omit<CollabActionInput, 'description' | 'assigneeName' | 'assignerName' | 'card'> & {
    description: string;
    assigneeName: string | null;
    assignerName: string | null;
    card: CollabCard | null;
  };

/** A form with responses the person hasn't seen, on an item they own or reach through a team. */
export type InboxForm = {
  app: App;
  itemId: string;
  itemTitle: string;
  itemTeamId: string | null;
  tabId: string;
  heading: string;
  boardTabId: string | null;
  unseen: number;
  latestAt: number;
};

// A folder's newest items (at most FOLDER_PREVIEW_ITEMS) and how many live items it holds directly, counted up to
// FOLDER_PREVIEW_COUNT_CAP; and `apps`, each app's live items in it and every folder under it (an app with none left
// out), every app whatever the filter, FOLDER_PREVIEW_COUNT_CAP items in all. Optional: an index from before it
// sends none.
export type FolderPreview = {
  folderId: string;
  itemCount: number;
  items: Item[];
  apps?: Partial<Record<App, number>>;
};

/** A pending suggested edit on a page the reader owns (one-explorer-contracts.md "Inbox"), on a live item they reach.
 *  `tabName` is the page's name. */
export type InboxSuggestion = InboxPlace & {
  suggestionId: string;
  agent: string;
  reason: string;
  kind: CollabSuggestionKind;
  before: string;
  after: string;
  createdAt: number;
};

export type InboxResponse = {
  threads: InboxThread[];
  actions: InboxAction[];
  forms: InboxForm[];
  // Open access requests on items the reader manages (request-access.md); absent from an index before them.
  accessRequests?: InboxAccessRequest[];
  // The reader's own requests granted lately (inbox-notices.md); absent from an index before them.
  shares?: InboxShare[];
  // Suggested edits waiting on the reader's pages (Work Tracker 1362); absent from an index before them.
  suggestions?: InboxSuggestion[];
  // Updates on pages the reader watches (one-explorer-contracts.md "Inbox"); absent from an index before them.
  updates?: InboxUpdate[];
  // A rule's Notify steps to the reader, newest first (automations.md "Steps in other apps"); absent from an index
  // before them.
  notices?: InboxAutomationNotice[];
  // Invites to calls about items the reader reaches (item-calls.md "Invites"); absent from an index before them.
  calls?: InboxCallInvite[];
  // The reader's read state (inbox-reading.md "Read and unread"): absent for a guest and from an index before it.
  read?: InboxReadState;
};

/** Read and unread as the index keeps them: `before` the reader's last Mark All Read (0 for never), `at` the time
 *  each listed row was read at by its key (`inboxRowKey`), 0 for one marked unread. */
export type InboxReadState = { before: number; at: Record<string, number> };

/** A change to the reader's read state (`PUT /inbox/read`): rows read at their time, rows marked unread, or every
 *  row read. */
export type InboxReadChange = {
  read?: { key: string; at: number }[];
  unread?: string[];
  all?: true;
};

// One Notify step's notice: the item whose rule sent it, the rule's name and its text.
export type InboxAutomationNotice = {
  id: string;
  app: App;
  itemId: string;
  itemTitle: string;
  rule: string;
  text: string;
  at: number;
};

// A person's calendar feed in one app (one-explorer-contracts.md "Calendar feeds"): when its link was made. The token
// is never the index's; only its hash is kept.
export type CalendarFeedRow = { createdAt: number };

export type CalendarFeedRead = { feed: CalendarFeedRow | null };

// One open card assigned to the person, with a Start or Due day, on a plan they own or reach through a team.
export type CalendarCard = {
  itemId: string;
  itemTitle: string;
  cardId: string;
  card: CollabCard;
  updatedAt: number;
};

// The grant: an ES256 JWT signed by the index.
export type GrantClaims = {
  iss: string;
  // The item's app.
  aud: App;
  // `user_…`, `guest_…`, or `link:<code>` for a link visitor with no identity.
  sub: string;
  item: string;
  level: Level;
  tab: string | null;
  team: string | null;
  // The item's owner as the index has it now. Absent from a grant signed before the index named it.
  owner?: string;
  // Set on a grant for an item in the Trash (only its owner and team are granted one): the app answers it as
  // trashed (410 `document_trashed` on livediagram), not as missing.
  trashed?: true;
  // The share code the access came through, whoever holds the grant (a person who opened the link before
  // included), so an app never has to take the caller's word for it. Absent for the owner and the team.
  link?: string;
  iat: number;
  // The same moment as `iat` in epoch milliseconds (one-explorer-contracts.md "Grants"). Absent from a grant signed
  // before the index added it: such a grant orders only to the second.
  iatMs?: number;
  exp: number;
  jti: string;
};

// A guest token, minted by liveworkspace accounts.
export type GuestTokenClaims = {
  iss: string;
  // The client's API resource.
  aud: string;
  sub: `guest_${string}`;
  kind: 'guest';
  iat: number;
  exp: number;
};

export type GrantResponse = {
  grant: string;
  level: Level;
  tabId: string | null;
  // Epoch ms.
  expiresAt: number;
  // The item is in the Trash (as the grant's `trashed` claim says).
  trashed?: true;
  // The share code the access came through (the grant's `link` claim), sent or not: a visitor reopening the item by
  // its own address is still that link's visitor. Absent for the owner and the team.
  link?: string;
};

export type Page<T, K extends string> = { [key in K]: T[] } & { nextCursor: string | null };

// The Explorer's filters (its lens), on GET /items and GET /shared. Values of one filter combine with or;
// filters combine with and.
export type ItemFilters = {
  // Only these apps' items (or-ed); with `app` as well, both must hold.
  apps?: readonly App[];
  // Words, each found in the title or the item's folder's name, taken literally.
  q?: string;
  // Only items made this way (`ai`: by an AI tool through MCP).
  source?: readonly ItemSource[];
  // Changed at or after this time (epoch ms).
  since?: number;
  // The asker's own items, or other people's.
  owner?: ItemOwner;
  // The last word of the creation intent (FILTER_VALUES_MAX at most; INTENT_WORD each).
  intent?: readonly string[];
  // The mode the item's app last reported (`summary.mode`: livediagram's `diagram`, `draw`, `workshop`).
  modes?: readonly string[];
  // Where it lives: `mine`, `shared` (reached through a link) or `team:<id>` of a joined team.
  space?: readonly string[];
};

export type ItemListQuery = ItemFilters & {
  app?: App;
  view?: ItemView;
  folder?: string;
  // With `folder`: its subfolders' items too, at any depth.
  deep?: boolean;
  // A team id, or `personal` for only my own items. Unset: mine and every team I have joined.
  team?: string;
  limit?: number;
  cursor?: string;
  // Recent's first page only: also up to this many (MOST_USED_MAX) Most Used items, as `mostUsed`.
  used?: number;
  // A first page only, Home's other reads in the same request: the live items in every space you are in (My Work
  // and each of your teams, in `app`) counted up to this many (LIST_LIMIT_MAX), as `mine`; and whether you can open anything at all in `app`, as `any`.
  mine?: number;
  any?: boolean;
  // A first page only: also up to this many (NEWEST_MAX) live items from your own space and each of your teams', in
  // `app`, the most recently made first, as `newest` (Home's New).
  newest?: number;
  // A first page only: also Home's dashboard (home-dash.ts), Live Now over the past hour, as `dash=1`.
  dash?: boolean;
};

/** The count of every space's items beside a first page (`mine`): up to the cap asked, and whether there are more. */
export type MineCount = { count: number; more: boolean };

export type SharedListQuery = ItemFilters & { app?: App; limit?: number; cursor?: string };

export type CreateItemInput = {
  // The id the client minted (an offline item synced up, an API client's); the index makes one without it.
  id?: string;
  app: App;
  title?: string;
  folderId?: string | null;
  teamId?: string | null;
  intent?: string | null;
  source?: ItemSource | null;
  // The agent an API client's create was made by, for its `created` event (Work Tracker 1381).
  agent?: ItemAgent | null;
  // An item kept offline in one browser, put back in the cloud under its own id: its History says `synced`
  // rather than `created`.
  synced?: boolean;
};

export type UpdateItemInput = { title?: string; folderId?: string | null; teamId?: string | null };

export type CreateFolderInput = {
  // Optional: a client-made UUID, so a new folder can show before the answer.
  id?: string;
  name: string;
  parentId?: string | null;
  teamId?: string | null;
};
export type UpdateFolderInput = { name?: string; parentId?: string | null };

export type CreateShareLinkInput = {
  level?: Level;
  tabId?: string | null;
  expiry?: ShareLinkExpiry;
  // A public link (ShareLink.public): closed, not asking, while the item has a share password.
  public?: boolean;
};
export type UpdateShareLinkInput = { level?: Level; tabId?: string | null };

// Who may open an item's links, one rule over every link as its password is (one-explorer-contracts.md "Sharing and
// access"): `requireAccount`, signed-in accounts only (no guests); `domains`, only accounts with a verified email at
// one of them (which implies `requireAccount`). Off: anyone holding a link, as before.
export type ShareSignInRule = { requireAccount: boolean; domains: string[] };

export const SHARE_SIGN_IN_OFF: ShareSignInRule = { requireAccount: false, domains: [] };

// `GET /items/:id/share`. `signIn` and `suggestedDomain` are absent from an older index: off and none.
export type ShareLinksAnswer = {
  links: ShareLink[];
  passwordSet: boolean;
  signIn?: ShareSignInRule;
  // A team item's: the asker's own email domain, unless a public mail provider's; null otherwise.
  suggestedDomain?: string | null;
  // A team item's: its team's name as the asker's token gives it; null otherwise (absent from an older index).
  teamName?: string | null;
};

// `PUT /items/:id/share-sign-in`: the rule, its domains as a list or as the text typed (parseShareDomains).
export type ShareSignInInput = { requireAccount: boolean; domains: readonly string[] | string };

// A link visitor's credentials, sent as headers.
export type ShareAccess = { code: string; password?: string | null };

// `public`: a Community post's link (liveworkspace/docs/specs/006-media/previews.md). Absent from an index that predates it.
export type ShareResolution = { item: Item; level: Level; tabId: string | null; public?: boolean };

// `GET /items/:id`: the item, and how the caller reaches it: the one tab a link confines them to, and the public
// link's code when that is their only way in (liveworkspace/docs/specs/006-media/previews.md). Absent from an older index.
export type ItemRead = { item: Item; tabId?: string | null; publicCode?: string | null };

// One event in an item's History: what happened, by whom, as it was then. `title` is the item's name when it
// happened; `item` is the item as it is now (its name since, its place, its Trash).
export type ItemEvent = {
  id: string;
  app: EventApp;
  type: EventType;
  // Who did it: an account or guest id, or `deleted` once their account is closed. The index holds no
  // names; a report may carry one (`actorName`).
  actorId: string | null;
  actorName: string | null;
  itemId: string | null;
  title: string;
  // renamed: { from }; moved: { folderName, teamId } (null folderName: the top of the space);
  // shared: { level }; created: { source, copiedFrom, agent, via }; edited: { agent, via } for an agent's write
  // (none for a person's); commented: { text, count, reply };
  // comment_resolved: { text }; action_assigned: { action, assigneeId, assigneeName }; action_done: { action };
  // opened_by_visitor, copied_by_visitor: none (the actor is the visitor, null for one with no identity).
  detail: Record<string, string | null> | null;
  occurredAt: number;
  item: Item | null;
};

// `GET /items/:id/history`: one page of an item's events, newest first, kept EVENT_RETENTION_MS.
export type HistoryQuery = { limit?: number; cursor?: string };
export type HistoryPage = Page<ItemEvent, 'events'>;

// What an app reports about an item: `edited` by `actorId` at `at`, with the name the app knows them by.
export type AppEvent = {
  type: AppEventType;
  actorId: string;
  actorName?: string | null;
  // The agent that wrote for the person, when one did (Work Tracker 1381): its own event, named in History.
  agent?: ItemAgent | null;
  at: number;
};

/** An agent writing for its person: its name (its client's, else its token's) and the door it came through. */
export type ItemAgent = { name: string; via: ItemAgentVia };

// What liveworkspace accounts reports (`POST /internal/events`, its key): one team event, for its team's audit log.
// `id` is stable, so a resend lands on the same event.
export type AccountEvent = {
  id: string;
  type: AccountEventType;
  actorId: string | null;
  actorName?: string | null;
  // The team's name.
  title: string;
  detail?: Record<string, string | null> | null;
  at: number;
};

// The team audit log (liveworkspace/docs/specs/004-index/team-audit-log.md "Who reads it"): one row as a team admin
// reads it. A person is named by accounts now (`name` null when nobody is: a closed account's `deleted`).
export type TeamAuditPerson = { id: string; name: string | null };

export type TeamAuditEvent = {
  id: string;
  type: TeamAuditEventType;
  // The document's app; PLATFORM_APP for a team's own event and a webhook's.
  app: EventApp;
  // Who did it.
  actor: TeamAuditPerson | null;
  // Whom a team event is about (an invitee, a member removed or whose role changed).
  subject: TeamAuditPerson | null;
  itemId: string | null;
  // The document's, team's or webhook's name then.
  title: string;
  // As in the event log: shared: { level, public }; moved: { fromTeamId, teamId }; deleted: { reason };
  // webhook_*: { webhookId, kind, host }; team_*: { teamId, memberName, role, from, inviteeId, left, resent }.
  detail: Record<string, string | null> | null;
  occurredAt: number;
};

export type TeamAuditQuery = {
  team: string;
  // Who did it.
  person?: string;
  kind?: TeamAuditEventType;
  // Milliseconds: `from` inclusive, `to` exclusive.
  from?: number;
  to?: number;
  limit?: number;
  cursor?: string;
};

export type TeamAuditPage = Page<TeamAuditEvent, 'events'>;

// A CSV file of the log: its text, and where the next file starts when more rows matched than one holds.
export type TeamAuditCsv = { csv: string; nextCursor: string | null };

export type MergeRequest = { guestId: string; userId: string };
