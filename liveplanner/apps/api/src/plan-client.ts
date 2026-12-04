// The worker's way into a plan's Durable Object (docs/specs/015-api/api.md "Storage"): one typed stub per plan,
// its RPC methods with the plan id filled in. Every content read and write goes through here.
//
// Inside the plan's own Durable Object the same call is a plain method call on the room itself (plan-room.ts
// `localNamespace`), so code shared by the worker and the room (getProject's outline, the room relays) costs no
// hop there.

import type {
  AutomationStepAnswer,
  AutomationStepDoorCall,
  AutomationTargetDescription,
} from '@liveworkspace/index-client';
import type { IntakeDelivery, IntakeOutcome } from './email-intake/intake-delivery';
import type { Item } from '@liveplanner/items';
import type { CardThread } from '@liveplanner/project';
import type { ThreadOp, ThreadsRelay, ThreadWriteResult } from './plan-room/card-thread-store';
import type { PlanCopy, PlanOutline } from './plan-room/plan-content';
import type { CommunityShareInfo } from '@liveplanner/api-schema';
import type { Copier, PutAwayRefusal, StandingGrant } from '@liveworkspace/index-app';
import type {
  PlanDataAsk,
  PlanSendDoorAnswer,
  PlanSendDoorCall,
  PlanDiagramDoorCall,
  SheetRangeAsk,
  SourceChange,
} from '@liveworkspace/index-client';
import type { RouteIdentity } from './plan-room/plan-route';
import type { CalendarFeed } from './calendar/feed-store';
import type { FeedRead } from './calendar/feed-events';
import type { FeedRoomAnswer, FeedRoomCall } from './calendar/feed-room';
import type { HookAnswer, HookCall } from './plan-room/automations/automation-incoming';
import type { GithubRoomAnswer, GithubRoomCall } from './plan-room/github/github-room';
import type { ProjectFileImport } from './plan-room/project-file';
import type {
  ExportCommentsResult,
  PlanDataListResult,
  PlanDataResult,
  SheetListResult,
  SheetRangeResult,
  ExportQuery,
  ExportResult,
  ExportTablesResult,
  ShareAnswer,
  ShareMessage,
  SharedTabCopy,
} from '@liveworkspace/index-app';
import type { MigrationDoorAnswer, MigrationRoomPayload } from '@liveworkspace/migration';
import type { ConnectedTabOutcome, DisconnectedTabOutcome } from '@liveworkspace/index-app';
import type { ConnectedTabWrite, ItemStanding } from '@liveworkspace/index-client';
import type { Env } from './types';

// The source side of a copy, and whether it went through the plan's open Community post's link.
export type CopySource = { copy: PlanCopy; community: boolean };

// The Community post a visitor through its open link is told of: its id at the service and who it shows as author.
export type CommunityListing = CommunityShareInfo;

// The plan's Community post's link as the doors read it: its code, and whether it opens the plan now.
export type CommunityLink = { code: string; open: boolean };

