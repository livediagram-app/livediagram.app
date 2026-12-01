import { AGENT_HEADERS } from '../changesets/front-door';
import {
  openRoomSockets,
  recordItemEditor,
  type ConnectedTabOutcome,
  type DisconnectedTabOutcome,
  type ExportCommentsResult,
  type ExportQuery,
  type ExportResult,
  putAwayGate,
  itemAgentOf,
} from '@liveworkspace/index-app';
import type { ConnectedTabWrite, SourceChange } from '@liveworkspace/index-client';
import { tellSourceChanged } from '@liveworkspace/index-app';
import { documentHasTab } from '../db/tabs';
import { documentPlacesImage, retainedImages } from '../db/image-refs';
import { documentMayServeImage, grantOwnImages as grantOwnImagesIn } from '../db/image-grants';
import { notifyDocumentJoin } from '../email/notifications';
import { mentionThenOwner } from '../email/mention-then-owner';
import { actionNotices, type NoticeDocument } from '../liveworkspace/action-notices';
import type { ActionNotice, MentionNotice } from '../document-client';
import { communityCheckDueAt, openCommunityCode, readCommunityPost } from './community-post';
import { anonymiseDocument } from './document-anonymise';
import { drawDocument } from '../thumbnail';
import {
  exportDocumentCopy,
  readDocumentHead,
  readDocumentMeta,
  type DocumentCopy,
} from './document-content';
import { DOCUMENT_OUTBOX } from './document-outbox';
import {
  addConnectedDocumentTab,
  connectedTabArrival,
  removeConnectedDocumentTab,
} from './connected-tab';
import { writeGraphTab, type GraphTabOutcome, type GraphTabWrite } from './graph-tab';
import { hasDocumentSchema } from './document-schema';
import { writePlanTab, type PlanTabOutcome, type PlanTabWrite } from './plan-diagram-tab';
import { documentShares, type ShareAnswer, type ShareMessage } from './tab-shares';
import { answerDocumentRequest, isDocumentCreate, type RouteIdentity } from './document-route';
import { communityOf } from './room-community';
import { closeAllIfTrashed } from './room-sockets';
import type { AccessLevel } from '@livediagram/api-schema';
import { getParticipant } from '../liveworkspace/profiles';
import { SOMEONE, hearsEvent, queueEvent, roleOfLevel } from '@liveworkspace/automations/room';
import type { DocumentRoom } from './document-room';
import { exportDocumentFile, importDocumentFile, type DocumentFileImport } from './document-file';
import { exportDocumentComments } from './document-comments';
import { takeDocumentTitle } from './document-content';
import { PUT_AWAY_ANSWERS } from '../responses';

// The bodies of what the worker asks of a document (document-room.ts "RPC", document-client.ts): the class keeps
// each method and hands it here with the room it acts for.

// What the export door answers a drawing as.
const SVG_CONTENT_TYPE = 'image/svg+xml; charset=utf-8';

export async function route(
  room: DocumentRoom,
  documentId: string,
  request: Request,
  identity: RouteIdentity,
): Promise<Response> {
  room.bindDocument(documentId);
  const env = room.requireEnv();
  if (identity.grant?.item === documentId) {
    await room.takeHead(identity.grant);
    // A grant signed since the canvas was last put away says it is back (@liveworkspace/automations/room standing.ts).
    // A grant from before the canvas was archived or trashed (an API token's, kept by its worker until it
    // lapses) is refused here, where every isolate's requests meet (Work Tracker 1323).
    const away = putAwayGate(await room.takeGrantStanding(identity.grant), PUT_AWAY_ANSWERS);
    if (away) return away;
  }
  const community = await communityOf(room, documentId);
  const writesBefore = room.writes;
  const response = await answerDocumentRequest(
    env,
    request,
    identity,
    (p) => room.state.waitUntil(p),
    community,
  );
  // A request that wrote is an edit by whoever asked: their History entry and a Most Used day
  // (@liveworkspace/index-app recordItemEditor). Reads, refusals and requests that changed nothing are not, nor is
  // the create, the canvas's making (isDocumentCreate).
  if (response.ok && identity.owner && room.writes > writesBefore) {
    if (!isDocumentCreate(request)) {
      const sql = room.state.storage.sql;
      recordItemEditor(
        (q, ...b) => sql.exec(q, ...b),
        DOCUMENT_OUTBOX,
        documentId,
        identity.owner,
        Date.now(),
        // An agent's write for its person names the agent (Work Tracker 1381).
        itemAgentOf(request, identity.token, AGENT_HEADERS),
      );
    }
    room.noteWrite();
  }
  // A post published or removed by this request starts or stops its checks.
  if (request.method !== 'GET' && new URL(request.url).pathname.endsWith('/community'))
    room.communityAt = communityCheckDueAt(await readCommunityPost(env));
  room.armAlarm();
  return response;
}

