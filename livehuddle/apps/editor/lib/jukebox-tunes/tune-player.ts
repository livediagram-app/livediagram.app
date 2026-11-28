// Plays one built-in Jukebox tune at a time (docs/specs/009-elements/social-pieces.md "Jukebox", its blueprint "The
// tunes"), in step with everyone near the same jukebox: the tune's place is the wall clock round its loop, so no
// start time is shared or stored. A look-ahead scheduler sounds the next stretch of notes on the AudioContext's own
// clock every few hundred milliseconds. Loaded the first time a tune plays (jukebox-listening.ts imports it lazily),
// so a board with a jukebox nobody plays costs nothing.

import type { JukeboxTuneId } from '@livehuddle/document';
import { compileTune, eventsBetween, heldAt, type CompiledTune } from './sequencer';
import { makeBus, playVoice, type TuneBus } from './synth';
import { TUNES } from './tunes';

/** How far ahead notes are scheduled, in seconds: room for a busy main thread, short enough to stop quickly. */
export const LOOKAHEAD_S = 1.2;
/** How often the scheduler wakes, in ms. */
export const TICK_MS = 200;
/** A gap this big between the wall clock and the context's clock (a suspended context, a slept laptop) re-anchors. */
const DRIFT_S = 0.08;

const compiled = new Map<string, CompiledTune>();

/** A tune compiled once per page. */
export function compiledTune(id: JukeboxTuneId): CompiledTune {
  let c = compiled.get(id);
  if (!c) compiled.set(id, (c = compileTune(TUNES[id])));
  return c;
}

type Session = {
  id: JukeboxTuneId;
  ctx: AudioContext;
  tune: CompiledTune;
  bus: TuneBus;
  /** The context's clock and the wall clock (s) at one moment: one maps onto the other. */
  ctxAt: number;
  wallAt: number;
  /** The wall-clock time up to which notes are scheduled. */
  until: number;
  /** Whether the notes already under way when it started have sounded. */
  joined: boolean;
  timer: ReturnType<typeof setInterval>;
};

let session: Session | null = null;

const wallNow = () => Date.now() / 1000;

function sound(
  s: Session,
  list: { at: number; event: { track: string; midi: number; vel: number; dur: number } }[],
  from = -Infinity,
) {
  for (const { at, event } of list) {
    const out = s.bus.tracks.get(event.track);
    const spec = s.tune.tune.tracks[event.track];
    if (!out || !spec) continue;
    // A note already under way (someone walking in mid-chord) starts now with what is left of it.
    const start = Math.max(at, from);
    const len = event.dur - (start - at);
    playVoice(s.ctx, out, spec.voice, s.ctxAt + (start - s.wallAt), len, event.midi, event.vel);
  }
}

function tick(s: Session): void {
  const ctxNow = s.ctx.currentTime;
  const wall = wallNow();
  if (s.ctx.state !== 'running') {
    // A held context's clock stands still: schedule nothing (it would all sound at once on resume), and pick up
    // from wherever the clock is when it runs.
    s.ctxAt = ctxNow;
    s.wallAt = wall;
    s.until = wall + 0.05;
    return;
  }
  const mapped = s.wallAt + (ctxNow - s.ctxAt);
  if (Math.abs(mapped - wall) > DRIFT_S) {
    // Re-anchor; what fell in the gap is skipped rather than played late, and nothing is played twice.
    s.ctxAt = ctxNow;
    s.wallAt = wall;
    s.until = Math.max(s.until, wall + 0.05);
  }
  if (!s.joined) {
    s.joined = true;
    sound(s, heldAt(s.tune, s.until, 0.25), s.until);
  }
  const to = s.wallAt + (ctxNow - s.ctxAt) + LOOKAHEAD_S;
  if (to <= s.until) return;
  sound(s, eventsBetween(s.tune, s.until, to));
  s.until = to;
}

/** Whether tune `id` is the one playing. */
export function tunePlaying(id?: string): boolean {
  return session !== null && (id === undefined || session.id === id);
}

/**
 * Plays tune `id` on `ctx` at `volume`, from where the clock says it is; a tune already playing goes on as it is.
 * Answers false when the context cannot play.
 */
export function startTune(ctx: AudioContext, id: JukeboxTuneId, volume: number): boolean {
  if (session?.id === id && session.ctx === ctx) return true;
  stopTune();
  const tune = compiledTune(id);
  let bus: TuneBus;
  try {
    bus = makeBus(ctx, tune.tune, volume, ctx.destination);
  } catch {
    return false;
  }
  const wall = wallNow();
  const s: Session = {
    id,
    ctx,
    tune,
    bus,
    ctxAt: ctx.currentTime,
    wallAt: wall,
    until: wall + 0.05,
    joined: false,
    timer: setInterval(() => tick(s), TICK_MS),
  };
  session = s;
  tick(s);
  return true;
}

/** Stops the tune at once (a quick fade), the notes already scheduled with it. */
export function stopTune(): void {
  const s = session;
  if (!s) return;
  session = null;
  clearInterval(s.timer);
  s.bus.close();
}
