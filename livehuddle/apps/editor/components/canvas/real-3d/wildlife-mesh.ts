'use client';

// A Space's wildlife in Real 3D (docs/specs/008-canvas/wildlife.md): the birds (the flock's too), pigeons,
// butterflies and ducks, each kind one instanced mesh (creature-mesh.ts), posed each frame from the tab's places and
// the clock (wildlife-motion.ts). Built the first time a tab has anywhere wildlife lives, then kept; moves in the
// scene's own frame loop and never wakes it; draws nothing under reduced motion or with the Wildlife setting off.
// The Fish Tanks' life (fish-tank-mesh.ts) rides along: it keeps to the tanks whatever the setting, still under
// reduced motion.

import * as THREE from 'three';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import { butterfly, duck, pigeon, songbird } from '@/lib/real-3d/models/wildlife';
import {
  BUTTERFLY_TONES,
  birdsAt,
  butterfliesAt,
  CAPS,
  DUCK_TONES,
  duckCounts,
  ducksAt,
  flockAt,
  PigeonScatter,
  pigeonHomes,
  POSE_STRIDE,
  type PigeonHome,
} from '@/lib/real-3d/wildlife-motion';
import { hasWildlife, type WildlifePlaces } from '@/lib/real-3d/wildlife-places';
import { CreatureKind } from './creature-mesh';
import { FishTankLife } from './fish-tank-mesh';
import type { Tank } from '@/lib/real-3d/fish-tank-life';

/** How far past the view's edge a creature still counts as in view (clip units). */
const VIEW_MARGIN = 1.15;
/** The most of all creatures at once: every cap full. */
const MOST = CAPS.birds + CAPS.flock + CAPS.pigeons + CAPS.butterflies + CAPS.ducks;

export class Wildlife {
  private readonly birds: CreatureKind;
  private readonly pigeons: CreatureKind;
  private readonly butterflies: CreatureKind;
  private readonly ducks: CreatureKind;
  private readonly kinds: readonly CreatureKind[];
  private readonly tankLife: FishTankLife;
  private readonly poses = new Float32Array(MOST * POSE_STRIDE);
  private readonly scatter = new PigeonScatter();
  private readonly birdFeet: number;
  private readonly pigeonFeet: number;
  private readonly at = new THREE.Vector4();
  private places: WildlifePlaces | null = null;
  private homes: PigeonHome[] = [];
  private ducksPer: number[] = [];
  private projection: THREE.Matrix4 | null = null;
  private readonly seen = (x: number, y: number, z: number): boolean => {
    const p = this.projection;
    if (!p) return true;
    const v = this.at.set(x, y, z, 1).applyMatrix4(p);
    if (v.w <= 0) return false;
    return Math.abs(v.x / v.w) < VIEW_MARGIN && Math.abs(v.y / v.w) < VIEW_MARGIN;
  };

  constructor(scene: THREE.Scene) {
    const bird = songbird();
    const dove = pigeon();
    this.birdFeet = bird.feet;
    this.pigeonFeet = dove.feet;
    this.birds = new CreatureKind(scene, bird, CAPS.birds + CAPS.flock, 'wings');
    this.pigeons = new CreatureKind(scene, dove, CAPS.pigeons, 'wings');
    this.butterflies = new CreatureKind(
      scene,
      butterfly(),
      CAPS.butterflies,
      'wings',
      BUTTERFLY_TONES,
    );
    this.ducks = new CreatureKind(scene, duck(), CAPS.ducks, 'wings', DUCK_TONES);
    this.kinds = [this.birds, this.pigeons, this.butterflies, this.ducks];
    this.tankLife = new FishTankLife(scene);
  }

  /** The tab's Fish Tanks changed. */
  setTanks(tanks: readonly Tank[]): void {
    this.tankLife.setTanks(tanks);
  }

  /** The tab's places changed: its pigeons' homes and ponds' ducks are found again, every pigeon back on the ground. */
  setPlaces(places: WildlifePlaces): void {
    this.places = places;
    this.homes = pigeonHomes(places);
    this.ducksPer = duckCounts(places);
    this.scatter.reset(this.homes.length);
  }

  /**
   * Poses every creature at `seconds` (since the epoch) for the view `projection`, the characters' feet scattering the
   * pigeons; `on` false (the Wildlife setting off) draws none but the tanks' fish. Returns how many it drew.
   */
  update(
    seconds: number,
    projection: THREE.Matrix4,
    feet: readonly { x: number; y: number }[],
    on = true,
  ): number {
    const places = this.places;
    const still = prefersReducedMotion();
    this.projection = projection;
    let drawn = this.tankLife.update(seconds, this.seen, still);
    if (!on || !places || !hasWildlife(places) || still) {
      for (const k of this.kinds) k.show(0);
      return drawn;
    }
    const P = this.poses;
    let n = birdsAt(places, seconds, P, 0, this.birdFeet);
    n += flockAt(places, seconds, P, n);
    drawn += this.birds.draw(P, 0, n, 1, this.seen);
    const pigeons = this.scatter.update(places, this.homes, seconds, feet, P, 0, this.pigeonFeet);
    drawn += this.pigeons.draw(P, 0, pigeons, 1, this.seen);
    const flies = butterfliesAt(places, seconds, P, 0);
    drawn += this.butterflies.draw(P, 0, flies, 1, this.seen);
    const ducks = ducksAt(places, this.ducksPer, seconds, P, 0);
    drawn += this.ducks.draw(P, 0, ducks, 1, this.seen);
    return drawn;
  }

  dispose(): void {
    for (const k of this.kinds) k.dispose();
    this.tankLife.dispose();
  }
}
