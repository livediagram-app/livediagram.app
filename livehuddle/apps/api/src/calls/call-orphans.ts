// The call sessions no connection holds any more (docs/specs/012-collaboration/meeting-rooms-and-stage.md "Trust";
// call-minutes.md "Edge cases"): a session whose connection closed, that a renewal replaced, or that said it left is
// closed at Cloudflare Realtime once its grace runs out, unless a connection proves it again. Pro on or off: media
// must never outlive the connection that the room checks, whoever pays. One storage key, so a hibernating room still
// closes what it owes when its alarm wakes it.

/** A session whose connection dropped or was replaced is closed at Realtime after this long, unless a connection
 *  holds it again (a socket that reconnects proves its session on the new one). */
export const CALL_ORPHAN_GRACE_MS = 30_000;
/** The room's storage key for the sessions waiting to be closed. */
export const CALL_ORPHANS_KEY = 'call-orphans';
/** The most sessions waiting to be closed that the room remembers: past it the oldest is closed at once. */
export const CALL_ORPHANS_MAX = 64;

/** A session no connection holds, and when it is closed at Realtime. */
export type CallOrphan = { id: string; due: number };

type CallOrphansHost = {
  now: () => number;
  load: () => Promise<CallOrphan[] | undefined>;
  save: (orphans: CallOrphan[]) => void;
  /** Whether a connection holds this call session now. */
  held: (sessionId: string) => boolean;
  /** Close a session's tracks at Realtime. Never throws. */
  sever: (sessionId: string) => Promise<void>;
  /** Set the room's alarm again: the next close moved. */
  arm: () => void;
  /** The room's background work. */
  defer: (work: Promise<unknown>) => void;
};

const isOrphan = (v: unknown): v is CallOrphan => {
  const o = v as Partial<CallOrphan> | null;
  return !!o && typeof o.id === 'string' && typeof o.due === 'number';
};

export class CallOrphans {
  private readonly host: CallOrphansHost;
  private orphans: CallOrphan[] = [];

  constructor(host: CallOrphansHost) {
    this.host = host;
  }

  /** Read the stored list (the room's wake), adding any a meter stored before the list moved here. */
  async restore(legacy: readonly unknown[] = []): Promise<void> {
    const stored = (await this.host.load()) ?? [];
    const all = [...stored, ...legacy].filter(isOrphan);
    this.orphans = [];
    for (const o of all) this.add(o.id, o.due);
    if (legacy.length > 0) this.changed();
  }

  /** The room was purged: nothing is remembered. */
  forget(): void {
    this.orphans = [];
  }

  /** When the next session is due to close, or null with none. */
  due(): number | null {
    if (this.orphans.length === 0) return null;
    return Math.min(...this.orphans.map((o) => o.due));
  }

  /** A connection proved a call session: it is held. `replaced` is the session it held before. */
  proved(sessionId: string, replaced: string | null): void {
    const before = this.orphans.length;
    this.orphans = this.orphans.filter((o) => o.id !== sessionId);
    if (replaced && replaced !== sessionId) {
      this.add(replaced, this.host.now() + CALL_ORPHAN_GRACE_MS);
    } else if (this.orphans.length === before) return;
    this.changed();
  }

  /** A session said it left the call: closed at the alarm's next run, if it is still not held. */
  left(sessionId: string): void {
    this.add(sessionId, this.host.now());
    this.changed();
  }

  /** A connection holding a session closed: the session is closed unless a connection proves it again. */
  dropped(sessionId: string): void {
    this.add(sessionId, this.host.now() + CALL_ORPHAN_GRACE_MS);
    this.changed();
  }

  /** A session closed at Realtime already (an access change): nothing left to wait for. */
  settled(sessionId: string): void {
    const before = this.orphans.length;
    this.orphans = this.orphans.filter((o) => o.id !== sessionId);
    if (this.orphans.length !== before) this.changed();
  }

  /** The room's alarm: close each due session nobody holds. Safe to call early. */
  alarm(now: number): void {
    const due = this.orphans.filter((o) => o.due <= now);
    if (due.length === 0) return;
    this.orphans = this.orphans.filter((o) => o.due > now);
    for (const o of due) if (!this.host.held(o.id)) this.host.defer(this.host.sever(o.id));
    this.changed();
  }

  private add(sessionId: string, due: number): void {
    this.orphans = this.orphans.filter((o) => o.id !== sessionId);
    this.orphans.push({ id: sessionId, due });
    while (this.orphans.length > CALL_ORPHANS_MAX) {
      this.host.defer(this.host.sever(this.orphans.shift()!.id));
    }
  }

  private changed(): void {
    this.host.save(this.orphans.map((o) => ({ ...o })));
    this.host.arm();
  }
}
