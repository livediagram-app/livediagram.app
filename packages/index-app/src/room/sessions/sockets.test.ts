import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ROOM_FULL_CLOSE,
  ROOM_MAX_CONNECTIONS,
  ROOM_MAX_VIEW_ONLY,
} from '@liveworkspace/api-schema/room-capacity';
import { SNAPSHOT_REVERTED_CLOSE } from '@liveworkspace/api-schema/room-wire';
import {
  admitSocket,
  broadcastFramed,
  closeAllIfTrashed,
  closeAllReverted,
  closeSessionsForAccessChange,
  closeSessionsOfChangedLink,
  closeSockets,
  frameFor,
  replayFor,
  scopeOf,
  sendTo,
  sendToPresenceFramed,
  SHARE_LINK_CHANGED_CLOSE,
  turnAwayIfFull,
  VIEW_ONLY_TAG,
  viewerOf,
  type FrameRules,
} from './sockets';
import { fake, fakeRoom, fakeSocket, framesOf } from './testing';

const P1 = 'a'.repeat(64);

type Session = {
  shareCode?: string | null;
  personTag?: string | null;
  tabScope?: string | null;
  verifiedRole?: string;
  presence?: { id: string } | null;
};

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

// An op is a tab's when it names one: a scoped session sees its own tab's, nothing of another's.
const rules: FrameRules = {
  opForScope: (op, scope) => {
    const tabId = (op as { tabId?: string }).tabId;
    if (tabId === undefined) return op;
    if (tabId !== scope) return null;
    return { ...(op as object), scoped: true };
  },
};

describe('sending and closing', () => {
  it('sends one frame, and a dead socket sheds its rate window', () => {
    const room = fakeRoom<Session>();
    const a = room.join({});
    sendTo(room, a, { kind: 'x' });
    expect(framesOf(a)).toEqual([{ kind: 'x' }]);
    fake(a).dead = true;
    sendTo(room, a, { kind: 'y' });
    expect(room.opRates.has(a)).toBe(false);
  });

  it('closes the sockets picked, counting them, and a socket already gone still sheds its window', () => {
    const room = fakeRoom<Session>();
    const a = room.join({});
    const b = room.join({});
    fake(b).dead = true;
    expect(closeSockets(room, () => [4000, 'why'])).toBe(2);
    expect(fake(a).closed).toEqual([4000, 'why']);
    expect(room.opRates.size).toBe(0);
  });

  it("closes a changed link's own sessions, and nothing for any other op", () => {
    const room = fakeRoom<Session>();
    const a = room.join({ shareCode: 'c1' });
    const b = room.join({ shareCode: 'c2' });
    expect(closeSessionsOfChangedLink(room, { kind: 'share-rescoped', code: 'c1' })).toBe(1);
    expect(fake(a).closed).toEqual([SHARE_LINK_CHANGED_CLOSE, 'share-rescoped']);
    expect(fake(b).closed).toBeNull();
    expect(closeSessionsOfChangedLink(room, { kind: 'other', code: 'c2' })).toBe(0);
    expect(closeSessionsOfChangedLink(room, { kind: 'share-revoked' })).toBe(0);
    expect(closeSessionsOfChangedLink(room, null)).toBe(0);
  });

  it('closes the sessions an access change matches', () => {
    const room = fakeRoom<Session>();
    const a = room.join({ personTag: P1 });
    room.join({ personTag: 'p2' });
    expect(closeSessionsForAccessChange(room, { match: 'person', personTag: P1 })).toBe(1);
    expect(fake(a).closed?.[0]).toBe(4005);
  });

  it("closes every socket on the item's own trashed op only", () => {
    const room = fakeRoom<Session>();
    const a = room.join({});
    const trashed = { kind: 'design-trashed', code: 4004 };
    expect(closeAllIfTrashed(room, { kind: 'document-trashed' }, trashed)).toBe(0);
    expect(closeAllIfTrashed(room, null, trashed)).toBe(0);
    expect(closeAllIfTrashed(room, { kind: 'design-trashed' }, trashed)).toBe(1);
    expect(fake(a).closed).toEqual([4004, 'design-trashed']);
  });

  it("closes on a document's trashed op by default", () => {
    const room = fakeRoom<Session>();
    const a = room.join({});
    expect(closeAllIfTrashed(room, { kind: 'document-trashed' })).toBe(1);
    expect(fake(a).closed).toEqual([4004, 'document-trashed']);
  });

  it('clears the ledger and closes everyone on a revert', () => {
    const room = fakeRoom<Session>();
    const a = room.join({});
    const ledger = { clear: vi.fn() };
    closeAllReverted(room, ledger);
    expect(ledger.clear).toHaveBeenCalledOnce();
    expect(fake(a).closed).toEqual([SNAPSHOT_REVERTED_CLOSE, 'snapshot-reverted']);
  });
});

