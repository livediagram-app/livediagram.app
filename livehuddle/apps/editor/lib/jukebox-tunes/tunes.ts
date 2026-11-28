// The Jukebox's six built-in tunes as data (docs/specs/009-elements/social-pieces.md "Jukebox"): original loops of
// about a minute, each its own mood, in the line syntax sequencer.ts reads. Chord, bass and arpeggio lines are laid
// over a progression by the helpers below, so a tune reads as its changes and its rhythms. The ids and names the
// document checks are in @livehuddle/document (jukebox-tunes.ts); tunes.test.ts keeps the two lists the same.

import type { JukeboxTuneId } from '@livehuddle/document';
import { chordMidi, noteMidi, type Tune } from './sequencer';

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** A MIDI number as a note name the sequencer reads. */
const named = (midi: number): string => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

/** A chord's root at `octave` as MIDI. */
function rootMidi(chord: string, octave: number): number {
  const m = /^([A-G][#b]?)/.exec(chord);
  const n = m ? noteMidi(`${m[1]}${octave}`) : null;
  if (n === null) throw new Error(`No root in ${chord}`);
  return n;
}

/**
 * One bar per chord (two chords split by `/` share the bar, the second from its middle), each bar `rhythm` with its
 * letters filled in from that bar's chord by `fill`: the line the sequencer reads.
 */
function over(
  changes: string,
  rhythm: string,
  fill: (chord: string, letter: string, step: number) => string,
) {
  const steps = rhythm.trim().split(/\s+/);
  return changes
    .trim()
    .split(/\s+/)
    .map((bar) => {
      const chords = bar.split('/');
      return steps
        .map((s, i) => {
          if (s === '.' || s === '-') return s;
          const chord =
            chords[Math.min(chords.length - 1, Math.floor((i * chords.length) / steps.length))]!;
          return fill(chord, s, i);
        })
        .join(' ');
    })
    .join(' | ');
}

/** Chords on a rhythm: `c` strikes the bar's chord. */
const comp = (changes: string, rhythm: string) => over(changes, rhythm, (chord) => `@${chord}`);

/** A bass line on a rhythm: `r` the root, `f` the fifth, `o` the octave, `t` the third (major or minor). */
const bass = (changes: string, rhythm: string, octave = 2) =>
  over(changes, rhythm, (chord, s) => {
    const root = rootMidi(chord, octave);
    const minor = /^[A-G][#b]?m(?!aj)/.test(chord);
    const up = { r: 0, f: 7, o: 12, t: minor ? 3 : 4 }[s as 'r' | 'f' | 'o' | 't'];
    if (up === undefined) throw new Error(`Not a bass step: ${s}`);
    return named(root + up);
  });

/** An arpeggio on a rhythm: digits pick the chord's notes from the bottom (past the top, an octave up). */
const arp = (changes: string, rhythm: string, octave: number) =>
  over(changes, rhythm, (chord, s) => {
    const notes = chordMidi(chord, octave)!;
    const i = Number(s);
    if (!Number.isInteger(i)) throw new Error(`Not an arpeggio step: ${s}`);
    return named(notes[i % notes.length]! + 12 * Math.floor(i / notes.length));
  });

// --- Lo-fi Lounge: a slow, warm beat under soft keys, a little tape wobble -------------------------------------

const LOFI_CHANGES = 'Cm9 F9 Bbmaj9 Gm9';
const lofi: Tune = {
  id: 'lofi',
  bpm: 80,
  swing: 0.2,
  tone: 3600,
  space: 2.2,
  wobble: 1,
  tracks: {
    keys: { voice: 'epiano', gain: 0.42, reverb: 0.35, octave: 3 },
    bass: { voice: 'bass', gain: 0.55 },
    kick: { voice: 'kick', gain: 0.75 },
    snare: { voice: 'snare', gain: 0.4, reverb: 0.2 },
    hat: { voice: 'hat', gain: 0.18, pan: 0.3 },
    crackle: { voice: 'crackle', gain: 0.22 },
    melody: { voice: 'bell', gain: 0.2, reverb: 0.5, pan: -0.2 },
  },
  sections: {
    intro: {
      bars: 4,
      lines: {
        keys: comp(LOFI_CHANGES, 'c - - - - - - - - - c - - - - .'),
        crackle: '. o . . . . . o . . o . . . . . | . . . o . . . . . o . . . . o .',
      },
    },
    beat: {
      bars: 8,
      lines: {
        keys: comp(LOFI_CHANGES, 'c - - - - - - - - - c - - - - .'),
        bass: bass(LOFI_CHANGES, 'r - - - . . . . . . r - f - o -'),
        kick: 'x . . . . . . x . . x . . . . . | x . . . . . . . . . x . . x . .',
        snare: '. . . . x . . . . . . . x . . . | . . . . x . . . . . . . x . . o',
        hat: 'x . o . x . o . x . o . x . o o',
        crackle: '. o . . . . . o . . o . . . . . | . . . o . . . . . o . . . . o .',
      },
    },
    melody: {
      bars: 8,
      lines: {
        keys: comp(LOFI_CHANGES, 'c - - - - - - - - - c - - - - .'),
        bass: bass(LOFI_CHANGES, 'r - - - . . . . . . r - f - o -'),
        kick: 'x . . . . . . x . . x . . . . . | x . . . . . . . . . x . . x . .',
        snare: '. . . . x . . . . . . . x . . . | . . . . x . . . . . . . x . . o',
        hat: 'x . o . x . o . x . o . x . o o',
        crackle: '. o . . . . . o . . o . . . . . | . . . o . . . . . o . . . . o .',
        melody:
          '. . G4 - Bb4 - - - . . G4 - F4 - Eb4 - | F4 - - - - - . . . . A4 - C5 - A4 - | ' +
          'D5 - - - C5 - Bb4 - - - - - . . . . | . . . . D5 - C5 - Bb4 - G4 - - - - -',
      },
    },
  },
  form: ['intro', 'beat', 'melody'],
};

// --- Blue Room: mellow jazz chords, a walking bass, brushes and a vibraphone -----------------------------------

const JAZZ_CHANGES = 'Dm9 G13 Cmaj9 Am9 Dm9 G13 Em7/A7b9 Dm7/G7';
const JAZZ_RHYTHM = {
  comp: comp(JAZZ_CHANGES, 'c - - c - . . .'),
  bass:
    'D2 - F2 - A2 - C3 - | B1 - G1 - A1 - B1 - | C2 - E2 - G2 - B2 - | A1 - C2 - E2 - G2 - | ' +
    'D2 - A1 - D2 - F2 - | G1 - B1 - D2 - F2 - | E2 - G2 - A1 - C#2 - | D2 - F2 - G1 - B1 -',
  ride: 'X . x x X . x x',
  foot: '. . x . . . x .',
  brush: '. . . o . . . . | . . . . . . . o | . . . o . . o . | . . . . . . . .',
};
const jazz: Tune = {
  id: 'jazz',
  bpm: 120,
  swing: 0.32,
  tone: 6500,
  space: 2,
  tracks: {
    comp: { voice: 'epiano', gain: 0.36, reverb: 0.3, octave: 3, pan: -0.15 },
    bass: { voice: 'bass', gain: 0.6 },
    ride: { voice: 'ride', gain: 0.16, pan: 0.35 },
    foot: { voice: 'hat', gain: 0.14, pan: 0.35 },
    brush: { voice: 'snare', gain: 0.22, reverb: 0.2 },
    vibes: { voice: 'vibes', gain: 0.3, reverb: 0.45, pan: 0.15 },
  },
  sections: {
    A: { bars: 8, lines: JAZZ_RHYTHM },
    B: {
      bars: 8,
      lines: {
        ...JAZZ_RHYTHM,
        vibes:
          'A4 - C5 - E5 - D5 - | B4 - - - G4 - . . | E5 - D5 - B4 - G4 - | A4 - - - . . . . | ' +
          '. . F4 - A4 - C5 - | E5 - - - D5 - B4 - | G4 - E4 - C#5 - Bb4 - | A4 - - - . . G4 -',
      },
    },
    // The first six bars again, ending on the G13 that turns round to the top.
    T: { bars: 6, lines: JAZZ_RHYTHM },
  },
  form: ['A', 'B', 'A', 'T'],
};

// --- Pixel Quest: a bright chiptune, square lead over a triangle bass ------------------------------------------

const CHIP_CHANGES = 'Am F C G Am F C G';
const CHIP_BRIDGE = 'Dm Em F G';
const CHIP_ARP = '0 1 2 3 2 1 0 1 2 3 2 1 0 1 2 1';
const CHIP_DRUMS = {
  kick: 'x . . . . . x . x . . . . . . .',
  snare: '. . . . x . . . . . . . x . . x',
  hat: 'x . x . x . x . x . x . x . x .',
};
const chip: Tune = {
  id: 'chip',
  bpm: 150,
  swing: 0,
  tone: 9000,
  space: 0.8,
  tracks: {
    lead: { voice: 'chip', gain: 0.3, reverb: 0.15 },
    arp: { voice: 'chip', gain: 0.12, pan: 0.3 },
    bass: { voice: 'chipbass', gain: 0.5 },
    kick: { voice: 'kick', gain: 0.6 },
    snare: { voice: 'snare', gain: 0.3 },
    hat: { voice: 'hat', gain: 0.12, pan: -0.3 },
  },
  sections: {
    A: {
      bars: 8,
      lines: {
        ...CHIP_DRUMS,
        bass: bass(CHIP_CHANGES, 'r o r o r o r o'),
        arp: arp(CHIP_CHANGES, CHIP_ARP, 4),
        lead:
          'E5 - A5 - G5 - E5 - | F5 - - - E5 - C5 - | D5 - E5 - G5 - - - | B4 - D5 - G5 - F5 - | ' +
          'E5 - A5 - B5 - C6 - | A5 - - - G5 - F5 - | E5 - G5 - E5 - C5 - | D5 - - - - - . .',
      },
    },
    B: {
      bars: 8,
      lines: {
        ...CHIP_DRUMS,
        bass: bass(CHIP_CHANGES, 'r o r o r o r o'),
        arp: arp(CHIP_CHANGES, CHIP_ARP, 4),
        lead:
          'A5 . A5 . G5 . A5 . C6 - - - A5 - - - | F5 - - - C5 - F5 - A5 - G5 - F5 - E5 - | ' +
          'G5 . G5 . E5 . G5 . C6 - - - B5 - - - | B5 - - - A5 - G5 - D5 - - - . . . . | ' +
          'A5 . A5 . G5 . A5 . E6 - - - C6 - - - | D6 - - - C6 - A5 - F5 - - - A5 - - - | ' +
          'G5 - E5 - G5 - C6 - B5 - G5 - E5 - D5 - | E5 - - - - - - - . . . . . . . .',
      },
    },
    C: {
      bars: 4,
      lines: {
        kick: 'x . . . x . . . x . . . x . . .',
        bass: bass(CHIP_BRIDGE, 'r o r o r o r o'),
        arp: arp(CHIP_BRIDGE, CHIP_ARP, 5),
        lead: 'F5 - - - - - - - | G5 - - - - - - - | A5 - - - - - - - | B5 - - - D6 - - -',
      },
    },
  },
  form: ['A', 'B', 'A', 'C', 'B'],
};

// --- Drift: an ambient pad, a soft sub and slow bells in a long reverb -----------------------------------------

const DRIFT_PAD =
  '@Dmaj9 - - - | - - - - | @Bm11 - - - | - - - - | @Gmaj9 - - - | - - - - | @Asus4 - - - | @Aadd9 - - -';
const DRIFT_SUB =
  'D2 - - - | - - - - | B1 - - - | - - - - | G1 - - - | - - - - | A1 - - - | - - - -';
const ambient: Tune = {
  id: 'ambient',
  bpm: 64,
  swing: 0,
  tone: 5200,
  space: 4.5,
  tracks: {
    pad: { voice: 'pad', gain: 0.34, reverb: 0.6, octave: 3 },
    sub: { voice: 'bass', gain: 0.32 },
    bells: { voice: 'bell', gain: 0.22, reverb: 0.75, pan: 0.25 },
    air: { voice: 'flute', gain: 0.1, reverb: 0.8, pan: -0.3 },
  },
  sections: {
    A: {
      bars: 8,
      lines: {
        pad: DRIFT_PAD,
        sub: DRIFT_SUB,
        air: '. . . . | A5 - - - | - - . . | . . . . | . . . . | B5 - - - | - - . . | . . . .',
      },
    },
    B: {
      bars: 8,
      lines: {
        pad: DRIFT_PAD,
        sub: DRIFT_SUB,
        bells:
          'F#5 . . . A5 . . . | E5 . . . . . . . | D5 . . . F#5 . . . | C#6 . . . . . . . | ' +
          'B5 . . . A5 . . . | D5 . . . . . . . | E5 . . . . . C#5 . | E5 . . . . . . .',
      },
    },
  },
  form: ['A', 'B'],
};

// --- Copacabana Coffee: a bossa nova, nylon guitar, clave and shaker, a flute ----------------------------------

const BOSSA_CHANGES = 'Cmaj9 A7b9 Dm9 G13 Em7 A7b9 Dm9 G7b9';
const BOSSA_GROOVE = {
  guitar: comp(BOSSA_CHANGES, 'c - - c - - c - - - c - c - - .'),
  bass: bass(BOSSA_CHANGES, 'r - - - - - f - r - - - - - f -'),
  kick: 'x . . . . . x . x . . . . . x .',
  rim: 'x . . x . . x . . . x . x . . .',
  shaker: 'o o x o o o x o o o x o o o x o',
};
const bossa: Tune = {
  id: 'bossa',
  bpm: 132,
  swing: 0.06,
  tone: 7000,
  space: 1.8,
  tracks: {
    guitar: { voice: 'guitar', gain: 0.4, reverb: 0.25, octave: 3, pan: -0.2 },
    bass: { voice: 'bass', gain: 0.55 },
    kick: { voice: 'kick', gain: 0.4 },
    rim: { voice: 'rim', gain: 0.25, pan: 0.25 },
    shaker: { voice: 'shaker', gain: 0.14, pan: 0.4 },
    flute: { voice: 'flute', gain: 0.3, reverb: 0.4, pan: 0.1 },
  },
  sections: {
    A: { bars: 8, lines: BOSSA_GROOVE },
    B: {
      bars: 8,
      lines: {
        ...BOSSA_GROOVE,
        flute:
          'E5 - - - D5 - E5 - | G5 - - - E5 - C#5 - | F5 - - - E5 - D5 - | E5 - - - - - . . | ' +
          'G5 - - - B5 - G5 - | Bb5 - - - A5 - G5 - | F5 - - - E5 - D5 - | B4 - - - - - . .',
      },
    },
  },
  form: ['A', 'B', 'A', 'B'],
};

// --- Neon Drive: upbeat synth-pop, four on the floor, a pumping bass, a bright lead ----------------------------

const NEON_CHANGES = 'F#m7 Dmaj7 A Esus4/E';
const NEON_BEAT = {
  kick: 'x . . . x . . . x . . . x . . .',
  bass: bass(NEON_CHANGES, 'r o r o r o r o'),
  pad: comp(NEON_CHANGES, 'c - - - - - - -'),
};
const NEON_GROOVE = {
  ...NEON_BEAT,
  clap: '. . . . x . . . . . . . x . . .',
  open: '. . x . . . x . . . x . . . x .',
  hat: 'x o x o x o x o x o x o x o x o',
  arp: arp(NEON_CHANGES, '0 1 2 1 3 2 1 2 0 1 2 1 3 2 1 2', 4),
};
const NEON_HOOK =
  'A4 - C#5 - E5 - - - | F#5 - - - E5 - C#5 - | E5 - - - C#5 - B4 - | B4 - - - - - . . | ' +
  'A4 - C#5 - E5 - F#5 - | A5 - - - F#5 - E5 - | E5 - C#5 - E5 - A5 - | G#5 - - - - - . .';
const synthpop: Tune = {
  id: 'synthpop',
  bpm: 124,
  swing: 0,
  tone: 12000,
  space: 1.6,
  tracks: {
    kick: { voice: 'kick', gain: 0.8 },
    clap: { voice: 'clap', gain: 0.35, reverb: 0.25 },
    open: { voice: 'openhat', gain: 0.14, pan: 0.25 },
    hat: { voice: 'hat', gain: 0.1, pan: -0.25 },
    bass: { voice: 'synthbass', gain: 0.45 },
    pad: { voice: 'pad', gain: 0.22, reverb: 0.4, octave: 4 },
    arp: { voice: 'lead', gain: 0.1, reverb: 0.3, pan: 0.3 },
    lead: { voice: 'lead', gain: 0.26, reverb: 0.35 },
  },
  sections: {
    intro: { bars: 4, lines: NEON_BEAT },
    groove: { bars: 8, lines: NEON_GROOVE },
    hook: { bars: 8, lines: { ...NEON_GROOVE, lead: NEON_HOOK } },
    break: {
      bars: 4,
      lines: { pad: NEON_BEAT.pad, arp: NEON_GROOVE.arp, lead: NEON_HOOK },
    },
  },
  form: ['intro', 'groove', 'hook', 'break', 'hook'],
};

/** Every built-in tune by its id. */
export const TUNES: Record<JukeboxTuneId, Tune> = { lofi, jazz, chip, ambient, bossa, synthpop };
