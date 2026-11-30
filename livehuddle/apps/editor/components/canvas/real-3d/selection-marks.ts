// Editing in 3D (docs/specs/008-canvas/3d-view.md "Editing in 3D"): the selected pieces marked in the scene, so you
// see what you picked from any side: the edges of each piece's model box in the selection colour, drawn over the
// scene so a piece hidden behind another still shows its outline.

import * as THREE from 'three';
import type { PieceBounds } from '@/lib/real-3d/piece-pick';

const SELECTED = 0x3b82f6;

/**
 * A selected floor plan piece with walls (a Room, a Corridor): its box on the floor, turned about its middle. Its
 * walls stand over the edges, where its resize grips lie, so they are drawn over the scene (QA 2026-11-28: in 3D a
 * selected room showed no outline and its grips sat unseen under its walls).
 */
export type Footprint = { x: number; y: number; width: number; height: number; rotation: number };

/** How big a grip mark is on the screen, in px, and the white middle inside it. */
const GRIP_PX = 12;
const GRIP_FILL_PX = 7;

/** Each footprint's four corners and its four edge middles (n, e, s, w: where its edge grips are), on the floor. */
export function footprintMarks(f: Footprint): {
  corners: [number, number][];
  grips: [number, number][];
} {
  const cx = f.x + f.width / 2;
  const cy = f.y + f.height / 2;
  const r = (f.rotation * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  const at = (dx: number, dy: number): [number, number] => [
    cx + c * dx - s * dy,
    cy + s * dx + c * dy,
  ];
  const w = f.width / 2;
  const h = f.height / 2;
  return {
    corners: [at(-w, -h), at(w, -h), at(w, h), at(-w, h)],
    grips: [at(0, -h), at(w, 0), at(0, h), at(-w, 0)],
  };
}

export class SelectionMarks {
  readonly group = new THREE.Group();
  private readonly material = new THREE.LineBasicMaterial({
    color: SELECTED,
    transparent: true,
    opacity: 0.95,
    depthTest: false,
  });
  private readonly gripRing = new THREE.PointsMaterial({
    color: SELECTED,
    size: GRIP_PX,
    sizeAttenuation: false,
    depthTest: false,
    transparent: true,
  });
  private readonly gripFill = new THREE.PointsMaterial({
    color: 0xffffff,
    size: GRIP_FILL_PX,
    sizeAttenuation: false,
    depthTest: false,
    transparent: true,
  });
  private geometry: THREE.BufferGeometry | null = null;
  private gripGeometry: THREE.BufferGeometry | null = null;
  private key = '';

  constructor() {
    this.group.renderOrder = 10;
  }

  /** Marks these pieces and footprints (only rebuilt when the set or their boxes change). */
  set(bounds: readonly PieceBounds[], footprints: readonly Footprint[] = []): void {
    const key =
      bounds
        .map(
          (b) =>
            `${b.id}:${b.f.cx},${b.f.cy},${b.f.yaw},${b.x0},${b.x1},${b.y0},${b.y1},${b.z0 ?? 0},${b.z1}`,
        )
        .join('|') +
      '#' +
      footprints.map((f) => `${f.x},${f.y},${f.width},${f.height},${f.rotation}`).join('|');
    if (key === this.key) return;
    this.key = key;
    this.group.clear();
    this.geometry?.dispose();
    this.geometry = null;
    this.gripGeometry?.dispose();
    this.gripGeometry = null;
    if (bounds.length === 0 && footprints.length === 0) return;
    const pts: number[] = [];
    const grips: number[] = [];
    const FLOOR = 1;
    for (const f of footprints) {
      const { corners, grips: mids } = footprintMarks(f);
      for (let i = 0; i < 4; i++) {
        const [ax, ay] = corners[i]!;
        const [bx, by] = corners[(i + 1) % 4]!;
        pts.push(ax, ay, FLOOR, bx, by, FLOOR);
      }
      for (const [gx, gy] of mids) grips.push(gx, gy, FLOOR);
    }
    const pad = 3;
    for (const b of bounds) {
      const c = Math.cos(b.f.yaw);
      const s = Math.sin(b.f.yaw);
      const at = (x: number, y: number, z: number): [number, number, number] => [
        b.f.cx + c * x - s * y,
        b.f.cy + s * x + c * y,
        z,
      ];
      const x0 = b.x0 - pad;
      const x1 = b.x1 + pad;
      const y0 = b.y0 - pad;
      const y1 = b.y1 + pad;
      // From the floor, or from a window's sill.
      const z0 = Math.max(0.5, (b.z0 ?? 0) - pad);
      const z1 = Math.max(b.z1, 2) + pad;
      const corners = [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ] as const;
      for (let i = 0; i < 4; i++) {
        const [ax, ay] = corners[i]!;
        const [bx, by] = corners[(i + 1) % 4]!;
        pts.push(...at(ax, ay, z0), ...at(bx, by, z0));
        pts.push(...at(ax, ay, z1), ...at(bx, by, z1));
        pts.push(...at(ax, ay, z0), ...at(ax, ay, z1));
      }
    }
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(this.geometry, this.material);
    lines.renderOrder = 10;
    lines.frustumCulled = false;
    this.group.add(lines);
    if (grips.length > 0) {
      this.gripGeometry = new THREE.BufferGeometry();
      this.gripGeometry.setAttribute('position', new THREE.Float32BufferAttribute(grips, 3));
      for (const [material, order] of [
        [this.gripRing, 11],
        [this.gripFill, 12],
      ] as const) {
        const points = new THREE.Points(this.gripGeometry, material);
        points.renderOrder = order;
        points.frustumCulled = false;
        this.group.add(points);
      }
    }
  }

  dispose(): void {
    this.geometry?.dispose();
    this.gripGeometry?.dispose();
    this.material.dispose();
    this.gripRing.dispose();
    this.gripFill.dispose();
  }
}
