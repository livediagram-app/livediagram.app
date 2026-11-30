// Real 3D's walls, doors, windows and fences (docs/specs/008-canvas/3d-engine.md "The scene"; roofs: scene-roofs.ts): the walls the
// 3D view stands up (spaceWalls, the same lines a walk is stopped by) built as boxes with a thickness, each its own
// mesh so the ones in front of you can be cut down. Pure: no three.js, no DOM.

import { SPACE_DOOR_HEIGHT, type SpaceWall } from '@/lib/space-3d/space-3d-walls';
import { MeshBuilder, mix, parseColour, type Rgb } from './mesh-builder';
import { liningsOnWall } from './wall-paint-3d';
import { DOOR_FRAME } from './scene-doors';
import { wallLabel } from './scene-labels';

/** The wall colours, read from the 3D view's tokens (a tab's wall colour and the evening light included). */
export type WallPalette = {
  wall: Rgb;
  wallTop: Rgb;
  skirting: Rgb;
  door: Rgb;
  doorFrame: Rgb;
  glass: Rgb;
  fence: Rgb;
  picket: Rgb;
  roof: Rgb;
  grass: Rgb;
};

export function wallPalette(read: (name: string) => string): WallPalette {
  const c = (name: string, fallback: string) => parseColour(read(name).trim() || fallback);
  return {
    wall: c('--space-wall', '#ddd3c3'),
    wallTop: c('--space-wall-top', '#f2ede5'),
    skirting: c('--space-skirting', '#a87548'),
    door: c('--space-door', '#9a6a3f'),
    doorFrame: c('--space-door-frame', '#5e3b1f'),
    glass: c('--space-glass-top', '#cfe6f3'),
    fence: c('--space-fence', '#8a5a33'),
    picket: c('--space-picket', '#ffffff'),
    roof: c('--space-roof', '#b4533a'),
    grass: c('--space-grass', '#3f6212'),
  };
}

/** How thick each kind of wall is, in canvas px. */
export const WALL_THICKNESS = {
  wall: 8,
  glass: 4,
  fence: 6,
  picket: 4,
  doorway: 8,
  window: 8,
  stage: 4,
} as const;
const SKIRTING = 7;
/** The capping strip along a wall's top, proud of both faces. */
const COPING = 3;
/** A window's sill and head, as built (window-views.ts lays the view in the pane between them). */
export const WINDOW_SILL = 46;
export const WINDOW_HEAD = 118;

export type WallMesh = { id: string; builder: MeshBuilder };

const along = (a: { x: number; y: number }, b: { x: number; y: number }, t: number) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

/** How high a wall cut away in front of you stands (3d-view.md "Walls in front of you are cut away"). */
export const WALL_CUT_HEIGHT = 14;

/**
 * One wall's blocks; with `cap`, the wall cut down to that height: every block above it left out, every block through
 * it cut at it and its top capped in the wall's top colour (glass becomes a solid kerb), as a doll's house is drawn.
 */
