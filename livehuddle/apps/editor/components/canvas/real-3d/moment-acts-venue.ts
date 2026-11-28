// Real 3D's moments for the venue and wall pieces (docs/specs/008-canvas/3d-engine.md "Moments", its table): the
// Podium's mic check, the Team Photo Wall's flash, the Pillar's band of light, a note swinging on the Notice Board, a
// tick round the Clock, the Calendar Wall's page lifting and the Window's glint; and the pieces whose moment is their
// own sway (the Stage Curtains, the Hammock, the Coat Rack, the Garden Umbrella). The wall pieces play on their wall,
// in the frame they are hung in (scene-pieces.ts hungFrame); places from models/outdoor-boards.ts and its kin.

import * as THREE from 'three';
import { KIND_HEIGHT, RISE } from '@/lib/real-3d/models/kit';
import { CLOCK_Z } from '@/lib/real-3d/models/outdoor-kit';
import {
  BALL_GEO,
  BOX_GEO,
  damp,
  framed,
  glowMaterial,
  inPlace,
  litMaterial,
  pulse,
  RING_GEO,
  rock,
  span,
  type MomentAct,
  type MomentCtx,
} from './moment-fx-kit';

/** A wall board's face, out from its wall, in its frame (models/outdoor-boards.ts: the board 4 deep). */
const boardFace = (c: MomentCtx) => -c.f.D / 2 + 4 + 0.8;
const boardHalf = (c: MomentCtx) => c.f.W / 2 - 4;
/** The wall boards hang from 46 up (models/outdoor-boards.ts). */
const BOARD_Z0 = 46;

const podium: MomentAct = {
  // Mic check: rings of sound go out from the microphone, and its red light blinks.
  motion: inPlace,
  bits: (c) => {
    const mic = c.p(8, (c.f.foot.y0 + c.f.foot.y1) / 2 - 4);
    for (let i = 0; i < 3; i++) {
      const rm = glowMaterial(0xffffff);
      const ring = new THREE.Mesh(RING_GEO, rm);
      // Standing up, facing the room: the ring's plane across the front.
      ring.rotation.x = Math.PI / 2;
      const { outer } = framed(c, ring);
      c.add(outer, rm, (t, o) => {
        const u = span(t, 0.1 + i * 0.16, 0.55 + i * 0.16);
        if (u <= 0 || u >= 1) return 0;
        const r = 2 + u * 14;
        o.position.set(mic.x, mic.y, 46 * RISE);
        o.scale.set(r, r, r);
        return 0.7 * (1 - u);
      });
    }
    const lm = glowMaterial(0xef4444);
    const lamp = new THREE.Mesh(BALL_GEO, lm);
    c.add(lamp, lm, (t, o) => {
      o.position.set(mic.x, mic.y, 44 * RISE);
      o.scale.setScalar(1.2);
      const on = (t > 0.05 && t < 0.25) || (t > 0.4 && t < 0.6);
      return on ? 0.95 : 0;
    });
  },
};

const photoWall: MomentAct = {
  // Say cheese: a camera flash goes off across the wall, and a glint crosses its plate.
  motion: inPlace,
  bits: (c) => {
    const H = KIND_HEIGHT['photo-wall']!;
    const gm = glowMaterial(0xffffff);
    const flash = new THREE.Mesh(BOX_GEO, gm);
    flash.scale.set(boardHalf(c) * 2, 0.4, H * RISE);
    const { outer } = framed(c, flash);
    const at = c.p(0, boardFace(c) + 0.6);
    c.add(
      outer,
      gm,
      (t, o) => {
        o.position.set(at.x, at.y, (BOARD_Z0 + H / 2) * RISE);
        return t < 0.08 ? 0 : t < 0.16 ? 0.8 : 0.8 * Math.max(0, 1 - (t - 0.16) / 0.4);
      },
      'flash',
    );
    const sm = glowMaterial(0xfff7cc);
    const glint = new THREE.Mesh(BALL_GEO, sm);
    c.add(glint, sm, (t, o) => {
      const u = span(t, 0.4, 0.9);
      const p = c.q(-c.near * 10 * (2 * u - 1), boardFace(c) + 1);
      o.position.set(p.x, p.y, (BOARD_Z0 + H - 3) * RISE);
      o.scale.setScalar(1.8 * Math.sin(u * Math.PI));
      return Math.sin(u * Math.PI);
    });
  },
};

const pillar: MomentAct = {
  // Catching the light: a soft band of light slides down its shaft (models/outdoor.ts).
  motion: inPlace,
  bits: (c) => {
    const H = KIND_HEIGHT.pillar!;
    const y1 = c.f.foot.y1;
    const gm = glowMaterial(0xfff7e0);
    const band = new THREE.Mesh(BOX_GEO, gm);
    band.scale.set(c.f.W - 9, 25, 6);
    const { outer } = framed(c, band);
    const at = c.p(0, y1 - 16);
    c.add(
      outer,
      gm,
      (t, o) => {
        const u = span(t, 0.05, 0.95);
        o.position.set(at.x, at.y, (H - 18 - (H - 34) * u) * RISE);
        return 0.35 * Math.sin(u * Math.PI);
      },
      'band',
    );
  },
};

