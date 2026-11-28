// Real 3D's moments for the game and outdoor pieces (docs/specs/008-canvas/3d-engine.md "Moments", its table): the
// Pool Table's break, the Foosball goal, a dart in the Dartboard, the Bar's clink, a Bike Rack's spinning wheel, the
// Swimming Pool's duck and the Column's sparrow. Each builds its few meshes when it starts and places them by time
// alone, with nothing made per frame.

import * as THREE from 'three';
import { KIND_HEIGHT, RISE } from '@/lib/real-3d/models/kit';
import {
  POOL_BALL_R,
  POOL_FELT_Z,
  poolBallColour,
  poolBalls,
} from '@/lib/real-3d/models/pool-table';
import {
  BALL_GEO,
  BOX_GEO,
  easeInOut,
  easeOut,
  glowMaterial,
  litMaterial,
  pulse,
  rand,
  RING_GEO,
  shiver,
  shudder,
  solidMaterial,
  span,
  still,
  inPlace,
  WING_GEO,
  type MomentAct,
  type MomentCtx,
} from './moment-fx-kit';

/** Where the break plays, worked out once at its start: each ball's spot, where it is knocked to, in canvas px. */
type Roll = { sx: number; sy: number; tx: number; ty: number; mx: number; my: number };

/**
 * The Pool Table's break: the cue ball rolls into the rack's apex, the racked balls scatter a little and settle, and
 * at the end they roll back to their spots (the cue ball to its own), where the table's own balls take over.
 */
export function poolBreak(c: MomentCtx): Roll[] {
  const { balls, cloth } = poolBalls(c.f);
  const fx = (c.f.foot.x0 + c.f.foot.x1) / 2;
  const fy = (c.f.foot.y0 + c.f.foot.y1) / 2;
  const apex = balls[0]!;
  const cue = balls[balls.length - 1]!;
  const R = POOL_BALL_R;
  const dl = Math.hypot(apex.x - cue.x, apex.y - cue.y) || 1;
  const dx = (apex.x - cue.x) / dl;
  const dy = (apex.y - cue.y) / dl;
  const keep = (x: number, y: number) => ({
    x: Math.max(fx - cloth.hx + R, Math.min(fx + cloth.hx - R, x)),
    y: Math.max(fy - cloth.hy + R, Math.min(fy + cloth.hy - R, y)),
  });
  return balls.map((b, i) => {
    let to: { x: number; y: number };
    // The cue ball stops just short of where it struck; the apex goes on along its line; the rest fan out.
    if (b.n === 0) to = { x: apex.x - dx * R * 2.6, y: apex.y - dy * R * 2.6 };
    else {
      const ox = b.x - apex.x + dx * 3;
      const oy = b.y - apex.y + dy * 3;
      const ol = Math.hypot(ox, oy) || 1;
      const reach = i === 0 ? 14 : 4 + rand(i + 31) * 9;
      to = keep(b.x + (ox / ol) * reach, b.y + (oy / ol) * reach + (rand(i + 7) - 0.5) * 3);
    }
    const s = c.p(b.x, b.y);
    const t = c.p(to.x, to.y);
    // The cue ball's contact: just behind the apex on its line.
    const m = b.n === 0 ? c.p(apex.x - dx * R * 2, apex.y - dy * R * 2) : s;
    return { sx: s.x, sy: s.y, tx: t.x, ty: t.y, mx: m.x, my: m.y };
  });
}

const ROLL_IN = [0.04, 0.3] as const;
const SCATTER = [0.3, 0.62] as const;
const RERACK = [0.8, 0.99] as const;