// Take the owner and team a grant names as the canvas's own copy. A failure is logged, never the caller's: the
// next grant tries again.
export async function takeHead(
  room: DocumentRoom,
  grant: { owner?: string | null; team: string | null },
): Promise<void> {
  if (!room.roomEnv) return;
  try {
    await room.head.sync(grant);
  } catch (err) {
    console.warn('[room] owner and team not taken from the grant', { error: String(err) });
  }
}

// The export door (liveworkspace/docs/specs/006-media/previews.md, routes/internal-items.ts): the canvas drawn as an SVG, the first
// tab or one, with its last save as the version. Through the canvas's Community post's link it is the redacted
// drawing, and nothing while the post does not open the canvas. Unchanged since `ifVersion`, it is not drawn.
export async function exportImage(
  room: DocumentRoom,
  documentId: string,
  query: ExportQuery,
): Promise<ExportResult> {
  room.bindDocument(documentId);
  if (!room.hasSchema()) return { status: 'not_found' };
  const env = room.requireEnv();
  const { meta, savedAt } = await readDocumentHead(env, documentId);
  if (!meta) return { status: 'not_found' };
  let community = false;
  if (query.code !== null) {
    const post = await readCommunityPost(env);
    if (post?.shareCode === query.code) {
      if (openCommunityCode(env, post, meta) !== query.code) return { status: 'not_found' };
      community = true;
    }
  }
  if (query.ifVersion === savedAt) return { status: 'unchanged', version: savedAt };
  if (query.tabId !== null && !(await documentHasTab(env, documentId, query.tabId))) {
    return { status: 'not_found' };
  }
  const svg = await drawDocument(
    env,
    { id: documentId, name: meta.name },
    query.tabId,
    { defer: (p) => room.state.waitUntil(p), appearance: query.appearance },
    community,
  );
  return svg === null
    ? { status: 'empty', version: savedAt }
    : { status: 'ok', body: svg, contentType: SVG_CONTENT_TYPE, version: savedAt };
}

// The index's reverse write of a connected tab (connected-tab.ts): appended at the end of the tab bar, and everyone
// with the canvas open sees it arrive, as an ordered system op a blipped socket replays.
export async function addConnectedTab(
  room: DocumentRoom,
  documentId: string,
  write: ConnectedTabWrite,
): Promise<ConnectedTabOutcome> {
  room.bindDocument(documentId);
  if (!room.hasSchema()) return 'not_found';
  const env = room.requireEnv();
  const outcome = await addConnectedDocumentTab(env, documentId, write);
  if (typeof outcome === 'object' && outcome.made) {
    const op = await connectedTabArrival(env, documentId);
    if (op) room.broadcastOrderedSystemOp(op);
  }
  return outcome;
}

// Connect as tabs: a linked tab whose pair was removed in the other file, removed here, and everyone with the item
// open sees it go.
export async function removeConnectedTab(
  room: DocumentRoom,
  documentId: string,
  connectionId: string,
): Promise<DisconnectedTabOutcome> {
  room.bindDocument(documentId);
  if (!room.hasSchema()) return 'not_found';
  const env = room.requireEnv();
  const outcome = await removeConnectedDocumentTab(env, documentId, connectionId);
  if (outcome === 'removed') {
    const op = await connectedTabArrival(env, documentId);
    if (op) room.broadcastOrderedSystemOp(op);
  }
  return outcome;
}

