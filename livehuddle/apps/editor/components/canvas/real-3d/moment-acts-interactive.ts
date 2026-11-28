// Real 3D's walk-up moments for four interactive pieces (docs/specs/008-canvas/3d-engine.md "Moments", its table;
// the owner, 2026-11-28), played in the scene only: the Jukebox's lights pulse and notes rise, the Arcade Machine's
// screen flashes and its joystick wiggles, the Coffee Machine puffs steam, and a ball bounces across the Ping-Pong
// Table's net and back. Each builds its few meshes when it starts and places them by time alone.

import * as THREE from 'three';
import { KIND_HEIGHT, RISE } from '@/lib/real-3d/models/kit';
import {
  BALL_GEO,
  BOX_GEO,
  damp,
  framed,
  glowMaterial,
  inPlace,
  pulse,
  RING_GEO,
  shiver,
  solidMaterial,
  span,
  still,
  type MomentAct,
  type MomentCtx,
} from './moment-fx-kit';

/** The upper half of a thin torus, about its middle in its own plane: the jukebox's arch of light. */
const ARCH_GEO = new THREE.TorusGeometry(1, 0.08, 6, 24, Math.PI);

/** The jukebox's arch as its model builds it (models/jukebox.ts): its middle height and its lit tube's radius. */
const JUKEBOX_ARCH_RISE = 29;
const JUKEBOX_TUBE = 24.5;

const jukebox: MomentAct = {
  motion: inPlace,
  bits: (c) => {
    const { x0, x1, y0, y1 } = c.f.foot;
    const h = KIND_HEIGHT.jukebox!;
    const zc = h - JUKEBOX_ARCH_RISE;
    const sx = (x1 - x0) / 60;
    const front = y0 + (y1 - y0) * (23.6 / 24) + 0.6;
    // Three beats of light: the arch, then the side tubes a moment behind it.
    const beat = (t: number, lag: number) =>
      Math.max(
        pulse(t, 0.04 + lag, 0.3 + lag),
        pulse(t, 0.32 + lag, 0.58 + lag),
        pulse(t, 0.6 + lag, 0.86 + lag),
      );
    // Added onto what is behind, so the lit tube flares brighter rather than being painted over.
    const am = glowMaterial(0xffe9b0);
    am.side = THREE.DoubleSide;
    am.blending = THREE.AdditiveBlending;
    const ring = new THREE.Mesh(ARCH_GEO, am);
    ring.scale.set(JUKEBOX_TUBE * sx, JUKEBOX_TUBE * RISE, 8);
    const { outer, inner } = framed(c, ring);
    inner.rotation.x = Math.PI / 2;
    const mid = c.p(0, front);
    c.add(
      outer,
      am,
      (t, o) => {
        o.position.set(mid.x, mid.y, zc * RISE);
        return 0.85 * beat(t, 0);
      },
      'jukebox-arch',
    );
    for (const s of [-1, 1]) {
      const tm = glowMaterial(0xffd27a);
      tm.blending = THREE.AdditiveBlending;
      const tube = new THREE.Mesh(BOX_GEO, tm);
      tube.scale.set(4 * sx, 1.2, (zc - 6) * RISE);
      tube.rotation.z = c.f.yaw;
      const at = c.p(s * JUKEBOX_TUBE * sx, front);
      c.add(tube, tm, (t, o) => {
        o.position.set(at.x, at.y, ((zc + 6) / 2) * RISE);
        return 0.8 * beat(t, 0.06);
      });
    }
    // Three notes rise from the arch's top and drift toward you, swaying as they go.
    const colours = [0xfde047, 0xf472b6, 0x67e8f9];
    const toward = { x: -c.away.x, y: -c.away.y };
    colours.forEach((colour, i) => {
      const nm = glowMaterial(colour);
      const note = new THREE.Group();
      const head = new THREE.Mesh(BALL_GEO, nm);
      head.scale.set(2.6, 1.8, 2);
      const stem = new THREE.Mesh(BOX_GEO, nm);
      stem.scale.set(0.6, 0.6, 6.4);
      stem.position.set(2.3, 0, 3.3);
      note.add(head, stem);
      note.rotation.z = c.f.yaw;
      const from = c.p((i - 1) * 7 * sx, (y0 + y1) / 2);
      const delay = i * 0.2;
      c.add(
        note,
        nm,
        (t, o) => {
          const u = span(t, 0.06 + delay, 0.66 + delay);
          if (u <= 0 || u >= 1) return 0;
          const sway = Math.sin(u * Math.PI * 3 + i) * 2.5;
          o.position.set(
            from.x + toward.x * 12 * u + toward.y * sway,
            from.y + toward.y * 12 * u - toward.x * sway,
            (h + 3) * RISE + u * 26,
          );
          return u < 0.15 ? u / 0.15 : u > 0.7 ? (1 - u) / 0.3 : 1;
        },
        `note-${i}`,
      );
    });
  },
};

