// Real 3D's care pieces (docs/specs/009-elements/care-pieces.md "The pieces"): the Bedside Cabinet, the Privacy
// Curtain, the Drip Stand and the Wheelchair, each built on its footprint (kit.ts: x across its front, y from its back
// to its front, z up) from the shared kit's boxes and tubes, no texture. Parts the drawing leaves to the piece's colour
// take `t.seat` (the cabinet's body, the curtain, the pump, the wheelchair's fabric); steel, tyres and the drip's bag
// keep their own. The Hospital Bed is the Bed's `hospital` type (bed-hospital.ts). Pure: no three.js, no DOM.

import type { Vec3 } from '../mesh-builder';
import { KIND_HEIGHT, mix, type Builder, type ModelContext, type ModelTable } from './kit';

const STEEL = 0xcbd5e1;
const STEEL_DEEP = 0x8a96a8;
const TYRE = 0x1f2937;
const JUG = 0xdbeafe;
const CUP = 0xffffff;
const BAG = 0xe0f2fe;
const FLUID = 0xbae6fd;
const SCREEN = 0x0f172a;
const LIT = 0x4ade80;
const BLACK = 0x000000;
const WHITE = 0xffffff;

/** A wheel standing in the y-z plane at (x, y, z): a tyre ring, spokes and a hub, as a bike's but turned along x. */
function wheelY(m: Builder, x: number, y: number, z: number, r: number, rim: boolean): void {
  const n = 16;
  const at = (px: number, a: number, rr: number): Vec3 => [
    px,
    y + Math.cos(a) * rr,
    z + Math.sin(a) * rr,
  ];
  const p = (a: number, rr: number): Vec3 => at(x, a, rr);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    m.tube(p(a0, r), p(a1, r), 1.2, TYRE, { segments: 6 });
    // The hand rim, just outside the wheel, a little smaller.
    if (rim) {
      const o = x + Math.sign(x || 1) * 1.8;
      m.tube(at(o, a0, r - 2), at(o, a1, r - 2), 0.4, STEEL_DEEP, { segments: 4 });
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    m.tube(p(a, r - 1), p(a + Math.PI, r - 1), 0.25, STEEL, { segments: 4 });
  }
  m.tube([x - 1.4, y, z], [x + 1.4, y, z], 1.2, STEEL_DEEP, { segments: 8 });
}

/** A small castor at (x, y): its wheel on the floor along y, its fork up to `top`. */
function castor(m: Builder, x: number, y: number, top: number): void {
  m.tube([x - 0.9, y, 1.8], [x + 0.9, y, 1.8], 1.8, TYRE, { segments: 10 });
  m.tube([x, y, 1.8], [x, y, top], 0.45, STEEL_DEEP, { segments: 5 });
}

function bedsideCabinet(m: Builder, c: ModelContext): void {
  const { x0, y0, x1, y1 } = c.f.foot;
  const h = KIND_HEIGHT['bedside-cabinet']!;
  const body = c.t.seat;
  const deep = mix(body, BLACK, 0.12);
  const fronts = mix(body, WHITE, 0.08);
  // The plinth, the body and its top, a touch over the body all round.
  m.b(x0 + 1.5, y0 + 1.5, 0, x1 - 1.5, y1 - 1, 2, mix(body, BLACK, 0.3));
  m.b(x0, y0, 2, x1, y1, h - 2, deep, { front: body });
  m.b(x0 - 0.8, y0 - 0.5, h - 2, x1 + 0.8, y1 + 0.8, h, body, { top: fronts });
  // The drawer, the cupboard door below it, and their steel handles.
  m.b(x0 + 2, y1, h - 9, x1 - 2, y1 + 0.6, h - 3.5, fronts);
  m.b(-4, y1 + 0.6, h - 6.8, 4, y1 + 1.4, h - 5.8, STEEL_DEEP, { bare: true });
  m.b(x0 + 2, y1, 4, x1 - 2, y1 + 0.6, h - 10.5, fronts);
  m.b(x1 - 6.5, y1 + 0.6, 9, x1 - 5.5, y1 + 1.4, 16, STEEL_DEEP, { bare: true });
  // A jug of water and a cup on its top.
  const yc = (y0 + y1) / 2;
  m.cylinder(x0 + 9, yc, h, h + 9, 3.2, 2.8, JUG, { glass: true });
  m.cylinder(x1 - 8, yc + 4, h, h + 4, 2, 2.3, CUP);
}

function privacyCurtain(m: Builder, c: ModelContext): void {
  const { x0, y0, x1, y1 } = c.f.foot;
  const yc = (y0 + y1) / 2;
  const h = KIND_HEIGHT['privacy-curtain']!;
  const cloth = c.t.seat;
  const fold = mix(cloth, BLACK, 0.14);
  // The two posts on their wheeled feet, and the rail between them.
  for (const x of [x0 + 7, x1 - 7]) {
    m.b(x - 6, yc - 6, 3, x + 6, yc + 6, 4.6, STEEL);
    for (const dx of [-5, 5]) for (const dy of [-5, 5]) castor(m, x + dx, yc + dy, 3.2);
    m.tube([x, yc, 4.6], [x, yc, h], 1.2, STEEL, { segments: 10 });
  }
  m.tube([x0 + 7, yc, h - 1.2], [x1 - 7, yc, h - 1.2], 1.1, STEEL, { segments: 10 });
  // The cloth hung in pleats, each a panel a little in front of or behind the last, its hem a hand's width up.
  const step = 6;
  let i = 0;
  for (let x = x0 + 9; x < x1 - 9; x += step, i += 1) {
    const to = Math.min(x + step, x1 - 9);
    const off = i % 2 === 0 ? -1.1 : 1.1;
    m.b(x, yc + off - 0.6, 9, to, yc + off + 0.6, h - 4, i % 2 === 0 ? cloth : fold, {
      bare: true,
    });
    // Its ring on the rail.
    m.b(x + 2.4, yc - 0.6, h - 4, x + 3.6, yc + 0.6, h - 1.4, STEEL_DEEP, { bare: true });
  }
}

