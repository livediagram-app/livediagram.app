import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GRANT_ISSUED_HEADER, LinkChanges } from '@liveworkspace/api-kit/room-link-changes';
import { openRoomDoor, revokeLinkSessions, type RoomDoor } from './door';
import { closeSessionsOfChangedLink } from './sockets';
import { fake, fakeRoom } from './testing';
import { fakeSocket, type FakeSocket } from './testing';

type V = { shareCode?: string | null; itemId?: string };
const answered = (client: WebSocket) =>
  Response.json({ upgraded: (client as unknown as FakeSocket) !== null });

let pairs: FakeSocket[][] = [];
beforeEach(() => {
  pairs = [];
  vi.stubGlobal(
    'WebSocketPair',
    class {
      0: FakeSocket;
      1: FakeSocket;
      constructor() {
        this[0] = fakeSocket();
        this[1] = fakeSocket();
        pairs.push([this[0], this[1]]);
      }
    },
  );
  vi.spyOn(console, 'info').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function door(over: Partial<RoomDoor<V>> = {}) {
  const steps: string[] = [];
  const d: RoomDoor<V> = {
    internal: async (_r, url) => (url.pathname === '/internal' ? new Response('inside') : null),
    verified: (r) => ({ shareCode: r.headers.get('X-Code'), itemId: 'P' }),
    linkChanges: new LinkChanges(),
    accept: (_ws, v) => void steps.push(`accept ${v.itemId}`),
    join: async () => void steps.push('join'),
    armAlarm: () => void steps.push('arm'),
    ...over,
  };
  return { d, steps };
}

const upgrade = (headers: Record<string, string> = {}) =>
  new Request('https://room/ws', { headers: { Upgrade: 'websocket', ...headers } });

describe('the room door', () => {
  it('answers its internal endpoints first, from a request or what a stub takes', async () => {
    const { d } = door();
    expect(await (await openRoomDoor(d, new Request('https://room/internal'))).text()).toBe(
      'inside',
    );
    expect(await (await openRoomDoor(d, 'https://room/internal', { method: 'POST' })).text()).toBe(
      'inside',
    );
    expect(await (await openRoomDoor(d, 'https://room/internal')).text()).toBe('inside');
  });

  it('refuses anything but an upgrade', async () => {
    const { d } = door();
    expect((await openRoomDoor(d, new Request('https://room/ws'))).status).toBe(426);
  });

  it('admits a join, then joins it and arms the alarm', async () => {
    const { d, steps } = door();
    expect((await openRoomDoor(d, upgrade(), undefined, answered)).status).toBe(200);
    expect(steps).toEqual(['accept P', 'join', 'arm']);
  });

  it('turns away a full room, and a join its link change left behind', async () => {
    const full = door({ turnAway: () => true });
    await openRoomDoor(full.d, upgrade(), undefined, answered);
    expect(full.steps).toEqual([]);
    const changed = door();
    changed.d.linkChanges.note('c1');
    await openRoomDoor(
      changed.d,
      upgrade({ 'X-Code': 'c1', [GRANT_ISSUED_HEADER]: '1' }),
      undefined,
      answered,
    );
    expect(changed.steps).toEqual([]);
    expect(pairs.at(-1)![1]!.closed?.[0]).toBe(4005);
  });

  it('answers the upgrade with its client side by default', async () => {
    const { d } = door();
    // Node's Response refuses a 101, the Workers runtime's takes it: the default answer is the runtime's.
    await expect(openRoomDoor(d, upgrade())).rejects.toThrow();
  });
});

describe('a changed link', () => {
  it('notes each code, tells everyone, closes its sessions and clears its agents, counting what closed', async () => {
    const room = Object.assign(fakeRoom<{ shareCode?: string }>(), {
      linkChanges: new LinkChanges(),
    });
    const a = room.join({ shareCode: 'c1' });
    const b = room.join({ shareCode: 'c2' });
    room.join({});
    const heard: unknown[] = [];
    const cleared: unknown[] = [];
    const closed = await revokeLinkSessions(room, ['c1', 'c2'], 'rescoped', {
      broadcastSystemOp: (op) => void heard.push(op),
      closeSessionsOfChangedLink: (op) => void closeSessionsOfChangedLink(room, op),
      clearAgentsFor: async (op) => void cleared.push(op),
    });
    expect(closed).toBe(2);
    expect(heard).toEqual([
      { kind: 'share-rescoped', code: 'c1' },
      { kind: 'share-rescoped', code: 'c2' },
    ]);
    expect(cleared).toEqual(heard);
    expect(fake(a).closed?.[1]).toBe('share-rescoped');
    expect(fake(b).closed).not.toBeNull();
    expect(room.linkChanges.changedSince('c1', 0)).toBe(true);
    const revoked: unknown[] = [];
    await revokeLinkSessions(room, ['c3'], 'revoked', {
      broadcastSystemOp: (op) => void revoked.push(op),
      closeSessionsOfChangedLink: () => {},
      clearAgentsFor: async () => {},
    });
    expect(revoked).toEqual([{ kind: 'share-revoked', code: 'c3' }]);
  });
});
