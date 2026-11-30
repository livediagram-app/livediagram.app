// Real 3D's team utility pieces (docs/specs/009-elements/team-pieces.md "Focus Light", "Plan Board"; 3d-engine.md
// "Block models"): the Focus Light standing on its desk's top, its frosted dome off (the lit dome is drawn over it by
// the scene's one focus-light mesh, components/canvas/real-3d/focus-lights.ts), and the app boards hung on their walls
// (app-boards.md), each an aluminium-framed whiteboard, the Plan Board's showing its still of blank columns (the file
// itself is a page, never the scene's).
// Pure: no three.js, no DOM.
import { FOCUS_LIGHT_TONES, TEAM_UTILITY_TONES } from '@livehuddle/document';
import { parseColour } from '../mesh-builder';
import { KIND_HEIGHT, RISE, type Builder, type ModelTable } from './kit';
import { BOARD, onFace, wallY } from './outdoor-kit';

const T = TEAM_UTILITY_TONES;
const c = parseColour;

/** Where a Focus Light stands: on a Desk's top, as the Desk Lamp does. */
export const FOCUS_LIGHT_DESK_Z = KIND_HEIGHT.desk!;
/** The dome's middle and radius, as built (before the scene's rise): where the lit dome is drawn over it. */
export const FOCUS_LIGHT_DOME_Z = FOCUS_LIGHT_DESK_Z + 10;
export const FOCUS_LIGHT_DOME_R = 4.4;

export const TEAM_UTILITY_MODELS: ModelTable = {
  'focus-light': (m) => {
    // A round walnut base, a brass collar and stem, and a frosted dome: low poly, a handful of rings.
    const z = FOCUS_LIGHT_DESK_Z;
    m.cylinder(0, 0, z, z + 2, 5.4, 5, c(T.walnut), { segments: 16, caps: true });
    m.cylinder(0, 0, z + 2, z + 3.2, 2.6, 2.4, c(T.brassDeep), { segments: 12 });
    m.cylinder(0, 0, z + 3.2, z + FOCUS_LIGHT_DOME_Z - FOCUS_LIGHT_DESK_Z, 0.9, 0.9, c(T.brass), {
      segments: 8,
    });
    m.sphere(
      0,
      0,
      FOCUS_LIGHT_DOME_Z,
      FOCUS_LIGHT_DOME_R,
      FOCUS_LIGHT_DOME_R,
      FOCUS_LIGHT_DOME_R,
      c(FOCUS_LIGHT_TONES.off),
      {
        segments: 14,
        rings: 6,
        from: 0.5,
      },
    );
  },

  'diagram-board': (m, { f }) => appBoard(m, f.W, f.D, false),
  'plan-board': (m, { f }) => appBoard(m, f.W, f.D, true),
  'docs-board': (m, { f }) => appBoard(m, f.W, f.D, false),
  'design-board': (m, { f }) => appBoard(m, f.W, f.D, false),
  'knowledge-board': (m, { f }) => appBoard(m, f.W, f.D, false),
};

/** The Medium board's face, as built: its foot 44 off the floor and 80 tall, its top under the wall's. */
const BOARD_Z0 = 44;
const BOARD_H = KIND_HEIGHT['plan-board']!;
/** A board's proportions as seen, 16 by 10 (app-boards.md "Sizes"). */
const BOARD_ASPECT = 1.6;

/**
 * An app board `W` wide's face as built (app-boards.md "In Real 3D" under "The face"): 16 by 10 as seen (its height in z
 * built under RISE), never taller than the Medium's 80, its middle at the Medium's, so a small board hangs at the same
 * eye height and a wide one stays under the wall's top.
 */
export function appBoardSpan(W: number): { z0: number; z1: number } {
  const h = Math.max(24, Math.min(BOARD_H, (W - 8) / BOARD_ASPECT / RISE));
  const mid = BOARD_Z0 + BOARD_H / 2;
  return { z0: mid - h / 2, z1: mid + h / 2 };
}

// An aluminium frame round a white face and a marker tray, with no header strip: on the wall the strip had no words
// (they are the flat board's), so it read as an empty grey bar (QA 2026-11-30); the page sits under where it was. the Plan Board's face also draws three
// blank columns of blank cards, its still (team-pieces.md "Plan Board"). The file's frame, or the app's logo, is a page
// laid over the face's picture place (useWallScreens), never this geometry.
function appBoard(m: Builder, W: number, D: number, columns: boolean) {
  const y = wallY(D);
  const hw = W / 2 - 4;
  const { z0, z1 } = appBoardSpan(W);
  const yb = y + BOARD;
  m.b(-hw, y, z0, hw, yb, z1, c(T.frame));
  m.b(-hw + 3, yb, z0 + 3, hw - 3, yb + 0.5, z1 - 3, c(T.face), { bare: true });
  // The face's white, unlit so it reads white under any light (board-faces.ts), under the columns.
  m.picture(-hw + 3, yb + 0.52, z0 + 3, hw - 3, z1 - 3);
  if (columns) {
    const cols = 3;
    const gap = 5;
    const colW = (2 * hw - 8 - gap * (cols + 1)) / cols;
    const cards = Math.max(0, Math.min(3, Math.floor((z1 - z0 - 30) / 16)));
    for (let i = 0; i < cols; i++) {
      const x0 = -hw + 4 + gap + i * (colW + gap);
      onFace(m, yb + 0.5, x0, z0 + 6, x0 + colW, z1 - 19, c(T.column), 0.3);
      for (let k = 0; k < cards; k++) {
        const top = z1 - 24 - k * 16;
        onFace(m, yb + 0.8, x0 + 3, top - 11, x0 + colW - 3, top, c(T.card), 0.3);
      }
    }
  }
  // The marker tray along the foot, two markers on it.
  m.b(-hw * 0.75, yb, z0 - 3, hw * 0.75, yb + 4, z0, c(T.tray));
  m.b(-hw * 0.6, yb + 0.6, z0, -hw * 0.6 + 14, yb + 3.2, z0 + 2, c(T.markerBlue), { bare: true });
  m.b(-hw * 0.6 + 18, yb + 0.6, z0, -hw * 0.6 + 32, yb + 3.2, z0 + 2, c(T.markerRed), {
    bare: true,
  });
}
