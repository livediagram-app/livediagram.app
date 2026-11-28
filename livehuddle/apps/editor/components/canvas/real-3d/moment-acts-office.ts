// Real 3D's moments for the office and amenity pieces (docs/specs/008-canvas/3d-engine.md "Moments", its table): a
// book tipping out of the Bookshelf, a can dropping in the Vending Machine, a page out of the Printer, the Copier's
// light bar and copy, a note out of the Lockers, a raindrop off the Umbrella Stand, the Kitchen Counter's cupboard
// door, the Microwave's ding, the Toilet's flush, the taps' drips and the Suggestion Box's note. Places from the
// models (models/storage.ts, models/seating.ts), in their frames; nothing is made per frame.

import * as THREE from 'three';
import { KIND_HEIGHT, RISE } from '@/lib/real-3d/models/kit';
import {
  BALL_GEO,
  BOX_GEO,
  CAN_GEO,
  easeOut,
  framed,
  glowMaterial,
  inPlace,
  litMaterial,
  pulse,
  RING_GEO,
  rock,
  shiver,
  solidMaterial,
  span,
  type MomentAct,
  type MomentCtx,
} from './moment-fx-kit';

const COUNTER_Z = KIND_HEIGHT['kitchen-counter']!;
const front = (c: MomentCtx) => c.f.foot.y1;
const halfW = (c: MomentCtx) => (c.f.foot.x1 - c.f.foot.x0) / 2;

const bookshelf: MomentAct = {
  // A book on the middle shelf, at your end, tips out toward you and drops back in.
  motion: inPlace,
  bits: (c) => {
    const shelf = KIND_HEIGHT.bookshelf! * (48 / 126);
    const mat = solidMaterial([0xb5524a, 0x3f74a8, 0xd4a23f][c.el.id.length % 3]!);
    const book = new THREE.Mesh(BOX_GEO, mat);
    const deep = Math.max(6, c.f.foot.y1 - c.f.foot.y0 - 6);
    // Raised as the shelf is (scene-pieces.ts lifts every model by RISE).
    book.scale.set(5, deep, 17 * RISE);
    // Its bottom front edge is the hinge: the book stands behind and above it.
    book.position.set(0, -deep / 2, 8.5 * RISE);
    const { outer, inner } = framed(c, book);
    const at = c.p(c.near * (halfW(c) - 22), front(c) - 1);
    c.add(
      outer,
      mat,
      (t, o) => {
        o.position.set(at.x, at.y, shelf * RISE);
        // Its top tips out toward you: a turn about the frame's x (z up, y out of the front).
        inner.rotation.x = -0.42 * pulse(t, 0.05, 0.75);
        return 1;
      },
      'book',
    );
  },
};

const vending: MomentAct = {
  // A can drops from a shelf to the pickup flap, and the display blinks.
  motion: shiver(),
  bits: (c) => {
    const h = KIND_HEIGHT['vending-machine']!;
    const mat = solidMaterial(0xdc2626);
    const can = new THREE.Mesh(CAN_GEO, mat);
    can.scale.set(4, 4, 7);
    const at = c.p(-halfW(c) * 0.25, front(c) - 3);
    c.add(
      can,
      mat,
      (t, o) => {
        const u = span(t, 0.12, 0.42);
        o.position.set(at.x, at.y, (h * 0.62 - (h * 0.62 - 10) * u * u) * RISE);
        o.rotation.z = u * 0.8;
        return t < 0.85 ? 1 : (1 - t) / 0.15;
      },
      'can',
    );
    const gm = glowMaterial(0x7dd3fc);
    const blink = new THREE.Mesh(BOX_GEO, gm);
    const d = c.p(halfW(c) * 0.55, front(c) + 0.6);
    c.add(blink, gm, (t, o) => {
      o.position.set(d.x, d.y, h * 0.7 * RISE);
      o.rotation.z = c.f.yaw;
      o.scale.set(halfW(c) * 0.35, 0.5, 5);
      const on = (t > 0.45 && t < 0.55) || (t > 0.65 && t < 0.75);
      return on ? 0.85 : 0;
    });
  },
};

const page = (
  c: MomentCtx,
  name: string,
  from: number,
  to: number,
  z: number,
  a: number,
  b: number,
) => {
  const mat = solidMaterial(0xf8fafc);
  const sheet = new THREE.Mesh(BOX_GEO, mat);
  sheet.scale.set(halfW(c) * 0.7, 16, 0.5);
  const { outer, inner } = framed(c, sheet);
  c.add(
    outer,
    mat,
    (t, o) => {
      const u = easeOut(span(t, a, b));
      const y = from + (to - from) * u;
      const at = c.q(0, y);
      o.position.set(at.x, at.y, z * RISE);
      inner.rotation.x = -0.12 * (1 - u);
      return t < 0.88 ? (u > 0 ? 1 : 0) : (1 - t) / 0.12;
    },
    name,
  );
};

