// What a Space's wildlife does (docs/specs/008-canvas/wildlife.md "What each one does"): where each bird, the flock,
// each pigeon, butterfly and duck is at a moment, from the tab's seed, its places and the clock alone, so every viewer
// whose clock agrees sees the same creatures with nothing sent (as road-traffic.ts). A pigeon's scatter from the
// characters nearby is the one thing each viewer works out from what they see (PigeonScatter). Pure: no three.js, no
// DOM, nothing allocated per call but what the caller hands in.
import type { Perch, WildlifePlaces, Box } from './wildlife-places';

/** The most of each creature on a tab. */
export const CAPS = {
  birds: 6,
  flock: 5,
  pigeons: 8,
  butterflies: 4,
  ducks: 6,
  pondDucks: 2,
} as const;

/**
 * Numbers per creature in a pose buffer: x, y, z (scene px), heading (radians: its nose along (cos, sin) on the
 * canvas), pitch (nose up, radians), flap (a wing's angle up, a tail's swing, a leaf's sway), fold (0 wings open, 1
 * folded along its sides), tone (its colour's index).
 */
export const POSE_STRIDE = 8;

/** A songbird's flight speed (canvas px a second); a character walks at about 170. */
export const BIRD_SPEED = 230;
/** Each bird's day is cut into spells this long (s): each sits on one perch and may end with a flight to the next. */
export const PERCH_SPELL_S = 26;
/** The share of spells a bird stays where it is. */
export const STAY_CHANCE = 0.35;
/** How often a flock may cross (s), and the share of those windows that has one. */
export const FLOCK_WINDOW_S = 140;
export const FLOCK_CHANCE = 0.55;
/** A flock's height and speed. */
export const FLOCK_Z = 320;
export const FLOCK_SPEED = 160;
/** How near a character comes before a pigeon takes off (canvas px), and how long it is gone at least and at most. */
export const SCATTER_REACH = 70;
export const AWAY_S = { min: 8, max: 16 } as const;
/** How long a scattered pigeon takes to fly off, and to come back down. */
export const FLEE_S = 1.6;
export const RETURN_S = 2.2;
/** Each butterfly's visits: a window this long (s), and how long a visit lasts. */
export const BUTTERFLY_WINDOW_S = 48;
export const VISIT_S = { min: 16, max: 26 } as const;
/** The butterflies' four soft colours, and the ducks' two heads. */
export const BUTTERFLY_TONES: readonly number[] = [0xfff4d6, 0xfde68a, 0xbfdbfe, 0xfed7aa];
export const DUCK_TONES: readonly number[] = [0x1f7a4a, 0x8a6a4a];

