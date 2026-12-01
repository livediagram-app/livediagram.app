import {
  ItemDb,
  type ItemHeadSync,
  sharesDueAt,
  ShareSchedule,
  type ExportCommentsResult,
  type ExportQuery,
  type ExportResult,
  type PutAwayRefusal,
} from '@liveworkspace/index-app';
import type { DocumentGrant } from '../index-service';
import * as crossApp from './automations/cross-app-door';
import { knowledgeSendDoor, type SendAnswer, type SendCall } from './knowledge-send-door';
import { roomFetch } from './room-fetch';
import { roomTier } from '@liveworkspace/automations/room';
import type { ItemTier } from '@liveworkspace/subscription';
import { tellSourceChanged } from '@liveworkspace/index-app';
import { DurableObject } from 'cloudflare:workers';
import { ROOM_PING, ROOM_PONG, type AccessLevel } from '@liveknowledge/api-schema';
import { RoomParticipantWrites } from '../room-participant';
import { documentLedger, type DocumentLedger } from './document-room-ledger';
import { RoomSelectionStore } from '../room-selections';
import { agentPresenceLog, RoomAgentPresence } from '@liveworkspace/api-kit/room-agent-presence';
import { armRoomAlarm } from '@liveworkspace/api-kit/room-alarm';
import type { DocumentEnv, Env, ServerMessage } from '../types';
import { type LoggedOp } from '../document-room-rules';
import { ROOM_ELEMENT_RULES } from '../room-element-rules';
import { createRoomElementGate } from '@liveworkspace/api-kit/room-element-ops';
import type { InternalRoom } from '../room-internal';
import { readSessionAttachment, type SessionAttachment } from '../room-session';
import { documentHasTab } from '../db/tabs';
import {
  documentShares,
  type ShareAnswer,
  type ShareMessage,
  type SharedTabCopy,
} from './tab-shares';
import { hasDocumentSchema } from './document-schema';
import {
  importDocumentCopy,
  readDocumentOutline,
  type DocumentCopy,
  type DocumentOutline,
  takeDocumentTitle,
} from './document-content';
import type { CommunityListing, CopySource } from '../document-client';
import type { Copier } from '@liveworkspace/index-app';
import { importDocumentFile, type DocumentFileImport } from './document-file';
import type { ConnectedTabOutcome, DisconnectedTabOutcome } from '@liveworkspace/index-app';
import type { ConnectedTabWrite } from '@liveworkspace/index-client';
import { type RouteIdentity } from './document-route';
import {
  MAINTENANCE_KEY,
  restoreContentState,
  ensureSchema,
  noteWrite,
  noteOutboxOwed,
  drain,
  drainShares,
  drainIndex,
  maintain,
  checkCommunity,
  purge,
} from './document-room-content';
import {
  route,
  communityOf,
  communityListing,
  communityPostTitle,
  exportImage,
  exportFile,
  exportComments,
  addConnectedTab,
  removeConnectedTab,
  servesImage,
  exportCopy,
  revokeCodes,
  joined,
  accessRequested,
  anonymise,
  receiveShares,
} from './document-room-doors';
import { nextGrantDue, checkGrants, renewGrant, acceptSession } from './document-room-grants';
import {
  ORDER_STATE_KEY,
  sendToPresence,
  broadcast,
  broadcastSystemOp,
  closeAllReverted,
} from './document-room-sockets';
import { webSocketMessage } from './document-room-frames';
import type { KnowledgeSourceChange, SourceChange } from '@liveworkspace/index-client';
import {
  localNamespace,
  roomHead,
  roomParticipantWrites,
  roomInternal,
} from './document-room-wiring';
import { dropSession, roomPeople, broadcastPresence } from './document-room-presence';
import type { ItemStanding } from '@liveworkspace/index-client';
import {
  incomingItemHook,
  itemEmailOptOut,
  type CollabWatch,
  type HookAnswer,
  type HookCall,
  type ItemEngine,
  type ItemStandingKeeper,
  type StandingGrant,
} from '@liveworkspace/automations/room';
import {
  automationDoors,
  newCollabWatch,
  newDocumentAutomations,
  watchReviewRules,
  newStanding,
  runDocumentAutomations,
} from './automations/document-automations';
import { RoomKnowledge } from '../knowledge/room-knowledge';
import { CONFLICT_CHECK_DELAY_MS, oweConflictChecks } from '../knowledge/conflict-check';
import { runKnowledgeWork } from '../knowledge/knowledge-turn';
import { oweWork } from '../knowledge/knowledge-work';
import { REVIEW_CHECK_DELAY_MS } from '../knowledge/knowledge-review-timing';
import { spendSetupDraftIn } from '../knowledge/setup-draft-count';
import {
  readPublished,
  type PublishedAnswer,
  type PublishedRead,
} from '../publishing/published-reads';
import {
  siteAddressIn,
  type SiteAddressAnswer,
  type SiteAddressOp,
} from '../publishing/site-addresses';
import { oweSourceSync, oweSources, takeKnowledgeSourceChange } from './document-room-sources';
import { LinkChanges } from '@liveworkspace/api-kit/room-link-changes';
import type { IsOwnId } from '@liveworkspace/api-kit/hidden-people';