/** Where break ball `i` is at time t: rolling in (the cue ball), knocked out and settled, then back to its spot. */
export function breakAt(
  r: Roll,
  cueBall: boolean,
  t: number,
  // Written and returned, so a frame makes nothing.
  out: { x: number; y: number } = { x: 0, y: 0 },
): { x: number; y: number } {
  const back = easeInOut(span(t, RERACK[0], RERACK[1]));
  let x: number;
  let y: number;
  if (cueBall && t < ROLL_IN[1]) {
    const u = span(t, ROLL_IN[0], ROLL_IN[1]);
    x = r.sx + (r.mx - r.sx) * u;
    y = r.sy + (r.my - r.sy) * u;
  } else {
    const u = easeOut(span(t, SCATTER[0], SCATTER[1]));
    const fx = cueBall ? r.mx : r.sx;
    const fy = cueBall ? r.my : r.sy;
    x = fx + (r.tx - fx) * u;
    y = fy + (r.ty - fy) * u;
  }
  out.x = x + (r.sx - x) * back;
  out.y = y + (r.sy - y) * back;
  return out;
}

const pool: MomentAct = {
  // The table is held still, its balls left out of the lifted copy, and the break's balls stand in for them.
  motion: still,
  hide: (c) => {
    const spots = poolBalls(c.f).balls.map((b) => c.p(b.x, b.y));
    const R = POOL_BALL_R * 1.08;
    return (x, y, z, side) =>
      side < POOL_BALL_R * 3 * RISE &&
      z > (POOL_FELT_Z - 0.1) * RISE &&
      z < (POOL_FELT_Z + POOL_BALL_R * 2 + 0.3) * RISE &&
      spots.some((s) => Math.hypot(s.x - x, s.y - y) < R);
  },
  bits: (c) => {
    const rolls = poolBreak(c);
    const last = rolls.length - 1;
    const { balls } = poolBalls(c.f);
    rolls.forEach((r, i) => {
      const n = balls[i]!.n;
      const mat = solidMaterial(poolBallColour(n));
      const ball = new THREE.Mesh(BALL_GEO, mat);
      // Raised as the table's own are (scene-pieces.ts lifts every model by RISE).
      ball.scale.set(POOL_BALL_R, POOL_BALL_R, POOL_BALL_R * RISE);
      ball.castShadow = true;
      const z = (POOL_FELT_Z + POOL_BALL_R) * RISE;
      const spot = { x: 0, y: 0 };
      c.add(
        ball,
        mat,
        (t, o) => {
          const at = breakAt(r, i === last, t, spot);
          o.position.set(at.x, at.y, z);
          return 1;
        },
        n === 0 ? 'cue-ball' : `ball-${n}`,
      );
    });
  },
};

const foosball: MomentAct = {
  // The rods' players jiggle: the table shivers as the ball goes in.
  motion: shiver(0.02),
  bits: (c) => {
    const H = KIND_HEIGHT['foosball-table']!;
    const { x0, x1, y0, y1 } = c.f.foot;
    const fy = (y0 + y1) / 2;
    const goal = -c.near * ((x1 - x0) / 2 - 6);
    const from = c.p(0, fy);
    const to = c.p(goal, fy);
    const mat = solidMaterial(0xf8fafc);
    const ball = new THREE.Mesh(BALL_GEO, mat);
    ball.scale.setScalar(2);
    c.add(
      ball,
      mat,
      (t, o) => {
        const u = span(t, 0.08, 0.42);
        // In the goal it drops out of sight; it is back at centre once the moment ends.
        const z = (21 - (u >= 1 ? 6 * span(t, 0.42, 0.5) : 0)) * RISE;
        o.position.set(from.x + (to.x - from.x) * u * u, from.y + (to.y - from.y) * u * u, z);
        return t < 0.5 ? 1 : 0;
      },
      'foosball',
    );
    const gm = glowMaterial(0xfde047);
    const flash = new THREE.Mesh(BALL_GEO, gm);
    c.add(flash, gm, (t, o) => {
      o.position.set(to.x, to.y, (H - 4) * RISE);
      const k = pulse(t, 0.42, 0.72);
      o.scale.setScalar(4 + k * 8);
      return 0.55 * k;
    });
  },
};

