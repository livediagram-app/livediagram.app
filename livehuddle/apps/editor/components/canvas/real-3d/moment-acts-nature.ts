// Real 3D's moments for the garden, water, fire, steam and lamp pieces (docs/specs/008-canvas/3d-engine.md "Moments",
// its table): leaves off a tree or a plant, butterflies off a planter, a pebble into the Pond and a coin into the
// Fountain, a fire's flare and sparks, steam or a cold puff, a lamp's flicker and a car's lamps.

import * as THREE from 'three';
import { RISE } from '@/lib/real-3d/models/kit';
import { LAMP_SHADE_Z } from '@/lib/real-3d/models/lamps';
import { pondWaterHeight } from '@/lib/real-3d/models/pond';
import {
  BALL_GEO,
  COIN_GEO,
  glowMaterial,
  inPlace,
  LEAF_GEO,
  litMaterial,
  pulse,
  rand,
  RING_GEO,
  rock,
  shiver,
  WING_GEO,
  type MomentAct,
  type MomentCtx,
} from './moment-fx-kit';

function leaves(c: MomentCtx) {
  const { kind, cx, cy, away } = c;
  const n = kind === 'tree' ? 5 : 1;
  for (let i = 0; i < n; i++) {
    const mat = litMaterial(i === 2 ? 0xe2b33c : i % 2 ? 0x428c46 : 0x63ad5c);
    const leaf = new THREE.Mesh(LEAF_GEO, mat);
    leaf.scale.setScalar(kind === 'tree' ? 2.6 : 2);
    leaf.castShadow = true;
    const r0 = (kind === 'tree' ? 56 : 14) * (0.9 + rand(i + 1) * 0.15);
    // From the side of the crown facing you, so they fall in sight.
    const a0 = Math.atan2(-away.y, -away.x) + (rand(i + 7) - 0.5) * 2.2;
    const z0 = kind === 'tree' ? 95 + rand(i + 3) * 35 : 34;
    const delay = i * 0.08;
    c.add(
      leaf,
      mat,
      (t, o) => {
        const u = Math.max(0, (t - delay) / (1 - delay));
        o.position.set(
          cx + Math.cos(a0) * r0 + away.x * u * 26 + Math.sin(u * 9 + i) * 5,
          cy + Math.sin(a0) * r0 * 0.6 + away.y * u * 26,
          Math.max(0.5, z0 * (1 - u)),
        );
        o.rotation.set(u * 7 + i, u * 5, u * 9);
        return u < 0.8 ? 1 : (1 - u) / 0.2;
      },
      `leaf-${i}`,
    );
  }
}

function butterflies(c: MomentCtx) {
  const { cx, cy, away } = c;
  for (let i = 0; i < 2; i++) {
    const mat = litMaterial(i === 0 ? 0xf472b6 : 0xfde047);
    const fly = new THREE.Group();
    const l = new THREE.Mesh(WING_GEO, mat);
    const r = new THREE.Mesh(WING_GEO, mat);
    r.scale.x = -1;
    fly.add(l, r);
    fly.scale.setScalar(i === 0 ? 2.6 : 1.9);
    const delay = i * 0.25;
    c.add(
      fly,
      mat,
      (t, o) => {
        const u = Math.max(0, (t - delay) / (1 - delay));
        const flap = Math.sin(t * 90) * 0.9;
        l.rotation.y = flap;
        r.rotation.y = -flap;
        o.position.set(
          cx + away.x * u * 70 + Math.sin(u * 12) * 8,
          cy + away.y * u * 70 + Math.cos(u * 10) * 6,
          24 + u * 70 + Math.sin(u * 20) * 4,
        );
        return u === 0 ? 0 : u < 0.75 ? 1 : (1 - u) / 0.25;
      },
      `butterfly-${i}`,
    );
  }
}

/** A pebble (into the Pond) or a coin (into the Fountain) arcing in from your side, and two rings. */
function tossIn(c: MomentCtx) {
  const { kind, cx, cy, away, feet, box } = c;
  const coin = kind === 'fountain';
  const mat = coin ? litMaterial(0xe0b13e) : litMaterial(0x9ca3af);
  const thing = new THREE.Mesh(coin ? COIN_GEO : BALL_GEO, mat);
  if (!coin) thing.scale.set(3.6, 3, 2.4);
  else thing.scale.setScalar(1.6);
  const sx = feet ? feet.x : cx - away.x * 40;
  const sy = feet ? feet.y : cy - away.y * 40;
  // The Pond's water lies below the floor (models/pond.ts).
  const water = coin ? 9 : pondWaterHeight(box.width, box.height);
  c.add(
    thing,
    mat,
    (t, o) => {
      const u = Math.min(1, t / 0.5);
      o.position.set(
        sx + (cx - sx) * u,
        sy + (cy - sy) * u,
        14 + 60 * u * (1 - u) * 1.4 + (water - 14) * u,
      );
      o.rotation.set(u * 12, u * 4, 0);
      return u < 1 ? 1 : 0;
    },
    coin ? 'coin' : 'pebble',
  );
  for (let i = 0; i < 2; i++) {
    const rm = glowMaterial(0xffffff);
    const ring = new THREE.Mesh(RING_GEO, rm);
    c.add(ring, rm, (t, o) => {
      const u = (t - 0.5 - i * 0.14) / 0.42;
      if (u <= 0) return 0;
      const r = 3 + u * (coin ? 22 : 30);
      o.position.set(cx, cy, water + 0.3);
      o.scale.set(r, r, 1);
      return Math.max(0, 0.95 * (1 - u));
    });
  }
}

