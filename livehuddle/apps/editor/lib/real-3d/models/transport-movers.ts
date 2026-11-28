// Real 3D's moving parts of water and transport (docs/specs/009-elements/water-and-transport.md): each built once,
// centred on the origin with its front toward +y, for one instanced mesh each (outdoor-motion-mesh.ts). `tint` marks
// the corners an instance's colour paints (1) and those that keep their own (0). Pure: no three.js, no DOM.
import { Builder, RISE } from './kit';
import type { Rgb } from '../mesh-builder';

/** A mover's geometry: corners, their colours and normals (three numbers each), and each corner's tint. */
export type MoverGeometry = {
  positions: Float32Array;
  colours: Float32Array;
  normals: Float32Array;
  tint: Float32Array;
};

/** A train's carriage and a bus, canvas px: across and nose to tail. */
export const CARRIAGE_WIDTH = 54;
export const CARRIAGE_LENGTH = 150;
export const CARRIAGE_GAP = 8;
export const BUS_WIDTH = 52;
export const BUS_LENGTH = 180;

const GLASS = 0x2b3a46;
const DARK = 0x2b2b2b;
const ROOF = 0xb8bcc2;
const BUS_CREAM = 0xf3ead2;
const BUS_TEAL = 0x2f9c95;

/** Packs a builder's triangles, risen, each corner tinted when `tinted` says of its triangle. */
function pack(m: Builder, tinted: (t: number) => boolean, rise = true): MoverGeometry {
  if (rise) m.rise(RISE);
  const n = m.positions.length / 3;
  const tint = new Float32Array(n);
  for (let t = 0; t < n; t += 3) if (tinted(t * 3)) tint.fill(1, t, t + 3);
  return {
    positions: new Float32Array(m.positions),
    colours: new Float32Array(m.colours),
    normals: new Float32Array(m.normals),
    tint,
  };
}

/**
 * Builds a part twice, its body white then black: a triangle whose colour differs between the two is body (tinted
 * by the instance's colour), the rest trim. Body and trim in one geometry.
 */
function bodyAndTrim(draw: (m: Builder, body: Rgb) => void): MoverGeometry {
  const white = new Builder();
  draw(white, 0xffffff);
  const black = new Builder();
  draw(black, 0x000000);
  const differs = (i: number) =>
    Math.abs(white.colours[i]! - black.colours[i]!) +
      Math.abs(white.colours[i + 1]! - black.colours[i + 1]!) +
      Math.abs(white.colours[i + 2]! - black.colours[i + 2]!) >
    0.01;
  return pack(white, differs);
}

/** A train's carriage: its body in the line's colour, a window band, a grey roof, a dark skirt and bogies. */
export function carriageGeometry(): MoverGeometry {
  return bodyAndTrim((m, body) => {
    const w = CARRIAGE_WIDTH / 2;
    const l = CARRIAGE_LENGTH / 2;
    m.rounded(-w + 3, -l + 10, 0, w - 3, -l + 34, 6, DARK, 1);
    m.rounded(-w + 3, l - 34, 0, w - 3, l - 10, 6, DARK, 1);
    m.rounded(-w, -l, 5, w, l, 34, body, 3);
    m.b(-w - 0.4, -l + 8, 20, w + 0.4, l - 8, 29, GLASS, { bare: true });
    m.rounded(-w + 2, -l + 2, 33, w - 2, l - 2, 37, ROOF, 2);
    // A windscreen at each end.
    m.b(-w + 8, l - 0.2, 20, w - 8, l + 0.4, 29, GLASS, { bare: true });
    m.b(-w + 8, -l - 0.4, 20, w - 8, -l + 0.2, 29, GLASS, { bare: true });
  });
}

/** A bus: cream with a teal band and roof, windows down both sides and a windscreen, on four wheels. */
export function busGeometry(): MoverGeometry {
  const m = new Builder();
  const w = BUS_WIDTH / 2;
  const l = BUS_LENGTH / 2;
  for (const y of [-l + 30, l - 36])
    for (const x of [-w + 1, w - 7]) m.rounded(x, y - 9, 0, x + 6, y + 9, 13, DARK, 2);
  m.rounded(-w, -l, 5, w, l, 36, BUS_CREAM, 3, { top: BUS_TEAL });
  m.b(-w - 0.3, -l + 4, 7, w + 0.3, l - 4, 13, BUS_TEAL, { bare: true });
  m.b(-w - 0.4, -l + 10, 19, w + 0.4, l - 18, 31, GLASS, { bare: true });
  m.b(-w + 5, l - 0.2, 16, w - 5, l + 0.5, 32, GLASS, { bare: true });
  return pack(m, () => false);
}

/** A leaf lying on the water: a flat diamond a little raised along its middle, white to take its colour. */
export function leafGeometry(): MoverGeometry {
  const m = new Builder();
  const up = [0, 0, 1] as const;
  const rgb = [1, 1, 1] as const;
  const tip = [0, 5, 0.3] as const;
  const tail = [0, -5, 0.3] as const;
  const left = [-3, 0, 0] as const;
  const right = [3, 0, 0] as const;
  m.tri(tip, left, tail, up, up, up, rgb);
  m.tri(tip, tail, right, up, up, up, rgb);
  return pack(m, () => true, false);
}

/** A ripple's ring, radius 1, flat at z 0, white to take its colour. */
export function ringGeometry(segments = 20): MoverGeometry {
  const m = new Builder();
  const up = [0, 0, 1] as const;
  const rgb = [1, 1, 1] as const;
  const inner = 0.82;
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const b = ((i + 1) / segments) * Math.PI * 2;
    const p0 = [Math.cos(a), Math.sin(a), 0] as const;
    const p1 = [Math.cos(b), Math.sin(b), 0] as const;
    const q0 = [Math.cos(a) * inner, Math.sin(a) * inner, 0] as const;
    const q1 = [Math.cos(b) * inner, Math.sin(b) * inner, 0] as const;
    m.tri(p0, p1, q1, up, up, up, rgb);
    m.tri(p0, q1, q0, up, up, up, rgb);
  }
  return pack(m, () => true, false);
}

/** A unit box, from -0.5 to 0.5 across and along and 0 to 1 up, white to take its colour. */
export function unitBoxGeometry(): MoverGeometry {
  const m = new Builder();
  m.b(-0.5, -0.5, 0, 0.5, 0.5, 1, 0xffffff, { sharp: true, bare: true });
  return pack(m, () => true, false);
}
