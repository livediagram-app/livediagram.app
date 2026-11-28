// docs/specs/009-elements/social-pieces.md "Jukebox" (its blueprint "The tunes"): the line syntax, the timing, the
// loop round the clock that keeps everyone near a jukebox in step, and the six tunes it plays.
import { describe, expect, it } from 'vitest';
import { JUKEBOX_TUNES } from '@livehuddle/document';
import {
  barSeconds,
  chordMidi,
  compileTune,
  eventsBetween,
  heldAt,
  noteMidi,
  parseLine,
  parseToken,
  tunePosition,
  type Tune,
} from './sequencer';
import { TUNES } from './tunes';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';

const tiny = (over: Partial<Tune> = {}): Tune => ({
  id: 'tiny',
  bpm: 120,
  swing: 0,
  tone: 8000,
  space: 1,
  tracks: { keys: { voice: 'epiano', gain: 1, octave: 3 }, kick: { voice: 'kick', gain: 1 } },
  sections: {
    A: { bars: 2, lines: { keys: 'C4 - . E4', kick: 'x . X o | . . . .' } },
    B: { bars: 1, lines: { keys: '@Cmaj7 - - -' } },
  },
  form: ['A', 'B'],
  ...over,
});

describe('the line syntax', () => {
  it('reads notes, chords and drum hits', () => {
    expect(noteMidi('C4')).toBe(60);
    expect(noteMidi('A4')).toBe(69);
    expect(noteMidi('Bb1')).toBe(34);
    expect(noteMidi('F#5')).toBe(78);
    expect(noteMidi('H2')).toBeNull();
    expect(chordMidi('Cm7', 3)).toEqual([48, 51, 55, 58]);
    // Folded into one hand's reach: nothing more than an octave and a half over the octave's C.
    expect(Math.max(...chordMidi('G13', 3)!)).toBeLessThanOrEqual(48 + 19);
    expect(chordMidi('Cwhat', 3)).toBeNull();
    expect(chordMidi('Cconstructor', 3)).toBeNull();
    expect(parseToken('.', 4)).toBeNull();
    expect(parseToken('-', 4)).toBe('tie');
    expect(parseToken('X', 4)).toEqual({ midi: [0], vel: 1 });
    expect(parseToken('C4+G4', 4)).toEqual({ midi: [60, 67], vel: 0.8 });
    expect(() => parseToken('Q9', 4)).toThrow();
    expect(() => parseToken('@Qm', 4)).toThrow();
  });

  it('splits bars, and repeats one with %', () => {
    expect(parseLine('x . | % | . x')).toEqual([
      ['x', '.'],
      ['x', '.'],
      ['.', 'x'],
    ]);
    expect(() => parseLine('% | x')).toThrow();
  });
});

describe('a compiled tune', () => {
  it('times each step, holds a note over its ties and cycles a short line round its section', () => {
    const c = compileTune(tiny());
    const bar = barSeconds(120);
    expect(bar).toBe(2);
    expect(c.length).toBe(3 * bar);
    const keys = c.events.filter((e) => e.track === 'keys');
    // C4 held for two steps, E4 one, in both bars of A (the one-bar line cycled), then the chord for a whole bar.
    expect(keys.filter((e) => e.t < 4).map((e) => [e.t, e.dur, e.midi])).toEqual([
      [0, 1, 60],
      [1.5, 0.5, 64],
      [2, 1, 60],
      [3.5, 0.5, 64],
    ]);
    const chord = keys.filter((e) => e.t >= 4);
    expect(chord.map((e) => e.midi)).toEqual([48, 52, 55, 59]);
    expect(chord.every((e) => e.dur === 2)).toBe(true);
    const kick = c.events.filter((e) => e.track === 'kick');
    expect(kick.map((e) => [e.t, e.vel])).toEqual([
      [0, 0.8],
      [1, 1],
      [1.5, 0.4],
    ]);
  });

  it('pushes the off steps late by the swing, and sorts every note by its time', () => {
    const c = compileTune(tiny({ swing: 0.25 }));
    const kick = c.events.filter((e) => e.track === 'kick');
    expect(kick.map((e) => e.t)).toEqual([0, 1, 1.5 + 0.125]);
    for (let i = 1; i < c.events.length; i++)
      expect(c.events[i]!.t).toBeGreaterThanOrEqual(c.events[i - 1]!.t);
  });

  it('refuses a form or a line naming nothing', () => {
    expect(() => compileTune(tiny({ form: ['Z'] }))).toThrow();
    expect(() =>
      compileTune(tiny({ sections: { A: { bars: 1, lines: { nope: 'x' } } }, form: ['A'] })),
    ).toThrow();
  });
});