// One SQLite-backed Durable Object per document id (docs/specs/015-api/api.md "Storage" and "Realtime model"). It
// is two things at once:
//
//   - The document's content: tabs (with their stats) and the changeset log, in its own SQLite
//     (document-schema.ts), which the content modules reach as `env.DOCUMENT_DB` (index-app item-db.ts). Every API
//     request about the document runs here (`route`, document-route.ts), so a save is one call to this object and
//     one SQLite transaction, with no round trip on its path. What other services need (the index's summary, the
//     Inbox's comments and actions, who edited it, the media service's image references) is pushed from the
//     outbox on idle (document-outbox.ts).
//   - The realtime room: connected WebSockets and their identity, presence, and the ordered op stream. It
//     classifies each op by kind, orders mutations (seq within an epoch, kept in storage), rewrites comment
//     authors, and keeps collaboration state (the ledger). Payloads stay `op: unknown` so the editor can evolve
//     its vocabulary without changing the room. Two edits to the same element are last-writer-wins in room order.
//
// Duration cost: the object is billed while it runs a request or an alarm, not while sockets idle (hibernation,
// below). Content requests and preview drawings now run here rather than in the worker, so a document with heavy
// API traffic keeps its object awake for that traffic; an idle document costs nothing.
//
// WebSocket HIBERNATION (why this shape): sockets are accepted via
// `state.acceptWebSocket()` and events arrive through the class-level
// `webSocketMessage` / `webSocketClose` / `webSocketError` handlers
// instead of per-socket `addEventListener`. That lets the runtime evict
// the DO from memory between messages while keeping every client's
// WebSocket open — an idle room (people connected, nobody moving a
// cursor) stops accruing duration billing instead of pinning the DO
// for the life of the longest session. The trade-offs this forces:
//
//   - Per-session state must survive eviction, so it lives in each
//     socket's serialized attachment (see SessionAttachment below),
//     not in an in-memory Map keyed by socket.
//   - Anything left in memory silently resets when the DO hibernates
//     and wakes (the constructor re-runs). Only `opRates` lives there,
//     and that reset is deliberately acceptable — see its comment.
//   - The keepalive is a `setWebSocketAutoResponse` pair (ROOM_PING answered
//     with ROOM_PONG, room-messages.ts): the runtime answers it without waking
//     the DO, so a client can learn its socket is still alive (or find out it
//     died silently, a laptop asleep or a NAT that dropped the connection)
//     without costing the room a wake per ping.

// How long the outbox waits after a write before it pushes, the least gap between two pushes, and the retry after a
// failed one: @liveworkspace/index-app's (outbox.ts), the same for every app's items.
export { MAINTENANCE_EVERY_MS } from './document-room-content';

export class DocumentRoom extends DurableObject<Env> {
  // What the sibling modules (document-room-*.ts) act on is public to them; nothing outside this folder reaches in.
  // The object's state under the name the room's code has always used for it (`this.ctx` is the same).
  state: DurableObjectState;
  // Per-session op-rate window (sliding 1s) so one connected peer can't
  // flood the room. Legit cursor / laser / edit ops are client-throttled
  // well under the cap; over-cap ops are silently dropped, not a
  // disconnect, so a brief burst just thins rather than kicking the peer.
  //
  // Deliberately in-memory (NOT in the attachment): hibernation resets it,
  // which merely re-opens a fresh 1s window on wake — the cap is a flood
  // gate, not an accounting ledger, and a flood keeps the DO awake anyway
  // so the window never resets mid-flood. Persisting it would add an
  // attachment write per frame for nothing. Entries are cleaned on
  // close / error / dead-send so the map can't leak across a long-lived
  // in-memory period.
  opRates: Map<WebSocket, { count: number; windowStart: number }> = new Map();

