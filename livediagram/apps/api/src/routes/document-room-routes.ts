// /api/documents/<id>/room-ticket + /ws: joining a canvas's realtime room (docs/specs/015-api/api.md "Realtime
// model"). The index's grant is the whole admission (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"): the
// upgrade carries it as `?t=` (@liveworkspace/index-app's room tickets), the worker checks it offline and stamps what
// it says on the headers only it can set, and the room asks for a fresh one before it lapses (document-room.ts).

import {
  capWorkbenchRole,
  isAccountIdShape,
  type AccessLevel,
  type RoomTicketResponse,
} from '@livediagram/api-schema';
import {
  openRoomTicket,
  requestedRoomCap,
  roomTicketLevel,
  sealRoomTicket,
  ticketPutAwayGate,
} from '@liveworkspace/index-app';
import { adderKeyFor } from '../adder-key';
import { clientRateKey } from '@liveworkspace/api-kit/client-ip';
import { documentRoom } from '../document-client';
import { indexService, linkCodeOf } from '../index-service';
import {
  COLLAB_KEY_HEADER,
  collabKeyFor,
  REACTION_PERSON_HEADER,
  reactionPersonFor,
} from '@liveworkspace/api-kit/collab-key';
import { personTagFor } from '../person-tag';
import {
  badRequest,
  documentTrashed,
  forbidden,
  json,
  notFound,
  PUT_AWAY_ANSWERS,
} from '../responses';
import { networkTagFor } from '../vote-integrity';
import { noteTokenRoom, noteWorkbenchRoom } from '../auth/workbench-session';
import { type RouteContext, grantCallerOf } from './context';
import { resolveDocumentGrant } from './document-grant';
import type { Env } from '../types';
import { GRANT_ISSUED_HEADER, grantIssuedMs } from '@liveworkspace/api-kit/room-link-changes';

// A Community visitor never joins the author's room (docs/specs/025-community/community.md): no presence, no
// cursors on the author's board, no live stream. A link visitor's code is checked against the canvas's post.
async function isCommunityCode(
  env: Env,
  documentId: string,
  code: string | null,
): Promise<boolean> {
  if (!code) return false;
  const post = await documentRoom(env, documentId).community();
  return post !== null && post.code === code;
}

// A Participant's adder key (docs/specs/013-workspace/share-roles.md "Integrity"): what the room stamps on the
// stickies and text they add. Only a Participant with an identity has one; with none, they may edit, never add.
async function adderKeyOf(
  documentId: string,
  role: AccessLevel,
  person: string | null,
): Promise<string | null> {
  return role === 'participate' && person ? adderKeyFor(documentId, person) : null;
}

