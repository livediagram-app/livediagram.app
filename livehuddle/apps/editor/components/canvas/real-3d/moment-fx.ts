'use client';

// Real 3D's piece moments (docs/specs/009-elements/piece-moments.md, 3d-engine.md "Moments" and its table): the
// small surprise a piece plays when you walk up to it, played in the scene, each kind its own (moment-acts-*.ts): a
// tree rocks and drops leaves, the Pool Table breaks, a dart thunks into the Dartboard, a book tips off a shelf. A
// piece that moves is lifted out of the pieces' one geometry while it plays and moved as one; one whose parts play
// (the Pool Table's balls) is held still with those parts left out of its lifted copy. Each moment builds what it
// needs when it starts and frees it when it ends; nothing runs while none plays, and under reduced motion none starts.

import * as THREE from 'three';
import { mountedFace, mountsOnWall, type Element } from '@livehuddle/document';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import { MOMENT_MS, type MomentKind } from '@/lib/piece-moments';
import { canvasToFrame, pieceFrame, type PieceBox } from '@/lib/real-3d/piece-frame';
import { hungFrame, piecesMesh } from '@/lib/real-3d/scene-pieces';
import { kindHeight } from '@/lib/real-3d/models/kit';
import { NATURE_ACTS } from './moment-acts-nature';
import { OFFICE_ACTS } from './moment-acts-office';
import { PLAY_ACTS } from './moment-acts-play';
import { VENUE_ACTS } from './moment-acts-venue';
import { INTERACTIVE_ACTS } from './moment-acts-interactive';
import { GATHERING_ACTS } from './moment-acts-gathering';
import {
  framePoint,
  frameScratch,
  type BitAt,
  type MomentAct,
  type MomentCtx,
  type Move,
} from './moment-fx-kit';

type Particle = {
  obj: THREE.Object3D;
  mat: THREE.Material & { opacity: number };
  at: BitAt;
};

type Playing = {
  id: string;
  t0: number;
  ms: number;
  /** The lifted piece about its base, and how it moves (null: held still). */
  pivot: THREE.Group | null;
  move: Move | null;
  particles: Particle[];
  restore: () => void;
  /** Hides the piece in the pieces' geometry again (a rebuilt geometry shows it), returning what puts it back. */
  lift: (() => () => void) | null;
  /** The pieces' geometry it is lifted out of (its lift function names it). */
  liftedIn: unknown;
  dispose: () => void;
};

/** Every kind's own moment (3d-engine.md "Moments", its table). */
export const MOMENT_ACTS: Record<MomentKind, MomentAct> = {
  ...NATURE_ACTS,
  ...OFFICE_ACTS,
  ...PLAY_ACTS,
  ...VENUE_ACTS,
  ...INTERACTIVE_ACTS,
  ...GATHERING_ACTS,
};

/** Leaves out of a geometry's triangles those `drop` names, by their middle and their longest side. */
export function keepTriangles(
  b: { positions: number[]; colours: number[]; normals: number[] },
  drop: (x: number, y: number, z: number, side: number) => boolean,
): { positions: number[]; colours: number[]; normals: number[] } {
  const out = { positions: [] as number[], colours: [] as number[], normals: [] as number[] };
  const p = b.positions;
  for (let i = 0; i + 8 < p.length; i += 9) {
    const x = (p[i]! + p[i + 3]! + p[i + 6]!) / 3;
    const y = (p[i + 1]! + p[i + 4]! + p[i + 7]!) / 3;
    const z = (p[i + 2]! + p[i + 5]! + p[i + 8]!) / 3;
    const e = (a: number, c: number) =>
      Math.hypot(p[a]! - p[c]!, p[a + 1]! - p[c + 1]!, p[a + 2]! - p[c + 2]!);
    if (drop(x, y, z, Math.max(e(i, i + 3), e(i + 3, i + 6), e(i + 6, i)))) continue;
    for (let k = i; k < i + 9; k++) {
      out.positions.push(p[k]!);
      out.colours.push(b.colours[k]!);
      out.normals.push(b.normals[k]!);
    }
  }
  return out;
}

export class MomentFx {
  private readonly playing = new Map<string, Playing>();
  private readonly scene: THREE.Scene;
  private readonly material: THREE.Material;
  constructor(scene: THREE.Scene, material: THREE.Material) {
    this.scene = scene;
    this.material = material;
  }

