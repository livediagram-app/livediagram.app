// Real 3D's Jukebox (docs/specs/009-elements/social-pieces.md "Jukebox" "In 3D", 3d-engine.md "Block models"): a
// deep cabinet in its own footprint and height, its arched top a solid curve front to back. A thick gold arch frames
// a recessed window with a record on its turntable, the tone arm across it and a rack of records behind, under
// glass; chrome-faced pillars stand proud at each side, a lit amber tube up each and round the arch; below, a chrome
// selector panel with its buttons, then the lit speaker grille behind chrome bars, on a chrome plinth. A plain back
// with vents. Built in its frame: x across its front, y from its back to its front (+y), z up.

import { shade, type Rgb, type Vec3 } from '../mesh-builder';
import { KIND_HEIGHT, mix, type Builder, type ModelTable } from './kit';

const RED = 0xae2244;
const DEEP = 0x801b3a;
const GOLD = 0xdeb241;
const CHROME = 0xe2e8f0;
const STEEL = 0x94a3b8;
const INK = 0x1f2937;
const VINYL = 0x111827;
const AMBER = 0xffb347;
const GRILLE = 0xff7a45;
const CREAM = 0xfef3c7;
const INSIDE = 0x3b1f3f;
const GLASS = 0xcfe6f3;
const WHITE = 0xffffff;

/** How much brighter than lit a glowing part is (as a lamp's shade, lamps.ts): lit from within. */
const GLOW = 1.6;
/** Segments round the arch. */
const ARC = 16;

/** Builds `draw`'s parts over-bright, so they read lit from within on every side. */
function glowing(m: Builder, draw: () => void): void {
  const from = m.colours.length;
  draw();
  for (let i = from; i < m.colours.length; i++) m.colours[i]! *= GLOW;
}

type Arch = {
  /** The arch's middle height: its curve rises from here. */
  zc: number;
  /** Its inner and outer half-widths (x) and rises (z); an inner of 0 is a solid half-disc. */
  rxIn: number;
  rzIn: number;
  rxOut: number;
  rzOut: number;
  /** Its depth, from its back face to its front. */
  ya: number;
  yb: number;
  colour: Rgb;
  glass?: boolean;
  /** Leaves out the back face (one against something already). */
  noBack?: boolean;
};

/**
 * A half-elliptical arch band extruded from front to back: its front and back faces between the inner and outer
 * curves, and its outer and inner curved faces, smooth round. A solid half-disc when the inner is 0.
 */
function arch(m: Builder, a: Arch): void {
  const rgb = shade(a.colour, 1);
  const pt = (rx: number, rz: number, t: number, y: number): Vec3 => [
    rx * Math.cos(t),
    y,
    a.zc + rz * Math.sin(t),
  ];
  const nOut = (rx: number, rz: number, t: number): Vec3 => {
    const x = Math.cos(t) / rx;
    const z = Math.sin(t) / rz;
    const l = Math.hypot(x, z) || 1;
    return [x / l, 0, z / l];
  };
  const front: Vec3 = [0, 1, 0];
  const back: Vec3 = [0, -1, 0];
  const solid = a.rxIn <= 0;
  for (let i = 0; i < ARC; i++) {
    const t0 = (i / ARC) * Math.PI;
    const t1 = ((i + 1) / ARC) * Math.PI;
    for (const [y, n] of [
      [a.yb, front],
      [a.ya, back],
    ] as const) {
      if (n === back && a.noBack) continue;
      const o0 = pt(a.rxOut, a.rzOut, t0, y);
      const o1 = pt(a.rxOut, a.rzOut, t1, y);
      if (solid) {
        m.tri([0, y, a.zc], o0, o1, n, n, n, rgb, a.glass);
        continue;
      }
      const i0 = pt(a.rxIn, a.rzIn, t0, y);
      const i1 = pt(a.rxIn, a.rzIn, t1, y);
      m.tri(i0, o0, o1, n, n, n, rgb, a.glass);
      m.tri(i0, o1, i1, n, n, n, rgb, a.glass);
    }
    if (a.glass) continue;
    // The outer curve, and the inner one facing in.
    const sides: [number, number, 1 | -1][] = [[a.rxOut, a.rzOut, 1]];
    if (!solid) sides.push([a.rxIn, a.rzIn, -1]);
    for (const [rx, rz, k] of sides) {
      const p0 = pt(rx, rz, t0, a.ya);
      const p1 = pt(rx, rz, t1, a.ya);
      const q0 = pt(rx, rz, t0, a.yb);
      const q1 = pt(rx, rz, t1, a.yb);
      const n0 = nOut(rx, rz, t0).map((v) => v * k) as unknown as Vec3;
      const n1 = nOut(rx, rz, t1).map((v) => v * k) as unknown as Vec3;
      m.tri(p0, p1, q1, n0, n1, n1, rgb);
      m.tri(p0, q1, q0, n0, n1, n0, rgb);
    }
  }
  if (a.glass) return;
  // Its outline along the outer curve, front and back, in the art's ink.
  for (let i = 0; i < ARC; i++) {
    const t0 = (i / ARC) * Math.PI;
    const t1 = ((i + 1) / ARC) * Math.PI;
    for (const y of a.noBack ? [a.yb] : [a.ya, a.yb])
      m.line(pt(a.rxOut, a.rzOut, t0, y), pt(a.rxOut, a.rzOut, t1, y));
  }
}

