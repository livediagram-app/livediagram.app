// The call sessions no connection holds (docs/specs/012-collaboration/meeting-rooms-and-stage.md "Trust"): closed at
// Realtime after the grace, Pro on or off, unless a connection proves them again.
import { describe, expect, it, vi } from 'vitest';
import {
  CALL_ORPHAN_GRACE_MS,
  CALL_ORPHANS_MAX,
  CallOrphans,
  type CallOrphan,
} from './call-orphans';

const START = 1_000_000;

function setup(stored?: CallOrphan[]) {
  const clock = { now: START };
  const held = new Set<string>();
  const severed: string[] = [];
  const saved: CallOrphan[][] = [];
  const work: Promise<unknown>[] = [];
  const arm = vi.fn();
  const orphans = new CallOrphans({
    now: () => clock.now,
    load: async () => stored,
    save: (list) => void saved.push(list),
    held: (id) => held.has(id),
    sever: async (id) => void severed.push(id),
    arm,
    defer: (p) => void work.push(p),
  });
  const alarm = async () => {
    orphans.alarm(clock.now);
    while (work.length > 0) await work.shift();
  };
  return { orphans, clock, held, severed, saved, arm, alarm };
}

describe('CallOrphans', () => {
  it('closes a dropped session after the grace, with no meter involved', async () => {
    const kit = setup();
    await kit.orphans.restore();
    kit.orphans.dropped('S-a');
    expect(kit.orphans.due()).toBe(START + CALL_ORPHAN_GRACE_MS);
    expect(kit.arm).toHaveBeenCalled();
    kit.clock.now += CALL_ORPHAN_GRACE_MS - 1;
    await kit.alarm();
    expect(kit.severed).toEqual([]);
    kit.clock.now += 1;
    await kit.alarm();
    expect(kit.severed).toEqual(['S-a']);
    expect(kit.orphans.due()).toBeNull();
    expect(kit.saved.at(-1)).toEqual([]);
  });

  it('keeps a session a reconnect proved again, and one a connection still holds', async () => {
    const kit = setup();
    kit.orphans.dropped('S-a');
    kit.orphans.proved('S-a', null);
    expect(kit.orphans.due()).toBeNull();
    kit.orphans.dropped('S-b');
    kit.held.add('S-b');
    kit.clock.now += CALL_ORPHAN_GRACE_MS;
    await kit.alarm();
    expect(kit.severed).toEqual([]);
  });

  it('closes a session that said it left at once, and one a renewal replaced after the grace', async () => {
    const kit = setup();
    kit.orphans.left('S-a');
    kit.orphans.proved('S-b2', 'S-b');
    await kit.alarm();
    expect(kit.severed).toEqual(['S-a']);
    kit.clock.now += CALL_ORPHAN_GRACE_MS;
    await kit.alarm();
    expect(kit.severed).toEqual(['S-a', 'S-b']);
  });

  it('writes nothing for a proof that changes nothing', () => {
    const kit = setup();
    kit.orphans.proved('S-a', null);
    kit.orphans.proved('S-a', 'S-a');
    expect(kit.saved).toEqual([]);
  });

  it('forgets a session an access change closed already', async () => {
    const kit = setup();
    kit.orphans.dropped('S-a');
    kit.orphans.settled('S-a');
    kit.orphans.settled('S-unknown');
    expect(kit.saved).toHaveLength(2);
    kit.clock.now += CALL_ORPHAN_GRACE_MS;
    await kit.alarm();
    expect(kit.severed).toEqual([]);
  });

  it('remembers a bounded number, closing the oldest at once past it', async () => {
    const kit = setup();
    for (let i = 0; i <= CALL_ORPHANS_MAX; i++) kit.orphans.dropped(`S-${i}`);
    await kit.alarm();
    expect(kit.severed).toEqual(['S-0']);
    expect(kit.saved.at(-1)).toHaveLength(CALL_ORPHANS_MAX);
  });

  it("takes up its stored list and a meter's old one on a wake, and forgets all on a purge", async () => {
    const kit = setup([{ id: 'S-a', due: START }]);
    await kit.orphans.restore([{ id: 'S-b', due: START + 5 }, { bad: true }]);
    expect(kit.saved.at(-1)).toEqual([
      { id: 'S-a', due: START },
      { id: 'S-b', due: START + 5 },
    ]);
    kit.clock.now += 5;
    await kit.alarm();
    expect(kit.severed).toEqual(['S-a', 'S-b']);
    kit.orphans.dropped('S-c');
    kit.orphans.forget();
    expect(kit.orphans.due()).toBeNull();
  });

  it('writes nothing on a wake with nothing to hand over', async () => {
    const kit = setup();
    await kit.orphans.restore();
    expect(kit.saved).toEqual([]);
    expect(kit.orphans.due()).toBeNull();
  });
});
