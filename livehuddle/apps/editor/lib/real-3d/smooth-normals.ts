// The game characters' shading made smooth (docs/specs/008-canvas/3d-engine.md "Characters"; the owner, 2026-11-27:
// "Make it cleaner, like I see so many polygons all over it ... make it smoother", without changing the models). The
// packs ship faceted, every triangle its own flat normal, so a round arm or head reads as facets. Each corner takes the
// area-weighted average of the normals of the faces meeting at its point that bend less than a crease from its own, so
// curves shade smoothly while a real edge (a sole, a cuff) stays crisp. Only the normals change: positions, colours,
// index and material groups are left exactly as they are.

import * as THREE from 'three';

/** Faces meeting at more than this angle keep the edge between them. */
const CREASE = (60 * Math.PI) / 180;

export function smoothNormals(geometry: THREE.BufferGeometry, crease = CREASE): void {
  const pos = geometry.getAttribute('position');
  if (!pos) return;
  const index = geometry.getIndex();
  const count = pos.count;
  const tri = Math.floor((index ? index.count : count) / 3);
  const corner = (t: number, k: number) => (index ? index.getX(t * 3 + k) : t * 3 + k);
  // Each triangle's face normal, its length twice its area.
  const faceN = new Float32Array(tri * 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let t = 0; t < tri; t++) {
    a.fromBufferAttribute(pos, corner(t, 0));
    b.fromBufferAttribute(pos, corner(t, 1)).sub(a);
    c.fromBufferAttribute(pos, corner(t, 2)).sub(a);
    b.cross(c);
    faceN[t * 3] = b.x;
    faceN[t * 3 + 1] = b.y;
    faceN[t * 3 + 2] = b.z;
  }
  // Corners at the same point (to a hair) share their faces: each vertex's point id, then each point's faces. Points
  // are matched on their coordinates rounded to 1e-4 through an open-addressed table of numbers, not a string per
  // vertex: the packs' 100k-odd corners went through it on every page load (3d-engine.md "First load").
  const qx = new Int32Array(count);
  const qy = new Int32Array(count);
  const qz = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    qx[i] = Math.round(pos.getX(i) * 1e4);
    qy[i] = Math.round(pos.getY(i) * 1e4);
    qz[i] = Math.round(pos.getZ(i) * 1e4);
  }
  const pointOf = new Int32Array(count);
  let size = 1;
  while (size < count * 2) size <<= 1;
  const mask = size - 1;
  // Each slot holds a vertex standing for its point, plus one (0 is empty).
  const slots = new Int32Array(size);
  let points = 0;
  for (let i = 0; i < count; i++) {
    let h =
      Math.imul(qx[i]!, 0x9e3779b1) ^ Math.imul(qy[i]!, 0x85ebca77) ^ Math.imul(qz[i]!, 0xc2b2ae3d);
    h = (h ^ (h >>> 15)) & mask;
    for (;;) {
      const at = slots[h]! - 1;
      if (at < 0) {
        slots[h] = i + 1;
        pointOf[i] = points++;
        break;
      }
      if (qx[at] === qx[i] && qy[at] === qy[i] && qz[at] === qz[i]) {
        pointOf[i] = pointOf[at]!;
        break;
      }
      h = (h + 1) & mask;
    }
  }
  // Each point's faces, in triangle order, packed into one array (start offsets per point).
  const start = new Int32Array(points + 1);
  for (let t = 0; t < tri; t++) for (let k = 0; k < 3; k++) start[pointOf[corner(t, k)]! + 1]! += 1;
  for (let p = 0; p < points; p++) start[p + 1]! += start[p]!;
  const fill = start.slice(0, points);
  const facesAt = new Int32Array(tri * 3);
  const cornerFace = new Int32Array(count).fill(-1);
  for (let t = 0; t < tri; t++)
    for (let k = 0; k < 3; k++) {
      const i = corner(t, k);
      facesAt[fill[pointOf[i]!]!++] = t;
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
    const p = pointOf[i]!;
    for (let j = start[p]!; j < start[p + 1]!; j++) {
      other.fromArray(faceN, facesAt[j]! * 3);
      const len = other.length();
      if (len > 0 && other.dot(own) / len >= cos) sum.add(other);
    }
    if (sum.lengthSq() === 0) sum.copy(own);
    sum.normalize();
    out[i * 3] = sum.x;
    out[i * 3 + 1] = sum.y;
    out[i * 3 + 2] = sum.z;
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}