type PlanRoomClient = {
  // The tabs (no bodies) and type catalogue a project read carries.
  outline(): Promise<PlanOutline>;
  // One API request about this plan, answered inside its Durable Object by the same handlers as before
  // (plan-route.ts), with the caller's identity as the worker resolved it.
  route(request: Request, identity: RouteIdentity): Promise<Response>;
  // The plan drawn for liveworkspace's previews (the export door, plan-room.ts `exportImage`), where the content is.
  exportImage(query: ExportQuery): Promise<ExportResult>;
  // The plan as its Drive file (the export door's `file` format, liveworkspace/docs/specs/005-drive/drive.md), and a new plan made
  // from one (the import door).
  exportFile(query: ExportQuery): Promise<ExportResult>;
  importFile(file: ProjectFileImport): Promise<void>;
  // The plan for liveworkspace's data export (the export door's `csv` and `comments` formats, plan-room/plan-export.ts):
  // its boards and Sheets as CSV, and every comment thread with its real authors.
  exportTables(): Promise<ExportTablesResult>;
  exportComments(): Promise<ExportCommentsResult>;
  listSheets(): Promise<SheetListResult>;
  readSheetRange(ask: SheetRangeAsk, watcher: string | null): Promise<SheetRangeResult>;
  planDataList(): Promise<PlanDataListResult>;
  planData(ask: PlanDataAsk, watcher: string | null): Promise<PlanDataResult>;
  // Whether the plan holds this tab (a workbench ticket's check).
  hasTab(tabId: string): Promise<boolean>;
  // The index's reverse write of a connected tab (plan-room/connected-tab.ts).
  addConnectedTab(write: ConnectedTabWrite): Promise<ConnectedTabOutcome>;
  // Connect as tabs: a linked tab whose pair was removed in the other file (connected-tab.ts).
  removeConnectedTab(connectionId: string): Promise<DisconnectedTabOutcome>;
  // One card, by id (a mention email reads the comment from the card itself).
  item(itemId: string): Promise<Item | null>;
  // Image fields (plan-room/image-grants.ts): a picture uploaded for this plan recorded as one it may serve, and
  // whether it serves one now (to a tab-scoped reader, `tabScope`, only through a card its tab shows).
  grantImage(imageId: string): Promise<void>;
  servesImage(imageId: string, tabScope: string | null): Promise<boolean>;
  // Which of these pictures the plan holds a grant for: the ones an agent may place on its cards.
  grantedImages(imageIds: readonly string[]): Promise<string[]>;
  // A copy's two halves (plan-content.ts): the source as `copier` may take it (anyone but the owner takes the
  // comments without other people's author ids), and whether it went through the plan's open Community post's link.
  // `copyId` is the plan the copy lands in, whose pictures this plan vouches for until its own report lands
  // (plan-room/copy-image-claims.ts).
  exportCopy(
    onlyTabId: string | null,
    copier: Copier | null,
    copyId?: string | null,
  ): Promise<CopySource | null>;
  importCopy(copy: PlanCopy): Promise<void>;
  // The index's new name (the title door): the name written, or null when it held that name already.
  takeTitle(title: string): Promise<string | null>;
  // An old livediagram.app document's part, written with its own times (the migration door, docs/migration.md).
  importMigrated(payload: MigrationRoomPayload): Promise<MigrationDoorAnswer>;
  // The plan is gone for good: end every session and drop everything it stored.
  purge(): Promise<void>;
  // Share links revoked elsewhere (the index): their sessions end now.
  revokeCodes(codes: string[], reason?: 'revoked' | 'rescoped'): Promise<number>;
  // Where the plan stands at the index (archived, in the Trash), after a change there (plan-standing.ts).
  takeStanding(standing: ItemStanding): Promise<void>;
  // Whether the room refuses a grant as put away (Work Tracker 1323): the room-ticket door asks.
  standingRefusal(grant: StandingGrant): Promise<PutAwayRefusal | null>;
  // The plan's Community post's link (its code, and whether it opens the plan now), or null for none.
  community(): Promise<CommunityLink | null>;
  // The post's title when `code` is its open link: what a copy through it is named.
  communityPostTitle(code: string): Promise<string | null>;
  // The post's id and author, for a visitor through its open link; null otherwise.
  communityListing(code: string): Promise<CommunityListing | null>;
  // Someone opened the plan through a share link for the first time (the index's notice): the owner's
  // "someone joined" email, sent from the room, which keeps its once-per-window claim.
  joined(personId: string): Promise<void>;
  // A closed account's name off the plan (plan-anonymise.ts), and the guests merged into it (`guestIds`) as its own:
  // answers the rows changed.
  anonymise(personId: string, guestIds?: readonly string[]): Promise<number>;
  // An AI tool whose last token was revoked (plan-room/assistant-revoked.ts): forgotten, and the cards it held handed
  // back to its person. Answers the cards handed back.
  assistantRevoked(personId: string, client: string): Promise<number>;
  // A tab shared between plans (plan-room/tab-shares.ts): the tab and its holders for one joining, the join
  // recorded, and what another holder (`from`) sends.
  sharedTabCopy(tabId: string): Promise<SharedTabCopy | null>;
  shareJoined(tabId: string, member: string, seenUpdatedAt: number): Promise<boolean>;
  receiveShares(from: string, messages: ShareMessage[]): Promise<ShareAnswer[]>;
  // A card's comment threads across plans (plan-room/card-thread-store.ts): on the home, the threads of `ids` that
  // list a card of plan `via`, and one write on one made through `via`; on a plan holding a card, another plan's
  // write relayed (answering the threads it holds no link to).
  threadsFor(ids: string[], via: string): Promise<CardThread[]>;
  threadWrite(threadId: string, op: ThreadOp, via: string): Promise<ThreadWriteResult>;
  threadsRelayed(relay: ThreadsRelay): Promise<string[]>;
  // An Incoming Webhook call to one of the plan's rules (plan-room/automations/automation-incoming.ts): the room checks
  // the secret, the limits and the body, and queues the runs. An id nothing has written answers 401 and stays empty.
  incomingHook(ruleId: string, call: HookCall): Promise<HookAnswer>;
  // A rule's step from another app on this plan, its author's grant checked (automations/cross-app-door.ts), and what
  // the step's pickers may name here.
  automationStep(call: AutomationStepDoorCall): Promise<AutomationStepAnswer>;
  automationTarget(): Promise<Omit<AutomationTargetDescription, 'app' | 'title'>>;
  // Send to Plan's cards, the person's grant checked (plan-room/plan-send-door.ts).
  planSend(call: PlanSendDoorCall): Promise<PlanSendDoorAnswer>;
  planDiagram(call: PlanDiagramDoorCall): Promise<Record<string, unknown>>;
  // Cards this plan sent elsewhere changed (the index's source-changed door): every open session is told.
  sourceChanged(change: SourceChange): Promise<void>;
  // A rule email's unsubscribe (plan-room/automations/automation-addresses.ts): false for a token the plan never made.
  emailOptOut(token: string): Promise<boolean>;
  // A GitHub connect's callback or a verified delivery (plan-room/github/github-room.ts): the plan checks its own
  // connection before it acts.
  github(call: GithubRoomCall): Promise<GithubRoomAnswer>;
  // A calendar feed link's fetch (docs/specs/026-plan/calendar-feed.md): the feed a token's hash names, and its
  // calendar once the worker has checked the person's access. An id nothing has written answers null.
  calendarFeed(tokenHash: string): Promise<CalendarFeed | null>;
  calendarFeedEvents(feed: CalendarFeed, now: number): Promise<FeedRead | null>;
  // A public roadmap's read or vote (docs/specs/026-plan/public-roadmap.md "How it answers"), answered as no one. An
  // id nothing has written, or a plan archived or in the Trash, answers 404 and stays empty.
  roadmap(request: Request): Promise<Response>;
  // One message to one of the plan's board addresses (docs/specs/026-plan/email-to-board.md), or the news that one
  // was dropped. An id nothing has written answers `gone` and stays empty.
  emailIntake(delivery: IntakeDelivery): Promise<IntakeOutcome>;
};

