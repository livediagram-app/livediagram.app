// The contract of the index's internal doors into an app's items (./internal): the handlers an app supplies, what
// they are given and answer, and the export door's formats and ETags. Re-exported from ./internal.
import type { KeyChoice } from '@liveworkspace/api-kit/service-keys';
import type {
  AutomationDoorGrants,
  AutomationStepHandler,
  AutomationTargetHandler,
} from './automation-step-door';
import type { PlanSendHandler } from './plan-send-door';
import type { KnowledgeSendHandler } from './knowledge-send-door';
import type { PlanDiagramDrawHandler, PlanDiagramHandler } from './plan-diagram-door';
import type { DiagramFromGraphInput } from '@liveworkspace/index-client';
import type {
  AccessGrantedNotice,
  AccessRequestedNotice,
  ApprovalNotice,
  CommunityStateAnswer,
  CommunityStateAsk,
  ConnectedTabWrite,
  ItemNotice,
  ItemStanding,
  Level,
} from '@liveworkspace/index-client';
import type { ConnectedTabOutcome, DisconnectedTabOutcome } from './connected-tabs';
import type {
  MigrationApp,
  MigrationDoorAnswer,
  MigrationPersonAnswer,
  MigrationPersonPayload,
  MigrationRoomPayload,
} from '@liveworkspace/migration';
import type { DataExportHandlers } from './data-export-door';
import type { SheetSourceHandlers } from './sheet-source-doors';
import type { KnowledgeSourceHandlers } from './knowledge-source-doors';

export const JOINED_TELEMETRY_TYPE: Record<Level, 'View' | 'Participate' | 'Edit'> = {
  view: 'View',
  participate: 'Participate',
  edit: 'Edit',
};

export const MAX_ID = 200;
export const MAX_CODES = 500;

// Who copies an item, the link they came in by, and the address they copied from (the visitor's, as the index saw
// it; null when it did not know), for anything the app counts per network.
export type Copier = { by: string | null; code: string | null; ip: string | null };

// An address as the index forwards it: IPv4 or IPv6 text, nothing longer.
export const IP_TEXT = /^[0-9A-Fa-f:.]{2,45}$/;

export type CopyOutcome = { tabs: number; items: number } | 'not_found' | 'conflict';

// ---------- The export door (liveworkspace/docs/specs/006-media/previews.md "The export door") --------------------------------------