const dartboard: MomentAct = {
  // A dart thunks in near the bull and the board shudders from then on.
  motion: shudder(0.32),
  bits: (c) => {
    // The board's face on its wall, in its frame (models/outdoor-boards.ts): 72 up, its face 8.6 out.
    const face = -c.f.D / 2 + 4 + 2.6;
    const hit = c.p(2.5 * c.near, face + 3);
    const from = c.feet ? { x: c.feet.x, y: c.feet.y } : c.p(c.near * 60, face + 70);
    const dart = new THREE.Group();
    const sm = solidMaterial(0x475569);
    const shaft = new THREE.Mesh(BOX_GEO, sm);
    shaft.scale.set(0.9, 0.9, 7);
    const fm = solidMaterial(0xdb7834);
    const flights = new THREE.Mesh(BOX_GEO, fm);
    flights.scale.set(3.2, 0.4, 3);
    flights.position.z = 4;
    dart.add(shaft, flights);
    // Pointing in, from you to the board: its tip leads.
    const yaw = Math.atan2(hit.y - from.y, hit.x - from.x);
    dart.rotation.set(Math.PI / 2, 0, yaw + Math.PI / 2, 'ZXY');
    c.add(
      dart,
      sm,
      (t, o) => {
        const u = easeOut(span(t, 0.02, 0.32));
        o.position.set(
          from.x + (hit.x - from.x) * u,
          from.y + (hit.y - from.y) * u,
          (46 + (73 - 46) * u + 16 * u * (1 - u)) * RISE,
        );
        const k = t < 0.8 ? 1 : (1 - t) / 0.2;
        fm.opacity = k;
        fm.transparent = k < 1;
        sm.transparent = k < 1;
        return k;
      },
      'dart',
    );
  },
};

const bar: MomentAct = {
  // Clink: a glint hops over each of the three glasses on the counter in turn (models/seating.ts: at x -70, 30, 70).
  motion: inPlace,
  bits: (c) => {
    for (let i = 0; i < 3; i++) {
      const gx = [-70, 30, 70][c.near === 1 ? 2 - i : i]!;
      const at = c.p(gx, 30);
      const mat = glowMaterial(0xffffff);
      const glint = new THREE.Mesh(BALL_GEO, mat);
      const a = 0.08 + i * 0.2;
      c.add(glint, mat, (t, o) => {
        const k = pulse(t, a, a + 0.32);
        o.position.set(at.x, at.y, (44 + k * 5) * RISE);
        o.scale.setScalar(1.2 + k * 1.8);
        return k;
      });
    }
  },
};

const bikeRack: MomentAct = {
  // A wheel spins: a spoke turns fast and slows on the wheel nearest you, and its bell glints.
  motion: inPlace,
  bits: (c) => {
    const { x0, x1, y0, y1 } = c.f.foot;
    const wx = c.near * ((x1 - x0) / 2 - 14);
    const at = c.p(wx, (y0 + y1) / 2 + (y1 - y0) * 0.3);
    const mat = solidMaterial(0xe2e8f0);
    const spoke = new THREE.Mesh(BOX_GEO, mat);
    spoke.scale.set(0.8, 0.8, 22);
    c.add(
      spoke,
      mat,
      (t, o) => {
        o.position.set(at.x, at.y, 13 * RISE);
        // Turns fast, slowing: the angle is the integral of a speed that falls away.
        o.rotation.set(0, (1 - (1 - t) ** 2) * Math.PI * 7, c.f.yaw, 'ZYX');
        return 1;
      },
      'spoke',
    );
    const gm = glowMaterial(0xfff7cc);
    const bell = new THREE.Mesh(BALL_GEO, gm);
    const top = c.p(wx * 0.5, (y0 + y1) / 2);
    c.add(bell, gm, (t, o) => {
      const k = pulse(t, 0.15, 0.45);
      o.position.set(top.x, top.y, 30 * RISE);
      o.scale.setScalar(1 + k * 2.5);
      return k;
    });
  },
};

