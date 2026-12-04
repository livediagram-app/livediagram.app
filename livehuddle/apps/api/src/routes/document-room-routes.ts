// /api/documents/<id>/room-ticket + /ws: joining a canvas's realtime room (docs/specs/015-api/api.md "Realtime
// model"). The index's grant is the whole admission (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"): the
// upgrade carries it as `?t=` (@liveworkspace/index-app's room tickets), the worker checks it offline and stamps what
// it says on the headers only it can set, and the room asks for a fresh one before it lapses (document-room.ts).

import {
  isAccountIdShape,
  type AccessLevel,
  type RoomNameResponse,
  type RoomTicketResponse,
} from '@livehuddle/api-schema';
import {
  openRoomTicket,
  roomTicketLevel,
  sealRoomTicket,
  ticketPutAwayGate,
} from '@liveworkspace/index-app';
import { adderKeyFor } from '../adder-key';
import { noteTokenRoom } from '../auth/token-rooms';
import { indexService, linkCodeOf } from '../index-service';
import {
  COLLAB_KEY_HEADER,
  collabKeyFor,
  REACTION_PERSON_HEADER,
  reactionPersonFor,
} from '@liveworkspace/api-kit/collab-key';
import { getParticipant } from '../liveworkspace/profiles';
import { personTagFor } from '../person-tag';
import { relayPresenceName } from '../room-client';
import { PRESENCE_NAME_HEADER, presenceNameHeader } from '../room-session';
import { typedPresenceName } from '../document-room-rules';
import { documentTrashed, forbidden, json, notFound, PUT_AWAY_ANSWERS } from '../responses';
import { isCommunityCode } from './community-link';
import { type RouteContext, grantCallerOf } from './context';
import { resolveDocumentGrant } from './document-grant';
import { documentRoom } from '../document-client';
import { GRANT_ISSUED_HEADER, grantIssuedMs } from '@liveworkspace/api-kit/room-link-changes';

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
  // fetched for the caller (an API token's script), and the caller's own adder key, so their
  // editor knows which stickies are theirs to delete. It says nothing about anybody else.
  if (segments.length === 4 && segments[3] === 'room-ticket' && request.method === 'POST') {
    const id = segments[2]!;
    const grant = await resolveDocumentGrant(ctx, id);
    if (grant instanceof Response) return grant;
    if (!grant) return notFound();
    // A grant this worker fetched and keeps, from before the Space was archived or trashed: its room says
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
    // The API token minting it (a script): sealed into the ticket, so revoking the token closes the sockets it opens.
    const token = ctx.token?.id ?? null;
    const ticket = await sealRoomTicket(
      env,
      grant.token,
      token ? { pairing: null, cap: null, token } : null,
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
    const person = linkCodeOf(grant.sub) ? null : grant.sub;
    const adderKey = await adderKeyOf(id, grant.level, person);
    const answer: RoomTicketResponse = adderKey ? { ticket, adderKey } : { ticket };
    return json(answer);
  }

  // POST /api/documents/<id>/room-name: the caller renamed themselves (docs/specs/014-identity/auth-and-guest-access.md
  // "Presence names"). The room shows the name their profile holds now, read fresh from liveworkspace and never taken
  // from the request, on every session of theirs in this canvas's room. Any level may: a Viewer's name shows too. A
  // link visitor has no profile; their editor names itself over the socket (`visitor-name`).
  if (segments.length === 4 && segments[3] === 'room-name' && request.method === 'POST') {
    const id = segments[2]!;
    const grant = await resolveDocumentGrant(ctx, id);
    if (grant instanceof Response) return grant;
    if (!grant) return notFound();
    if (grant.trashed) return documentTrashed();
    if (await isCommunityCode(env, id, grant.shareCode)) return forbidden('community_link');
    const person = linkCodeOf(grant.sub) ? null : grant.sub;
    const name = person
      ? typedPresenceName((await getParticipant(env, person, { fresh: true }))?.name)
      : null;
    if (!person || !name) {
      console.info('[presence-name] no_profile', { person: person !== null });
      return json({ name: null } satisfies RoomNameResponse);
    }
    const renamed = await relayPresenceName(env, id, await personTagFor(id, person), name);
    if (renamed === null) console.warn('[presence-name] room_unavailable');
    return json({ name } satisfies RoomNameResponse);
  }

  if (segments.length === 4 && segments[3] === 'ws' && request.method === 'GET') {
    const id = segments[2]!;
    const opened = await openRoomTicket(indexService, env, url.searchParams.get('t'), id);
    if (!opened) return forbidden();
    const { claims, token } = opened;
    if (claims.trashed) return documentTrashed();
    const role: AccessLevel = roomTicketLevel(opened);
    const linkCode = linkCodeOf(claims.sub);
    const person = linkCode ? null : claims.sub;
    // The share code a session came in by, from the grant the index signed (its `link` claim, set for a person who
    // opened a link as for a link visitor), never from the upgrade URL, which is the client's to change and which the
    // editor never filled: revoking or rescoping the link closes exactly its sockets.
    const shareCode = claims.link?.slice(0, 64) || linkCode;
    // The grant's own `link` claim names the post's code for a signed-in person who opened it too.
    if (await isCommunityCode(env, id, shareCode)) return forbidden('community_link');
    // The person's presence name, their profile's (docs/specs/014-identity/auth-and-guest-access.md "Presence names"),
    // asked for now and read below: the room never takes the name a hello claims. Remembered per isolate for a minute.
    const profile = person ? getParticipant(env, person) : Promise.resolve(null);
    const forwarded = new Request(request);
    // Every trust header is stamped UNCONDITIONALLY: `new Request` copies the client's own headers, and the room
    // believes whatever arrives under these names (room-session.ts).
    forwarded.headers.set('X-Verified-Role', role);
    // Whether this session is the canvas's OWNER (docs/specs/012-collaboration/facilitator.md): the facilitator
    // baton needs it so the owner can always take the session back. A bit, never an id.
    forwarded.headers.set(
      'X-Verified-Owner',
      person !== null && !!claims.owner && person === claims.owner ? '1' : '0',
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
    // Whether a verified account holds this session (not a guest, a link visitor or an API token's script, which
    // reaches the room as its account but draws no avatars): only such a session may publish a Google picture
    // and be sent others' (liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures"). Set on every path, like the rest.
    forwarded.headers.set('X-Verified-Account', person && isAccountIdShape(person) ? '1' : '0');
    forwarded.headers.set('X-Verified-Adder', (await adderKeyOf(id, role, person)) ?? '');
    // The API token whose ticket this is (public-api-and-tokens.md "Revoking a token"), so revoking it closes the
    // socket. Empty for every other session, over whatever the client sent.
    forwarded.headers.set('X-Verified-Api-Token', token ?? '');
    forwarded.headers.set(
      PRESENCE_NAME_HEADER,
      presenceNameHeader(typedPresenceName((await profile)?.name)),
    );
    forwarded.headers.set('X-Verified-Document', id);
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