// View As Diagram's redraw (plan-diagram-tab.ts): the plan's tab drawn again, as its maker, through the changeset path.
export async function drawPlanTab(
  room: DocumentRoom,
  documentId: string,
  write: PlanTabWrite,
): Promise<PlanTabOutcome> {
  room.bindDocument(documentId);
  if (!room.hasSchema()) return { status: 'not_found' };
  return writePlanTab(room.requireEnv(), documentId, write, (p) => room.state.waitUntil(p));
}

// Send to Diagram's tab (graph-tab.ts): a new tab or one redrawn, as the person who sent, through the changeset path.
export async function drawGraphTab(
  room: DocumentRoom,
  documentId: string,
  write: GraphTabWrite,
): Promise<GraphTabOutcome> {
  room.bindDocument(documentId);
  if (!room.hasSchema()) return { status: 'not_found' };
  return writeGraphTab(room.requireEnv(), documentId, write, (p) => room.state.waitUntil(p));
}

// Whether the canvas places this image (on one tab, for a tab-scoped visitor) and may serve it
// (db/image-grants.ts): the byte endpoint's share check, answered where both live.
export async function servesImage(
  room: DocumentRoom,
  documentId: string,
  imageId: string,
  onlyTabId: string | null,
): Promise<boolean> {
  room.bindDocument(documentId);
  const env = room.requireEnv();
  if (!(await documentPlacesImage(env, documentId, imageId, onlyTabId))) return false;
  return documentMayServeImage(env, documentId, imageId);
}

// Of `ids`, those a kept snapshot of the canvas still names (db/image-refs.ts retainedImages): the unused offer's
// check of what only the room knows. An id nothing has written holds none.
export async function retainedImagesOf(
  room: DocumentRoom,
  documentId: string,
  ids: string[],
): Promise<string[]> {
  room.bindDocument(documentId);
  if (ids.length === 0 || !room.hasSchema()) return [];
  return retainedImages(room.requireEnv(), documentId, ids);
}

// The source side of a copy, for whoever copies (the index names them and the link they came through): anyone
// but the owner takes the comments as the tab read serves them to them; a copy through the canvas's open
// Community post's link takes it without its comments or the people on its actions (docs/specs/025-community/
// community.md "Making a copy"). `community` says which, so the copy is counted toward the post.
export async function exportCopy(
  room: DocumentRoom,
  documentId: string,
  onlyTabId: string | null,
  copier: { by: string | null; code: string | null } | null,
): Promise<{ copy: DocumentCopy; community: boolean } | null> {
  room.bindDocument(documentId);
  if (!room.hasSchema()) return null;
  const env = room.requireEnv();
  const meta = await readDocumentMeta(env, documentId);
  if (!meta) return null;
  const post = copier?.code ? await communityOf(room, documentId) : null;
  const community = post !== null && post.open && post.code === copier?.code;
  const by = copier?.by ?? null;
  // The rules go with a copy the canvas's own people make, never one made through a share link or a Community post:
  // the rules are an Editor's of the whole canvas, and may name addresses (docs/specs/013-workspace/automations.md).
  const withRules = !community && !copier?.code;
  const copy = await exportDocumentCopy(
    env,
    documentId,
    onlyTabId,
    by !== null && by !== meta.ownerId ? by : null,
    community,
    withRules,
  );
  return copy ? { copy, community } : null;
}

// Share links the index revoked or rescoped: each one's sessions hear it and end now. `rescoped`: they reload
// into what the link opens now.
export async function revokeCodes(
  room: DocumentRoom,
  documentId: string,
  codes: string[],
  reason: 'revoked' | 'rescoped',
): Promise<number> {
  room.bindDocument(documentId);
  let closed = 0;
  for (const code of codes) {
    // Noted first, so a socket whose join is still on its way is turned away as it lands.
    room.linkChanges.note(code);
    const op = { kind: reason === 'rescoped' ? 'share-rescoped' : 'share-revoked', code };
    const before = openRoomSockets(room.state.getWebSockets()).length;
    room.broadcastSystemOp(op);
    room.closeSessionsOfChangedLink(op);
    await room.clearAgentsFor(op);
    closed += before - openRoomSockets(room.state.getWebSockets()).length;
  }
  return closed;
}