const swimmingPool: MomentAct = {
  // A duck bobs up on your side, rides two ripples and dips away.
  motion: inPlace,
  bits: (c) => {
    const side = c.feet ? c.feet : c.p(-c.near * 20, 0);
    const at = {
      x: c.cx + (side.x - c.cx) * 0.35,
      y: c.cy + (side.y - c.cy) * 0.35,
    };
    const duck = new THREE.Group();
    const mat = litMaterial(0xfacc15);
    const body = new THREE.Mesh(BALL_GEO, mat);
    body.scale.set(4, 3, 2.4);
    const head = new THREE.Mesh(BALL_GEO, mat);
    head.scale.setScalar(2);
    head.position.set(2.6, 0, 3);
    const bm = litMaterial(0xf97316);
    const beak = new THREE.Mesh(BALL_GEO, bm);
    beak.scale.set(1.2, 0.8, 0.5);
    beak.position.set(4.6, 0, 3);
    duck.add(body, head, beak);
    duck.rotation.z = Math.atan2(c.cy - at.y, c.cx - at.x);
    c.add(
      duck,
      mat,
      (t, o) => {
        const up = span(t, 0, 0.18);
        const down = span(t, 0.8, 1);
        o.position.set(at.x, at.y, 1 - 4 * (1 - up) - 4 * down + Math.sin(t * 22) * 0.6);
        const k = up * (1 - down);
        bm.opacity = k;
        bm.transparent = true;
        return k;
      },
      'duck',
    );
    for (let i = 0; i < 2; i++) {
      const rm = glowMaterial(0xffffff);
      const ring = new THREE.Mesh(RING_GEO, rm);
      c.add(ring, rm, (t, o) => {
        const u = span(t, 0.18 + i * 0.22, 0.6 + i * 0.22);
        if (u <= 0 || u >= 1) return 0;
        const r = 5 + u * 18;
        o.position.set(at.x, at.y, 1.3);
        o.scale.set(r, r, 1);
        return 0.8 * (1 - u);
      });
    }
  },
};

const column: MomentAct = {
  // A sparrow drops onto the capital, hops, and flies off away from you.
  motion: inPlace,
  bits: (c) => {
    const top = KIND_HEIGHT.column! * RISE + 2;
    const bird = new THREE.Group();
    const mat = litMaterial(0x8b5e3c);
    const body = new THREE.Mesh(BALL_GEO, mat);
    body.scale.set(2.6, 1.8, 1.8);
    const l = new THREE.Mesh(WING_GEO, mat);
    const r = new THREE.Mesh(WING_GEO, mat);
    r.scale.x = -1;
    l.rotation.z = Math.PI / 2;
    r.rotation.z = Math.PI / 2;
    bird.add(body, l, r);
    bird.rotation.z = Math.atan2(c.away.y, c.away.x);
    c.add(
      bird,
      mat,
      (t, o) => {
        const drop = span(t, 0, 0.25);
        const off = span(t, 0.62, 1);
        const hop = pulse(t, 0.32, 0.44) + pulse(t, 0.46, 0.58);
        const flying = drop < 1 || off > 0;
        const flap = flying ? Math.sin(t * 120) * 0.9 : 0;
        l.rotation.x = flap;
        r.rotation.x = -flap;
        o.position.set(
          c.cx - c.away.x * 30 * (1 - drop) + c.away.x * 90 * off,
          c.cy - c.away.y * 30 * (1 - drop) + c.away.y * 90 * off,
          top + 30 * (1 - drop) + hop * 3 + 50 * off * off,
        );
        return off < 0.8 ? 1 : (1 - off) / 0.2;
      },
      'sparrow',
    );
  },
};

export const PLAY_ACTS = {
  'pool-table': pool,
  'foosball-table': foosball,
  dartboard,
  bar,
  'bike-rack': bikeRack,
  'swimming-pool': swimmingPool,
  column,
} as const;
