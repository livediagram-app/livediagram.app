// Canvas-level calls: load, create and save-meta, the shared-tabs summary, the snapshot, and the room ticket.
// Listing, copying, deleting and sharing canvases are the index's (@liveworkspace/workbench/lib/index-client.ts, the shared Explorer).
import { withPreviewReader } from '@liveworkspace/media/preview-reader';
import { isPasswordRefusal } from '@liveworkspace/workbench/lib/api/core';
import {
  DOCUMENT_CONVERSION_HEADER,
  indexIntentOf,
  scalableSnapshotSvg,
  svgBackgroundColor,
  type CreationIntent,
  type DocumentConversion,
  type SharedTabsSummary,
} from '@livehuddle/api-schema';
import type { LiveDoc, DocumentResponse, DocumentSummary } from '@livehuddle/api-schema';
import type { Appearance, Tab } from '@livehuddle/document';
import { createOrResumeItem, type CreatedOrResumed, IndexError } from '@liveworkspace/index-client';
import { ITEM_GRANT_HEADER } from '@liveworkspace/index-client/browser';
import { dedupeInFlight } from '@liveworkspace/workbench/lib/dedupe';
import {
  isOfflineId,
  offlineLoadDocument,
  offlineSaveDocumentMeta,
} from '../offline/offline-store';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { markReported, reportApiError } from './error-report';
import { documentGrant, seedDocumentGrant } from './document-grants';
import {
  API_BASE,
  ApiError,
  apiHeaders,
  expectOk,
  expectOkOrNull,
  expectOkVoid,
  tabForWire,
  apiFetch,
  saveTimeoutSignal,
} from './core';
import type { RoomTicketResponse } from '@livehuddle/api-schema';

// The document-list row every list surface renders: the Explorer
// panel, the /explorer page, /new, and the editor's document-list
// state. A Pick of the wire type so the UI rows can't drift from
// what apiListDocuments actually returns; surfaces needing more
// fields widen the Pick rather than re-declaring the shape.
export type DocumentListItem = Pick<
  DocumentSummary,
  'id' | 'name' | 'folderId' | 'savedAt' | 'shareCode' | 'ownerId'
> & {
  // Provenance (docs/specs/013-workspace/folders.md). Present on real list rows from the API; optional
  // so synthetic rows (shared / team placeholders) can omit it. Absent or
  // null means user-made (no Made by AI badge).
  source?: DocumentSummary['source'];
  // Nothing drawn (docs/specs/006-document/document-snapshots.md): the row asks for no thumbnail. Absent on a
  // synthetic row, which asks as before.
  empty?: DocumentSummary['empty'];
  // The creation intent recorded on the document (docs/specs/013-workspace/default-folders.md
  // "Recorded intent"), which the Explorer filters read. Absent on a row that cannot say (an
  // offline record, a synthetic shared row): it reads as unknown.
  opensIn?: DocumentSummary['opensIn'];
  tabKind?: DocumentSummary['tabKind'];
  templateFamily?: DocumentSummary['templateFamily'];
  // Listed in the public Community (docs/specs/025-community/community.md "In the Explorer"): the Public badge.
  // Absent on a synthetic or offline row, which is never listed.
  communityListed?: DocumentSummary['communityListed'];
  // The Details view's Created column and counted stats (docs/specs/013-workspace/explorer-details-view.md).
  // Absent on a synthetic row (shared with you), which reads as not counted.
  createdAt?: DocumentSummary['createdAt'];
  stats?: DocumentSummary['stats'];
};

// Deduped on `${ownerId}|${id}`: the editor mounts and React Strict
// Mode in dev double-invokes its hydration effect, so this fires
// twice on first paint. With dedup, the second call receives the
// in-flight promise instead of opening a second request to the
// same document.
async function _apiLoadDocument(ownerId: string, id: string): Promise<LiveDoc | null> {
  // Offline Mode (docs/specs/006-document/offline-mode.md): a document registered offline loads from IndexedDB,
  // never the API. Same for the save / delete / list paths below.
  if (await isOfflineId(id)) return offlineLoadDocument(id);
  const res = await apiFetch(`${API_BASE}/documents/${id}`, {
    headers: await apiHeaders(ownerId),
  });
  // A password asked of a link visitor reopening it with no code is the arrival's to handle (the gate), not an
  // api error (share-password.md "Reopened by its own address").
  const body = await expectOkOrNull<DocumentResponse>(res, 'load', isPasswordRefusal);
  if (body?.document) indexTitles.set(id, body.document.name);
  return body?.document ?? null;
}

