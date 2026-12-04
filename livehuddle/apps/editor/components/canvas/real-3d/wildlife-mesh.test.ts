import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { Element } from '@livehuddle/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { wildlifePlaces } from '@/lib/real-3d/wildlife-places';
import { CAPS } from '@/lib/real-3d/wildlife-motion';
import { fishTanks, MAX_TANKS, TANK_LIFE } from '@/lib/real-3d/fish-tank-life';
import { Wildlife } from './wildlife-mesh';

const reduced = vi.hoisted(() => ({ on: false }));
vi.mock('@liveworkspace/workbench/lib/motion-preference', () => ({
  prefersReducedMotion: () => reduced.on,
}));

// Wildlife in Real 3D (docs/specs/008-canvas/wildlife.md "Performance").
const shape = (id: string, kind: string, x: number, y: number, w: number, h: number) =>
  ({ id, type: 'shape', shape: kind, x, y, width: w, height: h }) as unknown as Element;

/** A park with every cap full: a dozen trees, lawns, many paths and ponds. */
const park: Element[] = [
  shape('lawn', 'grass', 0, 0, 2000, 2000),
  ...Array.from({ length: 12 }, (_, i) =>
    shape(`t${i}`, 'tree', 100 + (i % 4) * 450, 100 + Math.floor(i / 4) * 600, 120, 160),
  ),
  ...Array.from({ length: 6 }, (_, i) =>
    shape(`p${i}`, 'garden-path', 100, 300 + i * 260, 900, 64),
  ),
  ...Array.from({ length: 4 }, (_, i) => shape(`pd${i}`, 'pond', 1100, 200 + i * 420, 300, 200)),
];

/** A projection that puts the canvas box (0..2000, 0..2000) inside the clip square. */
const view = new THREE.Matrix4()
  .makeScale(1 / 1000, 1 / 1000, 1 / 1000)
  .premultiply(new THREE.Matrix4().makeTranslation(-1, -1, 0));

const T0 = 1_764_000_000;

describe('Wildlife', () => {
  afterEach(() => {
    reduced.on = false;
  });

  it('draws each kind as one instanced mesh, within its caps', () => {
    const scene = new THREE.Scene();
    const wild = new Wildlife(scene);
    // Birds, pigeons, butterflies, ducks, and the tanks' fish, bubbles and plants.
    expect(scene.children.filter((c) => c instanceof THREE.InstancedMesh)).toHaveLength(7);
    wild.setPlaces(wildlifePlaces(park, 'park'));
    let most = 0;
    for (let t = 0; t < 120; t += 0.5) most = Math.max(most, wild.update(T0 + t, view, []));
    expect(most).toBeGreaterThan(CAPS.birds);
    const meshes = scene.children.filter(
      (c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh,
    );
    const caps = meshes.map((m) => m.instanceMatrix.count);
    expect(caps.sort((a, b) => a - b)).toEqual(
      [
        CAPS.birds + CAPS.flock,
        CAPS.pigeons,
        CAPS.butterflies,
        CAPS.ducks,
        MAX_TANKS * TANK_LIFE.fish,
        MAX_TANKS * TANK_LIFE.bubbles,
        MAX_TANKS * TANK_LIFE.plants,
      ].sort((a, b) => a - b),
    );
    wild.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('draws nothing with the setting off, under reduced motion, before its places or out of view', () => {
    const wild = new Wildlife(new THREE.Scene());
    expect(wild.update(T0, view, [])).toBe(0);
    wild.setPlaces(wildlifePlaces(park, 'park'));
    expect(wild.update(T0, view, [], false)).toBe(0);
    reduced.on = true;
    expect(wild.update(T0, view, [])).toBe(0);
    reduced.on = false;
    const far = new THREE.Matrix4().makeTranslation(50, 50, 0).multiply(view);
    expect(wild.update(T0, far, [])).toBe(0);
    expect(wild.update(T0, view, [])).toBeGreaterThan(0);
    wild.dispose();
  });

  it('keeps a Fish Tank’s fish with the setting off, still under reduced motion', () => {
    const tanks = fishTanks([shape('ft', 'fish-tank', 500, 500, 112, 104)]);
    const wild = new Wildlife(new THREE.Scene());
    wild.setPlaces(wildlifePlaces([], 'office'));
    wild.setTanks(tanks);
    const life = TANK_LIFE.fish + TANK_LIFE.bubbles + TANK_LIFE.plants;
    expect(wild.update(T0, view, [], false)).toBe(life);
    reduced.on = true;
    // Fish and plants, no bubbles, the same pose a moment later.
    expect(wild.update(T0, view, [], true)).toBe(TANK_LIFE.fish + TANK_LIFE.plants);
    wild.dispose();
  });

  it('poses every creature with every cap full well within a frame’s budget', () => {
    const wild = new Wildlife(new THREE.Scene());
    wild.setPlaces(wildlifePlaces(park, 'park'));
    // And twelve Fish Tanks (every tank cap full).
    wild.setTanks(
      fishTanks(
        Array.from({ length: MAX_TANKS }, (_, i) =>
          shape(`ft${i}`, 'fish-tank', 100 + i * 120, 1900, 112, 104),
        ),
      ),
    );
    // Eight walkers about the park, scattering pigeons as they go.
    const feet = Array.from({ length: 8 }, () => ({ x: 0, y: 0 }));
    const frames = 1800;
    let drawn = 0;
    const perFrame =
      cpuMsOf(() => {
        for (let f = 0; f < frames; f++) {
          for (let i = 0; i < feet.length; i++) {
            feet[i]!.x = 100 + ((f * 3 + i * 211) % 1000);
            feet[i]!.y = 300 + i * 200;
          }
          drawn += wild.update(T0 + f / 30, view, feet);
        }
      }) / frames;
    // Measured 0.1 ms a frame (2026-11-28, Apple laptop): 17 creatures on average and 12 tanks of fish, bubbles and
    // plants (0.03 ms without the tanks); 0.3 ms of CPU time a frame.
    expect(perFrame).toBeLessThan(cpuBudgetMs(0.3));
    expect(drawn / frames).toBeGreaterThan(8);
    console.info(
      `wildlife: ${(perFrame * 1000).toFixed(1)} us/frame, ${(drawn / frames).toFixed(1)} creatures on average`,
    );
    wild.dispose();
  });
});
