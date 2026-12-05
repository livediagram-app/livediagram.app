// The Workers' side of the shared service keys (liveworkspace/docs/specs/001-platform-scope/service-keys.md).
//
// A receiver accepts a key as `<KEY>` or `<KEY>_NEXT` (serviceKeys, matchesServiceKey): phase 1 of a rotation sets
// the new value as `<KEY>_NEXT` beside the old. A Worker that both sends and receives a key gets
// `SERVICE_KEYS_SEND_NEXT=true` in phase 2: withServiceKeys then answers `<KEY>` with the new value and `<KEY>_NEXT`
// with the old, so every caller that reads its key from env sends the new one while the Worker still accepts the old.
// serviceKeysHandler and serviceKeysObject put a Worker's handlers and Durable Objects behind it.

export const NEXT_SUFFIX = '_NEXT';
export const SEND_NEXT_FLAG = 'SERVICE_KEYS_SEND_NEXT';

type Bag = Record<string, unknown>;

const setting = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;

/** The values a receiver accepts for `name`: env[name] and env[`${name}_NEXT`], trimmed, empty ones left out. */
export function serviceKeys(env: object, name: string): string[] {
  const bag = env as Bag;
  return [setting(bag[name]), setting(bag[`${name}${NEXT_SUFFIX}`])].filter(
    (k): k is string => k !== undefined,
  );
}

/** Constant-time string comparison: both sides hashed (so length is hidden), the digests diffed with no early exit. */
export async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const ua = new Uint8Array(da);
  const ub = new Uint8Array(db);
  let diff = 0;
  for (let i = 0; i < ua.length; i++) diff |= ua[i]! ^ ub[i]!;
  return diff === 0;
}

/** Keys as a receiver holds them: one value, or the list serviceKeys gives. */
export type KeyChoice = string | null | undefined | readonly (string | null | undefined)[];

/** The non-empty keys of a choice. */
export function keysOf(choice: KeyChoice): string[] {
  const list = typeof choice === 'string' || choice == null ? [choice] : choice;
  return list.map(setting).filter((k): k is string => k !== undefined);
}

/**
 * Whether `sent` is one of `keys`. Every key is compared, in constant time, whatever matched first. False with
 * nothing sent or no key held.
 */
export async function matchesServiceKey(
  sent: string | null | undefined,
  keys: KeyChoice,
): Promise<boolean> {
  const held = keysOf(keys);
  if (!sent || held.length === 0) return false;
  const results = await Promise.all(held.map((key) => timingSafeEqual(sent, key)));
  return results.includes(true);
}

/** Whether a request carries `Authorization: Bearer <one of keys>`. */
export async function bearerMatchesServiceKey(request: Request, keys: KeyChoice): Promise<boolean> {
  const header = request.headers.get('Authorization') ?? '';
  const sent = header.match(/^Bearer\s+(\S+)$/i)?.[1];
  return matchesServiceKey(sent, keys);
}

/**
 * The env a Worker reads its keys from. With `SERVICE_KEYS_SEND_NEXT=true`, wherever `<KEY>_NEXT` is set, `<KEY>` reads
 * as its value and `<KEY>_NEXT` as `<KEY>`'s: the Worker sends the new key and still accepts the old. Otherwise `env`
 * itself.
 */
export function withServiceKeys<E extends object>(env: E): E {
  if (!env || (env as Bag)[SEND_NEXT_FLAG] !== 'true') return env;
  const nextOf = (target: object, name: string) =>
    setting(Reflect.get(target, `${name}${NEXT_SUFFIX}`));
  return new Proxy(env, {
    get(target, prop) {
      if (typeof prop === 'string' && prop !== SEND_NEXT_FLAG) {
        if (prop.endsWith(NEXT_SUFFIX)) {
          const base = prop.slice(0, -NEXT_SUFFIX.length);
          if (nextOf(target, base) !== undefined) return Reflect.get(target, base);
        } else {
          const next = nextOf(target, prop);
          if (next !== undefined) return next;
        }
      }
      return Reflect.get(target, prop);
    },
  });
}

/**
 * A Worker's default export with every handler (fetch, scheduled, queue, email, ...) given withServiceKeys(env), its
 * second argument. Other properties are kept as they are.
 */
export function serviceKeysHandler<W extends object>(worker: W): W {
  const wrapped: Bag = {};
  for (const [key, value] of Object.entries(worker)) {
    wrapped[key] =
      typeof value === 'function'
        ? (...args: unknown[]) =>
            (value as (...a: unknown[]) => unknown).apply(worker, [
              args[0],
              args[1] && typeof args[1] === 'object' ? withServiceKeys(args[1]) : args[1],
              ...args.slice(2),
            ])
        : value;
  }
  return wrapped as W;
}

// The Durable Object class shape: constructed with its state and env.
type ObjectClass = abstract new (state: never, env: never) => object;

/** A Durable Object class whose instances get withServiceKeys(env). Export it under the class's own name. */
export function serviceKeysObject<C extends ObjectClass>(Base: C): C {
  const Ctor = Base as unknown as new (state: unknown, env: unknown) => object;
  const Wrapped = class extends Ctor {
    constructor(state: unknown, env: unknown) {
      super(state, env && typeof env === 'object' ? withServiceKeys(env) : env);
    }
  };
  Object.defineProperty(Wrapped, 'name', { value: Base.name });
  return Wrapped as unknown as C;
}