// The title the index holds for each canvas this page has read or named, so a meta save tells the index only when
// the name changed: never on a save that merely carries it (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Items").
const indexTitles = new Map<string, string>();

function renameInIndex(id: string, name: string, shareCode: string | null): void {
  if (indexTitles.get(id) === name) return;
  indexTitles.set(id, name);
  void indexClient.updateItem(id, { title: name }).catch((err: unknown) => {
    indexTitles.delete(id);
    console.warn('[index] rename not recorded', { shareCode: !!shareCode, err });
  });
}
export const apiLoadDocument = dedupeInFlight(
  _apiLoadDocument,
  (ownerId, id) => `${ownerId}|${id}`,
);

// How many of the document's tabs are also in other documents, and how many
// documents (docs/specs/006-document/tab-document-many-to-many.md, "Shared-tab
// notice"). Null for an offline document: its tabs live only in this browser.
export async function apiSharedTabs(
  ownerId: string,
  id: string,
  signal?: AbortSignal,
): Promise<SharedTabsSummary | null> {
  if (await isOfflineId(id)) return null;
  const res = await apiFetch(`${API_BASE}/documents/${id}/shared-tabs`, {
    headers: await apiHeaders(ownerId),
    ...(signal ? { signal } : {}),
  });
  const { sharedTabs } = await expectOk<{ sharedTabs: SharedTabsSummary }>(res, 'shared tabs');
  return sharedTabs;
}

// Persist document-level metadata: name (rename), tab order, and each
// tab's per-document folder (docs/specs/006-document/tab-folders.md). Used for tab reorders + rename
// + folder ops — anything that doesn't touch element content. Element
// changes go through apiSaveTab. Callers pass `tabs` (id + order +
// folder); `tabIds` stays accepted as the legacy folder-less shape.
export async function apiSaveDocumentMeta(
  ownerId: string,
  d: {
    id: string;
    name?: string;
    tabs?: { id: string; folder?: string; folderColor?: string | null }[];
    tabIds?: string[];
    // Slide deck (docs/specs/012-collaboration/presentation-mode.md), serialised. livehuddle's editor never sends it
    // since Work Tracker #423 part 2, so a stored deck is kept. Absent leaves the stored deck alone,
    // which is what every save that isn't about the deck sends; null clears
    // it. JSON.stringify drops an undefined field, so "absent" travels as
    // absent rather than as null.
    presentation?: string | null;
  },
  shareCode: string | null = null,
): Promise<void> {
  if (await isOfflineId(d.id)) {
    await offlineSaveDocumentMeta(
      d.id,
      { name: d.name, tabs: d.tabs, presentation: d.presentation },
      Date.now(),
    );
    return;
  }
  const body = JSON.stringify({
    name: d.name,
    tabs: d.tabs,
    tabIds: d.tabIds,
    presentation: d.presentation,
  });
  const res = await apiFetch(`${API_BASE}/documents/${d.id}`, {
    method: 'PUT',
    headers: await apiHeaders(ownerId, { share: shareCode, body: true }),
    body,
    signal: saveTimeoutSignal(body),
  });
  await expectOkVoid(res, 'save document meta');
  if (typeof d.name === 'string' && d.name) renameInIndex(d.id, d.name, shareCode);
}