const printer: MomentAct = {
  // A printed page slides out of the top toward you, and the ready light blinks.
  motion: inPlace,
  bits: (c) => {
    const H = KIND_HEIGHT.printer!;
    page(c, 'page', c.f.foot.y0 + 8, front(c) + 4, H - 0.5, 0.1, 0.7);
    const gm = glowMaterial(0x4ade80);
    const lamp = new THREE.Mesh(BALL_GEO, gm);
    const at = c.p(halfW(c) * 0.55, front(c) + 0.8);
    c.add(lamp, gm, (t, o) => {
      o.position.set(at.x, at.y, (H - 12) * RISE);
      o.scale.setScalar(1.6);
      const on = (t > 0.05 && t < 0.2) || (t > 0.3 && t < 0.45) || (t > 0.8 && t < 0.95);
      return on ? 0.95 : 0;
    });
  },
};

const copier: MomentAct = {
  // A light bar sweeps under the lid from your end, then a copy slides onto the top tray.
  motion: inPlace,
  bits: (c) => {
    const H = KIND_HEIGHT.copier!;
    const gm = glowMaterial(0xbfdbfe);
    const bar = new THREE.Mesh(BOX_GEO, gm);
    const deep = (c.f.foot.y1 - c.f.foot.y0) * 0.7;
    c.add(bar, gm, (t, o) => {
      const u = span(t, 0.05, 0.5);
      const at = c.q(c.near * halfW(c) * 0.6 * (1 - 2 * u), 0);
      o.position.set(at.x, at.y, (H + 0.6) * RISE);
      o.rotation.z = c.f.yaw;
      o.scale.set(2, deep, 0.6);
      return u > 0 && u < 1 ? 0.85 : 0;
    });
    page(c, 'copy', c.f.foot.y0 + 4, front(c) - 10, H - 12, 0.5, 0.85);
  },
};

const lockers: MomentAct = {
  // The bank rattles and a folded note slips out of the vent of the locker nearest you and flutters down.
  motion: shiver(0.02),
  bits: (c) => {
    const H = KIND_HEIGHT.lockers!;
    const mat = litMaterial(0xfef9c3);
    const note = new THREE.Mesh(BOX_GEO, mat);
    note.scale.set(5, 0.4, 3.5);
    const x = c.near * halfW(c) * 0.75;
    c.add(
      note,
      mat,
      (t, o) => {
        const u = span(t, 0.15, 0.95);
        const at = c.q(x + Math.sin(u * 9) * 4, front(c) + 1 + u * 10);
        o.position.set(at.x, at.y, (H * 0.78 * (1 - u) + 0.5) * RISE);
        o.rotation.set(Math.sin(u * 11) * 0.8, u * 4, c.f.yaw + Math.sin(u * 7) * 0.6);
        return u <= 0 ? 0 : u < 0.85 ? 1 : (1 - u) / 0.15;
      },
      'note',
    );
  },
};

/** Drops falling from `top` to `bottom` (model heights) at a canvas point, each ringing where it lands. */
function drips(c: MomentCtx, at: { x: number; y: number }, top: number, bottom: number, n: number) {
  for (let i = 0; i < n; i++) {
    const a = 0.08 + i * (0.8 / n);
    const dm = glowMaterial(0x93c5fd);
    const drop = new THREE.Mesh(BALL_GEO, dm);
    c.add(
      drop,
      dm,
      (t, o) => {
        const u = span(t, a, a + 0.18);
        o.position.set(at.x, at.y, (top - (top - bottom) * u * u) * RISE);
        o.scale.set(0.9, 0.9, 1.5);
        return u > 0 && u < 1 ? 0.9 : 0;
      },
      `drop-${i}`,
    );
    const rm = glowMaterial(0xffffff);
    const ring = new THREE.Mesh(RING_GEO, rm);
    c.add(ring, rm, (t, o) => {
      const u = span(t, a + 0.18, a + 0.45);
      if (u <= 0 || u >= 1) return 0;
      const r = 1 + u * 6;
      o.position.set(at.x, at.y, bottom * RISE + 0.3);
      o.scale.set(r, r, 1);
      return 0.8 * (1 - u);
    });
  }
}

const umbrellaStand: MomentAct = {
  // The umbrellas rattle in the stand and a raindrop drips from it onto the floor.
  motion: rock(0.08),
  bits: (c) => drips(c, c.p(c.near * 3, front(c) + 1), 6, 0.2, 1),
};

const kitchenSink: MomentAct = {
  // The tap drips three drops into the sink, each with a ring.
  motion: inPlace,
  bits: (c) =>
    drips(c, c.p(0, (c.f.foot.y0 + c.f.foot.y1) / 2 - 2), COUNTER_Z + 12, COUNTER_Z - 4, 3),
};

const washbasin: MomentAct = {
  // The tap drips into the basin with a ring.
  motion: inPlace,
  bits: (c) => drips(c, c.p(0, (c.f.foot.y0 + c.f.foot.y1) / 2), c.H + 6, c.H - 4, 2),
};

