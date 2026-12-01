// The worker's way into a document's Durable Object (docs/specs/015-api/api.md "Storage"): one typed stub per document,
// its RPC methods with the document id filled in. Every content read and write goes through here; D1 holds none.
//
// Inside the document's own Durable Object the same call is a plain method call on the room itself (document-room.ts
// `localNamespace`), so code shared by the worker and the room (getDocument's outline, the room relays) costs no
// hop there.

import type { PlanTabOutcome, PlanTabWrite } from './document-room/plan-diagram-tab';
import type { GraphTabOutcome, GraphTabWrite } from './document-room/graph-tab';
import type {
  AutomationStepAnswer,
  AutomationStepDoorCall,
  AutomationTargetDescription,
} from '@liveworkspace/index-client';
import type { ItemStanding, SourceChange } from '@liveworkspace/index-client';
import type { HookAnswer, HookCall } from '@liveworkspace/automations/room';
import type { AccessLevel, CommunityAuthor } from '@livediagram/api-schema';
import type {
  Copier,
  ExportCommentsResult,
  ExportQuery,
  ExportResult,
  PutAwayRefusal,
  StandingGrant,
} from '@liveworkspace/index-app';
import type { notifyActionAssigned, notifyMentioned } from './email/notifications';
import type { DocumentCopy, DocumentOutline } from './document-room/document-content';
import type { DocumentFileImport } from './document-room/document-file';
import type { RouteIdentity } from './document-room/document-route';
import type { ShareAnswer, ShareMessage, SharedTabCopy } from './document-room/tab-shares';
import type { MigrationDoorAnswer, MigrationRoomPayload } from '@liveworkspace/migration';
import type { ConnectedTabOutcome, DisconnectedTabOutcome } from '@liveworkspace/index-app';
import type { ConnectedTabWrite } from '@liveworkspace/index-client';
import type { Env } from './types';

// What the canvas's action-assigned and mention emails are told (email/notifications.ts): all but the canvas,
// which the canvas names itself.
// `email: false` (the dialog's Email box unticked) sends no email; `push` is the assignee's phone notification's link
// and tag, sent when they can open the canvas (docs/specs/014-identity/phone-notifications.md).
export type ActionNotice = Omit<Parameters<typeof notifyActionAssigned>[1], 'document'> & {
  email?: boolean;
  push?: { url: string; tag: string };
};
export type MentionNotice = Omit<Parameters<typeof notifyMentioned>[1], 'document'>;

export type CopySource = { copy: DocumentCopy; community: boolean };

// Whoever asked for access, as the index's notice names them.
export type AccessRequester = { id: string; name: string | null; requestId?: string };