// The canvas went to the Trash at the index (its standing door, internal-items.ts), wherever it was trashed: the
// Explorer, the api, MCP's delete_document or another editor. Every session hears `document-trashed` and closes with
// 4004 (docs/specs/013-workspace/trash.md), so an open editor shows the deleted card and an MCP view says the canvas
// moved to the Trash at once, rather than at its next grant renewal. Nothing is stored: a restore needs nothing undone,
// since every join is gated on its grant. Answers how many sockets closed.
export async function closeTrashed(room: DocumentRoom, documentId: string): Promise<number> {
  room.bindDocument(documentId);
  const op = { kind: 'document-trashed' };
  room.broadcastSystemOp(op);
  const closed = closeAllIfTrashed(room, op);
  await room.clearAgentsFor(op);
  console.info('[room] trashed', { closed });
  return closed;
}

// Someone opened the canvas through a share link for the first time: the owner hears of it
// (email/notifications.ts notifyDocumentJoin), off the caller's path. A canvas never started has no owner to tell.
export async function joined(
  room: DocumentRoom,
  documentId: string,
  personId: string,
  level?: AccessLevel,
): Promise<void> {
  room.bindDocument(documentId);
  if (!room.hasSchema()) return;
  const env = room.requireEnv();
  const meta = await readDocumentMeta(env, documentId);
  if (!meta) return;
  room.state.waitUntil(
    notifyDocumentJoin(env, { id: documentId, ownerId: meta.ownerId, name: meta.name }, personId),
  );
  // Someone Joined (docs/specs/013-workspace/automations.md): the same first time in through a link.
  if (hearsEvent(env, 'joined')) {
    const who = await getParticipant(env, personId);
    queueEvent(env, {
      id: `joined:${personId}`,
      kind: 'joined',
      at: Date.now(),
      by: { id: personId, name: who?.name ?? SOMEONE.name, color: who?.color ?? SOMEONE.color },
      role: roleOfLevel(level),
    });
  }
}

// Someone asked for access to the canvas (the index's `access_requested` notice): Access Requested, for the rules
// that hear it. A canvas never started has none, and is not started to say so.
export function accessRequested(
  room: DocumentRoom,
  documentId: string,
  requester: { id: string; name: string | null; requestId?: string },
): void {
  room.bindDocument(documentId);
  if (!room.hasSchema()) return;
  room.ensureSchema();
  const env = room.requireEnv();
  queueEvent(env, {
    id: `access:${requester.requestId ?? requester.id}`,
    kind: 'access_requested',
    at: Date.now(),
    by: { id: requester.id, name: requester.name?.trim() || SOMEONE.name, color: SOMEONE.color },
  });
}

// An action assigned or a comment's mentions (routes/team-notify-routes.ts checked the people and the canvas): the
// emails go from here, off the caller's path, where their once-only claims are kept. A canvas never started has
// nothing to name.
export async function notifyAction(
  room: DocumentRoom,
  documentId: string,
  input: ActionNotice,
): Promise<boolean> {
  const document = await noticeDocument(room, documentId);
  if (!document) return false;
  for (const work of actionNotices(room.requireEnv(), document, input)) room.state.waitUntil(work);
  return true;
}

export async function notifyMention(
  room: DocumentRoom,
  documentId: string,
  input: MentionNotice,
): Promise<boolean> {
  const document = await noticeDocument(room, documentId);
  if (!document) return false;
  room.state.waitUntil(mentionThenOwner(room.requireEnv(), document, input).catch(() => {}));
  return true;
}

async function noticeDocument(
  room: DocumentRoom,
  documentId: string,
): Promise<NoticeDocument | null> {
  room.bindDocument(documentId);
  if (!room.hasSchema()) return null;
  const meta = await readDocumentMeta(room.requireEnv(), documentId);
  return meta
    ? { id: documentId, name: meta.name, ownerId: meta.ownerId, teamId: meta.teamId }
    : null;
}