// Create a brand-new document with an optional initial set of tabs.
// Returns the meta + tab summaries the API stored. The editor app uses
// this when the welcome flow commits a fresh id so the very first
// per-tab fetch lands on a populated row.
export async function apiCreateDocument(
  ownerId: string,
  // `teamId` / `folderId` are the placement, filed by the create itself and refused by name when
  // invalid (docs/specs/013-workspace/folders.md "Placement on create"). `createdAt` /
  // `presentation` are for an Offline Mode sync (docs/specs/006-document/offline-mode.md), which must
  // carry what the offline record held: the server copy is all that is left once the local one is
  // deleted. `createdAt` / `savedAt` also date an imported board as the board
  // (docs/specs/015-api/api.md "Document dates").
  d: {
    id: string;
    name: string;
    tabs?: Tab[];
    teamId?: string | null;
    // A folder; `null` = the root of the space, chosen on purpose; `undefined` = no choice.
    folderId?: string | null;
    // What the new document opens as (docs/specs/013-workspace/default-folders.md): with no place
    // chosen, the server files it in the person's default folder for it. Left out by a create that
    // keeps a place the document already has (duplicate, an Offline Mode sync, a Drive mirror copy).
    intent?: CreationIntent;
    createdAt?: number;
    savedAt?: number;
    presentation?: string | null;
    // Whether making it is a use, so it joins Explorer Home's Recent at once
    // (docs/specs/015-api/api.md "Marking a document used"). Only `false` travels: absent is the
    // server's own default, a making that counts.
    markUsed?: boolean;
  },
  // Set by the Offline Mode sync path (docs/specs/006-document/offline-mode.md). A sync is a plain POST, so
  // without this the worker records it as a brand-new document being created.
  opts: { conversion?: DocumentConversion } = {},
): Promise<LiveDoc> {
  // The index makes the canvas first (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Items"): its place, its title
  // and the grant on it come back together. The content is then started in the canvas's room with that grant.
  let created: CreatedOrResumed;
  const intent = indexIntentOf(d.intent ?? null);
  try {
    // A Retry re-runs a create under the ids it first tried (docs/specs/007-editor/new-document-route.md "Retry"):
    // when the index made the item but the content's create failed, the item is already there and the caller's own,
    // so its edit grant carries the create on (createOrResumeItem) rather than failing again.
    created = await createOrResumeItem(
      indexClient,
      {
        id: d.id,
        // Synced to the cloud from this browser (Offline Mode): its History says so, not "Created".
        ...(opts.conversion === 'sync' ? { synced: true } : {}),
        app: 'livehuddle',
        title: d.name,
        ...(d.teamId ? { teamId: d.teamId } : {}),
        // `null` is the space's root chosen on purpose; absent is no choice, where a default folder
        // may answer (docs/specs/013-workspace/folders.md "Placement on create").
        ...(d.folderId !== undefined ? { folderId: d.folderId } : {}),
        ...(intent ? { intent } : {}),
      },
      documentGrant,
    );
  } catch (err) {
    if (err instanceof IndexError) {
      reportApiError(err.status, 'create document in index', err.code);
      const apiErr = new ApiError('create document', err.status, err.code);
      markReported(apiErr);
      throw apiErr;
    }
    throw err;
  }
  const { grant, title } = created;
  seedDocumentGrant(d.id, grant);
  indexTitles.set(d.id, title);
  const res = await apiFetch(`${API_BASE}/documents`, {
    method: 'POST',
    headers: {
      ...(await apiHeaders(ownerId, {
        body: true,
        ...(opts.conversion ? { extra: { [DOCUMENT_CONVERSION_HEADER]: opts.conversion } } : {}),
      })),
      [ITEM_GRANT_HEADER]: grant.grant,
    },
    body: JSON.stringify({
      id: d.id,
      name: d.name,
      tabs: (d.tabs ?? []).map(tabForWire),
      ...(d.intent ? { intent: d.intent } : {}),
      ...(d.createdAt !== undefined ? { createdAt: d.createdAt } : {}),
      ...(d.savedAt !== undefined ? { savedAt: d.savedAt } : {}),
      ...(d.presentation ? { presentation: d.presentation } : {}),
    }),
  });
  const { document: liveDoc } = await expectOk<DocumentResponse>(res, 'create document');
  // Making a canvas is a use of it, so it joins the person's Recent at once (docs/specs/015-api/api.md "Marking a
  // document used"), unless it came in a bulk import (`markUsed: false`). Told to the index beside, never waited on.
  if (d.markUsed !== false) {
    void indexClient.recordOpen(d.id, null).catch((err: unknown) => {
      console.warn('[index] use not recorded', err);
    });
  }
  return liveDoc;
}

// What a preview is asked for with: `version` (the document's savedAt) keys the browser's cache, `shareCode`
// authorises a shared row, `appearance` draws it in the viewer's half (document-snapshots.md "In the viewer's
// half"; absent, it is drawn as stored).
type ThumbnailFetch = { version?: number; shareCode?: string | null; appearance?: Appearance };

