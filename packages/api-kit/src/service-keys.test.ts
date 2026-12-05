import { describe, expect, it } from 'vitest';
import {
  SEND_NEXT_FLAG,
  bearerMatchesServiceKey,
  keysOf,
  matchesServiceKey,
  serviceKeys,
  serviceKeysHandler,
  serviceKeysObject,
  timingSafeEqual,
  withServiceKeys,
} from './service-keys';

const OLD = 'old-key-value';
const NEW = 'new-key-value';

describe('serviceKeys', () => {
  it('reads the key and its _NEXT, trimmed, dropping empty ones', () => {
    expect(serviceKeys({ K: ` ${OLD} `, K_NEXT: NEW }, 'K')).toEqual([OLD, NEW]);
    expect(serviceKeys({ K: OLD }, 'K')).toEqual([OLD]);
    expect(serviceKeys({ K_NEXT: NEW, K: '  ' }, 'K')).toEqual([NEW]);
    expect(serviceKeys({}, 'K')).toEqual([]);
    expect(serviceKeys({ K: 7 }, 'K')).toEqual([]);
  });
});

describe('keysOf', () => {
  it('takes one value, a list, or nothing', () => {
    expect(keysOf(OLD)).toEqual([OLD]);
    expect(keysOf([OLD, undefined, null, '', NEW])).toEqual([OLD, NEW]);
    expect(keysOf(undefined)).toEqual([]);
    expect(keysOf(null)).toEqual([]);
  });
});

describe('matchesServiceKey', () => {
  it('accepts the key or its _NEXT when both are held', async () => {
    const env = { K: OLD, K_NEXT: NEW };
    expect(await matchesServiceKey(OLD, serviceKeys(env, 'K'))).toBe(true);
    expect(await matchesServiceKey(NEW, serviceKeys(env, 'K'))).toBe(true);
    expect(await matchesServiceKey('other', serviceKeys(env, 'K'))).toBe(false);
  });

  it('accepts the one held when only the key, or only _NEXT, is set', async () => {
    expect(await matchesServiceKey(OLD, serviceKeys({ K: OLD }, 'K'))).toBe(true);
    expect(await matchesServiceKey(NEW, serviceKeys({ K: OLD }, 'K'))).toBe(false);
    expect(await matchesServiceKey(NEW, serviceKeys({ K_NEXT: NEW }, 'K'))).toBe(true);
    expect(await matchesServiceKey(OLD, serviceKeys({ K_NEXT: NEW }, 'K'))).toBe(false);
  });

  it('refuses everything when neither is held, and nothing sent', async () => {
    expect(await matchesServiceKey(OLD, serviceKeys({}, 'K'))).toBe(false);
    expect(await matchesServiceKey('', OLD)).toBe(false);
    expect(await matchesServiceKey(null, OLD)).toBe(false);
    expect(await matchesServiceKey(undefined, [OLD, NEW])).toBe(false);
  });

  it('compares in constant time, a prefix or a longer value never matching', async () => {
    expect(await timingSafeEqual(OLD, OLD)).toBe(true);
    expect(await timingSafeEqual(OLD, `${OLD}x`)).toBe(false);
    expect(await matchesServiceKey(OLD.slice(0, 3), OLD)).toBe(false);
  });
});

describe('bearerMatchesServiceKey', () => {
  const call = (auth?: string) =>
    new Request('https://x.test/', auth ? { headers: { Authorization: auth } } : {});
  it('reads a bearer token and checks it against the keys', async () => {
    expect(await bearerMatchesServiceKey(call(`Bearer ${NEW}`), [OLD, NEW])).toBe(true);
    expect(await bearerMatchesServiceKey(call(`bearer ${OLD}`), [OLD])).toBe(true);
    expect(await bearerMatchesServiceKey(call(`Basic ${OLD}`), [OLD])).toBe(false);
    expect(await bearerMatchesServiceKey(call(), [OLD])).toBe(false);
  });
});

describe('withServiceKeys', () => {
  it('is env itself without the flag', () => {
    const env = { K: OLD, K_NEXT: NEW };
    expect(withServiceKeys(env)).toBe(env);
    expect(withServiceKeys({ ...env, [SEND_NEXT_FLAG]: 'false' }).K).toBe(OLD);
  });

  it('with the flag, sends the new key and still accepts the old', async () => {
    const env = withServiceKeys({ K: OLD, K_NEXT: NEW, OTHER: 'kept', [SEND_NEXT_FLAG]: 'true' });
    expect(env.K).toBe(NEW);
    expect(env.K_NEXT).toBe(OLD);
    expect(env.OTHER).toBe('kept');
    expect(env[SEND_NEXT_FLAG]).toBe('true');
    expect(await matchesServiceKey(OLD, serviceKeys(env, 'K'))).toBe(true);
    expect(await matchesServiceKey(NEW, serviceKeys(env, 'K'))).toBe(true);
    expect({ ...env }.K).toBe(NEW);
  });

  it('with the flag, leaves a key alone that has no _NEXT', () => {
    const env = withServiceKeys({ K: OLD, K_NEXT: '', [SEND_NEXT_FLAG]: 'true' });
    expect(env.K).toBe(OLD);
    expect(env.K_NEXT).toBe('');
    expect(
      withServiceKeys({ [SEND_NEXT_FLAG]: 'true' } as Record<string, string>).MISSING_NEXT,
    ).toBe(undefined);
  });

  it('keeps a binding usable', () => {
    const db = { prepare: () => 'ok' };
    const env = withServiceKeys({ DB: db, [SEND_NEXT_FLAG]: 'true' });
    expect(env.DB.prepare()).toBe('ok');
    expect(env.DB).toBe(db);
  });
});

describe('serviceKeysHandler', () => {
  it('hands every handler the wrapped env and keeps the rest', async () => {
    const seen: unknown[] = [];
    const worker = {
      label: 'worker',
      fetch(request: Request, env: { K: string }) {
        seen.push(this.label, request.url, env.K);
        return new Response('ok');
      },
      scheduled(_event: unknown, env: { K: string }, ctx: string) {
        seen.push(env.K, ctx);
      },
      other(first: unknown, second: unknown) {
        seen.push(first, second);
      },
    };
    const wrapped = serviceKeysHandler(worker);
    const env = { K: OLD, K_NEXT: NEW, [SEND_NEXT_FLAG]: 'true' };
    await wrapped.fetch(new Request('https://x.test/'), env);
    wrapped.scheduled({}, env, 'ctx');
    wrapped.other('a', undefined);
    expect(seen).toEqual(['worker', 'https://x.test/', NEW, NEW, 'ctx', 'a', undefined]);
    expect(wrapped.label).toBe('worker');
  });
});

describe('serviceKeysObject', () => {
  it('gives a Durable Object the wrapped env and keeps its name and methods', () => {
    class Room {
      readonly state: unknown;
      readonly env: { K: string };
      constructor(state: unknown, env: { K: string }) {
        this.state = state;
        this.env = env;
      }
      key() {
        return this.env.K;
      }
    }
    const Wrapped = serviceKeysObject(Room);
    const room = new Wrapped(
      'state' as never,
      { K: OLD, K_NEXT: NEW, [SEND_NEXT_FLAG]: 'true' } as never,
    );
    expect(room.key()).toBe(NEW);
    expect(room.state).toBe('state');
    expect(Wrapped.name).toBe('Room');
    expect(new Wrapped('s' as never, undefined as never).env).toBe(undefined);
  });
});