// A closed account's name off this canvas (document-anonymise.ts): the index's person purge, through the api.
export async function anonymise(
  room: DocumentRoom,
  documentId: string,
  personId: string,
  guestIds: readonly string[] = [],
): Promise<number> {
  room.bindDocument(documentId);
  // A canvas never started (or purged) holds nothing of anyone: read its storage as it is, without making the
  // schema and document row a first query would.
  const sql = room.state.storage.sql;
  const started =
    room.hasSchema() &&
    sql.exec('SELECT 1 FROM document WHERE id = ? AND created_at > 0', documentId).toArray()
      .length > 0;
  if (!started) return 0;
  const changed = await anonymiseDocument(room.requireEnv(), documentId, personId, guestIds);
  // The owner may have been the one anonymised: the next grant reads the stored copy again.
  room.head.forget();
  if (changed > 0) console.info('[room] anonymised a closed account', { rows: changed });
  return changed;
}

// What another holder of a shared tab sent. A document with nothing stored holds no tab, and makes no schema
// to say so.
export async function receiveShares(
  room: DocumentRoom,
  documentId: string,
  from: string,
  messages: ShareMessage[],
): Promise<ShareAnswer[]> {
  const sql = room.state.storage.sql;
  if (room.documentId === null && !hasDocumentSchema((q) => sql.exec(q))) {
    return messages.map(() => 'gone');
  }
  room.bindDocument(documentId);
  return documentShares.receive(room.requireEnv(), documentId, from, messages);
}

// A Sheet a linked chart reads changed: every open session hears the ids (document-room.ts sourceChanged).
export function sourceChanged(room: DocumentRoom, documentId: string, change: SourceChange): void {
  tellSourceChanged(
    { bind: (id) => room.bindDocument(id), broadcast: (frame) => room.broadcast(frame) },
    documentId,
    change,
  );
}

export async function hasTab(
  room: DocumentRoom,
  documentId: string,
  tabId: string,
): Promise<boolean> {
  room.bindDocument(documentId);
  return documentHasTab(room.requireEnv(), documentId, tabId);
}

export async function grantOwnImages(
  room: DocumentRoom,
  documentId: string,
  ids: string[],
  personId: string,
): Promise<number> {
  room.bindDocument(documentId);
  return grantOwnImagesIn(room.requireEnv(), ids, personId, Date.now());
}

// The export door's `file` format (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The apps", document-file.ts): the
// canvas's whole envelope, its last save as the version, unread when the caller holds that save.
export async function exportFile(
  room: DocumentRoom,
  documentId: string,
  query: ExportQuery,
): Promise<ExportResult> {
  room.bindDocument(documentId);
  if (!room.hasSchema()) return { status: 'not_found' };
  return exportDocumentFile(room.requireEnv(), documentId, query.ifVersion);
}

// The export door's `comments` format (liveworkspace/docs/specs/003-accounts/data-export.md "The apps' doors",
// document-comments.ts): every thread in the canvas with its real authors, for the data export. A canvas never
// started is not found, and asking does not start it.
export async function exportComments(
  room: DocumentRoom,
  documentId: string,
): Promise<ExportCommentsResult> {
  room.bindDocument(documentId);
  if (!room.hasSchema()) return { status: 'not_found' };
  return exportDocumentComments(room.requireEnv(), documentId);
}

// A new canvas from a Drive file (routes/internal-file.ts read it): its tabs land as a copy's do, and it starts as
// its owner's.
export async function importFile(
  room: DocumentRoom,
  documentId: string,
  file: DocumentFileImport,
): Promise<void> {
  room.bindDocument(documentId);
  await importDocumentFile(room.requireEnv(), documentId, file);
}

// The index's new name for the canvas (the title door, Work Tracker 1567): taken when it holds another.
export function takeTitle(
  room: DocumentRoom,
  documentId: string,
  title: string,
): Promise<string | null> {
  room.bindDocument(documentId);
  return takeDocumentTitle(room.requireEnv(), documentId, title);
}