const noticeBoard: MomentAct = {
  // A pin wobbles: a note on your side swings on its pin and settles.
  motion: inPlace,
  bits: (c) => {
    const z1 = BOARD_Z0 + KIND_HEIGHT['notice-board']!;
    const mat = litMaterial(0xbfdbfe);
    const note = new THREE.Mesh(BOX_GEO, mat);
    note.scale.set(11, 0.5, 11 * RISE);
    // Hanging from its pin at its top middle.
    note.position.set(0, 0, -5.5 * RISE);
    const { outer, inner } = framed(c, note);
    const pin = c.p(c.near * boardHalf(c) * 0.45, boardFace(c) + 0.9);
    const pm = litMaterial(0xdc2626);
    const head = new THREE.Mesh(BALL_GEO, pm);
    head.scale.setScalar(1.1);
    head.position.y = 0.8;
    outer.add(head);
    c.add(
      outer,
      mat,
      (t, o) => {
        o.position.set(pin.x, pin.y, (z1 - 14) * RISE);
        // A swing in the board's plane: a turn about the frame's y, out of the wall.
        inner.rotation.y = 0.35 * damp(t, 1.8, 3);
        return 1;
      },
      'note',
    );
  },
};

const worldClock: MomentAct = {
  // Ticking on: a bright tick runs once round the face from twelve, as the minute hand would.
  motion: inPlace,
  bits: (c) => {
    const r = Math.max(8, Math.min(24, (Math.min(c.f.W, c.f.D) - 8) / 2)) - 2.5;
    const face = -c.f.D / 2 + 3.4 + 1;
    const gm = glowMaterial(0xfde68a);
    const tick = new THREE.Mesh(BALL_GEO, gm);
    c.add(
      tick,
      gm,
      (t, o) => {
        const a = span(t, 0.05, 0.9) * Math.PI * 2;
        const p = c.q(Math.sin(a) * r, face);
        o.position.set(p.x, p.y, CLOCK_Z * RISE + Math.cos(a) * r);
        o.scale.setScalar(1.6);
        return t > 0.05 && t < 0.95 ? 0.95 : 0;
      },
      'tick',
    );
  },
};

const calendarWall: MomentAct = {
  // The page lifts: the bottom corner away from you curls out and falls back.
  motion: inPlace,
  bits: (c) => {
    const mat = litMaterial(0xffffff);
    const sheet = new THREE.Mesh(BOX_GEO, mat);
    sheet.scale.set(14, 0.4, 12 * RISE);
    // Hinged along its top edge.
    sheet.position.set(0, 0, -6 * RISE);
    const { outer, inner } = framed(c, sheet);
    const at = c.p(-c.near * (boardHalf(c) - 9), boardFace(c) + 0.5);
    c.add(
      outer,
      mat,
      (t, o) => {
        o.position.set(at.x, at.y, (BOARD_Z0 + 13) * RISE);
        // Its bottom out from the wall (+y): a turn about the frame's x.
        inner.rotation.x = 0.9 * pulse(t, 0.05, 0.8);
        return 1;
      },
      'page',
    );
  },
};

const windowPane: MomentAct = {
  // Brightening: a glint crosses the pane from your end, and the light on the floor on your side brightens.
  motion: inPlace,
  bits: (c) => {
    const along = c.box.width >= c.box.height;
    const len = along ? c.box.width : c.box.height;
    const end = c.feet ? Math.sign((along ? c.feet.x - c.cx : c.feet.y - c.cy) || 1) : 1;
    const gm = glowMaterial(0xffffff);
    const glint = new THREE.Mesh(BOX_GEO, gm);
    c.add(
      glint,
      gm,
      (t, o) => {
        const u = span(t, 0.1, 0.7);
        const d = end * (len / 2 - 6) * (1 - 2 * u);
        o.position.set(c.cx + (along ? d : 0), c.cy + (along ? 0 : d), 62 * RISE);
        o.scale.set(along ? 2 : 5, along ? 5 : 2, 34);
        o.rotation.z = 0.3;
        return 0.6 * Math.sin(u * Math.PI);
      },
      'glint',
    );
    const fm = glowMaterial(0xfff3c4);
    const pool = new THREE.Mesh(BOX_GEO, fm);
    const side = c.feet ? Math.sign((along ? c.feet.y - c.cy : c.feet.x - c.cx) || 1) : 1;
    c.add(pool, fm, (t, o) => {
      o.position.set(c.cx + (along ? 0 : side * 30), c.cy + (along ? side * 30 : 0), 0.4);
      o.scale.set(along ? len * 0.8 : 46, along ? 46 : len * 0.8, 0.2);
      return 0.22 * pulse(t, 0, 1);
    });
  },
};

export const VENUE_ACTS = {
  podium,
  'photo-wall': photoWall,
  pillar,
  'notice-board': noticeBoard,
  'world-clock': worldClock,
  'calendar-wall': calendarWall,
  window: windowPane,
  // Their own sway is their moment: rocked away from you on their rail, ropes, pole or foot.
  'stage-curtains': { motion: rock(0.1) },
  hammock: { motion: rock(0.1) },
  'coat-rack': { motion: rock(0.1) },
  'garden-umbrella': { motion: rock(0.1) },
} satisfies Record<string, MomentAct>;