// What an item can be exported as. `svg`: the first tab (or `tabId`) drawn, the platform's previews. `file`: the
// item's whole-item envelope as JSON text, the Drive mirror's file (`tabId` and `code` play no part).
export const EXPORT_FORMATS = ['svg', 'file'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

// The reader's appearance a drawing is asked for (previews.md "The export door"), for an app whose drawing depends
// on one. The browser address names the same two (@liveworkspace/media PREVIEW_APPEARANCES).
export const EXPORT_APPEARANCES = ['light', 'dark'] as const;
export type ExportAppearance = (typeof EXPORT_APPEARANCES)[number];

export const isExportAppearance = (value: unknown): value is ExportAppearance =>
  typeof value === 'string' && (EXPORT_APPEARANCES as readonly string[]).includes(value);

export type ExportQuery = {
  format: ExportFormat;
  // One tab, or null for the first.
  tabId: string | null;
  // The public link (a Community post's) the reader came in by: the app draws what that link may show, or refuses
  // (`not_found`) when it shows nothing now. Null for everyone else.
  code: string | null;
  // The reader's appearance (`svg` only): null draws as the app does with no reader.
  appearance: ExportAppearance | null;
  // The version the caller already holds (`If-None-Match`): `unchanged` when it is still the content's, undrawn.
  ifVersion: number | null;
};

// `version`: the content's last save (epoch ms), sent back as the ETag.
export type ExportResult =
  | { status: 'ok'; body: string | Uint8Array; contentType: string; version: number }
  | { status: 'empty'; version: number }
  | { status: 'unchanged'; version: number }
  | { status: 'not_found' };

export const isExportFormat = (value: unknown): value is ExportFormat =>
  typeof value === 'string' && (EXPORT_FORMATS as readonly string[]).includes(value);

// An ETag of a version, and the version an If-None-Match names (weak or strong, the first of a list).
export const exportEtag = (version: number): string => `"${version}"`;
export function etagVersion(header: string | null): number | null {
  const first = header?.split(',')[0]?.trim().replace(/^W\//, '');
  const match = first ? /^"(\d{1,16})"$/.exec(first) : null;
  return match ? Number(match[1]) : null;
}

export type InternalItemHandlers = {
  // Drop everything the item stores (its Durable Object, and anything the app keeps beside it).
  purge: (itemId: string) => Promise<unknown>;
  // End the sessions of these share codes; answers how many closed. `rescoped`: reload into what the link opens.
  revoke?: (itemId: string, codes: string[], reason: 'revoked' | 'rescoped') => Promise<number>;
  // Copy the content (or one tab of it) into a new item. `copier` says who copies (`by`, null from an index that
  // does not say) and the share link they came in by (`code`, null for their own or their team's item), so the
  // app can copy only what that person may read (another's comment authors, a published post's redactions).
  // `title` is the new item's title at the index, trimmed and at most TITLE_MAX (null from an index that does not
  // send it): the app keeps it as the copy's name, so the copy's first open shows what the Explorer lists.
  copy?: (
    from: string,
    to: string,
    tabId: string | null,
    copier: Copier,
    title: string | null,
  ) => Promise<CopyOutcome>;
  // A notice for the app's emails, run off the index's path (waitUntil).
  notice?: (itemId: string, notice: ItemNotice) => Promise<unknown>;
  // An approval request (approvals.md "The email"): the app emails the approvers, off the index's path.
  approvalRequested?: (itemId: string, notice: ApprovalNotice) => Promise<unknown>;
  // Request Access (request-access.md "The emails"): someone asked for access, the app emails the recipients; a
  // manager granted it, the app emails the requester. Off the index's path.
  accessRequested?: (itemId: string, notice: AccessRequestedNotice) => Promise<unknown>;
  accessGranted?: (itemId: string, notice: AccessGrantedNotice) => Promise<unknown>;
  // A closed account (the index's person purge): what the app keeps for the person beside their items (images,
  // claims), dropped. Idempotent.
  personClosed?: (personId: string) => Promise<unknown>;
  // A guest became an account (the index's merge): what the app keeps for the guest beside their items (images,
  // a per-person store) moves to the account. Idempotent. An app with nothing to move leaves it out and the door
  // just confirms. `legacy`: a returning guest of the old livediagram.app claiming its migrated work
  // (docs/migration.md step 6), where `intoId` may be another guest (the browser's new one) as well as an account.
  personMerged?: (
    guestId: string,
    intoId: string,
    options: { legacy: boolean },
  ) => Promise<unknown>;
  // Their name off one item they worked in that outlives them (anonymise.ts), and the names of the guests merged into
  // them (`guestIds`, at most 32, never the person), treated as the person's own. Idempotent.
  anonymise?: (itemId: string, personId: string, guestIds: readonly string[]) => Promise<unknown>;
  // An AI tool's last token was revoked (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Revoking an AI
  // tool's token"): the item forgets the person's tool named `client` (the token's name) and hands back what it was
  // given. Idempotent. Without it the door is a 404.
  assistantRevoked?: (itemId: string, personId: string, client: string) => Promise<unknown>;
  // The item drawn as a file (the export door). Read only: nothing is cached or written on the app's side.
  export?: (itemId: string, query: ExportQuery) => Promise<ExportResult>;
  // A new item for `owner` from a file (the Drive mirror's import door): fresh ids throughout, registered in the
  // index as the owner's personal item in `folderId`. Refuses a file of another kind or that doesn't parse
  // (`invalid_file`) and one past the app's item limits (`too_large`).
  import?: (input: ImportInput) => Promise<ImportResult>;
  // A workbench pairing was unpaired, its token revoked or its account closed (liveworkspace/docs/specs/011-workbench/workbench.md
  // "Ending access"): close that pairing's sessions in the item's room. Answers whether the room was reached.
  workbenchClose?: (itemId: string, pairingId: string) => Promise<boolean>;
  // An API token was revoked (liveworkspace/docs/specs/003-accounts/accounts.md "API tokens"): close the sockets its
  // room tickets opened in the item's room (an MCP server's live view). The same door as workbenchClose, its body
  // naming `tokenId` instead. Answers whether the room was reached.
  tokenClose?: (itemId: string, tokenId: string) => Promise<boolean>;
  // Where the item stands at the index after an archive, move out, trash or restore (one-explorer-contracts.md "Where an
  // item stands"): the app stops work it does on its own clock for the item while it is put away. An app without it
  // answers 200 and does nothing; one that throws answers 503, which the index logs and drops.
  standing?: (itemId: string, standing: ItemStanding) => Promise<unknown>;
  // The item's new name after a rename at the index (one-explorer-contracts.md "An item's name", Work Tracker 1567):
  // the app names the item's content so and tells the editors open on it, so the editor's name (and its browser tab's)
  // is the Explorer's. An app without it answers 200 and does nothing; one that throws answers 503, which the index
  // retries once, then logs and drops.
  renamed?: (itemId: string, title: string) => Promise<unknown>;
  // An old livediagram.app document's part into the item's room (the migration door, docs/migration.md): one
  // Durable Object call, one transaction (migration-room.ts writeMigratedRoom). The payload is checked for shape,
  // version, app and id before it is called. Throws MigrationTabTooLarge (migration-door.ts) for a tab over the
  // app's tab cap, which the door answers 413 naming the tab.
  migrate?: (payload: MigrationRoomPayload) => Promise<MigrationDoorAnswer>;
  // What the app keeps for one old livediagram.app person beside their items (the person migration door,
  // docs/migration.md): their shape libraries into their store, added once, never updated. Checked for shape,
  // version, app and person before it is called. An app with nothing to take leaves it out and the door is a 404.
  migratePerson?: (payload: MigrationPersonPayload) => Promise<MigrationPersonAnswer>;
  // The index's reverse write of a connected tab (connected-tabs.ts appendConnectedTab): one tab, loose, at the end of
  // the item's tab bar, the same connection id again answering the tab it made. An app without it answers 404.
  connectedTab?: (itemId: string, write: ConnectedTabWrite) => Promise<ConnectedTabOutcome>;
  // The index's removal of a linked tab whose pair was removed in the other file (connected-tabs.ts
  // removeConnectedTabOf, Connect as tabs): the tab holding the connection, if any. An app without it answers 404.
  disconnectedTab?: (itemId: string, connectionId: string) => Promise<DisconnectedTabOutcome>;
  // A rule's step in another app acting on this item as its author (automation-step-door.ts), called once the
  // author's grant is checked. An app that is no target answers 404, as does one without `verifyGrant`.
  automationStep?: AutomationStepHandler;
  // What this item offers a step's pickers (its boards, pages, templates or tabs), the author's grant checked.
  automationTarget?: AutomationTargetHandler;
  // Send to Plan's cards made in this plan as the person (plan-send-door.ts), their grant checked. liveplanner alone.
  planSend?: PlanSendHandler;
  // Send to Knowledge Base's section written, or a page's headings read, as the person (knowledge-send-door.ts), their
  // grant checked. liveknowledge alone.
  knowledgeSend?: KnowledgeSendHandler;
  // Diagrams and Plans (plan-diagram-door.ts, liveworkspace/docs/specs/004-index/diagrams-and-plans.md): liveplanner's
  // make, graph, watch and edit as the person, and livediagram's draw of a plan's board. Elsewhere a 404.
  planDiagram?: PlanDiagramHandler;
  drawPlanDiagram?: PlanDiagramDrawHandler;
  // Start a Call Here (item-calls.md): this Space is a call about an item, its id kept by the room, which then tells
  // the index who is in it. livehuddle alone; an app without it answers 404. `null`: the call there ended, so the room
  // drops the id.
  itemCall?: (spaceId: string, callId: string | null) => Promise<void>;
  // Where Community posts' items stand, as the index reads them (the app's index client `communityStates`), for the
  // Community's sweep. An app without it answers 404.
  communityStates?: (posts: CommunityStateAsk[]) => Promise<CommunityStateAnswer[]>;
  // A new item for `owner` from one of the app's templates (template-item.ts `itemFromTemplate`), a project kit's
  // part (liveworkspace/docs/specs/004-index/kits.md "The apps' door"). An app without it answers 404.
  fromTemplate?: (input: TemplateInput) => Promise<TemplateResult>;
  // Send to Diagram's new canvas for `owner`, drawn from another app's graph (graph-item.ts,
  // liveworkspace/docs/specs/004-index/send-to-diagram.md). livediagram alone; elsewhere a 404.
  fromGraph?: (input: DiagramFromGraphInput) => Promise<GraphItemResult>;
} & DataExportHandlers &
  SheetSourceHandlers &
  KnowledgeSourceHandlers;

// The import door's body (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The apps"): whose item it is (an account id,
// never a guest), the folder of theirs it goes in (null: the top), its name, and the file's text.
export type ImportInput = { owner: string; folderId: string | null; name: string; file: string };

export type ImportResult =
  { status: 'ok'; id: string } | { status: 'invalid_file' } | { status: 'too_large' };

// The template door's body: whose item it is (an account id), the folder of theirs it goes in (null: the top), its
// name, and the template's kind, as the app's `/new?template=` takes it.
export type TemplateInput = {
  owner: string;
  folderId: string | null;
  name: string;
  template: string;
  // The template's first tab alone, with no example cards (kits.md "The apps' door"): Send to Plan's New Plan.
  bare?: boolean;
  // A file for the new Space's Screens (kits.md "The apps' door", Work Tracker 1427): a call's Document Room opens
  // with the call's item on its wall. livehuddle's alone; other apps ignore it.
  screen?: TemplateScreen;
};

/** The file a template door puts on every Screen: its app (one a live embed shows), its index id and its name. */
export type TemplateScreen = { app: string; itemId: string; name: string };

export type GraphItemResult =
  // `tabId`: the tab drawn (absent for a new item's first tab, which the app names itself).
  | { status: 'ok'; id: string; tabId?: string }
  // An existing item (`itemId`) the app holds nothing for.
  | { status: 'not_found' }
  | { status: 'invalid_graph' }
  | { status: 'invalid_file' }
  | { status: 'too_large' };

export type TemplateResult = { status: 'ok'; id: string } | { status: 'unknown_template' };

// The largest import body the door reads: a Durable Object RPC message's cap, which an item's content crosses whole.
// A bigger body is refused by its Content-Length before it is read.
export const IMPORT_MAX_BYTES = 32 * 1024 * 1024;
// The longest item name the import door takes; each app shortens it further to its own cap.
export const IMPORT_NAME_MAX = 1000;

export type InternalItemsOptions = {
  // Each key is one value or the list `serviceKeys(env, NAME)` gives (`NAME` and `NAME_NEXT`, while a rotation runs:
  // liveworkspace/docs/specs/001-platform-scope/service-keys.md).
  key: KeyChoice;
  // The app's name as the migration's payloads carry it (`MigrationRoomPayload.app`): needed by the migration door.
  app?: MigrationApp;
  // The app's MIGRATION_KEY, which the migrate tool calls with (docs/migration.md "Tooling"): the migration door
  // alone. Set only for the migration, and removed after it.
  migrationKey?: KeyChoice;
  // A second key the export door alone takes: the app's MEDIA_KEY, which liveworkspace's previews call it with.
  exportKey?: KeyChoice;
  // The app's DRIVE_KEY, which liveworkspace's Drive mirror calls with: the export door and the import door alone.
  driveKey?: KeyChoice;
  // The app's DATA_EXPORT_KEY, which liveworkspace's data export calls with: the export door alone, every format.
  dataExportKey?: KeyChoice;
  // The app's COMMUNITY_KEY, which the Community service's sweep calls with: the community-states door alone.
  communityKey?: KeyChoice;
  handlers: InternalItemHandlers;
  // The app's grant check (its index service's `verifyGrant`, bound to its env): the automation doors and Send to Plan's.
  verifyGrant?: AutomationDoorGrants;
  waitUntil?: (promise: Promise<unknown>) => void;
};