/** The arcade's model on its drawing's grid (models/storage.ts): 64 across, 108 down, its top at 4, 72 tall. */
function arcadeGrid(c: MomentCtx) {
  const s = c.f.W / 64;
  const k = KIND_HEIGHT['arcade-machine']! / 104;
  return { s, x: (ax: number) => (ax - 32) * s, z: (ay: number) => (108 - ay) * k };
}

const arcade: MomentAct = {
  // Held still, its stick left out of the lifted copy: the moment's own stick wiggles in its place.
  motion: still,
  hide: (c) => {
    const g = arcadeGrid(c);
    const base = g.z(62);
    const at = c.p(g.x(20), c.f.foot.y1 - 2);
    const r = 3.4 * Math.max(1, g.s);
    return (x, y, z, side) =>
      side < 8 &&
      z > (base + 0.2) * RISE &&
      z < (base + 6.5) * RISE &&
      Math.hypot(x - at.x, y - at.y) < r;
  },
  bits: (c) => {
    const g = arcadeGrid(c);
    const { y1 } = c.f.foot;
    // The screen flashes white, cyan and pink.
    const screenAt = c.p(0, y1 - 4 + 1.5);
    const top = g.z(28);
    const bottom = g.z(54);
    [
      [0xffffff, 0.02, 0.24],
      [0x67e8f9, 0.22, 0.46],
      [0xf472b6, 0.44, 0.68],
      [0xffffff, 0.66, 0.9],
    ].forEach(([colour, a, b], i) => {
      const fm = glowMaterial(colour!);
      const flash = new THREE.Mesh(BOX_GEO, fm);
      flash.scale.set(36 * g.s, 0.4, (top - bottom) * RISE);
      flash.rotation.z = c.f.yaw;
      c.add(
        flash,
        fm,
        (t, o) => {
          o.position.set(screenAt.x, screenAt.y, ((top + bottom) / 2) * RISE);
          return 0.85 * pulse(t, a!, b!);
        },
        i === 0 ? 'arcade-flash' : undefined,
      );
    });
    // The joystick wiggles side to side about its foot and settles.
    const base = g.z(62);
    const sm = solidMaterial(0x334155);
    const stick = new THREE.Group();
    const shaft = new THREE.Mesh(BOX_GEO, sm);
    shaft.scale.set(2 * g.s, 2, 3 * RISE);
    shaft.position.z = 1.5 * RISE;
    const bm = solidMaterial(0xd23030);
    const ball = new THREE.Mesh(BALL_GEO, bm);
    ball.scale.set(2.5 * g.s, 1.5, 1.25 * RISE);
    ball.position.z = 4.25 * RISE;
    stick.add(shaft, ball);
    const { outer, inner } = framed(c, stick);
    const at = c.p(g.x(20), y1 - 2);
    c.add(
      outer,
      sm,
      (t, o) => {
        o.position.set(at.x, at.y, base * RISE);
        inner.rotation.y = 0.45 * damp(t, 3, 2.6);
        return 1;
      },
      'joystick',
    );
  },
};

