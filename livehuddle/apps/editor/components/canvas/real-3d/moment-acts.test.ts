// Each kind's own moment in Real 3D (docs/specs/008-canvas/3d-engine.md "Moments", its table): every moment kind has
// an act of its own, starts its bits, ends with nothing left in the scene, plays the same way every time, and under
// reduced motion plays nothing. The Pool Table's break: the cue ball rolls into the rack, the balls scatter and roll
// back to their spots, over a lifted copy of the table that leaves its own balls out.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createShape, type Element, type ShapeKind } from '@livehuddle/document';
import { MOMENT_KINDS, MOMENT_MS, type MomentKind } from '@/lib/piece-moments';
import { piecesMesh } from '@/lib/real-3d/scene-pieces';
import { canvasToFrame, frameToCanvas, pieceFrame } from '@/lib/real-3d/piece-frame';
import { poolBalls, POOL_BALL_R, POOL_FELT_Z } from '@/lib/real-3d/models/pool-table';
import { KIND_HEIGHT, RISE } from '@/lib/real-3d/models/kit';
import { pongRally, rallyAt } from './moment-acts-interactive';
import { keepTriangles, MOMENT_ACTS, MomentFx } from './moment-fx';

const reduced = vi.hoisted(() => ({ on: false }));
vi.mock('@liveworkspace/workbench/lib/motion-preference', () => ({
  prefersReducedMotion: () => reduced.on,
}));

const piece = (kind: ShapeKind): Element => ({ ...createShape(kind, 100, 100), id: kind });
/** The kinds whose moment is the piece's own sway, with no bits of their own. */
const SWAY_ONLY = new Set<MomentKind>([
  'stage-curtains',
  'hammock',
  'coat-rack',
  'garden-umbrella',
]);

function play(kind: MomentKind, feet = { x: 40, y: 60 }) {
  const scene = new THREE.Scene();
  const fx = new MomentFx(scene, new THREE.MeshStandardMaterial());
  const restore = vi.fn();
  const lift = vi.fn(() => restore);
  fx.start(piece(kind), kind, 1, feet, lift, 0);
  const ms = MOMENT_MS[kind];
  const at = (t: number) => fx.update(t * ms);
  return { scene, fx, lift, restore, ms, at };
}

const named = (scene: THREE.Scene, name: string) => scene.children.find((o) => o.name === name);

afterEach(() => {
  reduced.on = false;
});

describe('each kind has its own moment', () => {
  it('every moment kind has an act, and every one but the swaying pieces plays bits of its own', () => {
    for (const kind of MOMENT_KINDS) {
      expect(MOMENT_ACTS[kind], kind).toBeDefined();
      if (SWAY_ONLY.has(kind)) expect(MOMENT_ACTS[kind].bits, kind).toBeUndefined();
      else expect(MOMENT_ACTS[kind].bits, kind).toBeTypeOf('function');
    }
  });

  for (const kind of MOMENT_KINDS)
    it(`${kind}: starts its bits, shows some mid-way, and leaves nothing behind`, () => {
      const { scene, fx, lift, restore, at } = play(kind);
      const bits = scene.children.filter((o) => o.name !== 'lifted');
      if (!SWAY_ONLY.has(kind)) expect(bits.length).toBeGreaterThan(0);
      else expect(named(scene, 'lifted')).toBeDefined();
      // Some bit (or the piece's own sway) shows at some point of the moment.
      let seen = SWAY_ONLY.has(kind);
      for (const t of [0.1, 0.2, 0.3, 0.45, 0.6, 0.75, 0.9]) {
        at(t);
        if (bits.some((o) => o.visible)) seen = true;
      }
      expect(seen).toBe(true);
      at(1);
      expect(fx.active).toBe(false);
      expect(scene.children).toHaveLength(0);
      expect(restore.mock.calls.length).toBe(lift.mock.calls.length);
    });

  it('plays the same way every time (no randomness between runs)', () => {
    for (const kind of ['pool-table', 'tree', 'lockers', 'column'] as const) {
      const a = play(kind);
      const b = play(kind);
      a.at(0.55);
      b.at(0.55);
      const where = (s: THREE.Scene) => s.children.map((o) => o.position.toArray().join(','));
      expect(where(a.scene)).toEqual(where(b.scene));
    }
  });

  it('plays nothing under reduced motion', () => {
    reduced.on = true;
    const { scene, fx, lift } = play('pool-table');
    expect(fx.active).toBe(false);
    expect(scene.children).toHaveLength(0);
    expect(lift).not.toHaveBeenCalled();
  });

  it('is listed in the 3D engine spec, kind by kind', () => {
    const spec = readFileSync(
      fileURLToPath(new URL('../../../../../docs/specs/008-canvas/3d-engine.md', import.meta.url)),
      'utf8',
    );
    const table = spec.slice(spec.indexOf('## Moments'), spec.indexOf('## The office dog'));
    for (const kind of MOMENT_KINDS) expect(table, kind).toContain(`\`${kind}\``);
  });
});

