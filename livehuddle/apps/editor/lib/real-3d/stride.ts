// Real 3D's planted stride (docs/specs/008-canvas/3d-engine.md "Characters"): how fast a pack's in-place walk or run
// carries a planted foot back, and so the rate each must play at for the feet to stay where they land while the body
// passes over them. Pure: numbers only, no three.js.

/** One foot at one moment of a clip: its height and how far forward it is, in the clip's own units. */
export type FootSample = { up: number; fwd: number };

/** A clip's stride: the ground it covers a second at its own rate (sprite px), and its cycle (seconds, two steps). */
export type ClipStride = { ground: number; cycle: number };

/** A foot this close over its lowest (as a share of the figure's height) is on the ground. */
const PLANTED = 0.012;

/**
 * An in-place clip's ground speed (units a second) from its feet, each sampled evenly over one cycle `dt` apart: the
 * mean speed a planted foot travels back. `tall` is the figure's height in the same units.
 */
export function groundSpeedOf(
  feet: readonly (readonly FootSample[])[],
  dt: number,
  tall: number,
): number {
  let back = 0;
  let time = 0;
  for (const f of feet) {
    if (f.length < 2) continue;
    const low = Math.min(...f.map((p) => p.up));
    const down = (p: FootSample) => p.up < low + tall * PLANTED;
    for (let i = 1; i < f.length; i++) {
      if (!down(f[i]!) || !down(f[i - 1]!)) continue;
      back += f[i - 1]!.fwd - f[i]!.fwd;
      time += dt;
    }
  }
  return time > 0 ? Math.max(0, back / time) : 0;
}

/** Steps a second a clip takes played at `rate` (a cycle is two steps). */
export function stepsPerSecond(clip: ClipStride, rate: number): number {
  return clip.cycle > 0 ? (2 * rate) / clip.cycle : 0;
}

/** Past this many steps a second a walk is brisk enough to hand over to the run, fully by WALK_TOP. */
export const WALK_BRISK = 3.3;
const WALK_TOP = 3.7;
/** The fastest any clip plays: past it the feet slip rather than the legs blur. */
const MAX_RATE = 3;

/**
 * How the walk and run play at `speed` (sprite px a second): each at the rate that plants its feet (its stride
 * stretched by the build, which widens the model front to back too), and the run's share, 0 for any walk up to
 * WALK_BRISK steps a second and 1 for a run.
 */
export function gaitPlay(
  speed: number,
  walk: ClipStride | null,
  run: ClipStride | null,
  build = 1,
): { walk: number; run: number; runMix: number } {
  const rate = (c: ClipStride | null) =>
    c && c.ground > 0 ? Math.min(MAX_RATE, Math.max(0, speed / (c.ground * build))) : 0;
  const w = rate(walk);
  const r = rate(run);
  if (!walk || walk.ground <= 0) return { walk: w, run: r, runMix: run ? 1 : 0 };
  if (!run || run.ground <= 0) return { walk: w, run: r, runMix: 0 };
  const steps = stepsPerSecond(walk, speed / (walk.ground * build));
  const t = Math.min(1, Math.max(0, (steps - WALK_BRISK) / (WALK_TOP - WALK_BRISK)));
  return { walk: w, run: r, runMix: t * t * (3 - 2 * t) };
}