const kitchenCounter: MomentAct = {
  // The cupboard door nearest you swings open a little and shuts with a bounce.
  motion: inPlace,
  bits: (c) => {
    const w = halfW(c) * 0.88;
    const mat = solidMaterial(0x9cbf9a);
    const door = new THREE.Mesh(BOX_GEO, mat);
    door.scale.set(w, 0.9, COUNTER_Z * 0.55 * RISE);
    // Hung on its outer edge: the door reaches in toward the counter's middle.
    door.position.set(-c.near * (w / 2), 0.45, COUNTER_Z * 0.3 * RISE);
    const { outer, inner } = framed(c, door);
    const hinge = c.p(c.near * (halfW(c) - 2), front(c) + 0.9);
    c.add(
      outer,
      mat,
      (t, o) => {
        o.position.set(hinge.x, hinge.y, 0);
        const open =
          t < 0.4 ? Math.sin((t / 0.4) * (Math.PI / 2)) : Math.max(0, 1 - (t - 0.4) / 0.25);
        const bounce =
          t > 0.65 ? 0.12 * Math.abs(Math.sin(((t - 0.65) / 0.35) * Math.PI * 2)) * (1 - t) : 0;
        inner.rotation.z = -c.near * (0.7 * open + bounce);
        return 1;
      },
      'door',
    );
  },
};

const microwave: MomentAct = {
  // The window glows warm, and a little sparkle pings over its corner as it dings.
  motion: inPlace,
  bits: (c) => {
    const z = COUNTER_Z + 9;
    const gm = glowMaterial(0xfcd34d);
    const glow = new THREE.Mesh(BOX_GEO, gm);
    const at = c.p(-halfW(c) * 0.2, 11.8);
    c.add(glow, gm, (t, o) => {
      o.position.set(at.x, at.y, z * RISE);
      o.rotation.z = c.f.yaw;
      o.scale.set(halfW(c) * 1.1, 0.4, 10);
      return 0.5 * span(t, 0, 0.15) * (1 - span(t, 0.6, 0.8));
    });
    const sm = glowMaterial(0xffffff);
    const star = new THREE.Mesh(BALL_GEO, sm);
    const corner = c.p(halfW(c) * 0.8, 8);
    c.add(star, sm, (t, o) => {
      const k = pulse(t, 0.62, 0.95);
      o.position.set(corner.x, corner.y, (COUNTER_Z + 19) * RISE + k * 4);
      o.scale.setScalar(2.6 * k);
      return k;
    });
  },
};

const toilet: MomentAct = {
  // Flushed: the water in the bowl swirls in and settles (models/seating.ts: the bowl against the back wall).
  motion: inPlace,
  bits: (c) => {
    const at = c.p(0, 23);
    for (let i = 0; i < 2; i++) {
      const rm = glowMaterial(0x7dd3fc);
      const ring = new THREE.Mesh(RING_GEO, rm);
      c.add(ring, rm, (t, o) => {
        const u = span(t, 0.1 + i * 0.12, 0.8);
        if (u <= 0 || u >= 1) return 0;
        const r = 5 * (1 - u) + 0.5;
        o.position.set(at.x, at.y, 41.2 * RISE);
        o.rotation.z = u * 9;
        o.scale.set(r, r * 0.8, 1);
        return 0.8 * Math.sin(u * Math.PI);
      });
    }
  },
};

const suggestionBox: MomentAct = {
  // The note in the slot rises and sinks back, and the lightbulb on its front glows.
  motion: inPlace,
  bits: (c) => {
    const yc = (c.f.foot.y0 + c.f.foot.y1) / 2;
    const mat = solidMaterial(0xffffff);
    const note = new THREE.Mesh(BOX_GEO, mat);
    note.scale.set(10, 1, 6);
    const at = c.p(0, yc);
    c.add(
      note,
      mat,
      (t, o) => {
        o.position.set(at.x, at.y, (49 + 6 * pulse(t, 0.05, 0.85)) * RISE);
        o.rotation.z = c.f.yaw;
        return 1;
      },
      'note',
    );
    const gm = glowMaterial(0xfde047);
    const bulb = new THREE.Mesh(BALL_GEO, gm);
    const b = c.p(0, yc + 11.5);
    c.add(bulb, gm, (t, o) => {
      const k = pulse(t, 0.2, 0.9);
      o.position.set(b.x, b.y, 38.5 * RISE);
      o.scale.setScalar(2 + k * 2.5);
      return 0.6 * k;
    });
  },
};

export const OFFICE_ACTS = {
  bookshelf,
  'vending-machine': vending,
  printer,
  copier,
  lockers,
  'umbrella-stand': umbrellaStand,
  'kitchen-sink': kitchenSink,
  washbasin,
  'kitchen-counter': kitchenCounter,
  microwave,
  'toilet-cubicle': toilet,
  'suggestion-box': suggestionBox,
} as const;