export type DocumentRoomClient = {
  // The tabs (no bodies) and slide deck a document read carries.
  outline(): Promise<DocumentOutline>;
  // One API request about this document, answered inside its Durable Object by the same handlers as before
  // (document-route.ts), with the caller's identity as the worker resolved it.
  route(request: Request, identity: RouteIdentity): Promise<Response>;
  // The canvas drawn for liveworkspace's previews (the export door, liveworkspace/docs/specs/006-media/previews.md), where the
  // content is.
  exportImage(query: ExportQuery): Promise<ExportResult>;
  // The canvas as its Drive file (the export door's `file` format, liveworkspace/docs/specs/005-drive/drive.md), and a new canvas
  // made from one (the import door).
  exportFile(query: ExportQuery): Promise<ExportResult>;
  importFile(file: DocumentFileImport): Promise<void>;
  // Every comment thread in the canvas, its authors unredacted (the export door's `comments` format, for the data
  // export: liveworkspace/docs/specs/003-accounts/data-export.md).
  exportComments(): Promise<ExportCommentsResult>;
  // Whether the document holds this tab (a workbench ticket's check).
  hasTab(tabId: string): Promise<boolean>;
  // Whether the document places an image (on one tab, for a tab-scoped visitor) and may serve it: the byte
  // endpoint's share check.
  servesImage(imageId: string, onlyTabId: string | null): Promise<boolean>;
  // Of `ids`, those a kept snapshot still names: the unused offer keeps them (routes/images.ts).
  retainedImages(ids: string[]): Promise<string[]>;
  // A Participant's placement claim: grants the images of `ids` that `personId` uploaded; answers how many.
  grantOwnImages(ids: string[], personId: string): Promise<number>;
  // A copy's two halves (document-content.ts): the source as `copier` may take it, and whether it went through the
  // canvas's open Community post's link.
  exportCopy(onlyTabId: string | null, copier: Copier | null): Promise<CopySource | null>;
  importCopy(copy: DocumentCopy): Promise<void>;
  // The index's new name (the title door): the name written, or null when it held that name already.
  takeTitle(title: string): Promise<string | null>;
  // An old livediagram.app document's part, written with its own times (the migration door, docs/migration.md).
  importMigrated(payload: MigrationRoomPayload): Promise<MigrationDoorAnswer>;
  // The document is gone for good: end every session and drop everything it stored.
  purge(): Promise<void>;
  // Share links revoked or rescoped elsewhere (the index): their sessions end now, or reload into what the link
  // opens now.
  revokeCodes(codes: string[], reason?: 'revoked' | 'rescoped'): Promise<number>;
  // The canvas went to the Trash at the index: every session hears it and closes now; answers how many closed.
  trashed(): Promise<number>;
  // The canvas's Community post's link (its code, and whether it opens the canvas now), or null for none.
  community(): Promise<{ code: string; open: boolean } | null>;
  // The post's title when `code` is its open link: what a copy through it is named.
  communityPostTitle(code: string): Promise<string | null>;
  // The post's id and author, for a visitor through its open link; null otherwise.
  communityListing(code: string): Promise<{ postId: string; author: CommunityAuthor } | null>;
  // Someone opened the canvas through a share link for the first time (the index's notice): the owner's email.
  joined(personId: string, level?: AccessLevel): Promise<void>;
  // Someone asked for access to the canvas (the index's notice): Access Requested, for the rules that hear it.
  accessRequested(requester: AccessRequester): Promise<void>;
  // Automations' doors (@liveworkspace/automations/room doors.ts): an Incoming Webhook call to one rule, and a
  // rule email's unsubscribe (false for a token the canvas never made).
  incomingHook(ruleId: string, call: HookCall): Promise<HookAnswer>;
  // A rule's step from another app on this item, its author's grant checked (cross-app-door.ts), and what
  // the step's pickers may name here.
  automationStep(call: AutomationStepDoorCall): Promise<AutomationStepAnswer>;
  automationTarget(): Promise<Omit<AutomationTargetDescription, 'app' | 'title'>>;
  emailOptOut(token: string): Promise<boolean>;
  // Where the canvas stands at the index (@liveworkspace/automations/room standing.ts): put away, its rules run nothing.
  takeStanding(standing: ItemStanding): Promise<void>;
  // Whether the room refuses a grant as put away (Work Tracker 1323): the room-ticket door asks.
  standingRefusal(grant: StandingGrant): Promise<PutAwayRefusal | null>;
  // A Sheet a linked chart reads changed (the index's source-changed door): the room tells every open session.
  sourceChanged(change: SourceChange): Promise<void>;
  // A closed account's name off the canvas (document-anonymise.ts), and the guests merged into it (`guestIds`) as its
  // own: answers the rows changed.
  anonymise(personId: string, guestIds?: readonly string[]): Promise<number>;
  // The emails of an action assigned and of a comment's mentions (routes/team-notify-routes.ts, which checked the
  // people and the canvas): sent from the canvas, which keeps their once-only claims and knows who is looking (an
  // action's phone notification skips an assignee already there). False for a canvas not started.
  notifyAction(input: ActionNotice): Promise<boolean>;
  notifyMention(input: MentionNotice): Promise<boolean>;
  // The index's reverse write of a connected tab (document-room/connected-tab.ts).
  addConnectedTab(write: ConnectedTabWrite): Promise<ConnectedTabOutcome>;
  // Connect as tabs: a linked tab whose pair was removed in the other file (connected-tab.ts).
  removeConnectedTab(connectionId: string): Promise<DisconnectedTabOutcome>;
  // View As Diagram's redraw of a plan's tab (document-room/plan-diagram-tab.ts).
  drawPlanTab(write: PlanTabWrite): Promise<PlanTabOutcome>;
  // Send to Diagram's new or redrawn tab (document-room/graph-tab.ts).
  drawGraphTab(write: GraphTabWrite): Promise<GraphTabOutcome>;
  // A tab shared between documents (document-room/tab-shares.ts): the tab and its holders for one joining, the
  // join recorded, and what another holder (`from`) sends.
  sharedTabCopy(tabId: string): Promise<SharedTabCopy | null>;
  shareJoined(tabId: string, member: string, seenUpdatedAt: number): Promise<boolean>;
  receiveShares(from: string, messages: ShareMessage[]): Promise<ShareAnswer[]>;
  // One more photo read charged to the diagram's owner by someone else today (document-room/owner-reads.ts): false
  // at the day's cap. Asked only with Pro on.
  takeOwnerRead(day: string, cap: number): Promise<boolean>;
  // That read's slot back, when the owner's credits refused it.
  giveBackOwnerRead(day: string): Promise<void>;
};

