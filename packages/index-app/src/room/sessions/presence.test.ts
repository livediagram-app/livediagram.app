import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  agentPresenceKey,
  RoomAgentPresence,
  type AgentPresenceRecord,
} from '@liveworkspace/api-kit/room-agent-presence';
import {
  broadcastPresence,
  clearAgentsFor,
  dropSession,
  handleAgentPresence,
  liveSessions,
  noteFollow,
  noteMultiplayer,
  releaseSelectionLock,
  roomPeople,
  sendFollowers,
  socketByPresence,
  type PresenceHost,
  type PresenceSession,
} from './presence';
import { sendToPresenceFramed } from './sockets';
import { fake, fakeRoom, framesOf } from './testing';

const NOW = 1_800_000_000_000;

function presenceRoom(records: AgentPresenceRecord[] = []) {
  const room = fakeRoom<PresenceSession>();
  const store = new Map<string, unknown>();
  const agents = new RoomAgentPresence(
    {
      get: async (k: string) => store.get(k),
      put: async (k: string, v: unknown) => void store.set(k, v),
      delete: async (k: string) => store.delete(k),
      list: async () => new Map(store),
    } as never,
    () => NOW,
    () => 'agent-id',
  );
  // Entries as a wake would have loaded them, expired ones included.
  const entries = (agents as unknown as { entries: Map<string, AgentPresenceRecord> }).entries;
  for (const r of records) entries.set(agentPresenceKey(r.tokenId, r.tabId), r);
  const armAlarm = vi.fn();
  const waits: Promise<unknown>[] = [];
  const dropped: string[] = [];
  const host: PresenceHost & {
    selections: { drop(id: string): Promise<unknown> };
    state: { waitUntil(p: Promise<unknown>): void };
  } = Object.assign(room, {
    agents,
    armAlarm,
    broadcastPresence: (except?: WebSocket) => broadcastPresence(host, except),
    sendToPresence: (id: string, payload: { kind: string }, except?: WebSocket) =>
      sendToPresenceFramed(room, { opForScope: (op) => op }, id, payload, except),
    selections: {
      drop: async (id: string) => {
        dropped.push(id);
        if (id === 'fails') throw new Error('no');
      },
    },
    state: { ...room.state, waitUntil: (p: Promise<unknown>) => void waits.push(p) },
  });
  return { host, room, agents, armAlarm, waits, dropped };
}

const hello = (id: string, more: Partial<PresenceSession> = {}): PresenceSession => ({
  presence: { id, name: id.toUpperCase(), color: '#000' },
  verifiedRole: 'edit',
  ...more,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the roster', () => {
  it('sends each socket everyone but itself, pictures to accounts only, and sheds a dead socket', () => {
    const { host, room } = presenceRoom();
    const a = room.join({ ...hello('a'), account: true });
    const b = room.join(
      hello('b', { presence: { id: 'b', name: 'B', color: '#1', picture: 'pic' } }),
    );
    const dead = room.join(hello('d'));
    fake(dead).dead = true;
    broadcastPresence(host);
    expect(framesOf(a)[0]!.participants).toEqual([
      { id: 'b', name: 'B', color: '#1', picture: 'pic' },
      { id: 'd', name: 'D', color: '#000' },
    ]);
    expect((framesOf(b)[0]!.participants as unknown[]).length).toBe(2);
    expect(room.opRates.has(dead)).toBe(false);
    broadcastPresence(host, a);
    expect(framesOf(a)).toHaveLength(1);
  });

  it('leaves expired agents out and sweeps them early, warning when the sweep fails', async () => {
    const agent = (tabId: string, expiresAt: number) =>
      ({ tokenId: 't', tabId, expiresAt }) as unknown as AgentPresenceRecord;
    const { host, room, agents, armAlarm } = presenceRoom([
      agent('x', NOW - 1),
      agent('y', NOW + 1000),
    ]);
    const ws = room.join(hello('a'));
    broadcastPresence(host);
    expect((framesOf(ws)[0]!.agents as unknown[]).length).toBe(1);
    await vi.waitFor(() => expect(armAlarm).toHaveBeenCalled());
    const failing = presenceRoom([agent('x', NOW - 1)]);
    failing.agents.sweep = async () => {
      throw new Error('storage');
    };
    broadcastPresence(failing.host);
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalled());
    expect(agents.live()).toHaveLength(1);
  });

  it('answers an agent presence write and clears agents on a trashed op, telling the room', async () => {
    const agent = {
      tokenId: 't',
      tabId: 'x',
      expiresAt: NOW + 1000,
    } as unknown as AgentPresenceRecord;
    const { host, room, armAlarm } = presenceRoom([agent]);
    const ws = room.join(hello('a'));
    const url = new URL('https://r/presence?token=t&tab=x');
    const res = await handleAgentPresence(host, new Request(url, { method: 'DELETE' }), url);
    expect(res.status).toBe(200);
    expect(framesOf(ws).map((f) => f.kind)).toEqual(['presence']);
    await handleAgentPresence(host, new Request(url, { method: 'PUT', body: '{}' }), url);
    const more = presenceRoom([agent]);
    await clearAgentsFor(more.host, { kind: 'design-trashed' }, 'design-trashed');
    expect(more.armAlarm).toHaveBeenCalledOnce();
    expect(more.agents.live()).toEqual([]);
    expect(armAlarm).toHaveBeenCalledTimes(2);
    // A document's trashed op by default.
    const doc = presenceRoom([agent]);
    await clearAgentsFor(doc.host, { kind: 'document-trashed' });
    expect(doc.agents.live()).toEqual([]);
  });

  it('finds a presence, lists live sessions with a product field, and the people looking', () => {
    const { room } = presenceRoom();
    const a = room.join({ ...hello('a'), personTag: 'tag-a' });
    room.join(hello('b'));
    room.join({});
    expect(socketByPresence(room, 'a')).toBe(a);
    expect(socketByPresence(room, 'z')).toBeNull();
    const live = liveSessions(room, (s) => ({ holds: s.verifiedRole === 'edit' }));
    expect(live.get('a')).toEqual({ name: 'A', color: '#000', personTag: 'tag-a', holds: true });
    expect(live.get('b')?.personTag).toBeNull();
    expect(liveSessions(room).get('b')).toEqual({ name: 'B', color: '#000', personTag: null });
    expect([...roomPeople(room)]).toEqual(['tag-a']);
  });
});