  // Ordering state for reconnect catch-up (docs/specs/012-collaboration/realtime-conflict-resolution.md, Level 1).
  //
  // `epoch` + `seq` are PERSISTED (docs/specs/012-collaboration/resync-without-reload.md); `opLog` is not. This split used
  // to be "all three in memory", on the reasoning that a hibernation wake
  // only ever forces a resync, which is safe and rare. The first half held;
  // the second didn't. Hibernation is routine — it's the whole point of the
  // WebSocket Hibernation API — so every wake minted a fresh epoch, and any
  // client that reconnected afterwards mismatched and resynced. Live
  // telemetry had `RealtimeResync` as the single most common client error.
  //
  // With both values restored on wake, a client that reconnects fully
  // caught-up matches the epoch AND satisfies `lastSeq >= this.seq`, so it
  // gets an empty delta instead of a resync. The cost is one storage write
  // per mutation op, which is dwarfed by the fan-out broadcast beside it.
  //
  // `opLog` stays in memory: it's a replay buffer, and a client that fell
  // behind across a wake genuinely did miss ops it can no longer be sent.
  // `floor` in sendCatchup already reports an empty log honestly, so that
  // client still resyncs — correctly, and now only when it really must.
  seq = 0;
  opLog: LoggedOp[] = [];
  // Stable for the life of the room, not per DO instantiation. Scopes seq
  // numbers: a client compares the epoch on an incoming op against the last
  // it saw to know whether the room restarted (seq reset) versus advanced.
  epoch: string = crypto.randomUUID();
  // The collaboration ledger (docs/specs/012-collaboration/collab-race-hardening.md phase 3); see room-ledger-store.
  ledger: DocumentLedger;
  // Each session's selection, for the api's held check (room-selections.ts).
  selections: RoomSelectionStore;
  // Agent presence entries (docs/specs/024-agents/agent-presence.md "Presence").
  agents: RoomAgentPresence;

  // The env the document's code runs with here: the worker's bindings, its own SQLite as `DOCUMENT_DB`, and a
  // DOCUMENT_ROOM that answers this document's own id with this object (no hop). Undefined only for a unit test that
  // builds a room from a fake state alone; then the content and telemetry paths are skipped.
  roomEnv: DocumentEnv | undefined;
  // The same env over a database whose writes note nothing: the drains' own bookkeeping (the outbox delete, a
  // share's sent mark) is not an edit. A separate handle rather than a flag held across the drain's awaits, so a
  // request that writes while a push is in flight is still noted.
  drainEnv: DocumentEnv | undefined;
  // The document's SQLite behind the D1-shaped surface the content modules use (@liveworkspace/index-app item-db.ts).
  readonly db: ItemDb;
  // The document this object is, from the first call that names it (every RPC and room join does).
  documentId: string | null = null;
  schemaReady = false;
  documentRowReady = false;
  // The outbox's next push (null: nothing pending), the last one, and whether one is running now.
  flushAt: number | null = null;
  // The next send to the other holders of its shared tabs (tab-shares.ts): on idle, not held to the outbox's once a
  // minute, since it is a call to another document rather than a push.
  readonly shares = new ShareSchedule(() =>
    this.schemaReady ? sharesDueAt(this.state.storage.sql) : null,
  );
  lastFlushAt = 0;
  // Content writes so far (noteWrite), so route() can tell a request that wrote from one that didn't.
  writes = 0;
  // The next daily upkeep (persisted, so a wake keeps the day).
  maintenanceAt: number | null = null;
  // When the document's Community post next asks where it stands (null: no post).
  communityAt: number | null = null;
  // The knowledgebase's index, backfill and owed work (knowledge/room-knowledge.ts).
  readonly knowledge: RoomKnowledge;
  // Where the knowledgebase stands at the index: while it is archived or in the Trash its rules hear nothing and
  // nothing of theirs wakes it.
  readonly standing: ItemStandingKeeper;
  // The knowledgebase's Automations (automations/; docs/specs/013-workspace/automations.md): its rules, what they
  // hear, and what waits to run on the alarm.
  readonly automations: ItemEngine;
  // The item's tier (liveworkspace/docs/specs/019-subscription/subscription.md "Who pays for an item"): what its
  // Automations allow and spend, read from its owner. With Pro off it asks nothing and every limit is the legacy one.
  readonly tier: ItemTier;
  // The comment and action triggers' watch over each page's threads.
  readonly collab: CollabWatch;

