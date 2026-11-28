// The Whiteboard's models (docs/specs/009-elements/whiteboard.md "In 3D", 3d-engine.md "A Whiteboard shows its
// drawing"): the wall board, a slim aluminium frame round a white face with a marker tray under it, hung at eye
// height; the easel, the same face on a wooden A-frame stood on the floor. The drawing is no part of this geometry:
// the face is marked (`MeshBuilder.picture`) and the 3D layer lays the board's texture over it (board-faces.ts), so a
// stroke landing redraws a texture and never this frame's look. The face keeps the board's 16:10 as seen (its height
// in z built under RISE). Pure: no three.js, no DOM.

import { RISE, type Builder, type ModelTable } from './kit';
import { BOARD, wallY } from './outdoor-kit';

const FRAME = 0xcbd5e1;
const FACE = 0xfbfdff;
const TRAY = 0x94a3b8;
const WOOD = 0xa1703f;
const MARKERS = [0x1e293b, 0xdc2626, 0x2563eb] as const;

/** The board's width over its height, as seen: its 640 x 400 units. */
const ASPECT = 1.6;
/** Where the wall board's face starts, as built: its middle about a character's eyes once risen. */
export const WHITEBOARD_Z0 = 40;
/** The tallest a face is built, under the wall's top. */
const FACE_H_MAX = 62;
/** The frame's width round the face, and the easel's face's foot off the floor. */
const RIM = 3;
const EASEL_Z0 = 44;

/** A face up to `w` wide at 16:10 as seen, its height in z under RISE and at most `hMax`. */
export function faceSpan(w: number, hMax: number): { w: number; h: number } {
  const h = Math.min(hMax, w / ASPECT / RISE);
  return { w: h * ASPECT * RISE, h };
}

/** The frame, the face marked for its picture, and a tray of markers, from (x0..x1, z0) at depth y, facing +y. */
function board(m: Builder, y: number, cx: number, z0: number, w: number, h: number) {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const rz = RIM / RISE;
  m.b(x0 - RIM, y, z0 - rz, x1 + RIM, y + BOARD, z0 + h + rz, FRAME);
  m.b(x0, y + BOARD, z0, x1, y + BOARD + 0.4, z0 + h, FACE, { bare: true });
  // The tray under the face, three markers on it.
  m.b(x0 + w * 0.08, y + BOARD, z0 - rz - 2.5, x1 - w * 0.08, y + BOARD + 4, z0 - rz, TRAY);
  MARKERS.forEach((c, i) => {
    const mx = x1 - w * 0.12 - i * 9;
    m.b(mx - 3, y + BOARD + 1, z0 - rz - 1, mx + 3, y + BOARD + 3, z0 - rz + 0.4, c);
  });
  m.picture(x0, y + BOARD + 0.6, z0, x1, z0 + h);
}

export const WHITEBOARD_MODELS: ModelTable = {
  whiteboard: (m, { f }) => {
    // Hung flat (scene-pieces.ts hungFrame): W along the wall, its back at -D/2.
    const { w, h } = faceSpan(Math.max(8, f.W - 2 * RIM - 4), FACE_H_MAX);
    board(m, wallY(f.D), 0, WHITEBOARD_Z0, w, h);
  },

  'whiteboard-easel': (m, { f }) => {
    // An A-frame: two front legs splayed under the board, a back leg, the board leant on them facing the front.
    const { x0, x1, y0, y1 } = f.foot;
    const { w, h } = faceSpan(Math.max(8, x1 - x0 - 2 * RIM - 8), FACE_H_MAX * 0.8);
    const mid = (y0 + y1) / 2;
    const top = EASEL_Z0 + h + 6;
    const leg = 2.5;
    for (const lx of [x0 + 4, x1 - 4 - leg]) m.b(lx, mid, 0, lx + leg, mid + leg, top, WOOD);
    m.b(-leg / 2, y0 + 2, 0, leg / 2, y0 + 2 + leg, top - 4, WOOD);
    // A cross bar the tray rests on.
    m.b(x0 + 4, mid + leg, EASEL_Z0 - 6, x1 - 4, mid + leg + 2, EASEL_Z0 - 4, WOOD);
    board(m, mid + leg, 0, EASEL_Z0, w, h);
  },
};