describe('following', () => {
  it('tells the followed and the unfollowed their new lists, and nothing for no change', () => {
    const { host, room } = presenceRoom();
    const leader = room.join(hello('lead'));
    const old = room.join(hello('old'));
    const me = room.join({ ...hello('me'), following: 'old' });
    const session = room.readSession(me)!;
    noteFollow(host, me, session, session.presence!, { kind: 'follow', target: 'lead' });
    expect(fake(me).attachment).toMatchObject({ following: 'lead' });
    expect(framesOf(leader).at(-1)).toEqual({ kind: 'followers', ids: ['me'] });
    expect(framesOf(old).at(-1)).toEqual({ kind: 'followers', ids: [] });
    const again = room.readSession(me)!;
    noteFollow(host, me, again, again.presence!, { kind: 'follow', target: 'lead' });
    expect(framesOf(leader)).toHaveLength(1);
    noteFollow(host, me, again, again.presence!, { kind: 'follow' });
    expect(fake(me).attachment).not.toHaveProperty('following');
    expect(framesOf(leader).at(-1)).toEqual({ kind: 'followers', ids: [] });
    sendFollowers(host, 'lead', leader);
    const fresh = room.readSession(old)!;
    noteFollow(host, old, fresh, fresh.presence!, { kind: 'follow', target: 'lead' });
    expect(framesOf(leader).at(-1)).toEqual({ kind: 'followers', ids: ['old'] });
  });
});

describe('the selection lock', () => {
  it("asks the holder alone, for an Editor, on the asker's own tab", () => {
    const { host, room } = presenceRoom();
    const holder = room.join(
      hello('h', { presence: { id: 'h', name: 'H', color: '#0', tabId: 't1' } as never }),
    );
    const asker = hello('a');
    releaseSelectionLock(host, asker, 'h', 'el');
    expect(framesOf(holder)).toEqual([{ kind: 'selection-released', elementId: 'el', by: 'a' }]);
    releaseSelectionLock(host, { ...asker, verifiedRole: 'view' }, 'h', 'el');
    releaseSelectionLock(host, asker, 'a', 'el');
    releaseSelectionLock(host, asker, 7, 'el');
    releaseSelectionLock(host, asker, 'h', '');
    releaseSelectionLock(host, asker, 'h', 7);
    releaseSelectionLock(host, asker, 'nobody', 'el');
    releaseSelectionLock(host, { ...asker, tabScope: 't2' }, 'h', 'el');
    expect(framesOf(holder)).toHaveLength(1);
    releaseSelectionLock(
      host,
      { verifiedRole: 'edit', presenceId: 'p', tabScope: 't1' },
      'h',
      'el',
    );
    expect(framesOf(holder).at(-1)).toMatchObject({ by: 'p' });
  });
});

describe('a session leaving', () => {
  it('sheds its window, tells whom it followed, drops its selections and tells the rest, with the hooks between', () => {
    const { host, room, dropped } = presenceRoom();
    const leader = room.join(hello('lead'));
    const me = room.join({ ...hello('me'), following: 'lead' });
    const calls: string[] = [];
    dropSession(host, me, {
      leaving: (_ws, s, id) => calls.push(`leaving ${id} ${s?.following}`),
      left: () => calls.push('left'),
    });
    expect(room.opRates.has(me)).toBe(false);
    expect(dropped).toEqual(['me']);
    expect(calls).toEqual(['leaving me lead', 'left']);
    expect(framesOf(leader).map((f) => f.kind)).toEqual(['followers', 'presence']);
    expect(fake(me).sent).toEqual([]);
  });

  it('leaves a socket that never said hello, and a failed drop, quietly', () => {
    const { host, room, dropped } = presenceRoom();
    dropSession(host, room.join({}));
    dropSession(host, room.join(hello('fails')));
    expect(dropped).toEqual(['fails']);
  });
});

describe('the multiplayer count', () => {
  it("marks the hello'd sessions once two are present, and reports once", () => {
    const { host, room, waits } = presenceRoom();
    const a = room.join(hello('a'));
    const report = vi.fn(async () => {});
    noteMultiplayer(host, report);
    expect(report).not.toHaveBeenCalled();
    const b = room.join(hello('b'));
    fake(b).serializeAttachment = () => {
      throw new Error('gone');
    };
    noteMultiplayer(host, report);
    expect(fake(a).attachment).toMatchObject({ multiplayer: true });
    expect(report).toHaveBeenCalledOnce();
    expect(waits).toHaveLength(1);
    noteMultiplayer(host, null);
  });
});
