import { describe, expect, it } from 'vitest';
import type { Element } from '@livehuddle/document';
import { hasWildlife, wildlifeKey, wildlifePlaces, wildSeed } from './wildlife-places';
import {
  birdCount,
  birdsAt,
  butterfliesAt,
  CAPS,
  duckCounts,
  ducksAt,
  FLEE_S,
  flockAt,
  FLOCK_Z,
  PigeonScatter,
  pigeonGround,
  pigeonHomes,
  POSE_STRIDE,
  SCATTER_REACH,
} from './wildlife-motion';
import { bubble, butterfly, duck, fish, pigeon, songbird, waterPlant } from './models/wildlife';

// Wildlife (docs/specs/008-canvas/wildlife.md): where it lives and what it does, pure.
const shape = (id: string, kind: string, x: number, y: number, w: number, h: number) =>
  ({ id, type: 'shape', shape: kind, x, y, width: w, height: h }) as unknown as Element;

const T0 = 1_764_000_000;

/** A garden: four trees, a fence, a fountain, a lawn, a path, a plaza and a pond, and a room with a tree in it. */
const garden: Element[] = [
  shape('room', 'room', 2000, 0, 600, 400),
  shape('tree-in', 'tree', 2200, 100, 120, 160),
  shape('lawn', 'grass', 0, 0, 1600, 1200),
  ...[0, 1, 2, 3].map((i) => shape(`tree-${i}`, 'tree', 100 + i * 360, 80, 120, 160)),
  shape('fence', 'fence', 100, 600, 480, 24),
  shape('fountain', 'fountain', 700, 500, 136, 120),
  shape('path', 'garden-path', 200, 900, 600, 64),
  shape('plaza', 'garden-path', 1000, 800, 200, 180),
  shape('pond', 'pond', 1200, 300, 240, 152),
  shape('bush', 'outdoor-plant', 900, 1000, 72, 80),
];

describe('wildlifePlaces', () => {
  const places = wildlifePlaces(garden, 'tab-1');

  it('finds perches out of doors only, at each kind’s own height', () => {
    // Four trees, two spots on the long fence, the fountain's rim and the bush; never the tree in the room.
    expect(places.perches).toHaveLength(8);
    expect(places.perches.every((p) => p.x < 2000)).toBe(true);
    const tree = places.perches[0]!;
    const fountain = places.perches.find((p) => p.y > 500 && p.y < 650 && p.x > 700)!;
    expect(tree.z).toBeGreaterThan(150);
    expect(fountain.z).toBeGreaterThan(10);
    expect(fountain.z).toBeLessThan(40);
  });

  it('finds the paths, the lawn’s blooms and the pond’s water', () => {
    expect(places.paths).toHaveLength(2);
    expect(places.blooms.length).toBeGreaterThan(4);
    expect(places.ponds).toHaveLength(1);
    expect(places.ponds[0]!.z).toBeLessThan(0);
    expect(places.extent).not.toBeNull();
    expect(places.seed).toBe(wildSeed('tab-1'));
    expect(hasWildlife(places)).toBe(true);
  });

  it('has no butterflies without a lawn, unless the floor is grass', () => {
    const bare = garden.filter((e) => e.id !== 'lawn');
    expect(wildlifePlaces(bare, 't').blooms).toEqual([]);
    expect(wildlifePlaces(bare, 't', true).blooms.length).toBeGreaterThan(0);
    // A grass floor with nothing on it still has open ground.
    expect(
      wildlifePlaces([shape('p', 'garden-path', 0, 0, 200, 64)], 't', true).blooms,
    ).toHaveLength(1);
  });

  it('has nothing on an indoor tab', () => {
    const office = [shape('r', 'room', 0, 0, 800, 600), shape('t', 'tree', 100, 100, 120, 160)];
    const p = wildlifePlaces(office, 't');
    expect(hasWildlife(p)).toBe(false);
    expect(p.extent).toBeNull();
  });

  it('keys only on what it reads', () => {
    const k = wildlifeKey(garden, 'tab-1');
    expect(wildlifeKey([...garden, shape('desk', 'desk', 0, 0, 10, 10)], 'tab-1')).toBe(k);
    expect(wildlifeKey(garden, 'tab-2')).not.toBe(k);
    expect(wildlifeKey(garden, 'tab-1', true)).not.toBe(k);
    const moved = garden.map((e) => (e.id === 'tree-0' ? { ...e, x: 5 } : e)) as Element[];
    expect(wildlifeKey(moved, 'tab-1')).not.toBe(k);
  });
});