  // The tab write queue. Every write this room makes to this document's tabs
  // runs through here ONE AT A TIME. A Durable Object only serialises the
  // synchronous parts of its handlers: while one write is awaiting, the
  // runtime happily starts the next request, and two read-modify-writes of the
  // same row would be exactly the race that loses one of the two writes.
  // In memory because a queue only matters while requests are in flight; a
  // hibernation wake has none.
  // Blueprint SR2: a Participant's writes, one at a time per document.
  private tabWriteQueue: Promise<unknown> = Promise.resolve();
  // The surface the api worker's internal endpoints act on (room-internal.ts).
  private readonly internal: InternalRoom;
  // A Participant's text (docs/specs/013-workspace/share-roles.md), see room-participant.ts.
  participantWrites: RoomParticipantWrites;
  // The document's owner and team, kept from every grant the room is handed (a socket's ticket, a renewal, an API
  // request's grant), so a guest's merge into an account or a move to another team reaches the document's emails,
  // pushes and alarm (@liveworkspace/index-app item-head.ts).
  readonly head: ItemHeadSync;
  // The element gate (@liveworkspace/api-kit/room-element-ops, docs/specs/015-api/blueprints/room-element-ops.md):
  // one per room instance, so its bounded log is per room. Answers a refused op to its sender alone.
  readonly elementGate = createRoomElementGate(ROOM_ELEMENT_RULES);
  // A socket's tab scope. Read from the attachment, so it survives
  // hibernation; fixed for the life of the session (a rescoped link closes
  // its sessions), so it is read once per socket and kept here: every op
  // frame asks it of every recipient, and a cursor stream in a full room
  // made that a structured-clone read per peer per packet. Lost with the
  // object when the room hibernates, and read again on the next frame.
  readonly scopes = new WeakMap<WebSocket, string | null>();
  // A Viewer socket's own ids (null for anyone who reads every id), kept per socket for the same reason
  // (docs/specs/013-workspace/share-roles.md "Ids a Viewer sees"; viewerOf).
  readonly viewers = new WeakMap<WebSocket, IsOwnId | null>();
  // When each share link last changed, so a socket still joining on a grant signed before it is turned away
  // (@liveworkspace/api-kit/room-link-changes, docs/specs/013-workspace/tab-scoped-share-links.md).
  readonly linkChanges = new LinkChanges();
  // Whether a socket's session reads a page's draft (an Editor's; room-draft-filter.ts), read once per socket like its
  // scope: every op frame asks it of every recipient.
  readonly draftReaders = new WeakMap<WebSocket, boolean>();