export function planRoom(env: Pick<Env, 'PLAN_ROOM'>, planId: string): PlanRoomClient {
  const ns = env.PLAN_ROOM;
  const stub = ns.get(ns.idFromName(planId));
  // The stub's RPC types wrap every answer for the wire; the shapes here are the class's own.
  const room = stub as unknown as PlanRoomRpc;
  return {
    outline: () => room.outline(planId),
    route: (request, identity) => room.route(planId, request, identity),
    exportImage: (query) => room.exportImage(planId, query),
    exportFile: (query) => room.exportFile(planId, query),
    importFile: (file) => room.importFile(planId, file),
    exportTables: () => room.exportTables(planId),
    exportComments: () => room.exportComments(planId),
    listSheets: () => room.listSheets(planId),
    readSheetRange: (ask, watcher) => room.readSheetRange(planId, ask, watcher),
    planDataList: () => room.planDataList(planId),
    planData: (ask, watcher) => room.planData(planId, ask, watcher),
    hasTab: (tabId) => room.hasTab(planId, tabId),
    addConnectedTab: (write) => room.addConnectedTab(planId, write),
    removeConnectedTab: (connectionId) => room.removeConnectedTab(planId, connectionId),
    item: (itemId) => room.item(planId, itemId),
    grantImage: (imageId) => room.grantImage(planId, imageId),
    servesImage: (imageId, tabScope) => room.servesImage(planId, imageId, tabScope),
    grantedImages: (imageIds) => room.grantedImages(planId, imageIds),
    exportCopy: (onlyTabId, copier, copyId) =>
      room.exportCopy(planId, onlyTabId, copier, copyId ?? null),
    importCopy: (copy) => room.importCopy(planId, copy),
    takeTitle: (title) => room.takeTitle(planId, title),
    importMigrated: (payload) => room.importMigrated(planId, payload),
    purge: () => room.purge(planId),
    revokeCodes: (codes, reason) => room.revokeCodes(planId, codes, reason),
    takeStanding: (standing) => room.takeStanding(planId, standing),
    standingRefusal: (grant) => room.takeGrantStanding(grant),
    community: () => room.community(planId),
    communityPostTitle: (code) => room.communityPostTitle(planId, code),
    communityListing: (code) => room.communityListing(planId, code),
    joined: (personId) => room.joined(planId, personId),
    anonymise: (personId, guestIds = []) => room.anonymise(planId, personId, guestIds),
    assistantRevoked: (personId, client) => room.assistantRevoked(planId, personId, client),
    sharedTabCopy: (tabId) => room.sharedTabCopy(planId, tabId),
    shareJoined: (tabId, member, seen) => room.shareJoined(planId, tabId, member, seen),
    receiveShares: (from, messages) => room.receiveShares(planId, from, messages),
    threadsFor: (ids, via) => room.threadsFor(planId, ids, via),
    threadWrite: (threadId, op, via) => room.threadWrite(planId, threadId, op, via),
    threadsRelayed: (relay) => room.threadsRelayed(planId, relay),
    incomingHook: (ruleId, call) => room.incomingHook(planId, ruleId, call),
    automationStep: (call) => room.automationStep(planId, call),
    automationTarget: () => room.automationTarget(planId),
    planSend: (call) => room.planSend(planId, call),
    planDiagram: (call) => room.planDiagram(planId, call),
    sourceChanged: (change) => room.sourceChanged(planId, change),
    emailOptOut: (token) => room.emailOptOut(planId, token),
    github: (call) => room.github(planId, call),
    // One RPC, two calls (calendar/feed-room.ts): the answer's shape follows the call's kind.
    calendarFeed: (tokenHash) =>
      room.calendarFeed(planId, { kind: 'feed', tokenHash }) as Promise<CalendarFeed | null>,
    calendarFeedEvents: (feed, now) =>
      room.calendarFeed(planId, { kind: 'events', feed, now }) as Promise<FeedRead | null>,
    roadmap: (request) => room.roadmap(planId, request),
    emailIntake: (delivery) => room.emailIntake(planId, delivery),
  };
}