  /**
   * Starts a piece's moment: `el` the piece, `side` your side along it (-1, 1), `feet` where you stand, `lift` hides
   * the piece in the pieces' geometry and returns what puts it back, `board` the board a wall piece hangs on.
   */
  start(
    el: Element,
    kind: MomentKind,
    side: number,
    feet: { x: number; y: number } | null,
    lift: () => () => void,
    now: number,
    board: readonly Element[] = [el],
    // The pieces' geometry `lift` lifts it out of (its lift function), so a rebuild mid moment lifts it again.
    geometry: unknown = null,
  ): void {
    if (el.type !== 'shape') return;
    this.stop(el.id);
    // Reduced motion plays nothing (piece-moments.md "Reduced motion"); the trigger already holds it back.
    if (prefersReducedMotion()) return;
    const box = el as unknown as PieceBox;
    const face = mountsOnWall(kind, el.variant) ? mountedFace(el, board) : null;
    const f = face ? hungFrame(pieceFrame(box), box, face) : pieceFrame(box);
    const cx = f.cx;
    const cy = f.cy;
    // Away from you, across the canvas: from your feet to the piece's middle.
    const ax = feet ? cx - feet.x : side * -1;
    const ay = feet ? cy - feet.y : 0;
    const al = Math.hypot(ax, ay) || 1;
    const nearX = feet ? canvasToFrame(f, feet).x : side;
    const particles: Particle[] = [];
    const c: MomentCtx = {
      el,
      kind,
      box,
      f,
      cx,
      cy,
      H: kindHeight(kind),
      away: { x: ax / al, y: ay / al },
      feet,
      near: nearX < 0 ? -1 : 1,
      p: framePoint(f),
      q: frameScratch(f),
      add: (obj, mat, at, name) => {
        obj.frustumCulled = false;
        obj.traverse((o) => {
          o.frustumCulled = false;
        });
        if (name) obj.name = name;
        this.scene.add(obj);
        particles.push({ obj, mat, at });
      },
    };
    const act = MOMENT_ACTS[kind];
    const motion = act.motion(c);
    act.bits?.(c);
    // Lift the piece out to move it as one (or hold it still), about its base's middle.
    let pivot: THREE.Group | null = null;
    let restore = () => {};
    const geos: THREE.BufferGeometry[] = [];
    if (motion) {
      const whole = piecesMesh([el], board);
      const b = act.hide ? keepTriangles(whole, act.hide(c)) : whole;
      if (b.positions.length) {
        pivot = new THREE.Group();
        pivot.name = 'lifted';
        pivot.position.set(cx, cy, 0);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(b.colours, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(b.normals, 3));
        g.translate(-cx, -cy, 0);
        geos.push(g);
        const mesh = new THREE.Mesh(g, this.material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        pivot.add(mesh);
        this.scene.add(pivot);
        restore = lift();
      }
    }
    this.playing.set(el.id, {
      id: el.id,
      t0: now,
      ms: MOMENT_MS[kind] ?? 1600,
      pivot,
      move: motion === 'still' ? null : motion,
      particles,
      restore,
      lift: pivot ? lift : null,
      liftedIn: geometry,
      dispose: () => {
        for (const p of particles) {
          this.scene.remove(p.obj);
          p.obj.traverse((o) => {
            const m = (o as THREE.Mesh).material as THREE.Material | undefined;
            if (m && m !== p.mat) m.dispose();
          });
          p.mat.dispose();
        }
        if (pivot) this.scene.remove(pivot);
        geos.forEach((g) => g.dispose());
      },
    });
  }

  /**
   * Moves every playing moment on to `now`, ending those done. `geometry` names the pieces' geometry now (its lift):
   * when the board rebuilt it mid moment (a Balloons burst or a watering is stored on the piece, so the board
   * changes as it plays), each lifted piece is lifted out of the new one too, so it never shows twice.
   */
  update(now: number, geometry: unknown = null): void {
    for (const p of this.playing.values()) {
      if (p.lift && geometry && p.liftedIn !== geometry) {
        p.liftedIn = geometry;
        p.restore = p.lift();
      }
      const t = (now - p.t0) / p.ms;
      if (t >= 1) {
        this.stop(p.id);
        continue;
      }
      if (p.pivot && p.move) p.move(t, p.pivot);
      for (const q of p.particles) {
        const o = q.at(t, q.obj);
        q.mat.opacity = o;
        q.obj.visible = o > 0.01;
      }
    }
  }

  get active(): boolean {
    return this.playing.size > 0;
  }

  stop(id: string): void {
    const p = this.playing.get(id);
    if (!p) return;
    this.playing.delete(id);
    p.restore();
    p.dispose();
  }

  dispose(): void {
    for (const id of [...this.playing.keys()]) this.stop(id);
  }
}