const coffee: MomentAct = {
  // A little shiver as it brews, and four puffs of steam rise from the cup and spread.
  motion: shiver(0.012),
  bits: (c) => {
    const cupTop = KIND_HEIGHT['kitchen-counter']! + 5;
    const cup = c.p(0, c.f.foot.y0 + 2 + 20 + 4);
    for (let i = 0; i < 4; i++) {
      const mat = glowMaterial(0xffffff);
      const puff = new THREE.Mesh(BALL_GEO, mat);
      const delay = i * 0.16;
      c.add(
        puff,
        mat,
        (t, o) => {
          const u = (t - 0.04 - delay) / 0.5;
          if (u <= 0 || u >= 1) return 0;
          const sway = Math.sin(u * 6 + i * 1.7) * 2.2;
          o.position.set(cup.x + sway, cup.y, (cupTop + u * 26) * RISE);
          o.scale.setScalar(1.2 + u * 3.6);
          return 0.65 * (1 - u) * Math.min(1, u * 6);
        },
        `steam-${i}`,
      );
    }
  },
};

/** The ping-pong table as its model builds it (models/outdoor-games.ts): its top's height and half-length. */
const TABLE_TOP = KIND_HEIGHT['ping-pong-table']!;

/** A ball's flight: from (x0, z0) to (x1, z1) along the table, rising `lift` over the straight line at its middle. */
type Hop = { x0: number; z0: number; x1: number; z1: number; lift: number };

/** The rally, from your end: a bounce on your half, over the net, a bounce on the far half, and back. */
export function pongRally(near: -1 | 1): Hop[] {
  const H = TABLE_TOP;
  const n = near;
  return [
    { x0: n * 56, z0: H + 9, x1: n * 24, z1: H, lift: 2 },
    { x0: n * 24, z0: H, x1: -n * 28, z1: H, lift: 13 },
    { x0: -n * 28, z0: H, x1: -n * 58, z1: H + 9, lift: 3 },
    { x0: -n * 58, z0: H + 9, x1: -n * 24, z1: H, lift: 2 },
    { x0: -n * 24, z0: H, x1: n * 28, z1: H, lift: 13 },
    { x0: n * 28, z0: H, x1: n * 58, z1: H + 9, lift: 3 },
  ];
}

const RALLY = [0.04, 0.94] as const;

/** Where the ball is along the table (x) and how high (z) at time t, or null before and after the rally. */
export function rallyAt(hops: readonly Hop[], t: number): { x: number; z: number } | null {
  const u = (t - RALLY[0]) / (RALLY[1] - RALLY[0]);
  if (u < 0 || u > 1) return null;
  const f = Math.min(hops.length - 1e-9, u * hops.length);
  const hop = hops[Math.floor(f)]!;
  const v = f - Math.floor(f);
  return {
    x: hop.x0 + (hop.x1 - hop.x0) * v,
    z: hop.z0 + (hop.z1 - hop.z0) * v + 4 * hop.lift * v * (1 - v),
  };
}

const pingPong: MomentAct = {
  motion: inPlace,
  bits: (c) => {
    const hops = pongRally(c.near);
    const mat = solidMaterial(0xfb923c);
    const ball = new THREE.Mesh(BALL_GEO, mat);
    ball.scale.set(1.8, 1.8, 1.8 * RISE);
    ball.castShadow = true;
    c.add(
      ball,
      mat,
      (t, o) => {
        const at = rallyAt(hops, t);
        if (!at) return 0;
        // A little across the table and back, as a real rally wanders.
        const p = c.q(at.x, Math.sin(at.x / 18) * 6);
        o.position.set(p.x, p.y, (at.z + 1.8) * RISE);
        return 1;
      },
      'pong-ball',
    );
    // A ring flashes where each bounce lands on the table.
    const n = hops.length;
    hops.forEach((hop, i) => {
      if (hop.z1 !== TABLE_TOP) return;
      const rm = glowMaterial(0xffffff);
      const ring = new THREE.Mesh(RING_GEO, rm);
      const at = c.p(hop.x1, Math.sin(hop.x1 / 18) * 6);
      const land = RALLY[0] + ((i + 1) / n) * (RALLY[1] - RALLY[0]);
      c.add(ring, rm, (t, o) => {
        const k = pulse(t, land - 0.01, land + 0.12);
        o.position.set(at.x, at.y, (TABLE_TOP + 0.3) * RISE);
        o.scale.set(2 + k * 3, 2 + k * 3, 1);
        return 0.7 * k;
      });
    });
  },
};

export const INTERACTIVE_ACTS = {
  jukebox,
  'arcade-machine': arcade,
  'coffee-machine': coffee,
  'ping-pong-table': pingPong,
} as const;