describe('the Pool Table break', () => {
  const table = piece('pool-table');
  const f = pieceFrame(table as never);
  const spots = poolBalls(f).balls.map((b) => ({ ...frameToCanvas(f, b.x, b.y), n: b.n }));
  const pos = (s: THREE.Scene, name: string) => {
    const o = named(s, name)!;
    return { x: o.position.x, y: o.position.y };
  };
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  it('plays sixteen balls over a still copy of the table that leaves its own balls out', () => {
    const { scene, at } = play('pool-table');
    const balls = scene.children.filter(
      (o) => o.name.endsWith('ball') || o.name.startsWith('ball-'),
    );
    expect(balls).toHaveLength(16);
    const lifted = named(scene, 'lifted') as THREE.Group;
    expect(lifted).toBeDefined();
    at(0.5);
    // Held still: no turn, no hop.
    expect(lifted.rotation.toArray().slice(0, 3)).toEqual([0, 0, 0]);
    expect(lifted.position.z).toBe(0);
    const whole = piecesMesh([table]);
    const tris = (lifted.children[0] as THREE.Mesh).geometry.getAttribute('position').count / 3;
    expect(tris).toBeLessThan(whole.positions.length / 9);
    // Nothing of a ball is left over a spot in the copy.
    const pos3 = (lifted.children[0] as THREE.Mesh).geometry.getAttribute('position');
    for (let i = 0; i < pos3.count; i += 3) {
      const x = (pos3.getX(i) + pos3.getX(i + 1) + pos3.getX(i + 2)) / 3 + lifted.position.x;
      const y = (pos3.getY(i) + pos3.getY(i + 1) + pos3.getY(i + 2)) / 3 + lifted.position.y;
      const z = (pos3.getZ(i) + pos3.getZ(i + 1) + pos3.getZ(i + 2)) / 3;
      if (z > (POOL_FELT_Z + 1) * RISE)
        for (const s of spots) expect(Math.hypot(s.x - x, s.y - y) < POOL_BALL_R * 0.6).toBe(false);
    }
  });

  it('rolls the cue ball into the rack, scatters the rack, and racks them back by the end', () => {
    const { scene, at } = play('pool-table');
    const cue = spots[spots.length - 1]!;
    const apex = spots[0]!;
    at(0.02);
    expect(dist(pos(scene, 'cue-ball'), cue)).toBeLessThan(0.01);
    at(0.3);
    expect(dist(pos(scene, 'cue-ball'), apex)).toBeLessThan(POOL_BALL_R * 2.6);
    at(0.7);
    const moved = spots.slice(0, -1).filter((s) => dist(pos(scene, `ball-${s.n}`), s) > 2);
    expect(moved.length).toBeGreaterThan(10);
    // Every ball stays on the cloth.
    const { cloth } = poolBalls(f);
    for (const s of spots) {
      const p = canvasToFrame(f, pos(scene, s.n === 0 ? 'cue-ball' : `ball-${s.n}`));
      expect(Math.abs(p.x - (f.foot.x0 + f.foot.x1) / 2)).toBeLessThanOrEqual(cloth.hx + 0.01);
      expect(Math.abs(p.y - (f.foot.y0 + f.foot.y1) / 2)).toBeLessThanOrEqual(cloth.hy + 0.01);
    }
    at(0.995);
    for (const s of spots)
      expect(dist(pos(scene, s.n === 0 ? 'cue-ball' : `ball-${s.n}`), s)).toBeLessThan(0.05);
  });

  it('keepTriangles drops only the triangles it is asked to', () => {
    const b = {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0, 5, 5, 0, 6, 5, 0, 5, 6, 0],
      colours: Array(18).fill(1),
      normals: Array(18).fill(0),
    };
    const out = keepTriangles(b, (x) => x > 3);
    expect(out.positions).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    expect(out.colours).toHaveLength(9);
  });
});

