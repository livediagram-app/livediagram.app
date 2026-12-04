// docs/specs/009-elements/social-pieces.md "Jukebox" (blueprint "The tunes"): the look-ahead scheduler sounds each
// note once, where the wall clock puts it, so two screens play the same bar; a held context schedules nothing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const synth = vi.hoisted(() => ({
  played: [] as { at: number; midi: number; track: string }[],
  closed: 0,
}));
vi.mock('./synth', () => ({
  makeBus: (_ctx: unknown, tune: { tracks: Record<string, unknown> }) => ({
    tracks: new Map(Object.keys(tune.tracks).map((k) => [k, { track: k }])),
    close: () => {
      synth.closed++;
    },
  }),
  playVoice: (
    _ctx: unknown,
    out: { track: string },
    _v: string,
    at: number,
    _l: number,
    midi: number,
  ) => synth.played.push({ at, midi, track: out.track }),
}));

import {
  compiledTune,
  LOOKAHEAD_S,
  startTune,
  stopTune,
  TICK_MS,
  tunePlaying,
} from './tune-player';
import { eventsBetween } from './sequencer';

type FakeCtx = { currentTime: number; state: string; destination: object };
const fakeCtx = (): FakeCtx => ({ currentTime: 10, state: 'running', destination: {} });

beforeEach(() => {
  vi.useFakeTimers();
  synth.played = [];
  synth.closed = 0;
});
afterEach(() => {
  stopTune();
  vi.useRealTimers();
});

/** Moves the wall clock and the context's clock on together. */
function advance(ctx: FakeCtx, ms: number) {
  ctx.currentTime += ms / 1000;
  vi.advanceTimersByTime(ms);
}

describe('the tune player', () => {
  it('schedules what the clock says comes next, each note once, on the context clock', () => {
    const start = 1_700_000_000_000;
    vi.setSystemTime(start);
    const ctx = fakeCtx();
    expect(startTune(ctx as unknown as AudioContext, 'chip', 0.2)).toBe(true);
    expect(tunePlaying('chip')).toBe(true);
    for (let i = 0; i < 20; i++) advance(ctx, TICK_MS);
    const c = compiledTune('chip');
    const wall0 = start / 1000;
    const want = eventsBetween(c, wall0 + 0.05, wall0 + 4 + LOOKAHEAD_S);
    // Held notes from before may lead; after them, exactly the notes of the stretch, in order, none twice.
    const fresh = synth.played.slice(synth.played.length - want.length);
    expect(fresh.map((p) => p.midi)).toEqual(want.map((w) => w.event.midi));
    for (let i = 0; i < want.length; i++)
      expect(fresh[i]!.at).toBeCloseTo(10 + (want[i]!.at - wall0), 6);
  });

  it('starts two screens at different moments on the same notes at the same wall-clock times', () => {
    const start = 1_700_000_123_000;
    const heard = (late: number) => {
      synth.played = [];
      vi.setSystemTime(start + late);
      const ctx = fakeCtx();
      startTune(ctx as unknown as AudioContext, 'lofi', 0.2);
      while (ctx.currentTime < 10 + 6 - late / 1000) advance(ctx, TICK_MS);
      // Each note's wall-clock time: the context's time back onto the clock.
      const got = synth.played.map((p) => ({
        wall: Math.round((p.at - 10) * 1000 + start + late),
        midi: p.midi,
      }));
      stopTune();
      return got.filter((g) => g.wall >= start + 3000 && g.wall < start + 6000);
    };
    const first = heard(0);
    expect(first.length).toBeGreaterThan(3);
    expect(heard(1700)).toEqual(first);
  });

  it('schedules nothing while the context is held, and picks up from the clock when it runs', () => {
    vi.setSystemTime(1_700_000_000_000);
    const ctx = fakeCtx();
    ctx.state = 'suspended';
    startTune(ctx as unknown as AudioContext, 'jazz', 0.2);
    vi.advanceTimersByTime(3000);
    expect(synth.played).toHaveLength(0);
    ctx.state = 'running';
    advance(ctx, TICK_MS);
    expect(synth.played.length).toBeGreaterThan(0);
    expect(Math.min(...synth.played.map((p) => p.at))).toBeGreaterThanOrEqual(10);
  });

  it('goes on with a tune already playing, swaps for another, and stops at once', () => {
    vi.setSystemTime(1_700_000_000_000);
    const ctx = fakeCtx() as unknown as AudioContext;
    startTune(ctx, 'bossa', 0.2);
    startTune(ctx, 'bossa', 0.2);
    expect(synth.closed).toBe(0);
    startTune(ctx, 'ambient', 0.2);
    expect(synth.closed).toBe(1);
    expect(tunePlaying('ambient')).toBe(true);
    stopTune();
    expect(synth.closed).toBe(2);
    expect(tunePlaying()).toBe(false);
    const n = synth.played.length;
    vi.advanceTimersByTime(2000);
    expect(synth.played.length).toBe(n);
  });
});