export const JUKEBOX_MODELS: ModelTable = {
  jukebox: (m, c) => {
    const { x0, y0, x1, y1 } = c.f.foot;
    const h = KIND_HEIGHT.jukebox!;
    // Built on a 60 by 24 plan (its footprint as placed), stretched to the footprint it has; heights as they are.
    const sx = (x1 - x0) / 60;
    const sy = (y1 - y0) / 24;
    const X = (u: number) => u * sx;
    const Y = (v: number) => y0 + v * sy;
    const rz = 29;
    const zc = h - rz;
    const win = 30;

    // The plinth, its chrome bumper, and the kick under it.
    m.b(X(-30), Y(0), 0, X(30), Y(24), 3, CHROME, { top: mix(CHROME, WHITE, 0.3) });
    m.b(X(-28), Y(23.6), 0.5, X(28), Y(24), 2.2, STEEL, { bare: true });
    m.tube([X(-29), y1 - 0.9, 3], [X(29), y1 - 0.9, 3], 0.9, CHROME, { segments: 8 });

    // The cabinet's deep back half, its arched top a solid curve.
    m.b(X(-29), Y(0.5), 3, X(29), Y(13), zc, RED, { sharp: true });
    arch(m, { zc, rxIn: 0, rzIn: 0, rxOut: X(29), rzOut: rz, ya: Y(0.5), yb: Y(13), colour: RED });

    // The pillars standing proud at each side, chrome-faced, a lit amber tube up each.
    for (const s of [-1, 1]) {
      const [a, b] = s < 0 ? [X(-29.5), X(-20)] : [X(20), X(29.5)];
      m.b(a, Y(13), 3, b, Y(22.5), zc, DEEP, { front: CHROME, sharp: true });
      glowing(m, () =>
        m.b(s * X(23.5), Y(22.5), 6, s * X(25.5), Y(23.3), zc, AMBER, { bare: true }),
      );
      m.b(s * X(21), Y(22.5), 4, s * X(28.5), Y(23.6), 6, GOLD);
    }

    // The arch frame: thick gold round the window, a chrome lip at its front edge, the lit tube round it.
    arch(m, {
      zc,
      rxIn: X(20),
      rzIn: 20,
      rxOut: X(29.5),
      rzOut: rz,
      ya: Y(13),
      yb: Y(22.5),
      colour: GOLD,
      noBack: true,
    });
    arch(m, {
      zc,
      rxIn: X(27.6),
      rzIn: 27.2,
      rxOut: X(29.5),
      rzOut: rz,
      ya: Y(22.5),
      yb: Y(23.5),
      colour: CHROME,
      noBack: true,
    });
    glowing(m, () =>
      arch(m, {
        zc,
        rxIn: X(23.5),
        rzIn: 23.5,
        rxOut: X(25.5),
        rzOut: 25.5,
        ya: Y(22.5),
        yb: Y(23.3),
        colour: AMBER,
        noBack: true,
      }),
    );

    // The window: its dark inside, the rack of records at the back, the record on its turntable, the tone arm.
    m.b(X(-20), Y(12.6), win, X(20), Y(13.2), zc, INSIDE, { bare: true });
    arch(m, {
      zc,
      rxIn: 0,
      rzIn: 0,
      rxOut: X(20),
      rzOut: 20,
      ya: Y(12.6),
      yb: Y(13.2),
      colour: INSIDE,
      noBack: true,
    });
    for (let k = 0; k < 7; k++) {
      const u = -15 + k * 5;
      m.b(X(u - 0.6), Y(13.2), 47, X(u + 0.6), Y(14.6), 57 - Math.abs(k - 3), k % 2 ? INK : VINYL, {
        bare: true,
      });
    }
    m.b(X(-13), Y(13.2), win, X(13), Y(19.5), win + 3, STEEL, { top: mix(STEEL, WHITE, 0.25) });
    const ry = Y(16);
    m.tube([0, ry, 43], [0, ry + 0.6, 43], 9.5, VINYL, { segments: 24 });
    m.tube([0, ry + 0.6, 43], [0, ry + 0.8, 43], 3.2, 0xd23030, { segments: 16 });
    m.tube([X(14), Y(17.5), 52], [X(4.5), ry + 1, 46.5], 0.7, CHROME, { segments: 6 });
    m.c(X(14), Y(17.5), 2.6, 2.6, 50.5, 53.5, GOLD);
    // The glass over it all.
    m.b(X(-20), Y(21.8), win, X(20), Y(22.2), zc, GLASS, { glass: true });
    arch(m, {
      zc,
      rxIn: 0,
      rzIn: 0,
      rxOut: X(20),
      rzOut: 20,
      ya: Y(21.8),
      yb: Y(22.2),
      colour: GLASS,
      glass: true,
    });

    // The lower front: the selector panel and its buttons, then the lit grille behind its chrome bars.
    m.b(X(-20), Y(13), 3, X(20), Y(21), win, RED, { sharp: true });
    m.b(X(-18), Y(21), 23, X(18), Y(22), 29.4, CHROME);
    m.b(X(-15), Y(22), 27, X(15), Y(22.3), 28.6, CREAM, { bare: true });
    for (let k = 0; k < 8; k++) {
      const u = -14 + k * 4;
      m.b(X(u - 1.2), Y(22), 23.8, X(u + 1.2), Y(23.2), 25.8, k % 2 ? WHITE : 0xd23030);
    }
    glowing(m, () => m.b(X(-17), Y(21), 6, X(17), Y(21.4), 21, GRILLE, { bare: true }));
    for (let k = 0; k < 7; k++) {
      const u = -15 + k * 5;
      m.b(X(u - 0.6), Y(21.4), 6, X(u + 0.6), Y(22.2), 21, CHROME, { bare: true });
    }
    m.b(X(-18.5), Y(21), 21, X(18.5), Y(22.4), 22.5, GOLD);
    m.b(X(-18.5), Y(21), 4.5, X(18.5), Y(22.4), 6, GOLD);
    for (const s of [-1, 1]) m.b(s * X(17), Y(21), 6, s * X(18.5), Y(22.4), 21, GOLD);

    // The plain back: a vented service door.
    m.b(X(-13), Y(0.2), 8, X(13), Y(0.5), 30, mix(RED, INK, 0.25), { bare: true });
    for (let k = 0; k < 5; k++)
      m.b(X(-10), Y(0), 12 + k * 3.5, X(10), Y(0.2), 13.2 + k * 3.5, INK, { bare: true });
  },
};