export function wallMesh(wall: SpaceWall, p: WallPalette, cap = Infinity): MeshBuilder {
  const m = new MeshBuilder();
  const slab = (...[a, b, t, z0, z1, colour, opts = {}]: Parameters<MeshBuilder['slab']>) => {
    if (z0 >= cap) return;
    if (z1 <= cap) return m.slab(a, b, t, z0, z1, colour, opts);
    m.slab(a, b, t, z0, cap, opts.glass ? mix(p.glass, 0x94a3b8, 0.7) : colour, {
      top: p.wallTop,
      ends: opts.ends,
    });
  };
  const { a, b, height: h } = wall;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  switch (wall.kind) {
    case 'wall':
      slab(a, b, WALL_THICKNESS.wall + 2, 0, SKIRTING, p.skirting, {
        top: p.skirting,
        ends: false,
      });
      slab(a, b, WALL_THICKNESS.wall, SKIRTING, h - COPING, p.wall, {
        top: p.wallTop,
        ends: false,
      });
      slab(a, b, WALL_THICKNESS.wall + 2, h - COPING, h, mix(p.wallTop, 0xffffff, 0.25), {
        ends: false,
      });
      // Each room's paint and wallpaper on its side (office.md "Wall paint and wallpaper").
      liningsOnWall(m, wall, WALL_THICKNESS.wall, SKIRTING, Math.min(h - COPING, cap), p.wall);
      break;
    case 'glass':
      slab(a, b, WALL_THICKNESS.glass + 2, 0, 3, mix(p.glass, 0x64748b, 0.6), { bare: true });
      slab(a, b, WALL_THICKNESS.glass, 3, h, p.glass, { glass: true, bare: true });
      // The head rail is drawn as glass too, a darker edge: drawn solid it threw a grey bar of shadow across the room's
      // floor, parallel to each wall (QA 2026-11-30). The kerb at its foot is short, so its shadow stays at the wall.
      slab(a, b, WALL_THICKNESS.glass + 1, h - 3, h, mix(p.glass, 0x64748b, 0.55), {
        glass: true,
        bare: true,
      });
      break;
    case 'fence': {
      // Posts and two rails, as the plan's fence is drawn.
      const posts = Math.max(2, Math.round(len / 28) + 1);
      for (let i = 0; i < posts; i++) {
        const c = along(a, b, i / (posts - 1));
        const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
        slab(
          { x: c.x - u.x * 2.5, y: c.y - u.y * 2.5 },
          { x: c.x + u.x * 2.5, y: c.y + u.y * 2.5 },
          6,
          0,
          h + 3,
          p.fence,
        );
      }
      slab(a, b, WALL_THICKNESS.fence - 2, h * 0.55, h * 0.55 + 4, mix(p.fence, 0xffffff, 0.12));
      slab(a, b, WALL_THICKNESS.fence - 2, h - 5, h, mix(p.fence, 0xffffff, 0.12));
      break;
    }
    case 'picket': {
      // Fewer, broader pickets than the plan's row (a fine row shimmers as the camera moves), on two rails.
      const n = Math.max(2, Math.round(len / 12));
      const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
      for (let i = 0; i < n; i++) {
        const c = along(a, b, (i + 0.5) / n);
        slab(
          { x: c.x - u.x * 3, y: c.y - u.y * 3 },
          { x: c.x + u.x * 3, y: c.y + u.y * 3 },
          3,
          0,
          h,
          p.picket,
        );
      }
      const rail = mix(p.picket, 0x94a3b8, 0.25);
      slab(a, b, 2, h * 0.25, h * 0.25 + 3, rail, { bare: true });
      slab(a, b, 2, h * 0.7, h * 0.7 + 3, rail, { bare: true });
      break;
    }
    // Lawns grow real blades instead (grass-field.ts); Real3DLayer leaves their rows out.
    case 'grass':
      break;
    // A Stage is its own model, a raised deck on solid sides (models/stage.ts), so its edge lines draw nothing here.
    case 'stage':
      break;
    case 'window': {
      const t = WALL_THICKNESS.window;
      slab(a, b, t + 2, 0, SKIRTING, p.skirting, { top: p.skirting, ends: false });
      slab(a, b, t, SKIRTING, WINDOW_SILL, p.wall, { top: p.wallTop, ends: false });
      // A sill standing proud of the wall on both sides, the glass set back in a frame all round, split by a bar.
      slab(a, b, t + 6, WINDOW_SILL - 4, WINDOW_SILL, mix(p.wallTop, 0xffffff, 0.35));
      slab(a, b, 2, WINDOW_SILL, WINDOW_HEAD, p.glass, { glass: true, bare: true });
      slab(a, b, t, WINDOW_HEAD, h - COPING, p.wall, { top: p.wallTop, ends: false });
      // Under the sill and over the head in each room's paint and wallpaper (office.md "Wall paint and wallpaper").
      liningsOnWall(m, wall, t, SKIRTING, Math.min(WINDOW_SILL - 4, cap), p.wall);
      liningsOnWall(m, wall, t, WINDOW_HEAD, Math.min(h - COPING, cap), p.wall);
      slab(a, b, t + 2, h - COPING, h, mix(p.wallTop, 0xffffff, 0.25), { ends: false });
      const frame = 0xf8fafc;
      const u = 4 / Math.max(len, 1);
      slab(a, along(a, b, u), t + 1, WINDOW_SILL, WINDOW_HEAD, frame);
      slab(along(a, b, 1 - u), b, t + 1, WINDOW_SILL, WINDOW_HEAD, frame);
      slab(a, b, t + 1, WINDOW_HEAD - 4, WINDOW_HEAD, frame);
      slab(a, b, t + 1, WINDOW_SILL, WINDOW_SILL + 3, frame);
      if (len > 40) {
        const m = 1.5 / len;
        slab(along(a, b, 0.5 - m), along(a, b, 0.5 + m), 4, WINDOW_SILL, WINDOW_HEAD, frame);
      }
      break;
    }
    case 'doorway': {
      const t = WALL_THICKNESS.doorway;
      const top = SPACE_DOOR_HEIGHT;
      const glass = wall.glass === true;
      // The lintel over the door, in the wall's own stuff.
      if (glass) slab(a, b, WALL_THICKNESS.glass, top, h, p.glass, { glass: true, bare: true });
      else {
        slab(a, b, t, top, h - COPING, p.wall, { top: p.wallTop, ends: false });
        // The lintel's face in each room's paint and wallpaper (office.md "Wall paint and wallpaper").
        liningsOnWall(m, wall, t, top, Math.min(h - COPING, cap), p.wall);
        slab(a, b, t + 2, h - COPING, h, mix(p.wallTop, 0xffffff, 0.25), { ends: false });
      }
      // The frame: two jambs and a head.
      const frame = glass ? 0xcbd5e1 : p.doorFrame;
      const u = DOOR_FRAME / Math.max(len, 1);
      slab(a, along(a, b, u), t + 2, 0, top, frame);
      slab(along(a, b, 1 - u), b, t + 2, 0, top, frame);
      slab(a, b, t + 2, top - DOOR_FRAME, top, frame);
      // The door itself stands in the frame as its own parts, which open and shut (scene-doors.ts, door-motion.ts).
      break;
    }
  }
  // A room's name on its nameplate (scene-labels.ts), on the lintel over its door or its back wall.
  if (wall.label) wallLabel(m, wall, wall.glass || wall.kind === 'glass' ? 4 : 8, cap);
  return m;
}
