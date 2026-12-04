// A session's grant on the room (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"). Every session
// joined with the index's grant, which lapses after ten minutes. ROOM_GRANT_ASK_BEFORE_MS before it does, the room asks
// the session for a fresh one (`grant-renew`); the session answers with a `grant` frame (its editor renews a minute
// early anyway, and sends each new grant unasked). A session still holding a lapsed grant is closed with
// GRANT_LAPSED_CLOSE, and its editor rejoins with a fresh one, or not at all. The decisions are
// @liveworkspace/index-app's (room-ticket.ts); this is the room's side, the same in every product.
import {
  earliestRoomGrantDue,
  openRoomSockets,
  renewRoomGrant,
  roomGrantStep,
  type IndexEnv,
  type IndexService,
  type RoomGrantHold,
  type RoomGrantRenewal,
} from '../../index';
import {
  ACCESS_CHANGED_CLOSE,
  GRANT_LAPSED_CLOSE,
  ROOM_GRANT_ASK_BEFORE_MS,
} from '@liveworkspace/api-schema/room-wire';
import type { RoomHost } from './room-host';
import { closeSocket, closeSockets, DOCUMENT_TRASHED, sendTo, type TrashedClose } from './sockets';

/** The claims of a grant that renewed, and the level a session holds. */
type GrantClaims = Extract<RoomGrantRenewal, { kind: 'renewed' }>['claims'];
type Level = Extract<RoomGrantRenewal, { kind: 'changed' }>['level'];

/** What the grant clock reads and writes of a session. */
export type GrantSession = RoomGrantHold & {
  verifiedRole?: Level | null;
  tabScope?: string | null;
  workbenchPairing?: string | null;
};

// When the room next has a grant to ask for or lapse, or null when no open session holds one.
export function nextGrantDue(host: RoomHost<GrantSession>): number | null {
  return earliestRoomGrantDue(
    openRoomSockets(host.state.getWebSockets()).map((ws) => host.readSession(ws)),
    ROOM_GRANT_ASK_BEFORE_MS,
  );
}

// Ask the sessions whose grant is about to lapse, and close those whose grant has. Returns how many lapsed.
export function checkGrants(host: RoomHost<GrantSession>, now: number): number {
  let lapsed = 0;
  for (const ws of openRoomSockets(host.state.getWebSockets())) {
    const s = host.readSession(ws);
    const step = roomGrantStep(s, now, ROOM_GRANT_ASK_BEFORE_MS);
    if (step === 'lapsed') {
      // Closed here rather than through closeSockets, which walks every socket: one pass for the whole room.
      closeSocket(host, ws, [GRANT_LAPSED_CLOSE, 'grant-lapsed']);
      lapsed++;
    } else if (step === 'ask' && s?.grantExp) {
      sendTo(host, ws, { kind: 'grant-renew', expiresAt: s.grantExp });
      try {
        ws.serializeAttachment({ ...s, renewAsked: true });
      } catch {
        // The socket is going; its lapse closes it.
      }
    }
  }
  if (lapsed > 0) console.info('[grant] sessions lapsed', { closed: lapsed });
  return lapsed;
}

/** What a renewal needs of the product's room. */
export type GrantRenewalRules<S extends GrantSession> = {
  service: Pick<IndexService, 'verifyGrant'>;
  /** The room's env, or null when it has none (a test's room): nothing is renewed then. */
  env: IndexEnv | null | undefined;
  /** The item a session joined: its grant must be for the same one. */
  itemOf(session: S): string | null | undefined;
  /** The owner and team a fresh grant names, taken as the item's own copy. */
  takeHead(claims: GrantClaims): Promise<void>;
  armAlarm(): void;
  /** A fresh grant on an item since moved to the Trash ends the session as the trashing does (DOCUMENT_TRASHED by
   *  default). */
  trashed?: TrashedClose;
};

// A session's fresh grant (the `grant` frame): the same item, level and tab move its lapse on, and the item's owner
// and team are taken from it. One that says something else (a level changed, a tab rescoped) ends the session, and the
// editor rejoins with what it holds now. A grant that does not check is ignored; the old one still lapses.
export async function renewGrant<S extends GrantSession>(
  host: RoomHost<S>,
  ws: WebSocket,
  ticket: unknown,
  rules: GrantRenewalRules<S>,
): Promise<void> {
  const session = host.readSession(ws);
  const itemId = session ? rules.itemOf(session) : null;
  if (!rules.env || !session || !itemId) return;
  const renewal = await renewRoomGrant(rules.service, rules.env, ticket, itemId, {
    level: session.verifiedRole,
    tab: session.tabScope,
    pairing: session.workbenchPairing ?? null,
  });
  if (renewal.kind === 'invalid') {
    console.warn('[grant] renewal refused', { reason: 'invalid' });
    return;
  }
  if (renewal.kind === 'changed') {
    console.info('[grant] renewal changed access', {
      from: session.verifiedRole,
      to: renewal.level,
    });
    closeSockets(host, (each) => (each === ws ? [ACCESS_CHANGED_CLOSE, 'access-changed'] : null));
    return;
  }
  const trashed = rules.trashed ?? DOCUMENT_TRASHED;
  if (renewal.claims.trashed) {
    closeSockets(host, (each) => (each === ws ? [trashed.code, trashed.kind] : null));
    return;
  }
  await rules.takeHead(renewal.claims);
  const current = host.readSession(ws);
  if (!current) return;
  try {
    ws.serializeAttachment({ ...current, grantExp: renewal.grantExp, renewAsked: false });
  } catch {
    return;
  }
  rules.armAlarm();
}
