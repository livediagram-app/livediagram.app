// The hearing check again while a subscription stands (docs/specs/012-collaboration/meeting-rooms-and-stage.md
// "Trust"): when something the answer reads changes for someone (a step, a hand lowered, a let-speak taken back, a
// stopped share, a saved tab), the subscriptions they hold or feed are asked about again, at most once per
// CALL_RECHECK_MS however many changes arrive, and each one the room would now refuse is closed at Realtime and its
// subscriber told. A change that flips no answer costs no request to Realtime.
import type { CallGrant, CallGrants } from './call-grants';

/** The most often the room checks its standing subscriptions again: steps arrive many times a second. */
export const CALL_RECHECK_MS = 1000;

type CallRecheckHost = {
  grants: Pick<CallGrants, 'all' | 'release'>;
  /** The subscriptions the room would refuse now, by subscriber session (RoomCalls.recheck). */
  refused: (
    grants: ReadonlyMap<string, ReadonlyMap<string, CallGrant>>,
    touched: ReadonlySet<string> | null,
  ) => Map<string, string[]>;
  /** Close these subscriptions at Realtime, without the browser's say. False when they may still stand (Realtime
   *  out of reach): kept, and checked again. Never throws. */
  close: (subscriber: string, mids: string[]) => Promise<boolean>;
  /** Tell the subscriber's connection these subscriptions were closed. */
  tell: (subscriber: string, mids: string[]) => void;
  /** Run `work` after `ms` (the room's timer). */
  schedule: (work: () => void, ms: number) => void;
  /** The room's background work. */
  defer: (work: Promise<unknown>) => void;
};

export class CallRecheck {
  private readonly host: CallRecheckHost;
  private touched = new Set<string>();
  private everyone = false;
  private armed = false;
  private running = false;
  // Whether any subscription is recorded: unknown until the first check reads them. With none, a step arms nothing.
  private granted: boolean | null = null;

  constructor(host: CallRecheckHost) {
    this.host = host;
  }

  /** Something the hearing answer reads changed for `presenceId` (null: for everyone). */
  touch(presenceId: string | null): void {
    if (this.granted === false) return;
    if (presenceId === null) {
      this.everyone = true;
      this.touched.clear();
    } else if (!this.everyone) this.touched.add(presenceId);
    this.arm();
  }

  /** A subscription was recorded: later changes are worth checking. */
  noteGranted(): void {
    this.granted = true;
  }

  /** Check now (the timer's work; a test's). */
  async run(): Promise<void> {
    this.running = true;
    const touched = this.everyone ? null : this.touched;
    this.touched = new Set();
    this.everyone = false;
    try {
      const all = await this.host.grants.all();
      this.granted = all.size > 0;
      if (!this.granted) return;
      let closed = 0;
      for (const [subscriber, mids] of this.host.refused(all, touched)) {
        if (!(await this.host.close(subscriber, mids))) {
          // Still standing: asked about again on the next round.
          this.everyone = true;
          continue;
        }
        await this.host.grants.release(subscriber, mids);
        this.host.tell(subscriber, mids);
        closed += mids.length;
      }
      if (closed > 0) console.info('[calls] recheck closed', closed);
    } catch (error) {
      console.warn('[calls] recheck failed', String(error));
    } finally {
      this.running = false;
      if (this.everyone || this.touched.size > 0) this.arm();
    }
  }

  private arm(): void {
    if (this.armed || this.running) return;
    this.armed = true;
    this.host.schedule(() => {
      this.armed = false;
      this.host.defer(this.run());
    }, CALL_RECHECK_MS);
  }
}
