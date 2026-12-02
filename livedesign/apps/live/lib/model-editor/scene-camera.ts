// The model viewport's camera moves (docs/specs/032-model/model-pages.md "The viewport"): where each View menu pick
// puts it, the glide there, the zoom buttons' dolly, the pose kept for the page, and the screen box of points seen
// through it (the selection bar and the plate button stand by those).
import type { PerspectiveCamera } from 'three';
import { Vector3 } from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CameraView } from './model-ui';
import { reducedMotion } from './scene-glow';

// The View menu's glide, ms.
export const CAMERA_GLIDE_MS = 520;

export type CameraPose = { position: [number, number, number]; target: [number, number, number] };
export type ScreenBox = { left: number; top: number; right: number; bottom: number };
type Bounds = { min: Vector3; max: Vector3 };

/** Where a view puts the camera: Fit frames `bounds` (the selection, else the model) with room round it; the plate
 *  views frame the plate edge to edge. `fov` is the vertical field, `aspect` width over height: on a tall screen (a
 *  phone) the narrower sideways field is the one that has to take it in. */
export function viewAim(
  name: CameraView,
  plate: { width: number; depth: number },
  bounds: Bounds | null,
  fov: number,
  aspect = 1,
): { to: Vector3; target: Vector3; dist: number } {
  let target = new Vector3(0, 0, 0);
  let radius = Math.hypot(plate.width, plate.depth) / 2;
  if (name === 'fit' && bounds) {
    target = bounds.min.clone().add(bounds.max).multiplyScalar(0.5);
    radius = Math.max(5, bounds.max.clone().sub(bounds.min).length() / 2);
  }
  const half = (fov / 2) * (Math.PI / 180);
  const narrowest = Math.min(half, Math.atan(Math.tan(half) * aspect));
  const dist = (radius / Math.sin(narrowest)) * (name === 'fit' ? 1.5 : 1.05);
  const dir =
    name === 'top'
      ? new Vector3(0, -0.0001, 1)
      : name === 'front'
        ? new Vector3(0, -1, 0.12)
        : name === 'right'
          ? new Vector3(1, 0, 0.12)
          : new Vector3(0.75, -1.1, 0.95);
  return { to: target.clone().add(dir.normalize().multiplyScalar(dist)), target, dist };
}

/** The camera and its orbit controls, moved as one. `draw` paints a frame now (a glide's); `render` asks for one. */
export class CameraRig {
  // The glide under way, if any (its next frame).
  private glide = 0;
  /** Nobody has moved the view yet (no drag, no View pick, no kept pose): the first view may be aimed again as the
   *  viewport takes its size, so it fits the screen it lands on. */
  untouched = true;

  private readonly camera: PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly draw: () => void;
  private readonly render: () => void;

  constructor(
    camera: PerspectiveCamera,
    controls: OrbitControls,
    draw: () => void,
    render: () => void,
  ) {
    this.camera = camera;
    this.controls = controls;
    this.draw = draw;
    this.render = render;
    // Taking hold of the view stops a glide where it is.
    controls.addEventListener('start', () => {
      this.untouched = false;
      this.stop();
    });
  }

  // A flyover's end, called once whether it ran its course or was stopped (ran: it ran its course).
  private flown: ((ran: boolean) => void) | null = null;

  stop(): void {
    cancelAnimationFrame(this.glide);
    this.glide = 0;
    const flown = this.flown;
    this.flown = null;
    flown?.(false);
  }

  /** Flies the camera along `path` (where it is at each moment, 0 to 1) for `ms`; `done` when it ends or stops. */
  fly(
    path: (t: number) => { position: Vector3; target: Vector3 },
    ms: number,
    done: (ran: boolean) => void,
  ): void {
    this.stop();
    this.untouched = false;
    this.flown = done;
    const start = performance.now();
    const step = () => {
      const t = Math.min(1, (performance.now() - start) / ms);
      const p = path(t);
      this.place(p.position, p.target, p.position.distanceTo(p.target));
      this.draw();
      if (t < 1) {
        this.glide = requestAnimationFrame(step);
        return;
      }
      this.glide = 0;
      const flown = this.flown;
      this.flown = null;
      flown?.(true);
    };
    this.glide = requestAnimationFrame(step);
  }

  /** To a place: gliding there round the target when asked from the View menu (or F), else at once. */
  go(to: Vector3, target: Vector3, dist: number, draw: boolean): void {
    this.stop();
    if (draw) this.untouched = false;
    if (draw && !reducedMotion()) return this.glideTo(to, target, dist);
    this.place(to, target, dist);
    if (draw) this.render();
  }