function dripStand(m: Builder, c: ModelContext): void {
  const { x0, y0, x1, y1 } = c.f.foot;
  const xc = (x0 + x1) / 2;
  const yc = (y0 + y1) / 2;
  const h = KIND_HEIGHT['drip-stand']!;
  const r = (x1 - x0) / 2 - 1.5;
  // The five-spoke base on its castors, the hub and the pole.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    const ex = xc + Math.cos(a) * r;
    const ey = yc + Math.sin(a) * r;
    m.tube([xc, yc, 4], [ex, ey, 3.4], 0.9, STEEL_DEEP, { segments: 6 });
    castor(m, ex, ey, 3.4);
  }
  m.cylinder(xc, yc, 2.6, 5.5, 2.2, 2.2, STEEL_DEEP);
  m.tube([xc, yc, 5], [xc, yc, h - 2], 0.9, STEEL, { segments: 10 });
  // Its two hooks at the top, a bag of fluid hanging from one with its label, the line looping down to the pump.
  for (const s of [-1, 1]) m.tube([xc, yc, h - 2], [xc + s * 5, yc, h - 4], 0.5, STEEL_DEEP);
  m.b(xc - 9, yc - 1.8, h - 26, xc - 2, yc + 1.8, h - 5, BAG, { glass: true });
  m.b(xc - 8.4, yc - 1.4, h - 25.5, xc - 2.6, yc + 1.4, h - 15, FLUID, { bare: true });
  m.b(xc - 7.5, yc + 1.8, h - 12, xc - 3.5, yc + 2.1, h - 8, WHITE, { bare: true });
  m.tube([xc - 5.5, yc, h - 26], [xc - 2, yc + 2, h - 40], 0.3, FLUID);
  m.tube([xc - 2, yc + 2, h - 40], [xc + 4, yc + 3, h - 44], 0.3, FLUID);
  // The pump clamped to the pole, its screen lit and a button.
  const pz = h - 52;
  m.b(xc + 1, yc - 3, pz, xc + 10, yc + 3, pz + 11, c.t.seat, { top: mix(c.t.seat, WHITE, 0.1) });
  m.b(xc + 2.2, yc + 3, pz + 6, xc + 8.8, yc + 3.4, pz + 9.6, SCREEN, { bare: true });
  m.b(xc + 3.2, yc + 3.4, pz + 7.2, xc + 7, yc + 3.6, pz + 8.4, LIT, { bare: true });
  m.b(xc + 4.6, yc + 3, pz + 2, xc + 6.4, yc + 3.6, pz + 3.8, 0x38bdf8, { bare: true });
}

function wheelchair(m: Builder, c: ModelContext): void {
  const { x0, y0, x1, y1 } = c.f.foot;
  const fabric = c.t.seat;
  const fold = mix(fabric, BLACK, 0.18);
  const w = (x1 - x0) / 2;
  const xc = (x0 + x1) / 2;
  const seatY0 = y0 + 4;
  const seatY1 = y0 + (y1 - y0) * 0.58;
  const wheelY0 = y0 + (y1 - y0) * 0.3;
  const r = 13;
  // The big wheels either side, their hand rims outside them.
  for (const s of [-1, 1]) wheelY(m, xc + s * (w - 2), wheelY0, r, r, true);
  // The frame each side: along under the seat, up the back to the push handles with their grips, down to the castor.
  const fx = w - 6;
  for (const s of [-1, 1]) {
    const x = xc + s * fx;
    m.tube([x, seatY0, 12], [x, seatY1 + 4, 12], 0.8, STEEL);
    m.tube([x, seatY0, 12], [x, y0 + 1, 34], 0.8, STEEL);
    m.tube([x, y0 + 1, 34], [x, y0 - 4, 34.5], 1.1, TYRE);
    m.tube([x, seatY1 + 4, 12], [x, y1 - 6, 4], 0.8, STEEL);
    castor(m, x, y1 - 6, 4);
    // The leg rest down to its footplate.
    m.tube([xc + s * (fx - 4), seatY1, 14], [xc + s * (fx - 4), y1 - 2, 4.5], 0.7, STEEL);
    m.b(xc + s * 2, y1 - 8, 3.6, xc + s * (fx - 1), y1, 4.6, TYRE);
    // The arm rest on its two posts.
    m.b(x - 1.4, seatY0 + 2, 22, x + 1.4, seatY1 - 2, 23.6, TYRE);
    for (const y of [seatY0 + 4, seatY1 - 4]) m.tube([x, y, 14], [x, y, 22], 0.5, STEEL);
  }
  // The sling seat and back in the fabric.
  m.b(xc - fx + 1, seatY0, 13.4, xc + fx - 1, seatY1, 15.6, fold, { top: fabric });
  m.b(xc - fx + 1, y0 + 1.6, 16, xc + fx - 1, y0 + 3.6, 32, fold, { front: fabric });
}

export const CARE_MODELS: ModelTable = {
  'bedside-cabinet': bedsideCabinet,
  'privacy-curtain': privacyCurtain,
  'drip-stand': dripStand,
  wheelchair,
};
