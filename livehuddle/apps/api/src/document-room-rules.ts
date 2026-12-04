// The two decisions the realtime room makes that are pure functions of their
// inputs: what a hello frame is allowed to put in the presence roster, and
// what a reconnecting client gets back when it asks what it missed.
//
// Both were inline in DocumentRoom.webSocketMessage / sendCatchup, wrapped in
// the socket plumbing that sends the result. Both are also the parts most
// worth being able to test directly: the first is a trust boundary (docs/specs/015-api/public-api-and-tokens.md
// §6), the second is a five-case ladder (docs/specs/012-collaboration/realtime-conflict-resolution.md, Level 1) whose branches are
// easy to state and awkward to reach through a live WebSocket.
//
// Kept as functions taking plain values, so neither touches `this`, a socket,
// or storage. The room stays the owner of everything stateful: minting the
// seq, trimming the log, serialising the attachment, broadcasting.

import {
  isPlayAct,
  isSafeColourValue,
  playActIsEditors,
  playActSigner,
} from '@livehuddle/document';
import { isProfilePictureUrl } from '@liveworkspace/sites/picture';
import {
  MAX_COLOR_LEN,
  cutParticipantName,
  guestNameForKey,
  type AccessLevel,
  type ParticipantPresence,
} from '@livehuddle/api-schema';

// A tabId is clamped like the name and colour so a hostile hello can't push an
// oversize string into the socket attachment.
export const MAX_TAB_ID_LEN = 128;

// What a client sent in its `hello`, before any of it is believed.
type ClaimedPresence = Partial<ParticipantPresence> | null | undefined;

// Build the presence the room will store for a session, from what the client
// claimed plus what the server already knows about it.
//
// The server-resolved role and the server-assigned ephemeral id ALWAYS win:
// the hello frame's own `role` / `id` are not trusted. The id override hides
// the real owner id (docs/specs/015-api/public-api-and-tokens.md §6) and stops a joiner impersonating another
// peer; the role override is the Viewer / Editor lie-defence. Both come from
// the socket attachment, the only per-session store that survives hibernation.
//
// Fields are built explicitly rather than spread, and every string is
// length-clamped, so a hostile hello can neither smuggle arbitrary keys into
// the attachment nor blow its size budget.
// The name the room shows for a session (docs/specs/014-identity/auth-and-guest-access.md "Presence names"): the
// server's pick, never the hello's. A person (an account or a guest) goes by their profile's name, read by the api at
// the upgrade; a session with no identity by the name its browser typed in the join dialog, kept by the room under its
// collab key; and anyone with neither by the guest name of their collab key, the same on every reload.
export function presenceNameFor(session: {
  presenceId: string;
  verifiedName?: string;
  collabKey?: string;
  visitorName?: string | null;
}): string {
  return (
    session.verifiedName ||
    session.visitorName ||
    guestNameForKey(session.collabKey ?? session.presenceId)
  );
}

// A name a person typed, as the room keeps it: trimmed and cut to the participant name's length; null when nothing is
// left.
export function typedPresenceName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return cutParticipantName(value.trim()) || null;
}

// A colour a client sent, as the room keeps it: a colour that could load something from outside is no colour
// (@livehuddle/document unsafe-colours.ts), and a long one is cut. '' when it is none.
export function presenceColour(value: unknown): string {
  return typeof value === 'string' && isSafeColourValue(value) ? value.slice(0, MAX_COLOR_LEN) : '';
}