// Fetch a document's cached SVG snapshot (docs/specs/006-document/document-snapshots.md) and return a blob URL
// for an `<img src>` plus the document's background colour. Native `<img>`
// can't send auth headers, so — like apiFetchImageBlobUrl — the bytes
// come through the authenticated client (Authorization, plus
// X-Share-Code for a shared row) and get wrapped in a blob URL the caller
// revokes on unmount. `version` (the document's savedAt) rides as `?v=`
// purely to bust the browser/edge cache when the document changes; the
// worker ignores it. Returns null on 404 / 403 / 503 (empty document, no
// access, no R2) so the Explorer row falls back to its generic icon.
export async function apiFetchDocumentThumbnailUrl(
  ownerId: string,
  documentId: string,
  opts: ThumbnailFetch = {},
): Promise<{ url: string; backgroundColor: string | null } | null> {
  const svg = await apiFetchDocumentThumbnailSvg(ownerId, documentId, opts);
  if (svg == null) return null;
  // The letterbox matches the document's own background (svgBackgroundColor, the snapshot's first
  // rect) instead of a generic slate.
  const backgroundColor = svgBackgroundColor(svg);
  const scalable = scalableSnapshotSvg(svg);
  const blobUrl = URL.createObjectURL(new Blob([scalable], { type: 'image/svg+xml' }));
  return { url: blobUrl, backgroundColor };
}

// The document's preview SVG, liveworkspace's (liveworkspace/docs/specs/006-media/previews.md: the router sends /api/previews there),
// through the authenticated client; null on 404 / 503 (nothing drawn, no access, the service down). `version` is
// only the browser's cache key. Behind the Explorer's thumbnails.
export async function apiFetchDocumentThumbnailSvg(
  ownerId: string,
  documentId: string,
  opts: ThumbnailFetch = {},
): Promise<string | null> {
  const params = new URLSearchParams();
  if (opts.version != null) params.set('v', String(opts.version));
  if (opts.appearance) params.set('appearance', opts.appearance);
  const qs = params.toString();
  const url = `${API_BASE}/previews/items/${encodeURIComponent(documentId)}${qs ? `?${qs}` : ''}`;
  const headers = new Headers(await apiHeaders(ownerId, { share: opts.shareCode ?? null }));
  // Named for this reader, so the browser's day-long copy is never another account's (previews.md).
  const res = await apiFetch(await withPreviewReader(url, headers), { headers });
  if (!res.ok) return null;
  return res.text();
}

// Mint a one-time WebSocket room ticket (docs/specs/015-api/api.md "Realtime model"). The WS upgrade
// can't carry headers, so every session proves access here over normal REST (the Bearer token, the
// share code and its password) and rides the returned ticket on the upgrade URL as
// `?t=`, the only thing that URL carries. Returns null when the api refuses (a 4xx other than 429): that upgrade
// is refused and the connector mints again on its next reconnect. Throws when no try got an answer.
export async function apiCreateRoomTicket(
  ownerId: string,
  documentId: string,
  shareCode: string | null = null,
): Promise<RoomTicketResponse | null> {
  // Retried with a short backoff: a session whose mint fails has no other way
  // into the room, and the connector mints a fresh one for every reconnect,
  // so one transient blip would otherwise cost the session its realtime.
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 500 * attempt));
    try {
      const res = await apiFetch(`${API_BASE}/documents/${documentId}/room-ticket`, {
        method: 'POST',
        headers: await apiHeaders(ownerId, { share: shareCode }),
      });
      if (res.status >= 400 && res.status < 500 && res.status !== 429) return null;
      if (!res.ok) continue;
      const { ticket, adderKey } = (await res.json()) as Partial<RoomTicketResponse>;
      if (typeof ticket !== 'string' || ticket.length === 0) return null;
      // A Participant's own adder key (docs/specs/013-workspace/share-roles.md): which stickies are its own.
      return typeof adderKey === 'string' && adderKey.length > 0
        ? { ticket, adderKey }
        : { ticket };
    } catch {
      // Network error — retry.
    }
  }
  // No answer after every try (no response, or a 5xx or 429 each time): thrown, not null, so the connector waits
  // out its backoff instead of opening a socket that is sure to be refused (realtime-conflict-resolution.md).
  throw new Error('room ticket mint unreachable');
}
