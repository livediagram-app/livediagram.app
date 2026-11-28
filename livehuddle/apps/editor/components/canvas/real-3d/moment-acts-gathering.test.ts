// The gathering pieces' 3D moments (docs/specs/009-elements/gathering-pieces.md "Balloons", "Team Garden"): the
// same confetti for the same bunch on every screen, a different fall for another, and a frame of either well inside
// budget while it plays (blueprint "Performance").
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createShape, type Element } from '@livehuddle/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { MOMENT_MS } from '@/lib/piece-moments';
import { CONFETTI_FLAKES, idSeed } from './moment-acts-gathering';
import { MomentFx } from './moment-fx';

vi.mock('@liveworkspace/workbench/lib/motion-preference', () => ({
  prefersReducedMotion: () => false,
}));

const piece = (kind: 'balloons' | 'garden-bed', id: string): Element => ({
  ...createShape(kind, 100, 100),
  id,
});

function playing(kind: 'balloons' | 'garden-bed', id: string) {
  const scene = new THREE.Scene();
  const fx = new MomentFx(scene, new THREE.MeshStandardMaterial());
  fx.start(piece(kind, id), kind, 1, null, () => () => {}, 0);
  return { scene, fx, ms: MOMENT_MS[kind] };
}
const places = (scene: THREE.Scene) =>
  scene.children
    .filter((o) => o.visible)
    .map((o) => `${o.position.x.toFixed(2)},${o.position.y.toFixed(2)},${o.position.z.toFixed(2)}`)
    .sort()
    .join(' ');

describe('the gathering moments', () => {
  it('seeds each bunch by its id', () => {
    expect(idSeed('a')).toBe(idSeed('a'));
    expect(idSeed('a')).not.toBe(idSeed('b'));
  });

  it('drops the same confetti for the same bunch, and another fall for another', () => {
    const a = playing('balloons', 'one');
    const b = playing('balloons', 'one');
    const c = playing('balloons', 'two');
    for (const p of [a, b, c]) p.fx.update(p.ms / 2);
    expect(places(a.scene)).toBe(places(b.scene));
    expect(places(a.scene)).not.toBe(places(c.scene));
    expect(a.scene.children.length).toBeGreaterThanOrEqual(CONFETTI_FLAKES);
  });

  it('plays a frame of confetti or drops within budget', () => {
    for (const kind of ['balloons', 'garden-bed'] as const) {
      const { fx, ms } = playing(kind, kind);
      fx.update(ms * 0.3);
      let t = ms * 0.3;
      const frame = Math.min(...[0, 1, 2, 3, 4].map(() => cpuMsOf(() => fx.update((t += 16)))));
      expect(frame, kind).toBeLessThan(cpuBudgetMs(1));
    }
  });
});