describe('a few kinds play what they say', () => {
  it('a dart flies in from your side and lands on the board', () => {
    const { scene, at } = play('dartboard', { x: 0, y: 300 });
    const dart = named(scene, 'dart')!;
    at(0.02);
    const start = dart.position.clone();
    at(0.4);
    expect(dart.position.y).toBeLessThan(start.y);
    expect(dart.position.z).toBeGreaterThan(start.z);
  });

  it('the foosball shoots to the goal away from you and drops out of sight', () => {
    const left = play('foosball-table', { x: 0, y: 140 });
    const right = play('foosball-table', { x: 400, y: 140 });
    left.at(0.41);
    right.at(0.41);
    expect(named(left.scene, 'foosball')!.position.x).toBeGreaterThan(
      named(right.scene, 'foosball')!.position.x,
    );
    left.at(0.6);
    expect(named(left.scene, 'foosball')!.visible).toBe(false);
  });

  it('the bookshelf tips a book out and back, the counter door swings and shuts', () => {
    const shelf = play('bookshelf');
    const inner = named(shelf.scene, 'book')!.children[0]!;
    shelf.at(0.4);
    expect(inner.rotation.x).toBeLessThan(-0.2);
    shelf.at(0.9);
    expect(Math.abs(inner.rotation.x)).toBeLessThan(0.01);
    const counter = play('kitchen-counter');
    const door = named(counter.scene, 'door')!.children[0]!;
    counter.at(0.4);
    expect(Math.abs(door.rotation.z)).toBeGreaterThan(0.5);
    counter.at(0.99);
    expect(Math.abs(door.rotation.z)).toBeLessThan(0.05);
  });

  it('the sparrow lands on the column and flies off away from you', () => {
    const { scene, at } = play('column', { x: 0, y: 300 });
    const bird = named(scene, 'sparrow')!;
    at(0.4);
    const perched = bird.position.clone();
    at(0.95);
    expect(bird.position.z).toBeGreaterThan(perched.z);
    expect(bird.position.y).toBeLessThan(perched.y);
  });
});

describe('the four interactive pieces play their own', () => {
  it('the jukebox pulses its arch three times and its notes rise toward you', () => {
    const { scene, at } = play('jukebox', { x: 136, y: 400 });
    const arch = named(scene, 'jukebox-arch')!;
    const lit = [0.17, 0.45, 0.73].map((t) => {
      at(t);
      return arch.visible;
    });
    expect(lit).toEqual([true, true, true]);
    const note = named(scene, 'note-0')!;
    at(0.2);
    const low = note.position.clone();
    at(0.5);
    expect(note.position.z).toBeGreaterThan(low.z);
    // Toward you: you stand below the piece on the canvas.
    expect(note.position.y).toBeGreaterThan(low.y);
  });

  it('the arcade flashes its screen and wiggles its stick in place of the one left out of its copy', () => {
    const { scene, at } = play('arcade-machine');
    expect(named(scene, 'lifted')).toBeDefined();
    const stick = named(scene, 'joystick')!.children[0]!;
    at(0.1);
    expect(named(scene, 'arcade-flash')!.visible).toBe(true);
    const turns = [0.05, 0.1, 0.15, 0.2, 0.25].map((t) => {
      at(t);
      return Math.sign(stick.rotation.y);
    });
    // Side to side.
    expect(new Set(turns).size).toBeGreaterThan(1);
    at(0.99);
    expect(Math.abs(stick.rotation.y)).toBeLessThan(0.05);
    const whole = piecesMesh([piece('arcade-machine')]).positions.length / 9;
    const lifted = named(scene, 'lifted') as THREE.Group;
    const kept = (lifted.children[0] as THREE.Mesh).geometry.getAttribute('position').count / 3;
    expect(kept).toBeLessThan(whole);
    // Only the stick and its ball: a few dozen triangles.
    expect(kept).toBeGreaterThan(whole - 80);
  });

  it('the coffee machine puffs steam that rises', () => {
    const { scene, at } = play('coffee-machine');
    const puff = named(scene, 'steam-0')!;
    at(0.1);
    const z = puff.position.z;
    at(0.4);
    expect(puff.position.z).toBeGreaterThan(z);
  });

  it('the ping-pong ball bounces from your end over the net to the far half, and back', () => {
    const near = play('ping-pong-table', { x: 0, y: 156 });
    const far = play('ping-pong-table', { x: 400, y: 156 });
    const ball = (s: THREE.Scene) => named(s, 'pong-ball')!;
    near.at(0.06);
    far.at(0.06);
    // It starts at your end: the left for someone on the left.
    expect(ball(near.scene).position.x).toBeLessThan(ball(far.scene).position.x);
    const xs = [0.06, 0.3, 0.49, 0.7, 0.92].map((t) => {
      near.at(t);
      return ball(near.scene).position.x;
    });
    const mid = 100 + 92;
    expect(xs[0]).toBeLessThan(mid);
    expect(xs[2]).toBeGreaterThan(mid);
    expect(xs[4]).toBeLessThan(mid);
    // Over the net it clears it.
    const hops = pongRally(-1);
    const top = Math.max(
      ...Array.from({ length: 200 }, (_, i) => rallyAt(hops, i / 200)).flatMap((p) =>
        p && Math.abs(p.x) < 2 ? [p.z] : [],
      ),
    );
    expect(top).toBeGreaterThan(KIND_HEIGHT['ping-pong-table']! + 6);
  });
});