describe('round the clock', () => {
  const c = compileTune(tiny());

  it('places the tune by the wall clock, the same for everyone', () => {
    expect(tunePosition(0, 6)).toBe(0);
    expect(tunePosition(7500, 6)).toBe(1.5);
    expect(tunePosition(-1000, 6)).toBe(5);
  });

  it('answers the notes in a stretch of time, across the end of the loop, each at its own time', () => {
    const loop = 1000 * c.length;
    const got = eventsBetween(c, loop - 2.5, loop + 0.6);
    // The last E4 of A, the chord's four notes at the last bar's start, then the next loop's C4 and its kick.
    expect(got.map((g) => g.at - loop)).toEqual([-2.5, -2, -2, -2, -2, 0, 0]);
    expect(eventsBetween(c, loop - 2.5, loop + 0.6)).toEqual(got);
    expect(eventsBetween(c, 5, 5)).toEqual([]);
    // Back to back stretches answer each note once.
    const whole = eventsBetween(c, 0, 12).length;
    const halves = eventsBetween(c, 0, 7.3).length + eventsBetween(c, 7.3, 12).length;
    expect(halves).toBe(whole);
    expect(whole).toBe(2 * c.events.length);
  });

  it('answers the notes still held when someone walks in', () => {
    // Half a second into the chord's bar of the third loop.
    const held = heldAt(c, 2 * c.length + 4.5, 0.25);
    expect(held.map((h) => h.event.midi)).toEqual([48, 52, 55, 59]);
    expect(held.every((h) => h.at === 2 * c.length + 4)).toBe(true);
    expect(heldAt(c, 4 + 1.9, 0.25)).toEqual([]);
  });
});

describe('the six tunes', () => {
  it('are the tunes the document names, each about a minute and full of notes', () => {
    expect(Object.keys(TUNES).toSorted()).toEqual(JUKEBOX_TUNES.map((t) => t.id).toSorted());
    for (const [id, tune] of Object.entries(TUNES)) {
      expect(tune.id).toBe(id);
      const c = compileTune(tune);
      expect(c.length, id).toBeGreaterThan(55);
      expect(c.length, id).toBeLessThan(66);
      // Every track plays somewhere, and every pitch sits where a speaker can play it.
      for (const track of Object.keys(tune.tracks))
        expect(
          c.events.some((e) => e.track === track),
          `${id} ${track}`,
        ).toBe(true);
      for (const e of c.events) {
        expect(e.t).toBeGreaterThanOrEqual(0);
        expect(e.t).toBeLessThan(c.length);
        expect(e.dur).toBeGreaterThan(0);
        if (e.midi !== 0) {
          expect(e.midi, `${id} ${e.track}`).toBeGreaterThanOrEqual(30);
          expect(e.midi, `${id} ${e.track}`).toBeLessThanOrEqual(96);
        }
      }
    }
  });

  it('each moves at its own pace', () => {
    expect(new Set(Object.values(TUNES).map((t) => t.bpm)).size).toBe(6);
  });

  it('compiles every tune in well under a frame', () => {
    const ms = cpuMsOf(() => {
      for (const tune of Object.values(TUNES)) compileTune(tune);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(50));
  });
});