export function documentRoom(
  env: Pick<Env, 'DOCUMENT_ROOM'>,
  documentId: string,
): DocumentRoomClient {
  const ns = env.DOCUMENT_ROOM;
  const stub = ns.get(ns.idFromName(documentId));
  // The stub's RPC types wrap every answer for the wire; the shapes here are the class's own.
  const room = stub as unknown as DocumentRoomRpc;
  return {
    outline: () => room.outline(documentId),
    route: (request, identity) => room.route(documentId, request, identity),
    exportImage: (query) => room.exportImage(documentId, query),
    exportFile: (query) => room.exportFile(documentId, query),
    importFile: (file) => room.importFile(documentId, file),
    exportComments: () => room.exportComments(documentId),
    hasTab: (tabId) => room.hasTab(documentId, tabId),
    addConnectedTab: (write) => room.addConnectedTab(documentId, write),
    removeConnectedTab: (connectionId) => room.removeConnectedTab(documentId, connectionId),
    drawPlanTab: (write) => room.drawPlanTab(documentId, write),
    drawGraphTab: (write) => room.drawGraphTab(documentId, write),
    servesImage: (imageId, onlyTabId) => room.servesImage(documentId, imageId, onlyTabId),
    retainedImages: (ids) => room.retainedImages(documentId, ids),
    grantOwnImages: (ids, personId) => room.grantOwnImages(documentId, ids, personId),
    exportCopy: (onlyTabId, copier) => room.exportCopy(documentId, onlyTabId, copier),
    importCopy: (copy) => room.importCopy(documentId, copy),
    takeTitle: (title) => room.takeTitle(documentId, title),
    importMigrated: (payload) => room.importMigrated(documentId, payload),
    purge: () => room.purge(documentId),
    revokeCodes: (codes, reason) => room.revokeCodes(documentId, codes, reason),
    trashed: () => room.trashed(documentId),
    community: () => room.community(documentId),
    communityPostTitle: (code) => room.communityPostTitle(documentId, code),
    communityListing: (code) => room.communityListing(documentId, code),
    joined: (personId, level) => room.joined(documentId, personId, level),
    accessRequested: (requester) => room.accessRequested(documentId, requester),
    incomingHook: (ruleId, call) => room.incomingHook(documentId, ruleId, call),
    automationStep: (call) => room.automationStep(documentId, call),
    automationTarget: () => room.automationTarget(documentId),
    emailOptOut: (token) => room.emailOptOut(documentId, token),
    takeStanding: (standing) => room.takeStanding(documentId, standing),
    standingRefusal: (grant) => room.takeGrantStanding(grant),
    sourceChanged: (change) => room.sourceChanged(documentId, change),
    anonymise: (personId, guestIds = []) => room.anonymise(documentId, personId, guestIds),
    notifyAction: (input) => room.notifyAction(documentId, input),
    notifyMention: (input) => room.notifyMention(documentId, input),
    sharedTabCopy: (tabId) => room.sharedTabCopy(documentId, tabId),
    shareJoined: (tabId, member, seen) => room.shareJoined(documentId, tabId, member, seen),
    receiveShares: (from, messages) => room.receiveShares(documentId, from, messages),
    takeOwnerRead: (day, cap) => room.takeOwnerRead(documentId, day, cap),
    giveBackOwnerRead: (day) => room.giveBackOwnerRead(documentId, day),
  };
}

