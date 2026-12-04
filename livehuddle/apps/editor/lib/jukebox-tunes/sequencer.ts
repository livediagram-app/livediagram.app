// The Jukebox's tunes as data, and the sequencer that turns them into timed notes (docs/specs/009-elements/
// social-pieces.md "Jukebox", its blueprint "The tunes"). Pure: no Web Audio, no DOM, so the timing is tested here
// and the player (tune-player.ts) only sounds what this answers.
//
// A tune is sections of bars, laid out in its form. Each section gives each track a line: bars split by `|`, a
// bar's space-separated tokens its equal steps. A token is `.` (rest), `-` (hold the note before), a note (`Eb4`),
// several at once (`C4+G4`), a chord (`@Cm9`, voiced from the track's octave), or a drum hit (`x`, `X` accented,
// `o` ghosted). A bar of `%` repeats the bar before. A line shorter than its section repeats round it.

export type VoiceName =
  | 'kick'
  | 'snare'
  | 'clap'
  | 'hat'
  | 'openhat'
  | 'ride'
  | 'rim'
  | 'shaker'
  | 'crackle'
  | 'bass'
  | 'synthbass'
  | 'chipbass'
  | 'epiano'
  | 'pad'
  | 'lead'
  | 'chip'
  | 'bell'
  | 'guitar'
  | 'flute'
  | 'vibes';

export type TuneTrack = {
  voice: VoiceName;
  /** The track's level, 0 to 1. */
  gain: number;
  /** How much of it goes to the reverb, 0 to 1. */
  reverb?: number;
  /** Where its chords are voiced from (4: from middle C up). */
  octave?: number;
  /** Left (-1) to right (1). */
  pan?: number;
};

export type TuneSection = { bars: number; lines: Readonly<Record<string, string>> };

export type Tune = {
  id: string;
  bpm: number;
  /** How late each off step lands, as a share of a step (0 straight, 0.33 a triplet swing). */
  swing: number;
  tracks: Readonly<Record<string, TuneTrack>>;
  sections: Readonly<Record<string, TuneSection>>;
  form: readonly string[];
  /** The bus's low-pass, in Hz: a warm tune is darker. */
  tone: number;
  /** The reverb's length in seconds. */
  space: number;
  /** A slow tape wobble on the whole tune, as a share of a cent's worth of delay (0 none). */
  wobble?: number;
};

/** One sounded note: when (seconds into the loop), how long, which track, its pitch (MIDI; 0 for a drum), how hard. */
export type TuneEvent = { t: number; dur: number; track: string; midi: number; vel: number };

export type CompiledTune = {
  tune: Tune;
  /** The loop's length in seconds. */
  length: number;
  /** Every note of one loop, earliest first. */
  events: readonly TuneEvent[];
};

const PITCH: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** A note name's MIDI number (`C4` is 60), or null. */
export function noteMidi(name: string): number | null {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return null;
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return 12 * (Number(m[3]) + 1) + PITCH[m[1]!]! + acc;
}

