// Review (docs/specs/032-model/model-pages.md "The viewport"): a flyover for a quick look from every side. The
// camera swings in to frame the model, circles it once (low round the sides, rising over the top at the back, down
// again), then swings back to where it was. A path in time for CameraRig.fly: where the camera is at `t`, 0 to 1.
import { Vector3, type PerspectiveCamera } from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CameraRig } from './scene-camera';
import { modelUi } from './model-ui';
import { reducedMotion } from './scene-glow';

// How long the whole flyover takes, ms.
export const REVIEW_MS = 12_000;
// Of that, the swing in and the swing back, each.
const SWING = 0.12;
// Its height, degrees over the plate: lowest at the start and end of the circle, highest halfway.
const LOW = 14;
const HIGH = 68;

type Spot = { az: number; el: number; dist: number; target: Vector3 };
export type CameraAt = { position: Vector3; target: Vector3 };

const toSpot = (position: Vector3, target: Vector3): Spot => {
  const o = position.clone().sub(target);
  const dist = o.length();
  return {
    az: Math.atan2(o.y, o.x),
    el: Math.asin(Math.max(-1, Math.min(1, o.z / (dist || 1)))),
    dist,
    target: target.clone(),
  };
};

const at = (s: Spot): CameraAt => ({
  position: s.target
    .clone()
    .add(
      new Vector3(
        Math.cos(s.el) * Math.cos(s.az),
        Math.cos(s.el) * Math.sin(s.az),
        Math.sin(s.el),
      ).multiplyScalar(s.dist),
    ),
  target: s.target.clone(),
});

// Eased both ends: no jolt as it sets off or arrives.
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

// The way round from one angle to another, the short way.
const turnTo = (from: number, to: number) => {
  let d = (to - from) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return from + d;
};

const between = (a: Spot, b: Spot, e: number): Spot => ({
  az: a.az + (turnTo(a.az, b.az) - a.az) * e,
  el: a.el + (b.el - a.el) * e,
  dist: a.dist + (b.dist - a.dist) * e,
  target: a.target.clone().lerp(b.target, e),
});

/** The flyover from the camera's `position` and `target`, round `centre` at `dist`. With `still` (reduced motion) it
 *  holds at six sides in turn rather than moving between them. */
export function reviewPath(
  position: Vector3,
  target: Vector3,
  centre: Vector3,
  dist: number,
  still = false,
): (t: number) => CameraAt {
  const home = toSpot(position, target);
  const rad = Math.PI / 180;
  // It starts circling from the side the person already looks from.
  const az0 = home.az;
  const circle = (u: number): Spot => ({
    az: az0 + 2 * Math.PI * u,
    el: (LOW + (HIGH - LOW) * (0.5 - 0.5 * Math.cos(2 * Math.PI * u))) * rad,
    dist,
    target: centre,
  });
  return (t) => {
    if (t <= SWING) return at(between(home, circle(0), still ? 1 : ease(t / SWING)));
    if (t >= 1 - SWING) {
      const e = (t - (1 - SWING)) / SWING;
      return at(between(circle(1), home, still ? (e >= 1 ? 1 : 0) : ease(e)));
    }
    const u = (t - SWING) / (1 - 2 * SWING);
    return at(circle(still ? Math.floor(u * 6) / 6 : ease(u)));
  };
}

/** Runs Review on a viewport's camera, and keeps where it set off from so Stop can go back there. */
export class Reviewer {
  private from: { position: Vector3; target: Vector3 } | null = null;

  private readonly rig: CameraRig;
  private readonly camera: PerspectiveCamera;
  private readonly controls: OrbitControls;
  // What frames the whole model: the point it circles and how far off.
  private readonly aim: () => { target: Vector3; dist: number };

  constructor(
    rig: CameraRig,
    camera: PerspectiveCamera,
    controls: OrbitControls,
    aim: () => { target: Vector3; dist: number },
  ) {
    this.rig = rig;
    this.camera = camera;
    this.controls = controls;
    this.aim = aim;
  }

  start(): void {
    const { target: centre, dist: framed } = this.aim();
    // A little nearer than Frame's room round it: the model fills more of the view as it turns.
    const dist = framed * 0.9;
    const from = { position: this.camera.position.clone(), target: this.controls.target.clone() };
    const path = reviewPath(from.position, from.target, centre, dist, reducedMotion());
    this.rig.fly(path, REVIEW_MS, () => {
      this.from = null;
      modelUi.setReviewing(false);
    });
    // After fly: it stops any flyover before, whose end clears these.
    this.from = from;
    modelUi.setReviewing(true);
  }

  stop(): void {
    const from = this.from;
    if (!from) return;
    this.rig.stop();
    this.rig.go(from.position, from.target, from.position.distanceTo(from.target), true);
  }
}
