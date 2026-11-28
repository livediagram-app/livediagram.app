// The parts Real 3D's piece moments share (docs/specs/008-canvas/3d-engine.md "Moments"): what a kind's moment is
// (how the piece itself moves and the bits it plays), the moment's context, the few shapes its bits are made of (made
// once for the page's life) and their materials. Each kind's own moment is in moment-acts-*.ts; moment-fx.ts plays them.

import * as THREE from 'three';
import type { Element } from '@livehuddle/document';
import type { MomentKind } from '@/lib/piece-moments';
import { frameToCanvas, type PieceBox, type PieceFrame } from '@/lib/real-3d/piece-frame';

/** A bit's place at time t (0..1 of the moment); returns its opacity (0 hides it). */
export type BitAt = (t: number, o: THREE.Object3D) => number;

/** How the lifted piece moves about its base's middle at time t. */
export type Move = (t: number, g: THREE.Group) => void;

export type MomentCtx = {
  el: Element;
  kind: MomentKind;
  box: PieceBox;
  /** The piece's frame: on its wall for a wall piece, as its model is built. */
  f: PieceFrame;
  /** The frame's middle on the canvas. */
  cx: number;
  cy: number;
  /** Its kind's height. */
  H: number;
  /** Away from you across the canvas, a unit vector. */
  away: { x: number; y: number };
  feet: { x: number; y: number } | null;
  /** Your end along the piece's front (its frame's x): -1 or 1. */
  near: -1 | 1;
  /** Adds a bit to the scene for the moment; `name` lets a test find it. */
  add: (
    obj: THREE.Object3D,
    mat: THREE.Material & { opacity: number },
    at: BitAt,
    name?: string,
  ) => void;
  /** A point of the piece's frame on the canvas. */
  p: (x: number, y: number) => { x: number; y: number };
  /** The same, into one scratch point and with nothing made: for a bit's place each frame, read at once. */
  q: (x: number, y: number) => { x: number; y: number };
};

/**
 * A kind's moment: how the piece itself moves (`'still'` lifts it out and holds it, so the bits can stand in for the
 * parts `hide` leaves out of the lifted copy; `null` leaves it in place), and the bits it plays.
 */
export type MomentAct = {
  motion: (c: MomentCtx) => Move | 'still' | null;
  bits?: (c: MomentCtx) => void;
  /** The lifted copy's triangles to leave out, by their middle on the canvas and the longest of their sides. */
  hide?: (c: MomentCtx) => (x: number, y: number, z: number, side: number) => boolean;
};

export const damp = (t: number, hz: number, k = 3.2) =>
  Math.exp(-k * t) * Math.sin(Math.PI * 2 * hz * t);
export const clamp01 = (u: number) => (u < 0 ? 0 : u > 1 ? 1 : u);
export const easeOut = (u: number) => 1 - (1 - u) ** 3;
export const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
/** 0..1 over [a, b] of the moment. */
export const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
/** A one-shot rise and fall over [a, b]: 0 outside, 1 at its middle. */
export const pulse = (t: number, a: number, b: number) =>
  t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI);

export const rand = (seed: number) => {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function glowMaterial(colour: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: colour,
    transparent: true,
    depthWrite: false,
    opacity: 1,
  });
}

export function litMaterial(colour: number): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({
    color: colour,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1,
  });
}

/** A solid part (a ball, a can, a dart): lit, opaque, so it sorts like the pieces. */
export function solidMaterial(colour: number): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ color: colour, opacity: 1 });
}

export const LEAF_GEO = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, -3, 0, 2, 0, 0.4, 0, 3, 0, 0, -3, 0, 0, 3, 0, -2, 0, 0.4],
      3,
    ),
  );
  g.computeVertexNormals();
  return g;
})();
export const BALL_GEO = new THREE.SphereGeometry(1, 10, 8);
export const RING_GEO = new THREE.RingGeometry(0.78, 1, 48);
export const COIN_GEO = new THREE.CylinderGeometry(2.2, 2.2, 0.5, 20);
/** A unit box about its middle: a page, a book, a dart's shaft, a door. */
export const BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
/** A unit can standing up the z axis, about its middle. */
export const CAN_GEO = new THREE.CylinderGeometry(0.5, 0.5, 1, 12).rotateX(Math.PI / 2);
/** An open band round the z axis, about its middle: a pillar's band of light. */
export const BAND_GEO = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).rotateX(Math.PI / 2);
export const WING_GEO = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, 0, 3.4, 2.2, 0, 3, -1.8, 0], 3),
  );
  g.computeVertexNormals();
  return g;
})();

/** The canvas point of a frame point, for a context: `frameToCanvas` bound to its frame. */
export const framePoint = (f: PieceFrame) => (x: number, y: number) => frameToCanvas(f, x, y);

/** `framePoint` into one scratch point, so a bit placed each frame makes nothing. */
export function frameScratch(f: PieceFrame): (x: number, y: number) => { x: number; y: number } {
  const c = Math.cos(f.yaw);
  const s = Math.sin(f.yaw);
  const out = { x: 0, y: 0 };
  return (x, y) => {
    out.x = f.cx + x * c - y * s;
    out.y = f.cy + x * s + y * c;
    return out;
  };
}

/** The piece tilts about its base away from you and settles: a turn about the axis across your line. */
export const rock =
  (a: number) =>
  (c: MomentCtx): Move =>
  (t, g) => {
    const r = a * damp(t, 1.6);
    g.rotation.set(-c.away.y * r, c.away.x * r, 0);
  };
/** A quick small shiver about its upright. */
export const shiver =
  (a = 0.035) =>
  (): Move =>
  (t, g) => {
    const r = a * damp(t, 7, 4.5);
    g.rotation.set(0, r, r * 0.5);
  };
/** A little hop and squash, and it settles. */
export const bump = (): Move => (t, g) => {
  const k = t < 0.3 ? Math.sin((t / 0.3) * Math.PI) : 0;
  g.position.z = k * 1.6;
  g.scale.set(1 + k * 0.015, 1 + k * 0.015, 1 - k * 0.02);
};
/** A shudder from `at` on (a dart landing): a small fast wobble that dies away. */
export const shudder =
  (at: number, a = 0.02) =>
  (): Move =>
  (t, g) => {
    const u = t < at ? 0 : (t - at) / (1 - at);
    const r = u > 0 ? a * damp(u, 6, 5) : 0;
    g.rotation.set(r, 0, r * 0.6);
  };
export const still = (): 'still' => 'still';
export const inPlace = (): null => null;

/**
 * A part placed in the piece's own frame: `outer` stands at a canvas point turned to the frame, `inner` (inside it)
 * takes the part's own turn in frame terms (x across the front, y out of it, z up), and `obj` hangs in `inner`.
 */
export function framed(
  c: MomentCtx,
  obj: THREE.Object3D,
): { outer: THREE.Group; inner: THREE.Group } {
  const outer = new THREE.Group();
  const inner = new THREE.Group();
  outer.rotation.z = c.f.yaw;
  inner.add(obj);
  outer.add(inner);
  return { outer, inner };
}
