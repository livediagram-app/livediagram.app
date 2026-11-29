// docs/specs/009-elements/team-pieces.md "Focus Light" "In Real 3D": one instanced mesh draws every lit dome, red or
// green over its light, and an off light none; written on a change, never per frame, and cheap on a big board.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { createShape, FOCUS_LIGHT_TONES, type Element } from '@livehuddle/document';
import type { DeskLight } from '@/lib/office/focus-lights';
import { createFocusLights, litCount, MAX_FOCUS_LIGHTS } from './focus-lights';
import { focusLightDomes } from './useSceneFocusLights';

const lit = (light: DeskLight['light']): DeskLight => ({
  light,
  who: light === 'off' ? null : 'A',
  self: false,
  status: null,
  desk: true,
});

describe('the lit domes', () => {
  it('lays one dome per red or green light, in its colour, over its middle', () => {
    const board: Element[] = [
      { ...createShape('focus-light', 100, 40), id: 'a' },
      { ...createShape('focus-light', 300, 40), id: 'b' },
      { ...createShape('focus-light', 500, 40), id: 'c' },
    ];
    const places = focusLightDomes(board);
    expect(places.map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(places[0]!.x).toBeCloseTo(100 + 14);
    const states = new Map([
      ['a', lit('red')],
      ['b', lit('off')],
      ['c', lit('green')],
    ]);
    expect(litCount(places, states)).toBe(2);
    const lights = createFocusLights();
    lights.update(places, states);
    const mesh = lights.object as THREE.InstancedMesh;
    expect(mesh.count).toBe(2);
    const colour = new THREE.Color();
    mesh.getColorAt(0, colour);
    expect(colour.getHexString()).toBe(new THREE.Color(FOCUS_LIGHT_TONES.red).getHexString());
    mesh.getColorAt(1, colour);
    expect(colour.getHexString()).toBe(new THREE.Color(FOCUS_LIGHT_TONES.green).getHexString());
    lights.update(places, new Map());
    expect(mesh.count).toBe(0);
    lights.dispose();
  });

  it('stops at its cap and writes a full board well inside its budget', () => {
    const places = Array.from({ length: 400 }, (_, i) => ({ id: `l${i}`, x: i * 10, y: 0 }));
    const states = new Map(places.map((p) => [p.id, lit('red')] as const));
    const lights = createFocusLights();
    const best = Math.min(...[0, 1, 2].map(() => cpuMsOf(() => lights.update(places, states))));
    expect((lights.object as THREE.InstancedMesh).count).toBe(MAX_FOCUS_LIGHTS);
    expect(litCount(places, states)).toBe(MAX_FOCUS_LIGHTS);
    expect(best).toBeLessThan(cpuBudgetMs(5));
    lights.dispose();
  });
});
