// A built unit as three.js geometry for the model viewport (scene.ts): its triangles sorted by part, and the stripes a
// hole wears.
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import type { BuiltUnit } from '@livedesign/model-engine/build';

const STRIPE_MM = 3;

// A hole's look: a diagonal stripe, see-through.
let stripes: CanvasTexture | null = null;
export function stripeTexture(): CanvasTexture {
  if (stripes) return stripes;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  // Slate glass with near-black stripes: the classic look of a cutter, empty space to be taken away.
  g.fillStyle = '#94a3b8';
  g.fillRect(0, 0, 32, 32);
  g.strokeStyle = '#334155';
  g.lineWidth = 7;
  for (const o of [-32, 0, 32]) {
    g.beginPath();
    g.moveTo(o, 32);
    g.lineTo(o + 32, 0);
    g.stroke();
  }
  stripes = new CanvasTexture(c);
  stripes.wrapS = stripes.wrapT = RepeatWrapping;
  stripes.colorSpace = SRGBColorSpace;
  return stripes;
}

/** The unit's mesh, its triangles sorted by part so each part draws in its own colour; `faceParts` maps each sorted
 *  triangle back to its part id (for picking). */
export function unitGeometry(u: BuiltUnit): { geometry: BufferGeometry; order: string[] } | null {
  const m = u.mesh;
  if (!m || m.indices.length === 0) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(m.positions, 3));
  g.setAttribute('normal', new BufferAttribute(m.normals, 3));
  const tris = m.triPart.length;
  const byPart: number[][] = m.parts.map(() => []);
  for (let t = 0; t < tris; t++) byPart[m.triPart[t]!]!.push(t);
  const index = new Uint32Array(m.indices.length);
  let o = 0;
  const order: string[] = [];
  byPart.forEach((list, pi) => {
    if (!list.length) return;
    g.addGroup(o, list.length * 3, order.length);
    order.push(m.parts[pi]!);
    for (const t of list) {
      index[o++] = m.indices[t * 3]!;
      index[o++] = m.indices[t * 3 + 1]!;
      index[o++] = m.indices[t * 3 + 2]!;
    }
  });
  g.setIndex(new BufferAttribute(index, 1));
  if (u.hole) {
    // Stripes run across the surface whichever way it faces: u from x + y, v from z.
    const uv = new Float32Array((m.positions.length / 3) * 2);
    for (let i = 0, j = 0; i < m.positions.length; i += 3, j += 2) {
      uv[j] = (m.positions[i]! + m.positions[i + 1]!) / (STRIPE_MM * 2);
      uv[j + 1] = m.positions[i + 2]! / (STRIPE_MM * 2);
    }
    g.setAttribute('uv', new BufferAttribute(uv, 2));
  }
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return { geometry: g, order };
}