// The PlanRoom RPC surface, by the plan id each call names (the room checks it is its own).
type PlanRoomRpc = {
  outline(planId: string): Promise<PlanOutline>;
  route(planId: string, request: Request, identity: RouteIdentity): Promise<Response>;
  exportImage(planId: string, query: ExportQuery): Promise<ExportResult>;
  exportFile(planId: string, query: ExportQuery): Promise<ExportResult>;
  importFile(planId: string, file: ProjectFileImport): Promise<void>;
  exportTables(planId: string): Promise<ExportTablesResult>;
  exportComments(planId: string): Promise<ExportCommentsResult>;
  listSheets(planId: string): Promise<SheetListResult>;
  readSheetRange(
    planId: string,
    ask: SheetRangeAsk,
    watcher: string | null,
  ): Promise<SheetRangeResult>;
  planDataList(planId: string): Promise<PlanDataListResult>;
  planData(planId: string, ask: PlanDataAsk, watcher: string | null): Promise<PlanDataResult>;
  hasTab(planId: string, tabId: string): Promise<boolean>;
  addConnectedTab(planId: string, write: ConnectedTabWrite): Promise<ConnectedTabOutcome>;
  removeConnectedTab(planId: string, connectionId: string): Promise<DisconnectedTabOutcome>;
  item(planId: string, itemId: string): Promise<Item | null>;
  grantImage(planId: string, imageId: string): Promise<void>;
  servesImage(planId: string, imageId: string, tabScope: string | null): Promise<boolean>;
  grantedImages(planId: string, imageIds: readonly string[]): Promise<string[]>;
  exportCopy(
    planId: string,
    onlyTabId: string | null,
    copier: Copier | null,
    copyId?: string | null,
  ): Promise<CopySource | null>;
  importCopy(planId: string, copy: PlanCopy): Promise<void>;
  takeTitle(planId: string, title: string): Promise<string | null>;
  importMigrated(planId: string, payload: MigrationRoomPayload): Promise<MigrationDoorAnswer>;
  purge(planId: string): Promise<void>;
  revokeCodes(planId: string, codes: string[], reason?: 'revoked' | 'rescoped'): Promise<number>;
  takeStanding(planId: string, standing: ItemStanding): Promise<void>;
  takeGrantStanding(grant: StandingGrant): Promise<PutAwayRefusal | null>;
  community(planId: string): Promise<CommunityLink | null>;
  communityPostTitle(planId: string, code: string): Promise<string | null>;
  communityListing(planId: string, code: string): Promise<CommunityListing | null>;
  joined(planId: string, personId: string): Promise<void>;
  anonymise(planId: string, personId: string, guestIds: readonly string[]): Promise<number>;
  assistantRevoked(planId: string, personId: string, client: string): Promise<number>;
  sharedTabCopy(planId: string, tabId: string): Promise<SharedTabCopy | null>;
  shareJoined(
    planId: string,
    tabId: string,
    member: string,
    seenUpdatedAt: number,
  ): Promise<boolean>;
  receiveShares(planId: string, from: string, messages: ShareMessage[]): Promise<ShareAnswer[]>;
  threadsFor(planId: string, ids: string[], via: string): Promise<CardThread[]>;
  threadWrite(
    planId: string,
    threadId: string,
    op: ThreadOp,
    via: string,
  ): Promise<ThreadWriteResult>;
  threadsRelayed(planId: string, relay: ThreadsRelay): Promise<string[]>;
  incomingHook(planId: string, ruleId: string, call: HookCall): Promise<HookAnswer>;
  automationStep(planId: string, call: AutomationStepDoorCall): Promise<AutomationStepAnswer>;
  automationTarget(planId: string): Promise<Omit<AutomationTargetDescription, 'app' | 'title'>>;
  planSend(planId: string, call: PlanSendDoorCall): Promise<PlanSendDoorAnswer>;
  planDiagram(planId: string, call: PlanDiagramDoorCall): Promise<Record<string, unknown>>;
  sourceChanged(planId: string, change: SourceChange): Promise<void>;
  emailOptOut(planId: string, token: string): Promise<boolean>;
  github(planId: string, call: GithubRoomCall): Promise<GithubRoomAnswer>;
  calendarFeed(planId: string, call: FeedRoomCall): Promise<FeedRoomAnswer>;
  roadmap(planId: string, request: Request): Promise<Response>;
  emailIntake(planId: string, delivery: IntakeDelivery): Promise<IntakeOutcome>;
  fetch(request: Request): Promise<Response>;
};
