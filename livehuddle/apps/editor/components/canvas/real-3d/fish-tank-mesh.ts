'use client';

// The life in every Fish Tank in Real 3D (docs/specs/009-elements/fish-tank.md "Performance"): every tank's fish one
// instanced mesh, their bubbles a second and their plants a third (creature-mesh.ts), posed each frame from the
// tanks and the clock (fish-tank-life.ts). Under reduced motion the fish hang still, no bubble rises and the plants
// stand upright; the Wildlife setting leaves them be, as they are the piece's own.

import type * as THREE from 'three';
import { bubble, fish, waterPlant } from '@/lib/real-3d/models/wildlife';
import {
  FISH_TONES,
  MAX_TANKS,
  TANK_LIFE,
  tankBubbles,
  tankFish,
  tankPlants,
  type Tank,
} from '@/lib/real-3d/fish-tank-life';
import { POSE_STRIDE } from '@/lib/real-3d/wildlife-motion';
import { CreatureKind } from './creature-mesh';

export class FishTankLife {
  private readonly fish: CreatureKind;
  private readonly bubbles: CreatureKind;
  private readonly plants: CreatureKind;
  private readonly poses = new Float32Array(MAX_TANKS * TANK_LIFE.bubbles * POSE_STRIDE);
  private tanks: readonly Tank[] = [];
  /** Which tanks are in view this frame, by index. */
  private readonly inView = new Int32Array(MAX_TANKS);

  constructor(scene: THREE.Scene) {
    this.fish = new CreatureKind(
      scene,
      fish(),
      MAX_TANKS * TANK_LIFE.fish,
      'swing',
      FISH_TONES,
      false,
    );
    this.bubbles = new CreatureKind(
      scene,
      bubble(),
      MAX_TANKS * TANK_LIFE.bubbles,
      'swing',
      undefined,
      false,
    );
    this.plants = new CreatureKind(
      scene,
      waterPlant(),
      MAX_TANKS * TANK_LIFE.plants,
      'swing',
      undefined,
      false,
    );
  }

  setTanks(tanks: readonly Tank[]): void {
    this.tanks = tanks;
  }

  /** Poses every tank's life in view at `seconds`; `still` under reduced motion. Returns how many it drew. */
  update(
    seconds: number,
    seen: (x: number, y: number, z: number) => boolean,
    still: boolean,
  ): number {
    const P = this.poses;
    // The tanks in view (their middles, at the water's height), at most MAX_TANKS.
    let shown = 0;
    for (let i = 0; i < this.tanks.length && shown < MAX_TANKS; i++) {
      const t = this.tanks[i]!;
      if (seen(t.frame.cx, t.frame.cy, (t.water.z0 + t.water.z1) / 2)) this.inView[shown++] = i;
    }
    let n = 0;
    for (let k = 0; k < shown; k++)
      n += tankFish(this.tanks[this.inView[k]!]!, seconds, P, n, still);
    let drawn = this.fish.draw(P, 0, n, 1, always);
    n = 0;
    for (let k = 0; k < shown; k++)
      n += tankBubbles(this.tanks[this.inView[k]!]!, seconds, P, n, still);
    drawn += this.bubbles.draw(P, 0, n, 1, always);
    n = 0;
    for (let k = 0; k < shown; k++)
      n += tankPlants(this.tanks[this.inView[k]!]!, seconds, P, n, still);
    drawn += this.plants.draw(P, 0, n, 1, always);
    return drawn;
  }

  /** Draws none (no tank on the tab). */
  clear(): void {
    this.fish.show(0);
    this.bubbles.show(0);
    this.plants.show(0);
  }

  dispose(): void {
    this.fish.dispose();
    this.bubbles.dispose();
    this.plants.dispose();
  }
}

const always = () => true;