// The DocumentRoom RPC surface, by the document id each call names (the room checks it is its own).
type DocumentRoomRpc = {
  outline(documentId: string): Promise<DocumentOutline>;
  route(documentId: string, request: Request, identity: RouteIdentity): Promise<Response>;
  exportImage(documentId: string, query: ExportQuery): Promise<ExportResult>;
  exportFile(documentId: string, query: ExportQuery): Promise<ExportResult>;
  importFile(documentId: string, file: DocumentFileImport): Promise<void>;
  exportComments(documentId: string): Promise<ExportCommentsResult>;
  hasTab(documentId: string, tabId: string): Promise<boolean>;
  addConnectedTab(documentId: string, write: ConnectedTabWrite): Promise<ConnectedTabOutcome>;
  removeConnectedTab(documentId: string, connectionId: string): Promise<DisconnectedTabOutcome>;
  drawPlanTab(documentId: string, write: PlanTabWrite): Promise<PlanTabOutcome>;
  drawGraphTab(documentId: string, write: GraphTabWrite): Promise<GraphTabOutcome>;
  servesImage(documentId: string, imageId: string, onlyTabId: string | null): Promise<boolean>;
  retainedImages(documentId: string, ids: string[]): Promise<string[]>;
  grantOwnImages(documentId: string, ids: string[], personId: string): Promise<number>;
  exportCopy(
    documentId: string,
    onlyTabId: string | null,
    copier: Copier | null,
  ): Promise<CopySource | null>;
  importCopy(documentId: string, copy: DocumentCopy): Promise<void>;
  takeTitle(documentId: string, title: string): Promise<string | null>;
  importMigrated(documentId: string, payload: MigrationRoomPayload): Promise<MigrationDoorAnswer>;
  purge(documentId: string): Promise<void>;
  revokeCodes(
    documentId: string,
    codes: string[],
    reason?: 'revoked' | 'rescoped',
  ): Promise<number>;
  trashed(documentId: string): Promise<number>;
  community(documentId: string): Promise<{ code: string; open: boolean } | null>;
  communityPostTitle(documentId: string, code: string): Promise<string | null>;
  communityListing(
    documentId: string,
    code: string,
  ): Promise<{ postId: string; author: CommunityAuthor } | null>;
  joined(documentId: string, personId: string, level?: AccessLevel): Promise<void>;
  takeOwnerRead(documentId: string, day: string, cap: number): Promise<boolean>;
  giveBackOwnerRead(documentId: string, day: string): Promise<void>;
  accessRequested(documentId: string, requester: AccessRequester): Promise<void>;
  incomingHook(documentId: string, ruleId: string, call: HookCall): Promise<HookAnswer>;
  automationStep(documentId: string, call: AutomationStepDoorCall): Promise<AutomationStepAnswer>;
  automationTarget(documentId: string): Promise<Omit<AutomationTargetDescription, 'app' | 'title'>>;
  emailOptOut(documentId: string, token: string): Promise<boolean>;
  takeStanding(documentId: string, standing: ItemStanding): Promise<void>;
  takeGrantStanding(grant: StandingGrant): Promise<PutAwayRefusal | null>;
  sourceChanged(documentId: string, change: SourceChange): Promise<void>;
  anonymise(documentId: string, personId: string, guestIds: readonly string[]): Promise<number>;
  notifyAction(documentId: string, input: ActionNotice): Promise<boolean>;
  notifyMention(documentId: string, input: MentionNotice): Promise<boolean>;
  sharedTabCopy(documentId: string, tabId: string): Promise<SharedTabCopy | null>;
  shareJoined(
    documentId: string,
    tabId: string,
    member: string,
    seenUpdatedAt: number,
  ): Promise<boolean>;
  receiveShares(documentId: string, from: string, messages: ShareMessage[]): Promise<ShareAnswer[]>;
  fetch(request: Request): Promise<Response>;
};