  constructor(state: DurableObjectState, env?: Env) {
    super(state, env as Env);
    this.state = state;
    this.knowledge = new RoomKnowledge(state.storage, () => this.armAlarm());
    // A page indexed anew owes a conflict check; the alarm's turn runs what is owed (knowledge/knowledge-turn.ts).
    this.knowledge.onIndexed = (pages) => {
      const now = Date.now();
      if (oweConflictChecks(state.storage.sql, pages, now) > 0)
        this.knowledge.wake(now + CONFLICT_CHECK_DELAY_MS);
    };
    // A page verified, or the knowledgebase's Review Period changed: the review check looks again, since the next
    // date to wait for may have moved (knowledge/knowledge-emails.ts). One row however many pages changed.
    const oweReviewCheck = () => {
      const dueAt = Date.now() + REVIEW_CHECK_DELAY_MS;
      oweWork(state.storage.sql, { kind: 'review-email', key: 'daily', dueAt, payload: '' });
      this.knowledge.wake(dueAt);
    };
    this.knowledge.onTrust = oweReviewCheck;
    // A watched page changed, or a watch moved: the push to the Inbox, or the daily check, is owed
    // (knowledge/watch-work.ts). One row a key, kept at its earliest time.
    const oweWatch = (key: 'inbox' | 'daily', dueAt: number) => {
      oweWork(state.storage.sql, { kind: 'watch', key, dueAt, payload: '' });
      this.knowledge.wake(dueAt);
    };
    this.knowledge.onRemoved = () => oweSourceSync(this);
    this.knowledge.work = async (now) =>
      this.roomEnv && this.documentId
        ? runKnowledgeWork(this.roomEnv, state.storage.sql, this.documentId, now)
        : null;
    this.db = new ItemDb(
      state.storage.sql,
      this.knowledge.hooks({
        transaction: (fn) => state.storage.transactionSync(fn),
        ensureSchema: () => ensureSchema(this),
        onWrite: () => noteWrite(this),
      }),
    );
    // The same database with no write note: the drains' bookkeeping and the knowledge bookkeeping (a read counted,
    // a question logged) are not edits.
    const quiet = new ItemDb(
      state.storage.sql,
      this.knowledge.hooks({
        transaction: (fn) => state.storage.transactionSync(fn),
        ensureSchema: () => ensureSchema(this),
        onWrite: () => {},
      }),
    ).asD1();
    this.standing = newStanding(this);
    this.automations = newDocumentAutomations(this);
    this.collab = newCollabWatch(this);
    // A Review Due rule turned on: the review check looks soon, so its first look marks what is already due.
    watchReviewRules(this.automations, oweReviewCheck);
    this.roomEnv = env
      ? {
          ...env,
          DOCUMENT_DB: this.db.asD1(),
          AUTOMATIONS: this.automations,
          COLLAB: this.collab,
          KNOWLEDGE_DB: quiet,
          DOCUMENT_ROOM: localNamespace(this, env.DOCUMENT_ROOM),
          ROOM_PEOPLE: () => roomPeople(this),
          SNAPSHOT_REVERTED: () => closeAllReverted(this),
          REVIEW_PERIOD_CHANGED: oweReviewCheck,
          WATCH_OWED: oweWatch,
          SOURCES_OWED: (key: string, dueAt: number) => oweSources(this, key, dueAt),
          OUTBOX_OWED: () => noteOutboxOwed(this),
        }
      : undefined;
    this.tier = roomTier({
      app: 'liveknowledge.app',
      env: () => this.roomEnv ?? null,
      sql: () => this.state.storage.sql,
      ready: () => this.schemaReady,
      table: 'document',
      id: () => this.documentId,
      defer: (work) => this.state.waitUntil(work),
    });
    this.drainEnv = this.roomEnv ? { ...this.roomEnv, DOCUMENT_DB: quiet } : undefined;
    this.ledger = documentLedger(state.storage);
    this.head = roomHead(this);
    this.participantWrites = roomParticipantWrites(this);
    this.internal = roomInternal(this);
    this.selections = new RoomSelectionStore(state.storage);
    // The keepalive (see the hibernation notes above): answered by the runtime, never by this class. Absent from a
    // test double of the state, and from a runtime without the hibernation API.
    if (typeof WebSocketRequestResponsePair !== 'undefined')
      state.setWebSocketAutoResponse?.(new WebSocketRequestResponsePair(ROOM_PING, ROOM_PONG));
    this.agents = new RoomAgentPresence(
      state.storage,
      () => Date.now(),
      () => crypto.randomUUID(),
    );
    // Restore before any request can observe `epoch`/`seq`. A wake re-runs
    // the constructor, so without this gate a socket could be handed the
    // freshly-minted field values above and defeat the whole point.
    void state.blockConcurrencyWhile(async () => {
      const saved = await state.storage.get<{ epoch: string; seq: number }>(ORDER_STATE_KEY);
      if (saved) {
        this.epoch = saved.epoch;
        this.seq = saved.seq;
      } else {
        // First instantiation for this document: adopt the random epoch above.
        await state.storage.put(ORDER_STATE_KEY, { epoch: this.epoch, seq: this.seq });
      }
      for (const r of await this.agents.restore()) agentPresenceLog('expired', r);
      this.standing.restore(await state.storage.get(this.standing.key));
      restoreContentState(this, await state.storage.get<number>(MAINTENANCE_KEY));
      this.armAlarm();
    });
  }

  // ---------- The document's content ----------------------------------------------------------------------

  // Every call names its document; an object answers for one document only.
  bindDocument(documentId: string): void {
    if (this.documentId === null) this.documentId = documentId;
    else if (this.documentId !== documentId)
      throw new Error('document id does not match this object');
  }

  drain(): Promise<void> {
    return drain(this);
  }

  // ---------- RPC: what the worker asks of a document (document-client.ts) ---------------------------------------

  async outline(documentId: string): Promise<DocumentOutline> {
    this.bindDocument(documentId);
    return readDocumentOutline(this.requireEnv(), documentId);
  }

  route(documentId: string, request: Request, identity: RouteIdentity): Promise<Response> {
    return route(this, documentId, request, identity);
  }

