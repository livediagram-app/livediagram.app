import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { smoothNormals } from './smooth-normals';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';

describe('smoothNormals', () => {
  it('blends a gentle bend, keeps a sharp edge, and leaves the positions alone', () => {
    // Two faces sharing an edge along x, folded 20 degrees (smooth) or 90 (kept), each corner its own vertex.
    const fold = (deg: number) => {
      const r = (deg * Math.PI) / 180;
      const p = [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, -Math.cos(r), Math.sin(r)];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
      g.computeVertexNormals();
      return g;
    };
    const gentle = fold(20);
    const before = Array.from(gentle.getAttribute('position').array);
    smoothNormals(gentle);
    expect(Array.from(gentle.getAttribute('position').array)).toEqual(before);
    const n = gentle.getAttribute('normal');
    // The shared corner's normal is the same from both faces.
    expect(n.getY(0)).toBeCloseTo(n.getY(4), 5);
    expect(n.getZ(0)).toBeCloseTo(n.getZ(4), 5);
    const sharp = fold(90);
    smoothNormals(sharp);
    const s = sharp.getAttribute('normal');
    expect(Math.abs(s.getZ(0) - s.getZ(4))).toBeGreaterThan(0.5);
  });

  it('gives exactly the normals of the string-keyed grouping it replaced, indexed or not', () => {
    for (const g of [
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.SphereGeometry(1, 24, 16).toNonIndexed(),
      new THREE.TorusKnotGeometry(1, 0.3, 64, 8).toNonIndexed(),
      new THREE.BoxGeometry(1, 2, 3, 2, 2, 2),
    ]) {
      const a = g.clone();
      const b = g.clone();
      smoothNormals(a);
      stringKeyedSmoothNormals(b);
      expect(Array.from(a.getAttribute('normal').array)).toEqual(
        Array.from(b.getAttribute('normal').array),
      );
    }
  });

  it('smooths a 20k-triangle mesh fast', () => {
    const g = new THREE.SphereGeometry(1, 128, 80).toNonIndexed();
    expect(cpuMsOf(() => smoothNormals(g))).toBeLessThan(cpuBudgetMs(400));
  });
});

// The grouping as it was (each point keyed by a string of its rounded coordinates), kept to hold the faster one to the
// same answer, bit for bit.
function stringKeyedSmoothNormals(
  geometry: THREE.BufferGeometry,
  crease = (60 * Math.PI) / 180,
): void {
  const pos = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const count = pos.count;
  const tri = Math.floor((index ? index.count : count) / 3);
  const corner = (t: number, k: number) => (index ? index.getX(t * 3 + k) : t * 3 + k);
  const faceN = new Float32Array(tri * 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let t = 0; t < tri; t++) {
    a.fromBufferAttribute(pos, corner(t, 0));
    b.fromBufferAttribute(pos, corner(t, 1)).sub(a);
    c.fromBufferAttribute(pos, corner(t, 2)).sub(a);
    b.cross(c);
    faceN.set([b.x, b.y, b.z], t * 3);
  }
  const pointOf = new Int32Array(count);
  const ids = new Map<string, number>();
  for (let i = 0; i < count; i++) {
    const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    let id = ids.get(k);
    if (id === undefined) ids.set(k, (id = ids.size));
    pointOf[i] = id;
  }
  const facesAt: number[][] = Array.from({ length: ids.size }, () => []);
  const cornerFace = new Int32Array(count).fill(-1);
  for (let t = 0; t < tri; t++)
    for (let k = 0; k < 3; k++) {
      const i = corner(t, k);
      facesAt[pointOf[i]!]!.push(t);
      if (cornerFace[i] === -1) cornerFace[i] = t;
    }
  const cos = Math.cos(crease);
  const old = geometry.getAttribute('normal');
  const out = new Float32Array(count * 3);
  const own = new THREE.Vector3();
  const other = new THREE.Vector3();
  const sum = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const f = cornerFace[i]!;
    if (f < 0) {
      if (old) out.set([old.getX(i), old.getY(i), old.getZ(i)], i * 3);
      continue;
    }
    own.fromArray(faceN, f * 3).normalize();
    sum.set(0, 0, 0);
    for (const t of facesAt[pointOf[i]!]!) {
      other.fromArray(faceN, t * 3);
      const len = other.length();
      if (len > 0 && other.dot(own) / len >= cos) sum.add(other);
    }
    if (sum.lengthSq() === 0) sum.copy(own);
    sum.normalize();
    out.set([sum.x, sum.y, sum.z], i * 3);
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}