const QUALITY: Record<string, readonly number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  '9': [0, 4, 7, 10, 14],
  m9: [0, 3, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
  m11: [0, 3, 7, 10, 14, 17],
  '13': [0, 4, 10, 14, 21],
  '6': [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  '69': [0, 4, 9, 14],
  add9: [0, 4, 7, 14],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  '7b9': [0, 4, 7, 10, 13],
  m7b5: [0, 3, 6, 10],
  dim7: [0, 3, 6, 9],
};

/**
 * A chord's notes (`Cm9`, `F#7b9`), voiced up from the root's place in `octave`, any note more than an octave and a
 * half above that folded down an octave, so a progression stays in one hand's reach. Null when it is not a chord.
 */
export function chordMidi(name: string, octave: number): number[] | null {
  const m = /^([A-G])([#b]?)(.*)$/.exec(name);
  if (!m) return null;
  const shape = Object.hasOwn(QUALITY, m[3]!) ? QUALITY[m[3]!] : undefined;
  if (!shape) return null;
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const base = 12 * (octave + 1);
  const root = base + ((PITCH[m[1]!]! + acc + 12) % 12);
  const notes = shape.map((s) => {
    let n = root + s;
    while (n > base + 19) n -= 12;
    return n;
  });
  return [...new Set(notes)].sort((a, b) => a - b);
}

const DRUM_VEL: Record<string, number> = { x: 0.8, X: 1, o: 0.4 };

/** A step's token as pitches and a velocity: null for a rest; `tie` for a hold. */
type Step = { midi: number[]; vel: number } | 'tie' | null;

export function parseToken(token: string, octave: number): Step {
  if (token === '.') return null;
  if (token === '-') return 'tie';
  const drum = DRUM_VEL[token];
  if (drum !== undefined) return { midi: [0], vel: drum };
  if (token.startsWith('@')) {
    const notes = chordMidi(token.slice(1), octave);
    if (!notes) throw new Error(`Not a chord: ${token}`);
    return { midi: notes, vel: 0.7 };
  }
  const notes = token.split('+').map(noteMidi);
  if (notes.some((n) => n === null)) throw new Error(`Not a note: ${token}`);
  return { midi: notes as number[], vel: 0.8 };
}

/** A line's bars, each its tokens; `%` repeats the bar before. */
export function parseLine(line: string): string[][] {
  const bars: string[][] = [];
  for (const raw of line.split('|')) {
    const tokens = raw.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    if (tokens.length === 1 && tokens[0] === '%') {
      const last = bars[bars.length - 1];
      if (!last) throw new Error('A repeat with no bar before it');
      bars.push(last);
    } else bars.push(tokens);
  }
  return bars;
}

/** How long a bar of the tune is, in seconds (four beats). */
export const barSeconds = (bpm: number): number => (4 * 60) / bpm;

/** Every note of one loop of the tune, its length and its notes earliest first. */
export function compileTune(tune: Tune): CompiledTune {
  const bar = barSeconds(tune.bpm);
  const events: TuneEvent[] = [];
  // The notes each track holds open, so a `-` can carry one on, even over a bar line.
  const open = new Map<string, TuneEvent[]>();
  let at = 0;
  for (const name of tune.form) {
    const section = tune.sections[name];
    if (!section) throw new Error(`No section ${name} in ${tune.id}`);
    for (const [track, line] of Object.entries(section.lines)) {
      const spec = tune.tracks[track];
      if (!spec) throw new Error(`No track ${track} in ${tune.id}`);
      const bars = parseLine(line);
      if (bars.length === 0) continue;
      for (let b = 0; b < section.bars; b++) {
        const tokens = bars[b % bars.length]!;
        const step = bar / tokens.length;
        tokens.forEach((token, i) => {
          const s = parseToken(token, spec.octave ?? 4);
          if (s === 'tie') {
            for (const e of open.get(track) ?? []) e.dur += step;
            return;
          }
          if (s === null) {
            open.delete(track);
            return;
          }
          const t = at + b * bar + i * step + (i % 2 === 1 ? tune.swing * step : 0);
          const made = s.midi.map((midi) => ({ t, dur: step, track, midi, vel: s.vel }));
          events.push(...made);
          open.set(track, made);
        });
      }
    }
    at += section.bars * bar;
    // A section's last notes end with it: the next section's first `-` holds nothing.
    open.clear();
  }
  events.sort((a, b) => a.t - b.t || a.midi - b.midi);
  return { tune, length: at, events };
}

/** Where the tune is at wall-clock time `nowMs`, in seconds round its loop: the same on every screen. */
export function tunePosition(nowMs: number, length: number): number {
  const s = (nowMs / 1000) % length;
  return s < 0 ? s + length : s;
}

/** The first note at or after `t` seconds into the loop. */
function firstFrom(events: readonly TuneEvent[], t: number): number {
  let lo = 0;
  let hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (events[mid]!.t < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * The notes that start in [from, to), both in seconds of wall-clock time, each with `at`, its own wall-clock start:
 * the loop repeats end to end from the clock's zero, so every screen asking about the same moment hears the same.
 */
export function eventsBetween(
  c: CompiledTune,
  from: number,
  to: number,
): { at: number; event: TuneEvent }[] {
  const out: { at: number; event: TuneEvent }[] = [];
  if (!(to > from) || c.events.length === 0 || !(c.length > 0)) return out;
  for (let k = Math.floor(from / c.length); k * c.length < to; k++) {
    const start = k * c.length;
    for (let i = firstFrom(c.events, from - start); i < c.events.length; i++) {
      const e = c.events[i]!;
      const at = start + e.t;
      if (at >= to) break;
      out.push({ at, event: e });
    }
  }
  return out;
}

/**
 * The notes already sounding at wall-clock `time` with more than `minLeft` seconds still to go: what someone walking
 * in hears at once (a held chord), rather than silence until the next note.
 */
export function heldAt(
  c: CompiledTune,
  time: number,
  minLeft: number,
): { at: number; event: TuneEvent }[] {
  if (!(c.length > 0)) return [];
  const pos = ((time % c.length) + c.length) % c.length;
  const start = time - pos;
  const out: { at: number; event: TuneEvent }[] = [];
  for (const e of c.events) {
    if (e.t >= pos) break;
    if (e.t + e.dur - pos > minLeft) out.push({ at: start + e.t, event: e });
  }
  return out;
}