describe('a full room', () => {
  it('turns a person away at the cap, whatever views watch, and a view at its own', () => {
    const room = fakeRoom<Session>();
    for (let i = 0; i < ROOM_MAX_CONNECTIONS - 1; i++) room.join({});
    for (let i = 0; i < ROOM_MAX_VIEW_ONLY - 1; i++)
      admitSocket(room, fakeSocket() as never, {}, true);
    const person = fakeSocket();
    expect(turnAwayIfFull(room, person as never, false)).toBe(false);
    // A room with no views counts every socket as a person.
    expect(turnAwayIfFull(room, fakeSocket() as never)).toBe(true);
    const view = fakeSocket();
    expect(turnAwayIfFull(room, view as never, true)).toBe(false);
    room.join({});
    admitSocket(room, fakeSocket() as never, {}, true);
    expect(turnAwayIfFull(room, person as never, false, { item: 'd' })).toBe(true);
    expect(person.accepted).toBe(true);
    expect(person.closed?.[0]).toBe(ROOM_FULL_CLOSE);
    expect(turnAwayIfFull(room, view as never, true)).toBe(true);
  });

  it('admits a socket with its attachment, tagging a view', () => {
    const room = fakeRoom<Session>();
    const ws = fakeSocket();
    admitSocket(room, ws as never, { shareCode: 'c' });
    expect(ws.attachment).toEqual({ shareCode: 'c' });
    expect(ws.tags).toEqual([]);
    expect(room.state.getWebSockets(VIEW_ONLY_TAG)).toHaveLength(0);
  });
});

