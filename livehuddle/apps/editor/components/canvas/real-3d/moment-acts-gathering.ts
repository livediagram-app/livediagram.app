// Real 3D's moments for the gathering pieces (docs/specs/009-elements/gathering-pieces.md "Balloons", "Team Garden";
// 3d-engine.md "Moments"): the Balloons' burst, the balloons popping and about sixty flakes of confetti fluttering
// down round the weight, and the Team Garden's watering, sparkling drops falling into its bed. Neither plays on a
// walk up (piece-moments.ts PLAYED_ONLY_KINDS): a burst or a watering plays them, on every screen. Each flake's colour,
// place and path come from the piece's id and its index, so every screen draws the same confetti.

import * as THREE from 'three';
import { RISE } from '@/lib/real-3d/models/kit';
import {
  BALLOON_COLOURS,
  BALLOON_R,
  BALLOON_SPOTS,
  balloonsWeight,
  gardenSpots,
} from '@/lib/real-3d/models/gathering';
import {
  BALL_GEO,
  BOX_GEO,
  glowMaterial,
  inPlace,
  litMaterial,
  pulse,
  rand,
  span,
  type MomentAct,
} from './moment-fx-kit';

/** The confetti's flakes (blueprint CONFETTI_FLAKES). */
export const CONFETTI_FLAKES = 60;
const DROPS = 14;

/** A number from a piece's id, so its confetti is its own and the same on every screen. */
export function idSeed(id: string): number {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100_003;
  return h;
}

const balloons: MomentAct = {
  // The balloons pop (a flash where each was), then the confetti falls; the weight stays.
  motion: () => 'still',
  // The lifted copy leaves out the ribbons and balloons: everything above the gift.
  hide: () => (_x, _y, z) => z > 11 * RISE,
  bits: (c) => {
    const w = balloonsWeight(c);
    const seed = idSeed(c.el.id);
    BALLOON_SPOTS.forEach((b, i) => {
      const pm = glowMaterial(0xffffff);
      const pop = new THREE.Mesh(BALL_GEO, pm);
      const at = c.p(w.x + b.dx, w.y + b.dy);
      c.add(pop, pm, (t, o) => {
        const u = span(t, 0.02 + i * 0.03, 0.12 + i * 0.03);
        if (u <= 0 || u >= 1) return 0;
        o.position.set(at.x, at.y, b.z * RISE);
        o.scale.setScalar(BALLOON_R * (0.9 + u * 0.8));
        return 0.8 * (1 - u);
      });
    });
    for (let i = 0; i < CONFETTI_FLAKES; i++) {
      const r = (k: number) => rand(seed + i * 13 + k);
      const colour = BALLOON_COLOURS[Math.floor(r(1) * BALLOON_COLOURS.length)]!;
      const fm = litMaterial(colour);
      const flake = new THREE.Mesh(BOX_GEO, fm);
      flake.scale.set(2.4, 1.4, 0.25);
      const angle = r(2) * Math.PI * 2;
      const reach = 6 + r(3) * 30;
      const z0 = 70 + r(4) * 34;
      const spin = 4 + r(5) * 8;
      const delay = 0.08 + r(6) * 0.12;
      const sx = w.x + Math.cos(angle) * reach;
      const sy = w.y + Math.sin(angle) * reach * 0.6;
      c.add(flake, fm, (t, o) => {
        const u = span(t, delay, 1);
        if (u <= 0 || u >= 1) return 0;
        const at = c.q(sx + Math.sin(u * spin) * 3, sy);
        o.position.set(at.x, at.y, Math.max(0.3, z0 * (1 - u)) * RISE);
        o.rotation.set(u * spin, u * spin * 0.7, 0);
        return u > 0.85 ? (1 - u) / 0.15 : 1;
      });
    }
  },
};

const gardenBed: MomentAct = {
  // Watered: drops fall from above each plant into the soil, and a sparkle winks where each lands.
  motion: inPlace,
  bits: (c) => {
    const s = gardenSpots(c);
    const seed = idSeed(c.el.id);
    for (let i = 0; i < DROPS; i++) {
      const x = s.xs[i % s.xs.length]! + (rand(seed + i) - 0.5) * 8;
      const y = s.y + (rand(seed + i * 7) - 0.5) * 10;
      const at = c.p(x, y);
      const delay = rand(seed + i * 3) * 0.4;
      const dm = glowMaterial(0x7dd3fc);
      const drop = new THREE.Mesh(BALL_GEO, dm);
      c.add(drop, dm, (t, o) => {
        const u = span(t, delay, delay + 0.4);
        if (u <= 0 || u >= 1) return 0;
        o.position.set(at.x, at.y, (s.soil + 30 * (1 - u)) * RISE);
        o.scale.set(0.7, 0.7, 1.2);
        return 0.9;
      });
      const km = glowMaterial(0xfef9c3);
      const spark = new THREE.Mesh(BALL_GEO, km);
      c.add(spark, km, (t, o) => {
        const k = pulse(t, delay + 0.38, delay + 0.6);
        if (k <= 0) return 0;
        o.position.set(at.x, at.y, (s.soil + 1.5) * RISE);
        o.scale.setScalar(1.4 * k);
        return k;
      });
    }
  },
};

export const GATHERING_ACTS = { balloons, 'garden-bed': gardenBed } satisfies Record<
  string,
  MomentAct
>;
