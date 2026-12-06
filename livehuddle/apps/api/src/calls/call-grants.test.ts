// What the room let each call session receive (docs/specs/012-collaboration/meeting-rooms-and-stage.md "Trust"): kept
// per subscriber in storage, a newer grant on a mid replacing the older, bounded, released, dropped with the session.
import { describe, expect, it, vi } from 'vitest';
import { CALL_GRANTS_PER_SESSION, CALL_GRANTS_PREFIX, CallGrants } from './call-grants';

function setup(stored: [string, unknown][] = []) {
  const store = new Map<string, unknown>(stored);
  const list = vi.fn(async (prefix: string) => {
    const out = new Map<string, unknown>();
    for (const [k, v] of store) if (k.startsWith(prefix)) out.set(k, structuredClone(v));
    return out;
  });
  const grants = new CallGrants({
    list,
    put: (key, value) => void store.set(key, structuredClone(value)),
    delete: (key) => void store.delete(key),
  });
  return { grants, store, list };
}

const mic = (mid: string, sessionId: string) => ({ mid, sessionId, trackName: 'mic' });

describe('CallGrants', () => {
  it('records grants per subscriber in storage, a newer grant on a mid replacing the older', async () => {
    const { grants, store } = setup();
    expect(await grants.any()).toBe(false);
    await grants.record('S-a', [mic('0', 'S-x'), mic('1', 'S-y')]);
    await grants.record('S-a', [{ mid: '0', sessionId: 'S-z', trackName: 'cam' }]);
    await grants.record('S-b', []);
    expect(await grants.any()).toBe(true);
    expect(store.get(`${CALL_GRANTS_PREFIX}S-a`)).toEqual({
      '0': ['S-z', 'cam'],
      '1': ['S-y', 'mic'],
    });
    expect(store.has(`${CALL_GRANTS_PREFIX}S-b`)).toBe(false);
    expect(await grants.lookup('S-a', ['0', '2'])).toEqual([
      { sessionId: 'S-z', trackName: 'cam' },
      null,
    ]);
    expect(await grants.lookup('S-none', ['0'])).toEqual([null]);
  });

  it('keeps at most CALL_GRANTS_PER_SESSION a session, the oldest going first', async () => {
    const { grants } = setup();
    const many = Array.from({ length: CALL_GRANTS_PER_SESSION + 2 }, (_, i) => mic(`m${i}`, 'S-x'));
    await grants.record('S-a', many);
    const mine = (await grants.all()).get('S-a')!;
    expect(mine.size).toBe(CALL_GRANTS_PER_SESSION);
    expect(mine.has('m0')).toBe(false);
    expect(mine.has(`m${CALL_GRANTS_PER_SESSION + 1}`)).toBe(true);
  });

  it('forgets released mids, and the whole key once none is left', async () => {
    const { grants, store } = setup();
    await grants.record('S-a', [mic('0', 'S-x'), mic('1', 'S-y')]);
    await grants.release('S-a', ['0', '7']);
    expect(store.get(`${CALL_GRANTS_PREFIX}S-a`)).toEqual({ '1': ['S-y', 'mic'] });
    await grants.release('S-a', ['9']);
    await grants.release('S-none', ['0']);
    await grants.release('S-a', ['1']);
    expect(store.has(`${CALL_GRANTS_PREFIX}S-a`)).toBe(false);
    expect((await grants.all()).size).toBe(0);
  });

  it('drops a closed session, and remembers nothing after a purge', async () => {
    const { grants, store } = setup();
    await grants.record('S-a', [mic('0', 'S-x')]);
    await grants.drop('S-a');
    await grants.drop('S-a');
    expect(store.size).toBe(0);
    await grants.record('S-b', [mic('0', 'S-x')]);
    grants.forget();
    expect((await grants.all()).size).toBe(0);
  });

  it('reads storage once a wake, skipping what does not parse', async () => {
    const { grants, list } = setup([
      [`${CALL_GRANTS_PREFIX}S-a`, { '0': ['S-x', 'mic'], '1': 'junk' }],
      [`${CALL_GRANTS_PREFIX}S-b`, null],
      [`${CALL_GRANTS_PREFIX}S-c`, { '1': ['S-x'] }],
    ]);
    const all = await grants.all();
    await grants.lookup('S-a', ['0']);
    expect(list).toHaveBeenCalledTimes(1);
    expect([...all.keys()]).toEqual(['S-a']);
    expect(all.get('S-a')!.get('0')).toEqual({ sessionId: 'S-x', trackName: 'mic' });
  });

  it('reads again after storage failed once', async () => {
    const { grants, list } = setup();
    list.mockRejectedValueOnce(new Error('storage down'));
    await expect(grants.all()).rejects.toThrow('storage down');
    expect((await grants.all()).size).toBe(0);
    expect(list).toHaveBeenCalledTimes(2);
  });
});
