import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { pieceLifter } from './piece-lift';

function scene() {
  const mats = {
    solid: new THREE.MeshBasicMaterial(),
    glass: new THREE.MeshBasicMaterial(),
    line: new THREE.LineBasicMaterial(),
  };
  // Two pieces of one triangle each: a [0, 3) and b [3, 6) in vertices.
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18).fill(1), 3));
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geo, mats.solid));
  const built = {
    ranges: new Map([
      ['a', { from: 0, to: 3 }],
      ['b', { from: 3, to: 6 }],
    ]),
    spans: new Map<string, { glass: [number, number]; lines: [number, number] }>(),
  };
  const hidden = new Set<string>();
  const grounding = {
    hide: (id: string) => {
      hidden.add(id);
      return () => hidden.delete(id);
    },
  };
  const positions = () => Array.from(geo.getAttribute('position').array as Float32Array);
  return { group, lift: pieceLifter(group, built, grounding, mats), hidden, positions };
}

describe('pieceLifter', () => {
  it("collapses a piece's vertices and hides its shadow, and puts both back", () => {
    const s = scene();
    const back = s.lift('a');
    expect(s.positions().slice(0, 9)).toEqual(Array(9).fill(0));
    expect(s.positions().slice(9)).toEqual(Array(9).fill(1));
    expect(s.hidden.has('a')).toBe(true);
    back();
    expect(s.positions()).toEqual(Array(18).fill(1));
    expect(s.hidden.has('a')).toBe(false);
  });

  it('stops drawing the frozen geometry only while every piece is lifted', () => {
    const s = scene();
    const backA = s.lift('a');
    expect(s.group.visible).toBe(true);
    const backB = s.lift('b');
    expect(s.group.visible).toBe(false);
    backA();
    expect(s.group.visible).toBe(true);
    // Putting one back twice never counts it back twice.
    backA();
    backB();
    expect(s.group.visible).toBe(true);
    s.lift('a');
    expect(s.group.visible).toBe(true);
  });

  it('lifts nothing for a piece the geometry does not hold', () => {
    const s = scene();
    s.lift('missing')();
    expect(s.positions()).toEqual(Array(18).fill(1));
    expect(s.group.visible).toBe(true);
  });
});
