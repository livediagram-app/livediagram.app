// What the hero asks Real 3D to draw (docs/specs/019-marketing/marketing-site.md "Hero"), from its cast
// (components/hero-space-floor-cast.ts): every piece once (its kind, facing and size), every still each character shows
// (components/hero-space-floor-motion.ts), in its atlas row, and where each piece stands on each stage. Bundled and run
// by ./hero-3d.mjs.

import {
  createShape,
  renderElementsToSvg,
  turnPiece,
  type ShapeElement,
} from '@livehuddle/document';
import {
  FLOOR_FURNITURE_SCALE,
  FLOOR_MOTION,
  FLOOR_RUG,
  pieceKey,
  type Furniture,
  type Walker,
} from '../components/hero-space-floor-cast';
import {
  castKeys,
  castNames,
  WALK_FRAMES,
  type StillKey,
} from '../components/hero-space-floor-motion';

/** A piece's box on the canvas (its size override in stage px taken back to canvas px), turned to its facing. */
function canvasBox(piece: Furniture): { width: number; height: number } {
  const made = createShape(piece.kind, 0, 0) as ShapeElement & {
    width: number;
    height: number;
  };
  const width = piece.width ? piece.width / FLOOR_FURNITURE_SCALE : made.width;
  const sized = { ...made, id: 'p', width, height: (made.height * width) / made.width };
  const turned = (piece.facing ? turnPiece(sized, piece.facing) : sized) as {
    width: number;
    height: number;
  };
  return { width: turned.width, height: turned.height };
}

// The pieces Real 3D lays flat on the floor rather than models: drawn by the editor's own 2D renderer, once per
// appearance, for the hero to tilt as the 3D view tilts its floor.
const FLAT = new Set(['rug']);
const flat: Record<string, { width: number; height: number; light: string; dark: string }> = {};
function flatSvg(piece: Furniture, scheme: 'light' | 'dark'): string {
  const box = canvasBox(piece);
  const width = box.width * FLOOR_FURNITURE_SCALE;
  const height = box.height * FLOOR_FURNITURE_SCALE;
  const el = {
    ...createShape(piece.kind, 0, 0),
    // Its own id per rug and appearance: the drawing's patterns are named by it, and every rug is inline in one page.
    id: `${pieceKey(piece)}-${scheme}`,
    x: 0,
    y: 0,
    width,
    height,
    label: '',
    fillColor: FLOOR_RUG[scheme],
  };
  const svg = renderElementsToSvg(
    { id: 'hero', name: 'Hero', elements: [el] },
    {
      padding: 0,
      background: 'none',
    },
  );
  return svg;
}

const pieces = new Map<string, { key: string; kind: string; facing?: string; width?: number }>();
const layout: Record<string, { key: string; x: number; y: number }[]> = {};
for (const stage of FLOOR_MOTION) {
  layout[stage.key] = stage.furniture.map((piece) => {
    const key = pieceKey(piece);
    if (FLAT.has(piece.kind) && !flat[key]) {
      const box = canvasBox(piece);
      flat[key] = {
        width: +(box.width * FLOOR_FURNITURE_SCALE).toFixed(1),
        height: +(box.height * FLOOR_FURNITURE_SCALE).toFixed(1),
        light: flatSvg(piece, 'light'),
        dark: flatSvg(piece, 'dark'),
      };
    }
    if (!FLAT.has(piece.kind) && !pieces.has(key))
      pieces.set(key, {
        key,
        kind: piece.kind,
        ...(piece.facing ? { facing: piece.facing } : {}),
        ...(piece.width ? { width: piece.width / FLOOR_FURNITURE_SCALE } : {}),
      });
    // The piece's middle, where the editor stands its model: the middle of the box its drawing filled.
    const box = canvasBox(piece);
    return {
      key,
      x: +(piece.x + (box.width * FLOOR_FURNITURE_SCALE) / 2).toFixed(1),
      y: +(piece.y + (box.height * FLOOR_FURNITURE_SCALE) / 2).toFixed(1),
    };
  });
}

/** The first character of that name on any stage: its look. */
const walkerNamed = (name: string): Walker =>
  FLOOR_MOTION.flatMap((s) => s.cast).find((w) => w.name === name)!;

function stillAsk(walker: Walker, key: StillKey) {
  const [kind, facing, frame] = key.split('-') as [string, string?, string?];
  // A sitter faces the way their first stop does; a wave is to the front.
  const firstFace = walker.beats.find((b) => 'face' in b) as { face: string } | undefined;
  return {
    key: `${walker.name.toLowerCase()}-${key}`,
    config: walker.config as unknown as Record<string, unknown>,
    shirt: walker.colour,
    facing: kind === 'sit' ? (firstFace?.face ?? 'down') : kind === 'wave' ? 'down' : facing,
    stride: kind === 'walk' ? Number(frame) / WALK_FRAMES : null,
    wave: kind === 'wave' ? Number(facing) : null,
    seated: kind === 'sit',
    holding: walker.holding ?? null,
  };
}

const stills = [];
const rows: string[][] = [];
for (const name of castNames()) {
  const walker = walkerNamed(name);
  const row = castKeys(name).map((k) => stillAsk(walker, k));
  stills.push(...row);
  rows.push(row.map((s) => s.key));
}

process.stdout.write(
  JSON.stringify({
    request: {
      zoom: FLOOR_FURNITURE_SCALE,
      ratio: 1.5,
      scale: 1.5,
      quality: 0.75,
      pieces: [...pieces.values()],
      stills,
      rows,
    },
    layout,
    flat,
    names: castNames(),
  }),
);