  // The document's Community post's link as the doors read it: its code, and whether it opens the document now
  // (community-post.ts openCommunityCode). Null for a document with no post.
  async community(documentId: string): Promise<{ code: string; open: boolean } | null> {
    this.bindDocument(documentId);
    return communityOf(this, documentId);
  }

  communityListing(documentId: string, code: string): Promise<CommunityListing | null> {
    return communityListing(this, documentId, code);
  }

  communityPostTitle(documentId: string, code: string): Promise<string | null> {
    return communityPostTitle(this, documentId, code);
  }

  // Whether this object's SQLite holds a document schema: an id nothing has written answers no post.
  storedSchema(): boolean {
    const sql = this.state.storage.sql;
    return this.schemaReady || (!!sql && hasDocumentSchema((q) => sql.exec(q)));
  }

  exportImage(documentId: string, query: ExportQuery): Promise<ExportResult> {
    return exportImage(this, documentId, query);
  }

  exportFile(documentId: string, query: ExportQuery): Promise<ExportResult> {
    return exportFile(this, documentId, query);
  }

  exportComments(documentId: string): Promise<ExportCommentsResult> {
    return exportComments(this, documentId);
  }

  // A new document from a Drive file (routes/internal-file.ts read it): its tabs land as a copy's do, and it starts
  // as its owner's.
  async importFile(documentId: string, file: DocumentFileImport): Promise<void> {
    this.bindDocument(documentId);
    await importDocumentFile(this.requireEnv(), documentId, file);
  }

  addConnectedTab(documentId: string, write: ConnectedTabWrite): Promise<ConnectedTabOutcome> {
    return addConnectedTab(this, documentId, write);
  }

  removeConnectedTab(documentId: string, connectionId: string): Promise<DisconnectedTabOutcome> {
    return removeConnectedTab(this, documentId, connectionId);
  }

  async hasTab(documentId: string, tabId: string): Promise<boolean> {
    this.bindDocument(documentId);
    return documentHasTab(this.requireEnv(), documentId, tabId);
  }

  servesImage(documentId: string, imageId: string, onlyTabId: string | null): Promise<boolean> {
    return servesImage(this, documentId, imageId, onlyTabId);
  }

  exportCopy(
    documentId: string,
    onlyTabId: string | null,
    copier: Copier | null,
  ): Promise<CopySource | null> {
    return exportCopy(this, documentId, onlyTabId, copier);
  }

  async importCopy(documentId: string, copy: DocumentCopy): Promise<void> {
    this.bindDocument(documentId);
    await importDocumentCopy(this.requireEnv(), documentId, copy);
  }

  // The index's new name for the knowledgebase (the title door): taken when it holds another; the name written, or null.
  async takeTitle(documentId: string, title: string): Promise<string | null> {
    this.bindDocument(documentId);
    return takeDocumentTitle(this.requireEnv(), documentId, title);
  }

  revokeCodes(
    documentId: string,
    codes: string[],
    reason: 'revoked' | 'rescoped' = 'revoked',
  ): Promise<number> {
    return revokeCodes(this, documentId, codes, reason);
  }

  // A Sheet a linked chart reads changed (the index's source-changed door, @liveworkspace/index-app
  // tellSourceChanged): every open session hears the ids and reads it again with its own access.
  async sourceChanged(documentId: string, change: SourceChange): Promise<void> {
    tellSourceChanged(
      { bind: (id) => this.bindDocument(id), broadcast: (frame) => this.broadcast(frame) },
      documentId,
      change,
    );
  }

  async knowledgeSourceChanged(documentId: string, change: KnowledgeSourceChange): Promise<void> {
    takeKnowledgeSourceChange(this, documentId, change);
  }

  joined(documentId: string, personId: string, level?: AccessLevel): Promise<void> {
    return joined(this, documentId, personId, level);
  }

  // Someone asked for access to the document (the index's notice): the rules that hear it (document-room-doors.ts).
  async accessRequested(
    documentId: string,
    requester: { id: string; name: string | null; requestId?: string },
  ): Promise<void> {
    accessRequested(this, documentId, requester);
  }

  // ---------- RPC: Automations' doors (@liveworkspace/automations/room doors.ts, standing.ts) --------------------

  // A rule's step from another app here (its author's grant checked by the internal door), and what its pickers may
  // name here (automations/cross-app-door.ts).
  automationStep(
    id: string,
    call: crossApp.StepCall,
    grant: DocumentGrant,
  ): Promise<crossApp.StepAnswer> {
    return crossApp.itemAutomationStep(this, id, call, grant);
  }

