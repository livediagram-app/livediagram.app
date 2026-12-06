// What the room let each call session receive (docs/specs/012-collaboration/meeting-rooms-and-stage.md "Trust"): for
// a subscriber session, which publisher's track it was granted on which `mid` of its connection. The tracks route
// records a grant once Realtime accepted it, a close forgets it, and closing the session at Realtime drops it. The
// recheck reads them to close what the subscriber may no longer hear, and the layer switch to name only a track the
// subscriber was granted. In the room's storage, one key per subscriber session, so a restart keeps them.

/** The storage key prefix: `call-grants:<subscriber session>`. */
export const CALL_GRANTS_PREFIX = 'call-grants:';
/** The most grants one subscriber session keeps: past it the oldest goes (Realtime's mids only grow on a connection). */
export const CALL_GRANTS_PER_SESSION = 128;

/** A track granted to a subscriber: the publishing session and the track's name. */
export type CallGrant = { readonly sessionId: string; readonly trackName: string };
/** One grant as the tracks route records it: with the subscriber's receiving `mid`. */
export type CallGrantEntry = CallGrant & { readonly mid: string };

// As stored: mid → [publisher session, track name], in the order granted.
type Stored = Record<string, [string, string]>;

export type CallGrantsStorage = {
  list: (prefix: string) => Promise<Map<string, unknown>>;
  put: (key: string, value: Stored) => void;
  delete: (key: string) => void;
};

const isPair = (v: unknown): v is [string, string] =>
  Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && typeof v[1] === 'string';

function parse(v: unknown): Map<string, CallGrant> {
  const out = new Map<string, CallGrant>();
  if (typeof v !== 'object' || v === null) return out;
  for (const [mid, pair] of Object.entries(v as Record<string, unknown>)) {
    if (isPair(pair)) out.set(mid, { sessionId: pair[0], trackName: pair[1] });
  }
  return out;
}

export class CallGrants {
  private readonly storage: CallGrantsStorage;
  private loaded: Promise<Map<string, Map<string, CallGrant>>> | null = null;

  constructor(storage: CallGrantsStorage) {
    this.storage = storage;
  }

  /** Every subscriber session's grants: read from storage once per wake, then kept. */
  all(): Promise<ReadonlyMap<string, ReadonlyMap<string, CallGrant>>> {
    return this.load();
  }

  /** Whether any session holds a grant (false until the first read). */
  async any(): Promise<boolean> {
    return (await this.load()).size > 0;
  }

  /** Realtime accepted these subscriptions for `subscriber`: a newer grant on a `mid` replaces the older. */
  async record(subscriber: string, entries: readonly CallGrantEntry[]): Promise<void> {
    if (entries.length === 0) return;
    const all = await this.load();
    const mine = all.get(subscriber) ?? new Map<string, CallGrant>();
    for (const e of entries) {
      mine.delete(e.mid);
      mine.set(e.mid, { sessionId: e.sessionId, trackName: e.trackName });
    }
    while (mine.size > CALL_GRANTS_PER_SESSION) mine.delete(mine.keys().next().value!);
    all.set(subscriber, mine);
    this.save(subscriber, mine);
  }

  /** The subscriber closed these subscriptions (or the room did): forgotten. */
  async release(subscriber: string, mids: readonly string[]): Promise<void> {
    const all = await this.load();
    const mine = all.get(subscriber);
    if (!mine) return;
    let changed = false;
    for (const mid of mids) changed = mine.delete(mid) || changed;
    if (!changed) return;
    if (mine.size === 0) {
      all.delete(subscriber);
      this.storage.delete(CALL_GRANTS_PREFIX + subscriber);
    } else this.save(subscriber, mine);
  }

  /** What `subscriber` was granted on each of `mids`, or null for a mid it was not. */
  async lookup(subscriber: string, mids: readonly string[]): Promise<(CallGrant | null)[]> {
    const mine = (await this.load()).get(subscriber);
    return mids.map((mid) => mine?.get(mid) ?? null);
  }

  /** The session was closed at Realtime: nothing it was granted stands. */
  async drop(subscriber: string): Promise<void> {
    const all = await this.load();
    if (!all.delete(subscriber)) return;
    this.storage.delete(CALL_GRANTS_PREFIX + subscriber);
  }

  /** The room was purged (its storage with it): nothing is remembered. */
  forget(): void {
    this.loaded = Promise.resolve(new Map());
  }

  private load(): Promise<Map<string, Map<string, CallGrant>>> {
    this.loaded ??= this.storage.list(CALL_GRANTS_PREFIX).then(
      (stored) => {
        const all = new Map<string, Map<string, CallGrant>>();
        for (const [key, value] of stored) {
          const mine = parse(value);
          if (mine.size > 0) all.set(key.slice(CALL_GRANTS_PREFIX.length), mine);
        }
        return all;
      },
      (error: unknown) => {
        // Unreadable now: nothing is known, and the next ask reads again.
        this.loaded = null;
        throw error;
      },
    );
    return this.loaded;
  }

  private save(subscriber: string, mine: ReadonlyMap<string, CallGrant>): void {
    const stored: Stored = {};
    for (const [mid, g] of mine) stored[mid] = [g.sessionId, g.trackName];
    this.storage.put(CALL_GRANTS_PREFIX + subscriber, stored);
  }
}