describe('the creatures', () => {
  const places = wildlifePlaces(garden, 'tab-1');
  const out = new Float32Array(64 * POSE_STRIDE);

  it('birds: one per two perches, sitting on perches, flying arcs above both ends, the same for every viewer', () => {
    expect(birdCount(1)).toBe(0);
    expect(birdCount(5)).toBe(2);
    expect(birdCount(40)).toBe(CAPS.birds);
    const n = birdCount(places.perches.length);
    let flying = 0;
    let perched = 0;
    for (let t = 0; t < 600; t += 0.5) {
      expect(birdsAt(places, T0 + t, out, 0, 3.8)).toBe(n);
      for (let i = 0; i < n; i++) {
        const o = i * POSE_STRIDE;
        const onPerch = places.perches.some(
          (p) =>
            Math.hypot(p.x - out[o]!, p.y - out[o + 1]!) < 0.01 && out[o + 2]! >= p.z + 3.8 - 0.01,
        );
        if (onPerch) perched++;
        else {
          flying++;
          // Mid-flight it is never below the lower of the perches.
          expect(out[o + 2]!).toBeGreaterThan(10);
          expect(out[o + 6]!).toBe(0);
        }
      }
    }
    expect(perched).toBeGreaterThan(flying * 3);
    expect(flying).toBeGreaterThan(20);
    const again = new Float32Array(out.length);
    birdsAt(places, T0 + 123.4, out, 0, 3.8);
    birdsAt(places, T0 + 123.4, again, 0, 3.8);
    expect(Array.from(again)).toEqual(Array.from(out));
  });

  it('a flock crosses high now and then, never on a tab with nowhere out of doors', () => {
    let seen = 0;
    for (let t = 0; t < 3600; t += 1) {
      const n = flockAt(places, T0 + t, out, 0);
      if (n > 0) {
        seen++;
        expect(n).toBe(CAPS.flock);
        expect(out[2]!).toBeGreaterThanOrEqual(FLOCK_Z);
      }
    }
    expect(seen).toBeGreaterThan(60);
    expect(seen).toBeLessThan(3600 / 2);
    const indoor = wildlifePlaces([shape('r', 'room', 0, 0, 800, 600)], 't');
    expect(flockAt(indoor, T0, out, 0)).toBe(0);
  });

  it('pigeons: a few a path, at most eight, pecking round their spots', () => {
    const homes = pigeonHomes(places);
    expect(homes.length).toBeGreaterThan(1);
    expect(homes.length).toBeLessThanOrEqual(CAPS.pigeons);
    const many = wildlifePlaces(
      Array.from({ length: 12 }, (_, i) => shape(`p${i}`, 'garden-path', 0, i * 100, 600, 64)),
      't',
    );
    expect(pigeonHomes(many)).toHaveLength(CAPS.pigeons);
    let pecks = 0;
    for (let t = 0; t < 60; t += 0.1) {
      const g = pigeonGround(places.seed, 0, homes[0]!, T0 + t);
      const b = homes[0]!.box;
      expect(g.x).toBeGreaterThanOrEqual(b.x);
      expect(g.x).toBeLessThanOrEqual(b.x + b.w);
      if (g.pitch < -0.3) pecks++;
    }
    expect(pecks).toBeGreaterThan(5);
  });

  it('pigeons scatter from a character, stay away, and come back once nobody stands there', () => {
    const homes = pigeonHomes(places);
    const scatter = new PigeonScatter();
    const n = homes.length;
    expect(scatter.update(places, homes, T0, [], out, 0, 4.6)).toBe(n);
    const g = pigeonGround(places.seed, 0, homes[0]!, T0 + 1);
    const walker = { x: g.x + SCATTER_REACH / 2, y: g.y };
    // It takes off, away from the walker, rising.
    expect(scatter.update(places, homes, T0 + 1, [walker], out, 0, 4.6)).toBe(n);
    scatter.update(places, homes, T0 + 1.8, [walker], out, 0, 4.6);
    const flyer = Array.from({ length: n }, (_, i) => out[i * POSE_STRIDE + 2]!).findIndex(
      (z) => z > 20,
    );
    expect(flyer).toBeGreaterThanOrEqual(0);
    expect(out[flyer * POSE_STRIDE]!).toBeLessThan(walker.x);
    // Gone while the walker stays on its spot.
    for (let t = 3; t < 40; t += 1)
      expect(scatter.update(places, homes, T0 + t, [walker], out, 0, 4.6)).toBeLessThan(n);
    // Back down once they leave.
    let back = 0;
    for (let t = 40; t < 70; t += 0.25)
      back = scatter.update(places, homes, T0 + t, [], out, 0, 4.6);
    expect(back).toBe(n);
    expect(FLEE_S).toBeGreaterThan(0);
  });

  it('butterflies: now and then one or two over the lawn, at knee height, never more than four', () => {
    let visits = 0;
    let most = 0;
    for (let t = 0; t < 1200; t += 1) {
      const n = butterfliesAt(places, T0 + t, out, 0);
      most = Math.max(most, n);
      if (n > 0) visits++;
      for (let i = 0; i < n; i++) expect(out[i * POSE_STRIDE + 2]!).toBeLessThan(140);
    }
    expect(visits).toBeGreaterThan(100);
    expect(most).toBeLessThanOrEqual(CAPS.butterflies);
    expect(butterfliesAt(wildlifePlaces([], 't'), T0, out, 0)).toBe(0);
  });

  it('ducks paddle inside their pond and dip now and then', () => {
    const counts = duckCounts(places);
    expect(counts).toEqual([2]);
    const pond = places.ponds[0]!;
    let dips = 0;
    for (let t = 0; t < 300; t += 0.2) {
      expect(ducksAt(places, counts, T0 + t, out, 0)).toBe(2);
      for (let i = 0; i < 2; i++) {
        const o = i * POSE_STRIDE;
        const u = (out[o]! - (pond.x + pond.w / 2)) / (pond.w / 2);
        const v = (out[o + 1]! - (pond.y + pond.h / 2)) / (pond.h / 2);
        expect(u * u + v * v).toBeLessThan(1);
        if (out[o + 4]! < -0.5) dips++;
      }
    }
    expect(dips).toBeGreaterThan(10);
    // Six in all, however many ponds.
    const ponds = wildlifePlaces(
      Array.from({ length: 5 }, (_, i) => shape(`pd${i}`, 'pond', i * 300, 0, 240, 152)),
      't',
    );
    expect(duckCounts(ponds).reduce((a, b) => a + b, 0)).toBe(CAPS.ducks);
  });

  it('ducks paddle on a River too, between its banks', () => {
    const p = wildlifePlaces([shape('rv', 'river', 0, 0, 800, 160)], 't');
    expect(p.ponds).toHaveLength(1);
    const water = p.ponds[0]!;
    expect(water.inset).toBeGreaterThan(0);
    const counts = duckCounts(p);
    for (let t = 0; t < 120; t += 1) {
      const n = ducksAt(p, counts, T0 + t, out, 0);
      for (let i = 0; i < n; i++) {
        const y = out[i * POSE_STRIDE + 1]!;
        expect(y).toBeGreaterThan(water.inset);
        expect(y).toBeLessThan(160 - water.inset);
      }
    }
  });
});

describe('the creatures’ models', () => {
  it('are tiny and low-poly, their moving parts marked', () => {
    for (const [make, most] of [
      [songbird, 900],
      [pigeon, 900],
      [butterfly, 200],
      [duck, 1400],
      [fish, 700],
      [bubble, 200],
      [() => waterPlant(), 200],
    ] as const) {
      const m = make();
      const corners = m.positions.length / 3;
      expect(corners).toBeGreaterThan(0);
      expect(corners / 3).toBeLessThan(most);
      expect(m.bend).toHaveLength(corners);
      expect(m.tint).toHaveLength(corners);
      expect(m.normals).toHaveLength(m.positions.length);
    }
    // Wings go both ways; the butterfly's are its own colour.
    const b = songbird();
    expect(b.bend.some((v) => v === 1) && b.bend.some((v) => v === -1)).toBe(true);
    expect(butterfly().tint.some((v) => v === 1)).toBe(true);
    // A fish's tail swings, its nose does not.
    const f = fish();
    expect(Math.max(...f.bend)).toBeGreaterThan(0.5);
    expect(Math.min(...f.bend)).toBe(0);
  });
});