  automationTarget(documentId: string): Promise<crossApp.TargetHere> {
    return crossApp.itemAutomationTarget(this, documentId);
  }

  // Send to Knowledge Base: a page's headings, or a section written as the person (knowledge-send-door.ts).
  knowledgeSend(id: string, call: SendCall, grant: DocumentGrant): Promise<SendAnswer> {
    return knowledgeSendDoor(this, id, call, grant);
  }

  // An Incoming Webhook call to one rule, proved by the rule's secret.
  incomingHook(documentId: string, ruleId: string, call: HookCall): Promise<HookAnswer> {
    this.bindDocument(documentId);
    return incomingItemHook(automationDoors(this), ruleId, call);
  }

  // A rule email's unsubscribe: false for a token the document never made.
  async emailOptOut(documentId: string, token: string): Promise<boolean> {
    this.bindDocument(documentId);
    return itemEmailOptOut(automationDoors(this), token);
  }

  // Where the document stands at the index, after an archive, move out, trash or restore.
  takeStanding(documentId: string, standing: ItemStanding): Promise<void> {
    this.bindDocument(documentId);
    return this.standing.take(standing);
  }

  takeGrantStanding(grant: StandingGrant): Promise<PutAwayRefusal | null> {
    return this.standing.takeGrant(grant);
  }

  anonymise(
    documentId: string,
    personId: string,
    guestIds: readonly string[] = [],
  ): Promise<number> {
    return anonymise(this, documentId, personId, guestIds);
  }

  // Take the owner and team a grant names as the document's own copy. A failure is logged, never the caller's: the
  // next grant tries again.
  // Describe to Set Up's built-in count for one account (knowledge/setup-draft-count.ts): only ever asked of an
  // instance named for an account, never a document's, and it touches no document state.
  async spendSetupDraft(day: string, cap: number): Promise<boolean> {
    return spendSetupDraftIn(this.state.storage, day, cap);
  }

  // Who holds a public site's address (publishing/site-addresses.ts): only ever asked of an instance named for an
  // address, never a document's, and it touches no document state.
  async siteAddress(op: SiteAddressOp): Promise<SiteAddressAnswer> {
    return siteAddressIn(this.state.storage, op);
  }

  // A public site's read (publishing/published-reads.ts): from the published snapshot alone.
  async publishedRead(documentId: string, read: PublishedRead): Promise<PublishedAnswer> {
    this.bindDocument(documentId);
    return readPublished(this.requireEnv(), documentId, read);
  }

  async takeHead(grant: { owner?: string | null; team: string | null }): Promise<void> {
    if (!this.roomEnv) return;
    try {
      await this.head.sync(grant);
    } catch (err) {
      console.warn('[room] owner and team not taken from the grant', { error: String(err) });
    }
  }

  // ---------- RPC: a tab shared with other documents (tab-shares.ts) --------------------------------------------

  // A document joining this tab's holders: the tab as held here and who holds it.
  async sharedTabCopy(documentId: string, tabId: string): Promise<SharedTabCopy | null> {
    this.bindDocument(documentId);
    return documentShares.copyOf(this.requireEnv(), documentId, tabId);
  }

  // `member` now holds the tab too.
  async shareJoined(
    documentId: string,
    tabId: string,
    member: string,
    seenUpdatedAt: number,
  ): Promise<boolean> {
    this.bindDocument(documentId);
    return documentShares.recordJoin(this.requireEnv(), documentId, tabId, member, seenUpdatedAt);
  }

  receiveShares(
    documentId: string,
    from: string,
    messages: ShareMessage[],
  ): Promise<ShareAnswer[]> {
    return receiveShares(this, documentId, from, messages);
  }

  requireEnv(): DocumentEnv {
    if (!this.roomEnv) throw new Error('document room has no env');
    return this.roomEnv;
  }

  // The room's own doors: its internal endpoints and the WebSocket upgrade (room-fetch.ts).
  override fetch(input: Request | string, init?: RequestInit): Promise<Response> {
    return roomFetch(this, this.internal, input, init);
  }

  renewGrant(ws: WebSocket, ticket: unknown): Promise<void> {
    return renewGrant(this, ws, ticket);
  }

