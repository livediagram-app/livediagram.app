import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createShape, type Element } from '@livehuddle/document';
import { outdoorRuns } from '@/lib/real-3d/outdoor-motion';
import { OutdoorMotion } from './outdoor-motion-mesh';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';

const reduced = vi.hoisted(() => ({ on: false }));
vi.mock('@liveworkspace/workbench/lib/motion-preference', () => ({
  prefersReducedMotion: () => reduced.on,
}));

// Water and transport in Real 3D (docs/specs/009-elements/water-and-transport.md "Performance").
const el = (id: string, kind: string, x: number, y: number, w?: number, h?: number) => {
  const base = createShape(kind as never, x, y);
  return { ...base, id, width: w ?? base.width, height: h ?? base.height } as Element;
};

/** Ten of each piece, all inside the canvas box (0..2000, 0..2000). */
function tenOfEach(): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < 10; i++) {
    const y = i * 190;
    out.push(el(`river-${i}`, 'river', 0, y, 1600, 160));
    out.push(el(`line-${i}`, 'train-line', 0, y + 40, 1600, 96));
    out.push(el(`cross-${i}`, 'garden-path', 800, y, 64, 180));
    out.push(el(`road-${i}`, 'road', 0, y, 1600, 136));
    out.push(el(`stop-${i}`, 'bus-stop', 400 + i * 80, y + 140));
    out.push(el(`truck-${i}`, 'food-truck', 1700, y));
    out.push(el(`fountain-${i}`, 'fountain', 1850, y));
  }
  return out;
}

/** A projection that puts the canvas box (0..2000, 0..2000) inside the clip square, the floor flat. */
const view = new THREE.Matrix4()
  .makeScale(1 / 1000, 1 / 1000, 1)
  .premultiply(new THREE.Matrix4().makeTranslation(-1, -1, 0));

describe('OutdoorMotion', () => {
  afterEach(() => {
    reduced.on = false;
  });

  it('builds nothing for a board without these pieces', () => {
    const scene = new THREE.Scene();
    const movers = new OutdoorMotion(scene);
    expect(
      movers.update(outdoorRuns([el('r', 'road', 0, 0, 800, 136)]), 1_700_000_000, 0, view),
    ).toBe(0);
    expect(scene.children).toHaveLength(0);
  });

  it('draws each sort as one instanced mesh, and leaves only the still parts under reduced motion', () => {
    const scene = new THREE.Scene();
    const movers = new OutdoorMotion(scene);
    const runs = outdoorRuns(tenOfEach());
    let most = 0;
    for (let t = 0; t < 300; t += 1)
      most = Math.max(most, movers.update(runs, 1_700_000_000 + t, 0, view));
    expect(most).toBeGreaterThan(500);
    expect(scene.children.every((c) => c instanceof THREE.InstancedMesh)).toBe(true);
    expect(scene.children.length).toBeLessThanOrEqual(5);
    reduced.on = true;
    // The crossing posts and the trucks' hatches and boards stay; nothing else.
    const still = movers.update(runs, 1_700_000_000, 0, view);
    expect(still).toBe(10 * 2 * 4 + 10 * 2);
    movers.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('draws nothing for pieces out of view but the trucks’ state', () => {
    const movers = new OutdoorMotion(new THREE.Scene());
    const far = outdoorRuns(
      tenOfEach().map((e) => ({ ...e, y: (e as { y: number }).y + 50_000 }) as Element),
    );
    expect(movers.update(far, 1_700_000_000, 0, view)).toBe(0);
    movers.dispose();
  });

  it('moves ten of every piece a frame well within budget', () => {
    const movers = new OutdoorMotion(new THREE.Scene());
    const runs = outdoorRuns(tenOfEach());
    const frames = 1800;
    let drawn = 0;
    movers.update(runs, 1_700_000_000, 0, view);
    const perFrame =
      cpuMsOf(() => {
        for (let f = 0; f < frames; f++)
          drawn += movers.update(runs, 1_700_000_000 + f / 30, f * 33, view);
      }) / frames;
    // Measured about 0.03 ms a frame (2026-11-28) on an Apple laptop; 0.5 ms of CPU time a frame.
    expect(perFrame).toBeLessThan(cpuBudgetMs(0.5));
    console.info(
      `outdoor motion: ${(perFrame * 1000).toFixed(1)} us/frame for 10 of each, ${(drawn / frames).toFixed(0)} instances on average`,
    );
    movers.dispose();
  });
});