// The slot's own random numbers (mulberry32 steps from the seed and two keys), read in order.
let state = 0;
function start(seed: number, a: number, b: number): void {
  let h = seed ^ Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  state = (h ^ (h >>> 15)) >>> 0;
}
function next(): number {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const smooth = (u: number) => {
  const t = Math.min(1, Math.max(0, u));
  return t * t * (3 - 2 * t);
};

function write(
  out: Float32Array,
  at: number,
  x: number,
  y: number,
  z: number,
  heading: number,
  pitch: number,
  flap: number,
  fold: number,
  tone: number,
): void {
  const o = at * POSE_STRIDE;
  out[o] = x;
  out[o + 1] = y;
  out[o + 2] = z;
  out[o + 3] = heading;
  out[o + 4] = pitch;
  out[o + 5] = flap;
  out[o + 6] = fold;
  out[o + 7] = tone;
}

/** A wing beat: up and down at `hz`, between `low` and `high` radians. */
const beat = (t: number, hz: number, low: number, high: number) =>
  low + (high - low) * (0.5 + 0.5 * Math.sin(t * hz * Math.PI * 2));

/** How many perched birds a tab has: one for every two perches, at most six. */
export function birdCount(perches: number): number {
  return perches < 2 ? 0 : Math.min(CAPS.birds, Math.floor(perches / 2));
}

/** The perch bird `bird` sits on in spell `spell`: a fresh pick, or (now and then) the spell before's. */
function perchOf(seed: number, bird: number, spell: number, n: number): number {
  let pick = 0;
  for (let back = 0; back < 6; back++) {
    start(seed, 11 + bird, spell - back);
    const stay = next() < STAY_CHANCE;
    pick = Math.floor(next() * n);
    if (!stay) return pick;
  }
  return pick;
}

/** Where a flight between two perches is `u` (0..1) of the way, written as a pose (but its heading). */
function flight(a: Perch, b: Perch, u: number): { x: number; y: number; z: number } {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const s = smooth(u);
  const arc = Math.min(160, 30 + d * 0.18);
  return {
    x: a.x + (b.x - a.x) * s,
    y: a.y + (b.y - a.y) * s,
    z: a.z + (b.z - a.z) * s + arc * 4 * u * (1 - u),
  };
}

/** The perched birds at `t` (seconds since the epoch), from `at` in `out`; returns how many. */
export function birdsAt(
  places: WildlifePlaces,
  t: number,
  out: Float32Array,
  at: number,
  feet: number,
): number {
  const { perches, seed } = places;
  const n = birdCount(perches.length);
  for (let i = 0; i < n; i++) {
    // Each bird's spells start at its own moment, so they never all fly together.
    const tb = t + i * 7.3;
    const spell = Math.floor(tb / PERCH_SPELL_S);
    const into = tb - spell * PERCH_SPELL_S;
    const from = perches[perchOf(seed, i, spell, perches.length)]!;
    const to = perches[perchOf(seed, i, spell + 1, perches.length)]!;
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const fly = from === to ? 0 : Math.min(9, Math.max(1.4, dist / BIRD_SPEED));
    // The way it faced landing here: from the perch it came from.
    const before = perches[perchOf(seed, i, spell - 1, perches.length)]!;
    start(seed, 40 + i, spell);
    const leave = 2 + next() * Math.max(0, PERCH_SPELL_S - fly - 3);
    const landed =
      before === from ? next() * Math.PI * 2 : Math.atan2(from.y - before.y, from.x - before.x);
    if (fly > 0 && into >= leave && into < leave + fly) {
      const u = (into - leave) / fly;
      const p = flight(from, to, u);
      const heading = Math.atan2(to.y - from.y, to.x - from.x);
      // Wings beat hard as it springs up and lands, glide a beat now and then mid-way.
      const glide = u > 0.4 && u < 0.6 && dist > 400 ? 0.3 : 1;
      write(
        out,
        at + i,
        p.x,
        p.y,
        p.z + feet,
        heading,
        0.15 * (1 - 2 * u),
        beat(tb, 9, -0.7 * glide, 0.9 * glide),
        0,
        0,
      );
      continue;
    }
    const sat = fly > 0 && into >= leave + fly ? to : from;
    const since = fly > 0 && into >= leave + fly ? into - leave - fly : into;
    const heading = sat === to ? Math.atan2(to.y - from.y, to.x - from.x) : landed;
    // A little hop as it lands; then now and then a look round.
    const hop = since < 0.35 ? Math.sin((since / 0.35) * Math.PI) * 3 : 0;
    start(seed, 60 + i, Math.floor(tb / 2.5));
    const look = next() < 0.5 ? (next() - 0.5) * 2 : 0;
    write(
      out,
      at + i,
      sat.x,
      sat.y,
      sat.z + feet + hop,
      heading + look,
      0,
      since < 0.35 ? 0.5 : 0,
      since < 0.35 ? 0.5 : 1,
      0,
    );
  }
  return n;
}

/** The flock crossing high over the outdoors at `t`, if one is; returns how many birds it wrote (0 or the flock's). */
export function flockAt(places: WildlifePlaces, t: number, out: Float32Array, at: number): number {
  const ext = places.extent;
  if (!ext || (places.perches.length === 0 && places.blooms.length === 0)) return 0;
  const k = Math.floor(t / FLOCK_WINDOW_S);
  start(places.seed, 90, k);
  if (next() >= FLOCK_CHANCE) return 0;
  const across = Math.hypot(ext.w, ext.h) + 900;
  const dur = across / FLOCK_SPEED;
  const off = next() * Math.max(0, FLOCK_WINDOW_S - dur);
  const age = t - k * FLOCK_WINDOW_S - off;
  if (age < 0 || age >= dur) return 0;
  const angle = next() * Math.PI * 2;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const cx = ext.x + ext.w * (0.3 + 0.4 * next());
  const cy = ext.y + ext.h * (0.3 + 0.4 * next());
  const s = age * FLOCK_SPEED - across / 2;
  for (let j = 0; j < CAPS.flock; j++) {
    // A loose V: the leader in front, the others back and out to either side.
    const rank = Math.ceil(j / 2);
    const side = j === 0 ? 0 : j % 2 === 1 ? 1 : -1;
    const back = rank * 22;
    const out_ = side * rank * 20;
    const x = cx + dx * (s - back) - dy * out_;
    const y = cy + dy * (s - back) + dx * out_;
    write(out, at + j, x, y, FLOCK_Z + rank * 6, angle, 0, beat(t + j * 0.13, 6, -0.6, 0.8), 0, 0);
  }
  return CAPS.flock;
}

/** A pigeon's home: which path, and its spot on it. */
export type PigeonHome = { x: number; y: number; box: Box };

/** Each pigeon's home spot on the tab's paths: a few a path by its size, at most eight in all. */
export function pigeonHomes(places: WildlifePlaces): PigeonHome[] {
  const homes: PigeonHome[] = [];
  const per = places.paths.map((p) => Math.min(3, Math.max(1, Math.round((p.w * p.h) / 12_000))));
  for (let round = 0; homes.length < CAPS.pigeons; round++) {
    let added = false;
    places.paths.forEach((p, i) => {
      if (round >= per[i]! || homes.length >= CAPS.pigeons) return;
      start(places.seed, 200 + i, round);
      const inset = Math.min(12, Math.min(p.w, p.h) / 4);
      homes.push({
        x: p.x + inset + next() * (p.w - inset * 2),
        y: p.y + inset + next() * (p.h - inset * 2),
        box: p,
      });
      added = true;
    });
    if (!added) break;
  }
  return homes;
}

/** A pigeon's step: every few seconds it walks a few px round its home, then pecks. */
const STEP_S = 3.4;
const WALK_S = 0.9;

/** Where a pigeon on the ground is at `t`: its x, y, heading and pitch (a peck dips it). */
export function pigeonGround(
  seed: number,
  i: number,
  home: PigeonHome,
  t: number,
): { x: number; y: number; heading: number; pitch: number } {
  const tp = t + i * 1.7;
  const step = Math.floor(tp / STEP_S);
  const into = tp - step * STEP_S;
  const spot = (k: number) => {
    start(seed, 230 + i, k);
    const a = next() * Math.PI * 2;
    const r = next() * 14;
    const b = home.box;
    return {
      x: Math.min(b.x + b.w - 4, Math.max(b.x + 4, home.x + Math.cos(a) * r)),
      y: Math.min(b.y + b.h - 4, Math.max(b.y + 4, home.y + Math.sin(a) * r)),
    };
  };
  const a = spot(step - 1);
  const b = spot(step);
  const heading = Math.atan2(b.y - a.y, b.x - a.x);
  if (into < WALK_S) {
    const u = into / WALK_S;
    // Its head bobs as it walks.
    return {
      x: a.x + (b.x - a.x) * u,
      y: a.y + (b.y - a.y) * u,
      heading,
      pitch: -0.12 * Math.abs(Math.sin(u * Math.PI * 3)),
    };
  }
  // Pecks: quick dips, a couple of bursts a step.
  const p = into - WALK_S;
  const peck = p % 1.2 < 0.5 ? Math.max(0, Math.sin((p % 1.2) * Math.PI * 4)) : 0;
  return { x: b.x, y: b.y, heading, pitch: -0.75 * peck };
}

/** One pigeon's scatter, this viewer's own: on the ground, flying off, away, or coming back. */
type Scatter = {
  phase: 0 | 1 | 2 | 3;
  since: number;
  dx: number;
  dy: number;
  x: number;
  y: number;
  away: number;
};

/**
 * The pigeons' scatter from characters (wildlife.md "Pigeons"): each takes off when a character comes within
 * SCATTER_REACH, is gone a while, and comes back once nobody stands on its spot. Kept per viewer; one per tab.
 */
export class PigeonScatter {
  private states: Scatter[] = [];

  /** Starts again for a tab's new homes (every pigeon on the ground). */
  reset(count: number): void {
    this.states = Array.from({ length: count }, () => ({
      phase: 0 as const,
      since: 0,
      dx: 0,
      dy: 0,
      x: 0,
      y: 0,
      away: 0,
    }));
  }

  /**
   * Writes every pigeon drawn at `t` (seconds) from `at` in `out`, given the characters' feet (canvas px, z ignored);
   * returns how many it wrote. A pigeon away is not written.
   */
  update(
    places: WildlifePlaces,
    homes: readonly PigeonHome[],
    t: number,
    feet: readonly { x: number; y: number }[],
    out: Float32Array,
    at: number,
    lift: number,
  ): number {
    if (this.states.length !== homes.length) this.reset(homes.length);
    let n = 0;
    for (let i = 0; i < homes.length; i++) {
      const s = this.states[i]!;
      const g = pigeonGround(places.seed, i, homes[i]!, t);
      if (s.phase === 0) {
        const near = nearest(feet, g.x, g.y);
        if (near && near.d < SCATTER_REACH) {
          const d = near.d || 1;
          s.phase = 1;
          s.since = t;
          s.x = g.x;
          s.y = g.y;
          s.dx = near.d > 0 ? (g.x - near.x) / d : Math.cos(g.heading);
          s.dy = near.d > 0 ? (g.y - near.y) / d : Math.sin(g.heading);
          start(places.seed, 260 + i, Math.floor(t));
          s.away = AWAY_S.min + next() * (AWAY_S.max - AWAY_S.min);
        } else {
          write(out, at + n++, g.x, g.y, lift, g.heading, g.pitch, 0, 1, 0);
          continue;
        }
      }
      const age = t - s.since;
      const heading = Math.atan2(s.dy, s.dx);
      if (s.phase === 1) {
        if (age < FLEE_S) {
          const u = age / FLEE_S;
          write(
            out,
            at + n++,
            s.x + s.dx * 280 * u * u,
            s.y + s.dy * 280 * u * u,
            lift + 190 * Math.pow(u, 1.4),
            heading,
            0.4,
            beat(t + i * 0.2, 10, -0.7, 0.9),
            0,
            0,
          );
          continue;
        }
        s.phase = 2;
      }
      if (s.phase === 2) {
        // Back once its time away is up and nobody stands on its spot.
        const near = nearest(feet, g.x, g.y);
        if (age < FLEE_S + s.away || (near && near.d < SCATTER_REACH * 1.3)) continue;
        s.phase = 3;
        s.since = t;
        s.x = g.x - s.dx * 300;
        s.y = g.y - s.dy * 300;
      }
      // Gliding down to its spot from the way it went.
      const u = Math.min(1, (t - s.since) / RETURN_S);
      if (u >= 1) {
        s.phase = 0;
        write(out, at + n++, g.x, g.y, lift, g.heading, g.pitch, 0, 1, 0);
        continue;
      }
      const e = smooth(u);
      write(
        out,
        at + n++,
        s.x + (g.x - s.x) * e,
        s.y + (g.y - s.y) * e,
        lift + 170 * (1 - e) * (1 - e),
        Math.atan2(g.y - s.y, g.x - s.x),
        -0.1,
        u > 0.85 ? beat(t, 10, -0.5, 0.8) : beat(t, 4, -0.2, 0.3),
        0,
        0,
      );
    }
    return n;
  }
}

/** The nearest of `feet` to a point, and how far. */
function nearest(
  feet: readonly { x: number; y: number }[],
  x: number,
  y: number,
): { x: number; y: number; d: number } | null {
  let best: { x: number; y: number } | null = null;
  let bd = Infinity;
  for (const f of feet) {
    const d = (f.x - x) ** 2 + (f.y - y) ** 2;
    if (d < bd) {
      bd = d;
      best = f;
    }
  }
  return best ? { x: best.x, y: best.y, d: Math.sqrt(bd) } : null;
}

/** The butterflies visiting the tab's lawns at `t`; returns how many it wrote. */
export function butterfliesAt(
  places: WildlifePlaces,
  t: number,
  out: Float32Array,
  at: number,
): number {
  const { blooms, seed } = places;
  if (blooms.length === 0) return 0;
  let n = 0;
  for (let b = 0; b < CAPS.butterflies; b++) {
    const tb = t + b * 11.1;
    const k = Math.floor(tb / BUTTERFLY_WINDOW_S);
    start(seed, 300 + b, k);
    // Mostly one at a time, now and then two; rarely more.
    if (next() >= [0.6, 0.35, 0.15, 0.1][b]!) continue;
    const stay = VISIT_S.min + next() * (VISIT_S.max - VISIT_S.min);
    const arrive = next() * (BUTTERFLY_WINDOW_S - stay);
    const age = tb - k * BUTTERFLY_WINDOW_S - arrive;
    if (age < 0 || age >= stay) continue;
    const base = blooms[Math.floor(next() * blooms.length)]!;
    const tone = Math.floor(next() * BUTTERFLY_TONES.length);
    // Flits between spots round its bloom, one every few seconds.
    const hopS = 3.2;
    const h = Math.floor(age / hopS);
    const spot = (j: number) => {
      start(seed, 330 + b, k * 64 + j);
      const a = next() * Math.PI * 2;
      const r = 12 + next() * 60;
      return { x: base.x + Math.cos(a) * r, y: base.y + Math.sin(a) * r };
    };
    const a = spot(h);
    const c = spot(h + 1);
    const u = smooth((age - h * hopS) / hopS);
    const x = a.x + (c.x - a.x) * u + Math.sin(tb * 2.3) * 3;
    const y = a.y + (c.y - a.y) * u + Math.cos(tb * 1.9) * 3;
    // Down from high as it comes, up and away as it goes, fluttering at knee height between.
    const inn = smooth(age / 2.5);
    const outt = smooth((stay - age) / 2.5);
    const z = 14 + 7 * Math.sin(tb * 1.7) + 110 * (1 - Math.min(inn, outt));
    const heading = Math.atan2(c.y - a.y, c.x - a.x) + Math.sin(tb * 3.1) * 0.4;
    write(out, at + n++, x, y, z, heading, 0.2, beat(tb, 7, 0.05, 1.25), 0, tone);
  }
  return n;
}

/** How many ducks paddle on each pond: two on a pond of any size, one on a small one, six on the tab at most. */
export function duckCounts(places: WildlifePlaces): number[] {
  let left: number = CAPS.ducks;
  return places.ponds.map((p) => {
    const want = p.w * p.h >= 18_000 ? CAPS.pondDucks : 1;
    const got = Math.min(want, left);
    left -= got;
    return got;
  });
}

/** The ducks on the tab's ponds at `t`; returns how many it wrote. */
export function ducksAt(
  places: WildlifePlaces,
  counts: readonly number[],
  t: number,
  out: Float32Array,
  at: number,
): number {
  let n = 0;
  places.ponds.forEach((p, pi) => {
    for (let d = 0; d < counts[pi]!; d++) {
      start(places.seed ^ (pi * 977), 400 + d, 0);
      const phase = next() * Math.PI * 2;
      const dir = next() < 0.5 ? -1 : 1;
      const w = 0.05 + next() * 0.04;
      const tone = d === 0 ? 0 : 1;
      const a = Math.max(4, p.w / 2 - p.inset - 14);
      const b = Math.max(4, p.h / 2 - p.inset - 10);
      const theta = phase + dir * w * t;
      const r = 0.6 + 0.12 * Math.sin(t * 0.11 + phase);
      const x = p.x + p.w / 2 + a * r * Math.cos(theta);
      const y = p.y + p.h / 2 + b * r * Math.sin(theta);
      const heading = Math.atan2(dir * b * Math.cos(theta), -dir * a * Math.sin(theta));
      // Now and then a dip: head under, tail up, a moment.
      const k = Math.floor((t + d * 5) / 14);
      start(places.seed ^ (pi * 977), 430 + d, k);
      const dips = next() < 0.6;
      const when = next() * 11;
      const into = t + d * 5 - k * 14 - when;
      const dip =
        dips && into > 0 && into < 1.8 ? Math.pow(Math.sin((into / 1.8) * Math.PI), 0.6) : 0;
      write(
        out,
        at + n++,
        x,
        y,
        p.z + 0.3 * Math.sin(t * 2 + phase),
        heading,
        -1.3 * dip,
        0,
        0,
        tone,
      );
    }
  });
  return n;
}