/** Stoked: the flames flare up and settle, and sparks rise. */
function stoked(c: MomentCtx) {
  const campfire = c.kind === 'campfire';
  const baseZ = campfire ? 8 : 18;
  const front = c.p(0, campfire ? 0 : c.f.D / 2 - 10);
  const fm = glowMaterial(0xfb923c);
  const flare = new THREE.Mesh(BALL_GEO, fm);
  c.add(
    flare,
    fm,
    (t, o) => {
      const k = pulse(t, 0, 0.7);
      o.position.set(front.x, front.y, baseZ + 4 + k * 6);
      o.scale.set(6 + k * 4, 4 + k * 2, 5 + k * 9);
      return 0.55 * k;
    },
    'flare',
  );
  for (let i = 0; i < 10; i++) {
    const mat = glowMaterial(i % 3 ? 0xf59e0b : 0xfde047);
    const spark = new THREE.Mesh(BALL_GEO, mat);
    spark.scale.setScalar(1.4);
    const dx = (rand(i + 11) - 0.5) * 14;
    const dy = (rand(i + 5) - 0.5) * 8;
    const delay = rand(i + 2) * 0.35;
    c.add(spark, mat, (t, o) => {
      const u = (t - delay) / 0.6;
      if (u <= 0 || u >= 1) return 0;
      o.position.set(front.x + dx + Math.sin(u * 8 + i) * 3, front.y + dy, baseZ + u * 46);
      return 1 - u;
    });
  }
}

/** Puffs of steam or cold air: soft white balls rising (or a fridge's sinking) and spreading. */
function puffs(c: MomentCtx) {
  const { kind, cx, cy, H } = c;
  const top = kind === 'hand-dryer' ? 40 : H + 4;
  for (let i = 0; i < 3; i++) {
    const mat = glowMaterial(kind === 'fridge' ? 0xdbeafe : 0xffffff);
    const puff = new THREE.Mesh(BALL_GEO, mat);
    const delay = i * 0.18;
    c.add(
      puff,
      mat,
      (t, o) => {
        const u = (t - delay) / 0.55;
        if (u <= 0 || u >= 1) return 0;
        o.position.set(cx + Math.sin(u * 5 + i) * 3, cy, top + u * (kind === 'fridge' ? -10 : 22));
        o.scale.setScalar(1.5 + u * 4);
        return 0.6 * (1 - u);
      },
      `puff-${i}`,
    );
  }
}

/** The lamp flickers: a warm halo round its shade goes off and on twice, then stays a beat. */
function flicker(c: MomentCtx) {
  const { kind, f, H } = c;
  const z = (LAMP_SHADE_Z[kind] ?? H) * RISE;
  const r = kind === 'floor-lamp' ? 20 : 12;
  const at = c.p(
    kind === 'desk-lamp' ? 9 : 0,
    kind === 'floor-lamp' ? (f.foot.y0 + f.foot.y1) / 2 : 0,
  );
  const mat = glowMaterial(0xffe2a0);
  const halo = new THREE.Mesh(BALL_GEO, mat);
  c.add(
    halo,
    mat,
    (t, o) => {
      o.position.set(at.x, at.y, z);
      o.scale.setScalar(r);
      const off = (t > 0.1 && t < 0.22) || (t > 0.34 && t < 0.44);
      return off
        ? 0
        : 0.32 * Math.sin(Math.min(1, t / 0.08) * (Math.PI / 2)) * (t > 0.6 ? (1 - t) / 0.4 : 1);
    },
    'halo',
  );
}

/** Unlocked: the car nearest you flashes its lamps twice. */
function headlamps(c: MomentCtx) {
  const { f, feet } = c;
  const xs = [44, 196].map((k) => f.foot.x0 + (f.foot.x1 - f.foot.x0) * (k / 240));
  const cars = xs.map((x) => c.p(x, 0));
  const pick = feet
    ? Math.hypot(cars[0]!.x - feet.x, cars[0]!.y - feet.y) <=
      Math.hypot(cars[1]!.x - feet.x, cars[1]!.y - feet.y)
      ? 0
      : 1
    : 0;
  const carX = xs[pick]!;
  const w = Math.min((f.foot.x1 - f.foot.x0) * (60 / 240), (f.foot.y1 - f.foot.y0) * 0.66 * 0.56);
  const noseY = f.foot.y0 + (f.foot.y1 - f.foot.y0) * (118 / 128);
  for (const s of [-1, 1]) {
    const p = c.p(carX + s * (w / 2 - 7), noseY);
    const mat = glowMaterial(0xfff7cc);
    const lamp = new THREE.Mesh(BALL_GEO, mat);
    c.add(lamp, mat, (t, o) => {
      o.position.set(p.x, p.y, 9);
      const on = (t > 0.05 && t < 0.22) || (t > 0.34 && t < 0.51);
      o.scale.setScalar(on ? 5 : 0.01);
      return on ? 0.85 : 0;
    });
  }
}

export const NATURE_ACTS = {
  tree: { motion: rock(0.07), bits: leaves },
  plant: { motion: shiver(), bits: leaves },
  'outdoor-plant': { motion: shiver(), bits: butterflies },
  pond: { motion: inPlace, bits: tossIn },
  fountain: { motion: inPlace, bits: tossIn },
  fireplace: { motion: inPlace, bits: stoked },
  campfire: { motion: inPlace, bits: stoked },
  kettle: { motion: shiver(), bits: puffs },
  fridge: { motion: inPlace, bits: puffs },
  'hand-dryer': { motion: shiver(), bits: puffs },
  'floor-lamp': { motion: rock(0.1), bits: flicker },
  'table-lamp': { motion: inPlace, bits: flicker },
  'desk-lamp': { motion: inPlace, bits: flicker },
  'car-park': { motion: inPlace, bits: headlamps },
} satisfies Record<string, MomentAct>;