export function helloPresence(
  claimed: ClaimedPresence,
  // verifiedRole is optional on the attachment (it is absent for a session
  // that upgraded before the role was stamped), and ParticipantPresence.role
  // is optional for the same reason. Passed straight through, as before.
  session: {
    presenceId: string;
    verifiedRole?: AccessLevel;
    account?: boolean;
    collabKey?: string;
    verifiedName?: string;
  },
  // The name the room keeps for this browser, for a session with no identity (db/visitor-names.ts).
  visitorName: string | null = null,
): ParticipantPresence {
  const c = claimed ?? {};
  const presence: ParticipantPresence = {
    id: session.presenceId,
    // Never the hello's `name`: a client could otherwise appear under any name it liked (Work Tracker 797).
    name: presenceNameFor({ ...session, visitorName }),
    color: presenceColour(c.color),
    role: session.verifiedRole,
  };
  if (typeof c.tabId === 'string') presence.tabId = c.tabId.slice(0, MAX_TAB_ID_LEN);
  // The collab key (docs/specs/013-workspace/share-roles.md "The collab key") is the SESSION's, pinned at the
  // upgrade from the caller's identity (or minted for a session with none), never the one the hello claims: it is
  // what a person's dots, responses and reactions are recorded under, so a claimable key let anyone answer or react
  // in another's name. A session from before the field has no key, and so records no answer until it reconnects.
  if (session.collabKey) presence.key = session.collabKey;
  // The Google picture (liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures"): kept only from a session a verified
  // account holds, and only when it is a Google picture URL. Refused whole, never clamped: a cut URL is a broken
  // image.
  if (c.picture !== undefined && c.picture !== '') {
    if (!session.account) console.info('[profile-picture] rejected', 'not_account');
    else if (!isProfilePictureUrl(c.picture))
      console.info('[profile-picture] rejected', 'invalid_url');
    else presence.picture = c.picture;
  }
  return presence;
}

export type LoggedOp = { seq: number; from: string; op: unknown };

// Decide what a client's `sync` gets back, given the last epoch + seq it
// applied (docs/specs/012-collaboration/realtime-conflict-resolution.md, Level 1):
//
//   - Same epoch, caught up (lastSeq >= seq) → empty delta.
//   - Same epoch, within the log window → replay ops after lastSeq.
//   - Same epoch but behind the trimmed log floor → resync (we no longer
//     hold the ops it missed).
//   - Fresh client (no epoch, lastSeq 0) → replay the whole current log;
//     element ops apply idempotently by id, so re-applying ops the client
//     already has from its D1 hydrate is harmless.
//   - Any other epoch mismatch with prior progress → resync: the client saw a
//     previous room instance and we can't map its seq onto ours.
export function resolveCatchup(
  asked: { epoch: string | null; lastSeq: number },
  room: { epoch: string; seq: number; opLog: readonly LoggedOp[] },
): { ops: LoggedOp[]; resync: boolean } {
  const floor = room.opLog.length ? room.opLog[0]!.seq : room.seq + 1;
  if (asked.epoch === room.epoch) {
    if (asked.lastSeq >= room.seq) return { ops: [], resync: false };
    if (asked.lastSeq + 1 >= floor)
      return { ops: room.opLog.filter((e) => e.seq > asked.lastSeq), resync: false };
    return { ops: [], resync: true };
  }
  if (!asked.epoch && asked.lastSeq === 0) return { ops: room.opLog.slice(), resync: false };
  return { ops: [], resync: true };
}

/** One session's sliding-window frame counter. Resets on hibernation. */
type RateWindow = { count: number; windowStart: number };

// The per-session flood cap, as a pure decision: given the window a socket is
// currently in and the time now, may this frame through, and what is the
// window afterwards?
//
// Applied to EVERY parsed frame, not just ops. A legitimate client sends one
// `hello` per connection, but each `hello` re-runs the O(N^2) presence fanout,
// so an uncapped `hello` loop was a flood path straight through the door the
// cap exists to close.
//
// The window is a simple reset-on-expiry rather than a rolling average: a
// burst right after a boundary can briefly reach twice the cap, which is fine
// for a flood defence and much cheaper than keeping timestamps per frame.
//
// The three branches are the whole behaviour, and the room's own test has to
// build a second DocumentRoom to reach the third, so they are worth being able
// to state directly.
export function admitFrame(
  rate: RateWindow | undefined,
  now: number,
  cap: number,
): { admit: boolean; rate: RateWindow } {
  // No window, or the last one has aged out: this frame opens a fresh one.
  if (!rate || now - rate.windowStart >= 1000) {
    return { admit: true, rate: { count: 1, windowStart: now } };
  }
  // At the cap: drop the frame and leave the window untouched, so a flooding
  // socket cannot extend its own window by continuing to send.
  if (rate.count >= cap) return { admit: false, rate };
  return { admit: true, rate: { count: rate.count + 1, windowStart: rate.windowStart } };
}

