// The hearing check again while a subscription stands (docs/specs/012-collaboration/meeting-rooms-and-stage.md
// "Trust"), over the room's real hearing state: a walk into a closed room closes the subscription, a step that flips
// nothing asks nothing of Realtime, steps coalesce into one check a second, and a room with no grants arms nothing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { CallGrants } from './call-grants';
import { CALL_RECHECK_MS, CallRecheck } from './call-recheck';
import { RoomCalls, ROOM_WAKE_GRACE_MS, type CallSessionHolder } from './room-calls';

// A closed room 0..1000 x 0..600; the open floor beyond it.
const meetingRoom = {
  id: 'room',
  type: 'shape',
  shape: 'room',
  x: 0,
  y: 0,
  width: 1000,
  height: 600,
};
const TAB = JSON.stringify({ id: 't', elements: [meetingRoom] });

function setup(sessions: CallSessionHolder[]) {
  let now = 1_000_000;
  const store = new Map<string, unknown>();
  const grants = new CallGrants({
    list: async (prefix) =>
      new Map([...store].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, v])),
    put: (k, v) => void store.set(k, v),
    delete: (k) => void store.delete(k),
  });
  const timers: (() => void)[] = [];
  const work: Promise<unknown>[] = [];
  const closed: [string, string[]][] = [];
  const told: [string, string[]][] = [];
  const close = vi.fn(async (subscriber: string, mids: string[]) => {
    closed.push([subscriber, mids]);
    return true;
  });
  const schedule = vi.fn((run: () => void, ms: number) => {
    expect(ms).toBe(CALL_RECHECK_MS);
    timers.push(run);
  });
  // The recheck reads the room's state; the room touches the recheck.
  const calls: RoomCalls = new RoomCalls({
    now: () => now,
    sessions: () => sessions,
    readTab: (tabId, knownRev) =>
      tabId === 't' ? { rev: 1, data: knownRev === 1 ? null : TAB } : null,
    touch: (id) => recheck.touch(id),
  });
  const recheck: CallRecheck = new CallRecheck({
    grants,
    refused: (all, touched) => calls.recheck(all, touched),
    close,
    tell: (subscriber, mids) => void told.push([subscriber, mids]),
    schedule,
    defer: (p) => void work.push(p),
  });
  now += ROOM_WAKE_GRACE_MS;
  const walk = (id: string, x: number, y: number) =>
    calls.noteAvatar(id, { kind: 'avatar', tabId: 't', avatar: { x, y } });
  /** The second passes: each armed check runs. */
  const tick = async () => {
    for (const run of timers.splice(0)) run();
    while (work.length > 0) await work.shift();
  };
  const grant = async (subscriber: string, ...pairs: [mid: string, publisher: string][]) => {
    await grants.record(
      subscriber,
      pairs.map(([mid, sessionId]) => ({ mid, sessionId, trackName: 'mic' })),
    );
    recheck.noteGranted();
  };
  return { calls, recheck, grants, walk, tick, grant, closed, told, close, schedule, timers };
}