  acceptSession(
    ws: WebSocket,
    verifiedRole?: AccessLevel,
    tabScope: string | null = null,
    shareCode: string | null = null,
    personTag: string | null = null,
    workbenchPairing: string | null = null,
    documentId: string | null = null,
    grantExp: number | null = null,
    // A signed-in account's session (room-session.ts `account`): it may show a Google picture and see others'.
    account = false,
    // The session's collab key (X-Verified-Collab-Key, docs/specs/013-workspace/share-roles.md "The collab key"):
    // none mints one for this socket.
    collabKey: string | null = null,
    // The person stamped on its reactions (X-Verified-Reaction-Person,
    // docs/specs/012-collaboration/comment-reactions.md).
    reactionPerson: string | null = null,
    // The API token whose ticket opened it (X-Verified-Api-Token, public-api-and-tokens.md "Revoking a token"):
    // revoking the token closes it.
    apiToken: string | null = null,
  ): void {
    acceptSession(
      this,
      ws,
      verifiedRole,
      tabScope,
      shareCode,
      personTag,
      workbenchPairing,
      documentId,
      grantExp,
      account,
      collabKey,
      reactionPerson,
      apiToken,
    );
  }

  // Read a socket's session attachment (room-session.ts); frames from a null one are dropped.
  readSession(ws: WebSocket): SessionAttachment | null {
    return readSessionAttachment(ws);
  }

  sendToPresence(presenceId: string, payload: ServerMessage, except?: WebSocket): void {
    sendToPresence(this, presenceId, payload, except);
  }

  broadcast(payload: ServerMessage, except?: WebSocket): void {
    broadcast(this, payload, except);
  }

  purge(documentId?: string): Promise<void> {
    return purge(this, documentId);
  }

  broadcastSystemOp(op: unknown): void {
    broadcastSystemOp(this, op);
  }

  // One step on the tab write queue (blueprint SR2), after every step before it. A failed step must not wedge
  // every write after it.
  queueTabWrite<T>(step: () => Promise<T>): Promise<T> {
    const run = this.tabWriteQueue.then(step);
    this.tabWriteQueue = run.catch(() => undefined);
    return run;
  }

  override webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    webSocketMessage(this, ws, message);
  }

  // The room's one alarm, at the earliest of: an agent presence expiry (agent-presence I5, PR29), the outbox's
  // next push, the Community post's next check, the document's next upkeep, and its Automations (a waiting trigger,
  // a time rule's moment, a Wait's end, a quiet stretch's end, the comment triggers' baseline). None when nothing is
  // due.
  armAlarm(): void {
    const due = [
      this.agents.nextExpiry(),
      this.flushAt,
      this.shares.at,
      this.communityAt,
      this.maintenanceAt,
      this.knowledge.at,
      nextGrantDue(this),
      this.automations.schedule.wakeAt,
      this.collab.at,
    ];
    // Never sooner than a second from now, and no write when it already stands there (api-kit room-alarm.ts).
    armRoomAlarm(this.state.storage, due, Date.now());
  }

  /** Agent entries past their expiry go; the outbox pushes and the upkeep runs when due. Safe to call early. */
  override async alarm(): Promise<void> {
    const expired = await this.agents.sweep();
    for (const r of expired) agentPresenceLog('expired', r);
    if (expired.length > 0) this.broadcastPresence();
    const now = Date.now();
    checkGrants(this, now);
    // Before the drain, so a page's standing threads are read before the drain diffs them (the platform's CollabWatch).
    this.collab.baseline(now);
    if (this.flushAt !== null && this.flushAt <= now) await drainIndex(this);
    // A shared tab written while the push was in flight (its write armed nothing then).
    this.shares.noteWrite();
    if (this.shares.due(now)) await drainShares(this);
    if (this.communityAt !== null && this.communityAt <= now) await checkCommunity(this, now);
    if (this.maintenanceAt !== null && this.maintenanceAt <= now) await maintain(this, now);
    if (this.knowledge.at !== null && this.knowledge.at <= now && this.schemaReady)
      await this.knowledge.turn(now);
    // The knowledgebase's rules, after the drain and the knowledge turn that may have queued their triggers. Never
    // throws.
    await runDocumentAutomations(this, Date.now());
    this.armAlarm();
  }

  // Hibernation event handlers for a session ending. The runtime removes
  // the socket from getWebSockets() itself; our job is only to shed the
  // rate window (so the map can't leak) and re-announce the roster.
  override webSocketClose(ws: WebSocket): void {
    dropSession(this, ws);
  }

  override webSocketError(ws: WebSocket): void {
    dropSession(this, ws);
  }

  broadcastPresence(except?: WebSocket): void {
    broadcastPresence(this, except);
  }
}