describe('framing', () => {
  const op = (o: object) => ({ kind: 'op', from: 'x', op: o });

  it('reads a scope and a Viewer once per socket', () => {
    const room = fakeRoom<Session>();
    const ws = room.join({ tabScope: 't1', verifiedRole: 'view' });
    expect(scopeOf(room, ws)).toBe('t1');
    expect(viewerOf(room, ws)).not.toBeNull();
    fake(ws).attachment = { verifiedRole: 'edit' };
    expect(scopeOf(room, ws)).toBe('t1');
    expect(viewerOf(room, ws)).not.toBeNull();
    // A socket with no session yet is not remembered.
    const bare = room.join(null);
    expect(viewerOf(room, bare)).not.toBeNull();
    fake(bare).attachment = { verifiedRole: 'edit' };
    expect(viewerOf(room, bare)).toBeNull();
  });

  it('passes a non-op frame and an unscoped Editor its frame as serialised', () => {
    const room = fakeRoom<Session>();
    const ws = room.join({ verifiedRole: 'edit' });
    expect(frameFor(room, rules, ws, { kind: 'presence' }, 'S')).toBe('S');
    expect(frameFor(room, rules, ws, op({ tabId: 't' }), 'S')).toBe('S');
  });

  it("confines a scoped session to its tab, and withholds another tab's op", () => {
    const room = fakeRoom<Session>();
    const ws = room.join({ verifiedRole: 'edit', tabScope: 't1' });
    expect(frameFor(room, rules, ws, op({ tabId: 't2' }), '')).toBeNull();
    const own = op({ tabId: 't1' });
    expect(JSON.parse(frameFor(room, rules, ws, own, JSON.stringify(own))!)).toMatchObject({
      op: { tabId: 't1', scoped: true },
    });
    const any = op({ x: 1 });
    expect(frameFor(room, rules, ws, any, 'S')).toBe('S');
  });

  it("applies a product's per-socket rule and its Viewer reading, then hides other people", () => {
    const room = fakeRoom<Session>();
    const withDraft: FrameRules = {
      ...rules,
      opForSocket: (_ws, o) => ((o as { draft?: boolean }).draft ? null : o),
      opForViewer: (o) => ({ ...(o as object), seen: true }),
    };
    const editor = room.join({ verifiedRole: 'edit' });
    expect(frameFor(room, withDraft, editor, op({ draft: true }), '')).toBeNull();
    const plain = op({ a: 1 });
    expect(frameFor(room, withDraft, editor, plain, 'S')).toBe('S');
    const viewer = room.join({ verifiedRole: 'view' });
    const named = op({ userId: 'user_someone' });
    const framed = JSON.parse(frameFor(room, withDraft, viewer, named, JSON.stringify(named))!) as {
      op: unknown;
    };
    expect(framed.op).toMatchObject({ seen: true, userId: 'hidden' });
    // A scoped Viewer's withheld op stays withheld.
    const scoped = room.join({ verifiedRole: 'view', tabScope: 't1' });
    expect(frameFor(room, withDraft, scoped, op({ tabId: 't2' }), '')).toBeNull();
  });

  it('replays an op as the live relay framed it', () => {
    const room = fakeRoom<Session>();
    const editor = room.join({ verifiedRole: 'edit' });
    const o = { tabId: 't2' };
    expect(replayFor(room, rules, editor, o)).toBe(o);
    const scoped = room.join({ verifiedRole: 'edit', tabScope: 't1' });
    expect(replayFor(room, rules, scoped, o)).toBeNull();
    expect(replayFor(room, rules, scoped, { tabId: 't1' })).toEqual({ tabId: 't1', scoped: true });
    const viewer = room.join({ verifiedRole: 'view' });
    expect(replayFor(room, rules, viewer, { userId: 'user_x' })).toEqual({ userId: 'hidden' });
  });

  it('broadcasts to everyone but the sender, each framed, shedding a dead socket', () => {
    const room = fakeRoom<Session>();
    const sender = room.join({ verifiedRole: 'edit' });
    const other = room.join({ verifiedRole: 'edit' });
    const scoped = room.join({ verifiedRole: 'edit', tabScope: 't1' });
    const dead = room.join({ verifiedRole: 'edit' });
    fake(dead).dead = true;
    broadcastFramed(room, rules, op({ tabId: 't2' }), sender);
    expect(fake(sender).sent).toEqual([]);
    expect(framesOf(other)).toHaveLength(1);
    expect(fake(scoped).sent).toEqual([]);
    expect(room.opRates.has(dead)).toBe(false);
  });

  it('sends to the one session wearing a presence, framed for it', () => {
    const room = fakeRoom<Session>();
    const a = room.join({ verifiedRole: 'edit', presence: { id: 'a' } });
    const b = room.join({ verifiedRole: 'edit', presence: { id: 'b' }, tabScope: 't1' });
    sendToPresenceFramed(room, rules, 'a', { kind: 'followers' });
    expect(framesOf(a)).toEqual([{ kind: 'followers' }]);
    sendToPresenceFramed(room, rules, 'a', { kind: 'x' }, a);
    expect(framesOf(a)).toHaveLength(1);
    sendToPresenceFramed(room, rules, 'b', op({ tabId: 't2' }));
    expect(fake(b).sent).toEqual([]);
    sendToPresenceFramed(room, rules, 'nobody', { kind: 'x' });
  });
});