  private place(position: Vector3, target: Vector3, dist: number): void {
    this.camera.position.copy(position);
    this.controls.target.copy(target);
    this.frameDepth(dist);
  }

  private frameDepth(dist: number): void {
    this.camera.near = Math.max(0.5, dist / 500);
    this.camera.far = dist * 20;
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  /** Eases the camera to `to`, looking at `target`: the target slides, and the camera swings round it (its direction
   *  turned, its distance eased), so it arcs rather than cutting through the model. */
  private glideTo(to: Vector3, target: Vector3, dist: number): void {
    const fromTarget = this.controls.target.clone();
    const fromOffset = this.camera.position.clone().sub(fromTarget);
    const fromDist = fromOffset.length();
    const fromDir = fromOffset.normalize();
    const toDir = to.clone().sub(target).normalize();
    const start = performance.now();
    const step = () => {
      const t = Math.min(1, (performance.now() - start) / CAMERA_GLIDE_MS);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      const aim = fromTarget.clone().lerp(target, e);
      const along = fromDir.clone().lerp(toDir, e);
      // Straight opposite directions pass through nothing: lean the halfway point up so it still turns.
      if (along.lengthSq() < 1e-6) along.set(0, 0, 1);
      const d = fromDist + (dist - fromDist) * e;
      this.place(aim.clone().add(along.normalize().multiplyScalar(d)), aim, d);
      this.draw();
      this.glide = t < 1 ? requestAnimationFrame(step) : 0;
    };
    this.glide = requestAnimationFrame(step);
  }

  /** Toward what it looks at (factor under 1) or away (over 1): the zoom buttons'. */
  dolly(factor: number): void {
    this.untouched = false;
    const offset = this.camera.position.clone().sub(this.controls.target).multiplyScalar(factor);
    const dist = Math.min(Math.max(offset.length(), 5), 5000);
    this.camera.position.copy(this.controls.target.clone().add(offset.setLength(dist)));
    this.frameDepth(dist);
    this.render();
  }

  /** Where the camera is and what it looks at, to put back when this page's viewport is made again. */
  pose(): CameraPose {
    return { position: this.camera.position.toArray(), target: this.controls.target.toArray() };
  }

  setPose(pose: CameraPose): void {
    this.untouched = false;
    this.camera.position.fromArray(pose.position);
    this.controls.target.fromArray(pose.target);
    this.frameDepth(this.camera.position.distanceTo(this.controls.target));
    this.render();
  }
}

/** A point on a `w` x `h` canvas, or null behind the camera. */
export function toScreen(
  p: Vector3,
  camera: PerspectiveCamera,
  w: number,
  h: number,
): [number, number] | null {
  const v = p.clone().project(camera);
  return v.z > 1 ? null : [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
}

/** The screen box round a box's eight corners, or null when any is behind the camera. */
export function boundsOnScreen(
  b: Bounds,
  camera: PerspectiveCamera,
  w: number,
  h: number,
): ScreenBox | null {
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const x of [b.min.x, b.max.x])
    for (const y of [b.min.y, b.max.y])
      for (const z of [b.min.z, b.max.z]) {
        const s = toScreen(new Vector3(x, y, z), camera, w, h);
        if (!s) return null;
        box.left = Math.min(box.left, s[0]);
        box.right = Math.max(box.right, s[0]);
        box.top = Math.min(box.top, s[1]);
        box.bottom = Math.max(box.bottom, s[1]);
      }
  return box;
}

/** A point's place on screen and how long a world step from it draws there (the plate button's spot and size). */
export function spanOnScreen(
  p: Vector3,
  step: Vector3,
  camera: PerspectiveCamera,
  w: number,
  h: number,
): { x: number; y: number; size: number } | null {
  const a = toScreen(p, camera, w, h);
  const b = toScreen(p.clone().add(step), camera, w, h);
  return a && b ? { x: a[0], y: a[1], size: Math.hypot(b[0] - a[0], b[1] - a[1]) } : null;
}

/** A screen box grown to take in a square of half-side `r` round `p` (the handles round the pivot). */
export function growBox(box: ScreenBox, p: [number, number], r: number): ScreenBox {
  return {
    left: Math.min(box.left, p[0] - r),
    right: Math.max(box.right, p[0] + r),
    top: Math.min(box.top, p[1] - r),
    bottom: Math.max(box.bottom, p[1] + r),
  };
}