const s = (presenceId: string, callSession: string, role = 'participate'): CallSessionHolder => ({
  presenceId,
  role,
  callSession,
});

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('CallRecheck', () => {
  it('closes a standing subscription once its publisher walks into a closed room, and tells the subscriber', async () => {
    const kit = setup([s('a', 'S-a'), s('b', 'S-b')]);
    // Both on the open floor, side by side: B subscribed to A.
    kit.walk('a', 1150, 300);
    kit.walk('b', 1080, 300);
    await kit.grant('S-b', ['3', 'S-a']);
    await kit.tick();
    // A walks into the meeting room: the wall is between them now.
    kit.walk('a', 900, 300);
    await kit.tick();
    expect(kit.closed).toEqual([['S-b', ['3']]]);
    expect(kit.told).toEqual([['S-b', ['3']]]);
    expect(await kit.grants.lookup('S-b', ['3'])).toEqual([null]);
    expect(console.info).toHaveBeenCalledWith('[calls] recheck closed', 1);
  });

  it('asks nothing of Realtime for steps that flip no answer, coalescing them into one check', async () => {
    const kit = setup([s('a', 'S-a'), s('b', 'S-b')]);
    kit.walk('a', 1150, 300);
    kit.walk('b', 1080, 300);
    await kit.grant('S-b', ['3', 'S-a']);
    await kit.tick();
    kit.schedule.mockClear();
    for (let i = 0; i < 50; i++) kit.walk('a', 1150 + i, 300);
    expect(kit.schedule).toHaveBeenCalledTimes(1);
    await kit.tick();
    expect(kit.close).not.toHaveBeenCalled();
  });

  it('rechecks only the touched people, and everyone after a save', async () => {
    const kit = setup([s('a', 'S-a'), s('b', 'S-b'), s('c', 'S-c')]);
    kit.walk('a', 1150, 300);
    kit.walk('b', 1080, 300);
    kit.walk('c', 5000, 5000);
    await kit.grant('S-b', ['3', 'S-a']);
    await kit.tick();
    // C was granted A once (say, before a reconnect); nobody touched either since.
    await kit.grant('S-c', ['5', 'S-a']);
    kit.walk('b', 1081, 300);
    await kit.tick();
    // B's step touched only B's grants: C's stale one waits for a touch of A or C, or a save.
    expect(kit.closed).toEqual([]);
    kit.recheck.touch(null);
    await kit.tick();
    expect(kit.closed).toEqual([['S-c', ['5']]]);
  });

  it('keeps checking everyone when one person is touched after a save', async () => {
    const kit = setup([s('a', 'S-a'), s('c', 'S-c')]);
    kit.walk('a', 1150, 300);
    kit.walk('c', 5000, 5000);
    await kit.grant('S-c', ['5', 'S-a']);
    kit.recheck.touch(null);
    // A later touch of one person does not narrow the pending check back to them.
    kit.recheck.touch('a');
    await kit.tick();
    expect(kit.closed).toEqual([['S-c', ['5']]]);
  });

  it('closes what a lowered hand no longer carries, and a stopped screen', async () => {
    const sessions = [s('ed', 'S-ed', 'edit'), s('pt', 'S-pt'), s('vw', 'S-vw', 'view')];
    const kit = setup(sessions);
    kit.walk('ed', 100, 100);
    kit.walk('pt', 5000, 5000);
    kit.walk('vw', 5100, 5000);
    // The Participant's hand is up and the Editor lets it speak: the Viewer, far off, hears them across the tab.
    kit.calls.noteHand('pt', { kind: 'avatar-hand', tabId: 't', raised: true });
    expect(
      kit.calls.letSpeak('ed', { kind: 'avatar-let-speak', tabId: 't', targetId: 'pt', on: true }),
    ).toBe(true);
    await kit.grant('S-ed', ['1', 'S-pt']);
    await kit.tick();
    expect(kit.closed).toEqual([]);
    // The hand goes down: the Editor, far off, may no longer hear the Participant.
    kit.calls.noteHand('pt', { kind: 'avatar-hand', tabId: 't', raised: false });
    await kit.tick();
    expect(kit.closed).toEqual([['S-ed', ['1']]]);
    // A screen the Editor stopped is closed for the viewer standing right beside it.
    kit.calls.noteTrack('pt', {
      kind: 'call-track',
      tabId: 't',
      track: null,
      screen: { sessionId: 'S-pt', trackName: 'screen', token: 'tok' },
    });
    await kit.grants.record('S-vw', [{ mid: '8', sessionId: 'S-pt', trackName: 'screen' }]);
    kit.calls.stopShare('pt');
    await kit.tick();
    expect(kit.closed.at(-1)).toEqual(['S-vw', ['8']]);
  });

  it('closes the grants of a hand whose letter walked off the stage', async () => {
    const sessions = [s('ed', 'S-ed', 'edit'), s('pt', 'S-pt'), s('vw', 'S-vw', 'view')];
    const kit = setup(sessions);
    kit.walk('pt', 5000, 5000);
    kit.walk('vw', 100, 100);
    kit.walk('ed', 200, 100);
    kit.calls.noteHand('pt', { kind: 'avatar-hand', tabId: 't', raised: true });
    kit.calls.letSpeak('ed', { kind: 'avatar-let-speak', tabId: 't', targetId: 'pt', on: true });
    await kit.grant('S-vw', ['2', 'S-pt']);
    // The let-speak taken back: the Viewer no longer hears the far-off hand.
    kit.calls.letSpeak('ed', { kind: 'avatar-let-speak', tabId: 't', targetId: 'pt', on: false });
    await kit.tick();
    expect(kit.closed).toEqual([['S-vw', ['2']]]);
  });

  it('leaves a grant whose publisher or subscriber no connection holds to the session’s own close', async () => {
    const kit = setup([s('b', 'S-b')]);
    kit.walk('b', 100, 100);
    await kit.grant('S-b', ['3', 'S-gone']);
    await kit.grant('S-nobody', ['4', 'S-b']);
    kit.recheck.touch(null);
    await kit.tick();
    expect(kit.closed).toEqual([]);
  });

  it('arms nothing in a room with no grants, once it has looked', async () => {
    const kit = setup([s('a', 'S-a')]);
    kit.walk('a', 100, 100);
    expect(kit.schedule).toHaveBeenCalledTimes(1);
    await kit.tick();
    kit.walk('a', 120, 100);
    kit.recheck.touch(null);
    expect(kit.schedule).toHaveBeenCalledTimes(1);
  });

  it('keeps a grant Realtime could not close, and tries again on the next round', async () => {
    const kit = setup([s('a', 'S-a'), s('b', 'S-b')]);
    kit.walk('a', 100, 100);
    kit.walk('b', 5000, 5000);
    await kit.grant('S-b', ['3', 'S-a']);
    kit.close.mockResolvedValueOnce(false);
    kit.recheck.touch('a');
    await kit.tick();
    expect(kit.told).toEqual([]);
    expect(await kit.grants.lookup('S-b', ['3'])).not.toEqual([null]);
    await kit.tick();
    expect(kit.told).toEqual([['S-b', ['3']]]);
  });

  it('logs a check that failed, and checks again when touched', async () => {
    const kit = setup([s('a', 'S-a')]);
    await kit.grant('S-a', ['3', 'S-a']);
    vi.spyOn(kit.calls, 'recheck').mockImplementationOnce(() => {
      throw new Error('broken');
    });
    kit.recheck.touch('a');
    await kit.tick();
    expect(console.warn).toHaveBeenCalledWith('[calls] recheck failed', 'Error: broken');
    kit.recheck.touch('a');
    expect(kit.timers).toHaveLength(1);
  });

  it('rechecks a crowd of standing subscriptions cheaply', () => {
    const crowd: CallSessionHolder[] = [];
    for (let i = 0; i < 100; i++) crowd.push(s(`p${i}`, `S${i}`));
    const kit = setup(crowd);
    for (let i = 0; i < 100; i++) kit.walk(`p${i}`, (i * 97) % 4000, (i * 53) % 3000);
    // Everyone holds 16 subscriptions: 1,600 grants.
    const all = new Map<string, Map<string, { sessionId: string; trackName: string }>>();
    for (let i = 0; i < 100; i++) {
      const mine = new Map<string, { sessionId: string; trackName: string }>();
      for (let j = 1; j <= 16; j++)
        mine.set(String(j), { sessionId: `S${(i + j) % 100}`, trackName: 'mic' });
      all.set(`S${i}`, mine);
    }
    const ms = cpuMsOf(() => {
      for (let n = 0; n < 10; n++) kit.calls.recheck(all, null);
    });
    // Ten whole-room rechecks of 1,600 grants (a save's, the worst case; a step's touches a few people). Measured
    // 52 ms CPU on a laptop: about 5 ms a whole-room recheck, 3 µs a grant.
    expect(ms).toBeLessThan(cpuBudgetMs(200));
  });
});
