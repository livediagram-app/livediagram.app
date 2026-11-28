// The planted stride's maths (docs/specs/008-canvas/3d-engine.md "Characters"): a clip's ground speed read from its
// feet, and the rates that keep the feet planted at every size's walk and run.
import { describe, expect, it } from 'vitest';
import { AVATAR_RUN_FACTOR, avatarWalkSpeed } from '@livehuddle/avatar/walk';
import { AVATAR_SIZE_SCALE } from '@livehuddle/avatar/size-scale';
import { gaitPlay, groundSpeedOf, stepsPerSecond, WALK_BRISK, type FootSample } from './stride';

/** A foot over one cycle: down and sliding back at `v` for half of it, lifted and swung forward for the rest. */
function foot(v: number, cycle: number, n: number, offset: number): FootSample[] {
  const out: FootSample[] = [];
  const reach = (v * cycle) / 2;
  for (let i = 0; i <= n; i++) {
    const t = ((i / n + offset) % 1) * 2;
    out.push(
      t < 1
        ? { up: 0, fwd: reach / 2 - reach * t }
        : { up: 0.2, fwd: -reach / 2 + reach * (t - 1) },
    );
  }
  return out;
}

// The packs' own clips as measured from them (sprite px a second, seconds).
const MEN = { walk: { ground: 15.9, cycle: 1.333 }, run: { ground: 35, cycle: 0.792 } };
const WOMEN = { walk: { ground: 12.8, cycle: 1.667 }, run: { ground: 28.1, cycle: 1 } };
const UNIT = 60 / 24;

describe('groundSpeedOf', () => {
  it("reads a clip's ground speed from how fast its planted foot travels back", () => {
    const n = 200;
    const feet = [foot(1.4, 1.2, n, 0), foot(1.4, 1.2, n, 0.5)];
    expect(groundSpeedOf(feet, 1.2 / n, 1.9)).toBeCloseTo(1.4, 1);
  });

  it('answers 0 for a clip whose feet never touch down twice running', () => {
    expect(groundSpeedOf([[{ up: 0, fwd: 0 }]], 0.1, 1)).toBe(0);
  });
});

describe('gaitPlay', () => {
  for (const [pack, clips] of Object.entries({ men: MEN, women: WOMEN }))
    for (const [size, scale] of Object.entries(AVATAR_SIZE_SCALE)) {
      const walk = avatarWalkSpeed(scale) / (UNIT * scale);
      it(`plants the ${pack}' feet at ${size}'s walk: a foot's travel a cycle is the ground covered`, () => {
        const p = gaitPlay(walk, clips.walk, clips.run);
        expect(p.runMix).toBe(0);
        // Ground covered over one played cycle, against the clip's own foot travel over that cycle.
        const cycle = clips.walk.cycle / p.walk;
        expect((clips.walk.ground * clips.walk.cycle) / (walk * cycle)).toBeCloseTo(1, 2);
        const steps = stepsPerSecond(clips.walk, p.walk);
        expect(steps).toBeGreaterThan(1.6);
        expect(steps).toBeLessThan(WALK_BRISK);
      });

      it(`runs the ${pack} at ${size}'s run on the run alone, planted at a runner's cadence`, () => {
        const run = walk * AVATAR_RUN_FACTOR;
        const p = gaitPlay(run, clips.walk, clips.run);
        expect(p.runMix).toBe(1);
        expect((p.run * clips.run.ground) / run).toBeCloseTo(1, 2);
        const steps = stepsPerSecond(clips.run, p.run);
        expect(steps).toBeGreaterThan(2.4);
        expect(steps).toBeLessThan(4.2);
      });
    }

  it('lengthens the stride with a broad build, so the legs turn over slower', () => {
    expect(gaitPlay(20, MEN.walk, MEN.run, 1.22).walk).toBeLessThan(
      gaitPlay(20, MEN.walk, MEN.run).walk,
    );
  });

  it('stands still at no speed, and never plays a clip past three times its rate', () => {
    expect(gaitPlay(0, MEN.walk, MEN.run)).toEqual({ walk: 0, run: 0, runMix: 0 });
    const fast = gaitPlay(1000, MEN.walk, MEN.run);
    expect(fast.walk).toBe(3);
    expect(fast.run).toBe(3);
  });

  it('plays whatever clip a pack has when it lacks the other', () => {
    expect(gaitPlay(20, MEN.walk, null).runMix).toBe(0);
    expect(gaitPlay(20, null, MEN.run).runMix).toBe(1);
  });
});
