// The TV's model (docs/specs/009-elements/screen-and-room-sign.md "TV", 3d-engine.md "The TV stands free"): the one
// Screen that stands on the floor, never on a wall. A low media cabinet as wide as its box, a short neck on a foot
// plate, and a flat 16 by 9 panel 0.8 of that width above it, its glass (the Screen's picture place, where a share, a
// file or the idle logo shows) on its front, the frame's +y, so it faces the TV's facing (piece-frame.ts). Everything
// is sized from the box's width as the flat drawing is (TV_ART), standing in the middle of the box's depth. Pure.

import { TV_ART } from '@livehuddle/document';
import { WOOD, WOOD_DARK, type Builder } from './kit';
import type { PieceFrame } from '../piece-frame';

/** The TV's heights and depths as built, from its frame's width: the cabinet, the neck and the panel. */
export function tvParts(f: Pick<PieceFrame, 'foot' | 'D'>): {
  W: number;
  cabinet: { y0: number; y1: number; z1: number };
  panel: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; bezel: number };
} {
  const { x0, x1 } = f.foot;
  const W = x1 - x0;
  const cx = (x0 + x1) / 2;
  // The default box is 120 by 80, so the drawing's fractions of its height are these fractions of 2/3 of its width.
  const tall = (W * 2) / 3;
  const cabZ = TV_ART.cabinet.h * tall;
  const panelZ0 = cabZ + TV_ART.neck.h * tall;
  const panelW = TV_ART.panel.w * W;
  const depth = Math.min(f.D, W * 0.25);
  const thick = Math.max(2, W * 0.03);
  return {
    W,
    cabinet: { y0: -depth / 2, y1: depth / 2, z1: cabZ },
    panel: {
      x0: cx - panelW / 2,
      x1: cx + panelW / 2,
      y0: -thick / 2,
      y1: thick / 2,
      z0: panelZ0,
      z1: panelZ0 + (panelW * 9) / 16,
      bezel: Math.max(1.5, panelW * 0.025),
    },
  };
}

/** Builds the TV in its frame. */
export function buildTv(m: Builder, f: PieceFrame): void {
  const { x0, x1 } = f.foot;
  const cx = (x0 + x1) / 2;
  const { W, cabinet, panel } = tvParts(f);
  const { bezel } = panel;
  // The cabinet: a plinth set in a little, its body, a darker top, and two doors split by a shadow line on its front.
  const plinth = Math.max(1, cabinet.z1 * 0.12);
  m.b(x0 + 2, cabinet.y0 + 1.5, 0, x1 - 2, cabinet.y1 - 1.5, plinth, WOOD_DARK, { bare: true });
  m.b(x0, cabinet.y0, plinth, x1, cabinet.y1, cabinet.z1, WOOD, { top: 0xc99560 });
  const gap = Math.max(0.6, W * 0.006);
  m.b(
    cx - gap / 2,
    cabinet.y1,
    plinth + 1,
    cx + gap / 2,
    cabinet.y1 + 0.3,
    cabinet.z1 - 1,
    WOOD_DARK,
    {
      bare: true,
    },
  );
  // The foot plate on the cabinet's top and the neck up to the panel, behind its middle.
  const neckW = Math.max(3, W * 0.1);
  m.b(
    cx - neckW,
    -cabinet.y1 * 0.5,
    cabinet.z1,
    cx + neckW,
    cabinet.y1 * 0.5,
    cabinet.z1 + 1,
    0x2b3040,
    {
      bare: true,
    },
  );
  m.b(
    cx - neckW / 3,
    panel.y0 - 1.2,
    cabinet.z1,
    cx + neckW / 3,
    panel.y0,
    panel.z0 + 4,
    0x2b3040,
    {
      bare: true,
    },
  );
  // The panel and its bezel, the dark glass set in it, and the glass's picture place just proud of it.
  m.b(panel.x0, panel.y0, panel.z0, panel.x1, panel.y1, panel.z1, 0x1f2430, { top: 0x2b3040 });
  const face = panel.y1;
  m.b(
    panel.x0 + bezel,
    face,
    panel.z0 + bezel,
    panel.x1 - bezel,
    face + 0.4,
    panel.z1 - bezel,
    0x24324a,
    {
      bare: true,
    },
  );
  m.picture(panel.x0 + bezel, face + 0.45, panel.z0 + bezel, panel.x1 - bezel, panel.z1 - bezel);
  // The status light on the bezel's lower edge (screen-and-room-sign.md "Screen").
  const led = Math.max(0.6, bezel * 0.35);
  m.b(
    panel.x1 - bezel - led * 4,
    face,
    panel.z0 + bezel * 0.5 - led / 2,
    panel.x1 - bezel - led * 2,
    face + 0.3,
    panel.z0 + bezel * 0.5 + led / 2,
    0x22c55e,
    { bare: true, sharp: true },
  );
}
