'use client';

// Water and transport in Real 3D (docs/specs/009-elements/water-and-transport.md "Performance"): every glint, leaf,
// droplet, ripple, carriage, bus and lamp on the tab, each sort one instanced mesh (fade-instances.ts), built the first
// time the board needs it. Each frame writes what the pieces in view show at the time (outdoor-motion.ts) straight
// into the instance buffers. It never wakes the frame loop; reduced motion leaves the water still and sends no train
// or bus, while a Food Truck still shows whether it is open.

import * as THREE from 'three';
import { foodTruckOpen } from '@livehuddle/document';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import {
  busMotion,
  fountainMotion,
  lineMotion,
  riverMotion,
  truckMotion,
  type MotionSink,
  type OutdoorRuns,
} from '@/lib/real-3d/outdoor-motion';
import {
  type MoverGeometry,
  busGeometry,
  carriageGeometry,
  leafGeometry,
  ringGeometry,
  unitBoxGeometry,
} from '@/lib/real-3d/models/transport-movers';
import { FadeInstances } from './fade-instances';

/** The most of each sort drawn at once (ten of every piece in view fit); past it the rest are left out. */
export const OUTDOOR_CAPACITY = {
  boxes: 1536,
  leaves: 64,
  rings: 160,
  carriages: 64,
  buses: 24,
} as const;
/** How far past the view's edge a piece still counts as in view (clip units). */
const VIEW_MARGIN = 1.1;
/** How often the Food Trucks' local clock is read (ms). */
const CLOCK_EVERY_MS = 15_000;

type Box = { x: number; y: number; width: number; height: number };

export class OutdoorMotion implements MotionSink {
  private readonly scene: THREE.Scene;
  private boxes: FadeInstances | null = null;
  private leaves: FadeInstances | null = null;
  private rings: FadeInstances | null = null;
  private carriages: FadeInstances | null = null;
  private buses: FadeInstances | null = null;
  /** Every mesh built so far, in the order built. */
  private readonly all: FadeInstances[] = [];
  private readonly corner = new THREE.Vector3();
  private open = false;
  private clockAt = -Infinity;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  /** A sort's mesh, built the first time something of the sort is drawn (and begun for this frame). */
  private make(shape: MoverGeometry, capacity: number, shadows: boolean): FadeInstances {
    const mesh = new FadeInstances(this.scene, shape, capacity, shadows);
    this.all.push(mesh);
    return mesh;
  }

  private inView(b: Box, projection: THREE.Matrix4): boolean {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < 4; i++) {
      this.corner
        .set(i & 1 ? b.x + b.width : b.x, i & 2 ? b.y + b.height : b.y, 0)
        .applyMatrix4(projection);
      x0 = Math.min(x0, this.corner.x);
      x1 = Math.max(x1, this.corner.x);
      y0 = Math.min(y0, this.corner.y);
      y1 = Math.max(y1, this.corner.y);
    }
    return x1 > -VIEW_MARGIN && x0 < VIEW_MARGIN && y1 > -VIEW_MARGIN && y0 < VIEW_MARGIN;
  }

  box(
    x: number,
    y: number,
    z: number,
    ax: number,
    ay: number,
    sx: number,
    sy: number,
    sz: number,
    colour: number,
    fade: number,
  ): void {
    (this.boxes ??= this.make(unitBoxGeometry(), OUTDOOR_CAPACITY.boxes, false)).put(
      x,
      y,
      z,
      ax,
      ay,
      sx,
      sy,
      sz,
      colour,
      fade,
    );
  }

  leaf(
    x: number,
    y: number,
    z: number,
    ax: number,
    ay: number,
    colour: number,
    fade: number,
  ): void {
    (this.leaves ??= this.make(leafGeometry(), OUTDOOR_CAPACITY.leaves, false)).put(
      x,
      y,
      z,
      ax,
      ay,
      1,
      1,
      1,
      colour,
      fade,
    );
  }

  ring(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    colour: number,
    fade: number,
  ): void {
    (this.rings ??= this.make(ringGeometry(), OUTDOOR_CAPACITY.rings, false)).put(
      x,
      y,
      z,
      0,
      1,
      rx,
      ry,
      1,
      colour,
      fade,
    );
  }

  carriage(x: number, y: number, ax: number, ay: number, colour: number, fade: number): void {
    (this.carriages ??= this.make(carriageGeometry(), OUTDOOR_CAPACITY.carriages, true)).put(
      x,
      y,
      0,
      ax,
      ay,
      1,
      1,
      1,
      colour,
      fade,
    );
  }

  bus(x: number, y: number, ax: number, ay: number, fade: number): void {
    (this.buses ??= this.make(busGeometry(), OUTDOOR_CAPACITY.buses, true)).put(
      x,
      y,
      0,
      ax,
      ay,
      1,
      1,
      1,
      0xffffff,
      fade,
    );
  }

  /**
   * Draws what the runs in view show at `seconds` (since the epoch), the trucks by the viewer's clock at `nowMs`.
   * Returns how many things it drew.
   */
  update(runs: OutdoorRuns, seconds: number, nowMs: number, projection: THREE.Matrix4): number {
    const moving = !prefersReducedMotion();
    for (const mesh of this.all) mesh.begin();
    if (moving) {
      for (const r of runs.rivers)
        if (this.inView(r.bounds, projection)) riverMotion(r, seconds, this);
      for (const st of runs.stops)
        if (this.inView(st.bounds, projection)) busMotion(st, seconds, this);
      for (const fo of runs.fountains)
        if (this.inView(fo.bounds, projection)) fountainMotion(fo, seconds, this);
    }
    for (const l of runs.lines)
      if (this.inView(l.bounds, projection)) lineMotion(l, seconds, moving, this);
    if (runs.trucks.length > 0) {
      if (nowMs - this.clockAt >= CLOCK_EVERY_MS) {
        this.clockAt = nowMs;
        this.open = foodTruckOpen(new Date(nowMs));
      }
      for (const tr of runs.trucks)
        if (this.inView(tr.bounds, projection)) truckMotion(tr, this.open, this);
    }
    let n = 0;
    for (const mesh of this.all) n += mesh.end();
    return n;
  }

  dispose(): void {
    for (const mesh of this.all) mesh.dispose();
  }
}
