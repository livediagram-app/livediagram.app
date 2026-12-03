// What the room's sockets are sent of a frame (document-room.ts): the knowledgebase's own framing rules over
// @liveworkspace/index-app's (room/sessions/sockets.ts).
import * as sockets from '@liveworkspace/index-app/room/sessions/sockets';
import { opForScope } from '../room-scope';
import { opForReader, roleReadsDraft } from '../room-draft-filter';
import { opSeen, viewerSeer } from '../knowledge/viewer-people';
import type { DocumentRoom } from './document-room';

// What one socket may see of an op (sockets.ts frameFor): its own tab only for a tab-scoped session
// (docs/specs/013-workspace/tab-scoped-share-links.md), no page's draft for a session that cannot edit
// (room-draft-filter.ts, docs/specs/030-knowledgebase/editing.md), and a page's people (its owner, verifier and
// approval) as stand-ins for a Viewer (knowledge/viewer-people.ts).
export function frameRules(room: DocumentRoom): sockets.FrameRules {
  return {
    opForScope,
    opForSocket: (ws, op) => {
      if (readsDraftOf(room, ws)) return op;
      const read = opForReader(op);
      if (read !== op)
        console.info('[room] draft withheld', { kind: (op as { kind?: unknown }).kind });
      return read;
    },
    opForViewer: (op, viewer) => opSeen(op, viewerSeer(room.documentId ?? '', viewer)),
  };
}

// Whether this socket's session reads a page's draft: an Editor's. Read once per socket, as its scope is.
function readsDraftOf(room: DocumentRoom, ws: WebSocket): boolean {
  const known = room.draftReaders.get(ws);
  if (known !== undefined) return known;
  const reads = roleReadsDraft(room.readSession(ws)?.verifiedRole);
  room.draftReaders.set(ws, reads);
  return reads;
}

// One op as this socket replays it in a catch-up, as the live relay framed it, with other people's ids hidden for a
// Viewer's.
export function replayForSocket(room: DocumentRoom, ws: WebSocket, op: unknown): unknown {
  return sockets.replayFor(room, frameRules(room), ws, op);
}