// Returns null when the request isn't a room route.
export async function handleDocumentRoomRoutes(ctx: RouteContext): Promise<Response | null> {
  const { request, env, url, segments } = ctx;
  // POST /api/documents/<id>/room-ticket: the ticket for the grant the request carries (the editor's) or one
  // fetched for the caller (an API token's CLI, a workbench session), and the caller's own adder key, so their
  // editor knows which stickies are theirs to delete. It says nothing about anybody else.
  if (segments.length === 4 && segments[3] === 'room-ticket' && request.method === 'POST') {
    const id = segments[2]!;
    // `?cap=view` (api.md): a view-only ticket, the MCP view's (mcp-server.md "Live updates").
    const cap = requestedRoomCap(url);
    if (cap === 'invalid') return badRequest('invalid_cap');
    const grant = await resolveDocumentGrant(ctx, id);
    if (grant instanceof Response) return grant;
    if (!grant) return notFound();
    // A grant this worker fetched and keeps, from before the canvas was archived or trashed: its room says
    // so, and the grant is dropped (Work Tracker 1323).
    const away = await ticketPutAwayGate(
      indexService,
      request,
      grantCallerOf(ctx),
      grant,
      (stamp) => documentRoom(env, id).standingRefusal(stamp),
      PUT_AWAY_ANSWERS,
    );
    if (away) return away;
    if (grant.trashed) return documentTrashed();
    if (await isCommunityCode(env, id, grant.shareCode)) return forbidden('community_link');
    const workbench = ctx.workbench ?? null;
    // The API token minting it (an MCP server's live view, a CLI), outside a workbench session (whose pairing closes
    // with its token already): sealed into the ticket, so revoking the token closes the sockets it opens.
    const token = workbench ? null : (ctx.token?.id ?? null);
    // A workbench session is sealed to its pairing at its own cap (held to view when it asks for a view-only
    // ticket); a view-only ticket otherwise is the grant sealed with the cap alone, so its holder never has the
    // grant bare; a token's ticket carries the token, with the cap it asked for or none.
    const ticket = await sealRoomTicket(
      env,
      grant.token,
      workbench
        ? { pairing: workbench.pairingId, cap: cap ?? workbench.level }
        : cap || token
          ? { pairing: null, cap, token }
          : null,
    );
    // ...and liveworkspace notes the room against the token until the ticket's grant lapses, which is how a revoke
    // finds the rooms to close without asking every canvas (public-api-and-tokens.md "Revoking a token").
    const owner = token ? ctx.resolveOwner() : null;
    if (token && owner) {
      const noted = noteTokenRoom(env, {
        ownerId: owner,
        tokenId: token,
        itemId: id,
        until: grant.exp * 1000,
      });
      if (ctx.waitUntil) ctx.waitUntil(noted);
      else await noted;
    }
    // A workspace session joins many rooms; each is recorded at liveworkspace, off the response's path, so ending
    // its access closes them all (WB55).
    if (workbench?.scope === 'workspace') {
      const noted = noteWorkbenchRoom(env, workbench, id);
      if (ctx.waitUntil) ctx.waitUntil(noted);
      else await noted;
    }
    const level = cap ?? (workbench ? capWorkbenchRole(grant.level, workbench.level) : grant.level);
    const person = linkCodeOf(grant.sub) ? null : grant.sub;
    const adderKey = await adderKeyOf(id, level, person);
    const answer: RoomTicketResponse = adderKey ? { ticket, adderKey } : { ticket };
    // A view-only ticket's holder cannot read the grant inside, so the answer says when it lapses, and the caller's own
    // level, which the MCP view offers its edits by (mcp-server.md "Edits in the view"): a read-only token's is view
    // whatever the grant says, since the choke point refuses its every write. The ticket still admits at view.
    if (cap) {
      answer.expiresAt = grant.exp * 1000;
      const own = workbench ? capWorkbenchRole(grant.level, workbench.level) : grant.level;
      answer.level = ctx.token?.readOnly ? 'view' : own;
    }
    return json(answer);
  }

  if (segments.length === 4 && segments[3] === 'ws' && request.method === 'GET') {
    const id = segments[2]!;
    const opened = await openRoomTicket(indexService, env, url.searchParams.get('t'), id);
    if (!opened) return forbidden();
    const { claims, workbench, cap, token } = opened;
    if (claims.trashed) return documentTrashed();
    const role: AccessLevel = roomTicketLevel(opened);
    const linkCode = linkCodeOf(claims.sub);
    const person = linkCode ? null : claims.sub;
    // The share code a session came in by, from the grant the index signed (its `link` claim, set for a person who
    // opened a link as for a link visitor), never from the upgrade URL, which is the client's to change. Revoking
    // the link closes exactly its sockets.
    const shareCode = claims.link?.slice(0, 64) || linkCode;
    // The grant's own `link` claim names the post's code for a signed-in person who opened it too.
    if (await isCommunityCode(env, id, shareCode)) return forbidden('community_link');
    const forwarded = new Request(request);
    // Every trust header is stamped UNCONDITIONALLY: `new Request` copies the client's own headers, and the room
    // believes whatever arrives under these names (room-session.ts).
    forwarded.headers.set('X-Verified-Role', role);
    // Whether this session is the canvas's OWNER (docs/specs/012-collaboration/facilitator.md): the facilitator
    // baton needs it so the owner can always take the session back. A bit, never an id.
    // A view-only ticket (the MCP view's) seats no owner, whoever its grant's person is: it only watches.
    forwarded.headers.set(
      'X-Verified-Owner',
      !cap && person !== null && !!claims.owner && person === claims.owner ? '1' : '0',
    );
    forwarded.headers.set('X-Verified-Tab-Scope', claims.tab ?? '');
    forwarded.headers.set('X-Verified-Share-Code', shareCode ?? '');
    // The person tag (docs/specs/024-agents/agent-changesets.md, CS39): how the room tells one person's sessions
    // from everyone else's without holding their id. Empty = none.
    forwarded.headers.set('X-Verified-Person', person ? await personTagFor(id, person) : '');
    // The session's collab key (docs/specs/013-workspace/share-roles.md "The collab key"): derived from the person,
    // never read from the request. Empty for a link visitor: the room mints one for that socket.
    forwarded.headers.set(COLLAB_KEY_HEADER, person ? await collabKeyFor(person) : '');
    // And the person the room stamps on this session's reactions (docs/specs/012-collaboration/comment-reactions.md).
    forwarded.headers.set(REACTION_PERSON_HEADER, person ? await reactionPersonFor(person) : '');
    // Whether a verified account holds this session (not a guest, a link visitor or an API token's CLI, which
    // reaches the room as its account but draws no avatars): only such a session may publish a Google picture
    // and be sent others' (liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures"). Set on every path, like the rest.
    forwarded.headers.set('X-Verified-Account', person && isAccountIdShape(person) ? '1' : '0');
    forwarded.headers.set('X-Verified-Workbench-Pairing', workbench?.pairing ?? '');
    // A view-only ticket's socket (the MCP view's) watches: the room counts it apart from the people. And the API
    // token whose ticket this is, so revoking it closes the socket.
    forwarded.headers.set('X-Verified-View-Only', cap ? '1' : '0');
    forwarded.headers.set('X-Verified-Api-Token', token ?? '');
    forwarded.headers.set('X-Verified-Adder', (await adderKeyOf(id, role, person)) ?? '');
    forwarded.headers.set('X-Verified-Document', id);
    // The caller's network, hashed with the canvas id (docs/specs/012-collaboration/vote-integrity.md): what caps
    // a poll's answers from one network.
    forwarded.headers.set('X-Verified-Network', await networkTagFor(id, clientRateKey(request)));
    // When the grant lapses (epoch seconds): the room asks for a fresh one before then, and drops the socket
    // after (document-room.ts).
    forwarded.headers.set('X-Verified-Grant-Exp', String(claims.exp));
    // When the grant was signed (epoch ms): a link changed since turns the join away (room-link-changes.ts).
    forwarded.headers.set(GRANT_ISSUED_HEADER, String(grantIssuedMs(claims)));
    // The canvas's owner and team as the index has them now: the room keeps its copy from these.
    forwarded.headers.set('X-Verified-Item-Owner', claims.owner ?? '');
    forwarded.headers.set('X-Verified-Item-Team', claims.team ?? '');
    const stub = env.DOCUMENT_ROOM.get(env.DOCUMENT_ROOM.idFromName(id));
    return stub.fetch(forwarded);
  }

  return null;
}