// A Participant answers only as itself (docs/specs/013-workspace/share-roles.md "Integrity"). Comment reactions,
// which named the session's collab key, left with comments (docs/specs/002-project-scope/not-in-livehuddle.md
// "Comments, actions, links and notes"); `_key` stays in the signature for the gate that passes it.
//
// A notice board note is signed with the server-verified adder key instead (docs/specs/009-elements/social-pieces.md
// "Notice Board"): a pin's note and an unpin must both name it. Every screen, and the room's write into the stored
// board, removes a note only while the unpin's `by` is still its signer, so a Participant unpins only what it
// pinned.
export function answersAsSelf(
  op: unknown,
  _key: string | undefined,
  adderKey: string | null = null,
): boolean {
  if (typeof op !== 'object' || op === null) return false;
  const o = op as { kind?: unknown; delta?: unknown };
  if (o.kind !== 'el-delta' || typeof o.delta !== 'object' || o.delta === null) return false;
  const d = o.delta as { kind?: unknown; by?: unknown; note?: unknown };
  const signer = adderKey !== null && adderKey !== '' ? adderKey : null;
  if (d.kind === 'notice-pin') {
    const note = d.note as { by?: unknown } | null | undefined;
    return signer !== null && typeof note === 'object' && note !== null && note.by === signer;
  }
  if (d.kind === 'notice-unpin') return signer !== null && d.by === signer;
  // A Timer's or Stopwatch's press names nobody (docs/specs/009-elements/timer-and-stopwatch.md "Share roles"):
  // anyone who takes part runs it, so there is no one to impersonate.
  if (d.kind === 'piece-timer') return true;
  // An Arcade Machine score is signed with the adder key, as a note is (docs/specs/009-elements/social-pieces.md
  // "High Scores"), so a Participant posts only as itself.
  if (d.kind === 'arcade-score') {
    const score = (d as { score?: unknown }).score as { by?: unknown } | null | undefined;
    return signer !== null && typeof score === 'object' && score !== null && score.by === signer;
  }
  // A gathering piece's act (docs/specs/009-elements/gathering-pieces.md "The wire"): a board act and a song name
  // their signing key, which must be the Participant's own; the balloons' message is an Editor's alone; the rest
  // (a burst, a garden's minutes and watering, a stop) name nobody.
  if (d.kind === 'piece-play') {
    const act = (d as { act?: unknown }).act;
    if (!isPlayAct(act) || playActIsEditors(act)) return false;
    const by = playActSigner(act);
    return by === null || (signer !== null && by === signer);
  }
  // A Whiteboard's marks are signed with the adder key, as a note is (docs/specs/009-elements/whiteboard.md "Share
  // roles"): a Participant draws only as itself and erases only marks it signed. Its clear is an Editor's.
  if (d.kind === 'board-mark') {
    const mark = (d as { mark?: unknown }).mark as { by?: unknown } | null | undefined;
    return signer !== null && typeof mark === 'object' && mark !== null && mark.by === signer;
  }
  if (d.kind === 'board-erase') {
    const marks = (d as { marks?: unknown }).marks;
    return (
      signer !== null &&
      Array.isArray(marks) &&
      marks.length > 0 &&
      marks.every(
        (m) => typeof m === 'object' && m !== null && (m as { by?: unknown }).by === signer,
      )
    );
  }
  return false;
}
