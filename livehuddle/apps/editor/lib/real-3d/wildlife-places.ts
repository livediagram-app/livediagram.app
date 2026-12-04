// Where a Space's wildlife lives (docs/specs/008-canvas/wildlife.md "Where they live"): the perches birds fly between,
// the paths pigeons peck on, the lawns and plants butterflies flit over and the ponds ducks paddle on, all out of
// doors (a place whose middle is in no Room and no Corridor). Found again only when what they depend on changes
// (wildlifeKey). Pure: no three.js, no DOM.
import { isPlazaPath, riverBank, type Element } from '@livehuddle/document';
import { fenceLine } from '@livehuddle/avatar/fence';
import { frameToCanvas, pieceFrame } from './piece-frame';
import { KIND_HEIGHT, RISE, WALL_RISE } from './models/kit';
import { pondWaterHeight } from './models/pond';
import { RIVER_WATER_Z } from './models/transport';
import { SPACE_FENCE_HEIGHT } from '@/lib/space-3d/space-3d-walls';

/** A point a bird sits on: canvas px, z its height in the scene. */
export type Perch = { x: number; y: number; z: number };
/** A box on the canvas (a lawn, a path, a pond's water, the outdoors' extent). */
export type Box = { x: number; y: number; w: number; h: number };
/** A pond's water: its box (the oval inside it is water), the water's height and how far in its coping comes. */
export type Water = Box & { z: number; inset: number; id: string };

export type WildlifePlaces = {
  /** The seed every creature's timeline starts from: the tab's id's. */
  seed: number;
  perches: Perch[];
  /** Garden Paths and plazas out of doors, where pigeons peck. */
  paths: Box[];
  /** Points over a lawn a butterfly visits: plants, trees and open grass. */
  blooms: { x: number; y: number }[];
  ponds: Water[];
  /** The box round everything out of doors that creatures live by, which the flock crosses; null when none. */
  extent: Box | null;
};

/** The kinds a bird perches on, and where on each it sits. */
const PERCH_KINDS = new Set(['tree', 'outdoor-plant', 'fountain', 'street-lamp']);
const FENCES = new Set(['fence', 'garden-fence']);
/** The kinds whose places wildlife reads, for wildlifeKey. */
const READ_KINDS = new Set([
  ...PERCH_KINDS,
  ...FENCES,
  'room',
  'corridor',
  'garden-path',
  'grass',
  'pond',
  'river',
]);

/** FNV-1a of a string: the seed of a tab's or a piece's creatures. */
export function wildSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Whether a point lies in a room or a corridor's box: indoors, where no creature lives. */
function indoors(rooms: readonly Box[], px: number, py: number): boolean {
  for (const r of rooms) if (px > r.x && px < r.x + r.w && py > r.y && py < r.y + r.h) return true;
  return false;
}

type Shape = Extract<Element, { type: 'shape' }>;

/** Where a bird sits on a piece it perches on (scene px), or null. */
function perchOn(el: Shape): Perch | null {
  const f = pieceFrame(el);
  const footY = (f.foot.y0 + f.foot.y1) / 2;
  const footX = (f.foot.x0 + f.foot.x1) / 2;
  const at = (x: number, y: number, z: number): Perch => ({ ...frameToCanvas(f, x, y), z });
  switch (el.shape) {
    // In the crown's top, a little to one side of the trunk (models/trees.ts: the crown's lobes at about 136 built).
    case 'tree':
      return at(footX + (wildSeed(el.id) & 1 ? 11 : -11), footY, 136 * RISE);
    // On a bush's top.
    case 'outdoor-plant':
      return at(footX, footY, KIND_HEIGHT['outdoor-plant']! * 0.92 * RISE);
    // On the basin's rim (models/rounded.ts 'fountain': its lip at 13.6 built, 4 in from its edge), at the front.
    case 'fountain': {
      const R = f.W / 2;
      const s = Math.max(0.8, Math.min(1.25, R / 60));
      return at(footX, footY + (R - 4) * Math.min(1, f.D / f.W), 13.6 * s * RISE);
    }
    // On a street lamp's lantern.
    case 'street-lamp':
      return at(footX, footY, (KIND_HEIGHT['street-lamp'] ?? 150) * 0.97 * RISE);
    default:
      return null;
  }
}

/** Every place wildlife lives on a tab whose id is `tabId`; `grassFloor` when the tab's whole floor is Grass. */
export function wildlifePlaces(
  elements: readonly Element[],
  tabId: string,
  grassFloor = false,
): WildlifePlaces {
  const rooms: Box[] = [];
  for (const el of elements)
    if (el.type === 'shape' && (el.shape === 'room' || el.shape === 'corridor'))
      rooms.push({ x: el.x, y: el.y, w: el.width, h: el.height });
  const perches: Perch[] = [];
  const paths: Box[] = [];
  const blooms: { x: number; y: number }[] = [];
  const ponds: Water[] = [];
  const lawns: Box[] = [];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const grow = (x: number, y: number, w = 0, h = 0) => {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x + w);
    y1 = Math.max(y1, y + h);
  };
  for (const el of elements) {
    if (el.type !== 'shape' || !READ_KINDS.has(el.shape)) continue;
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    if (indoors(rooms, cx, cy)) continue;
    const box = { x: el.x, y: el.y, w: el.width, h: el.height };
    if (PERCH_KINDS.has(el.shape)) {
      const p = perchOn(el);
      if (p) {
        perches.push(p);
        grow(p.x, p.y);
      }
      if (el.shape === 'outdoor-plant' || el.shape === 'tree')
        blooms.push({ x: cx, y: el.y + el.height * 0.85 });
    } else if (FENCES.has(el.shape)) {
      // On the top rail, a third of the way along (a long fence two places).
      const { a, b } = fenceLine(el);
      const z = SPACE_FENCE_HEIGHT * WALL_RISE + 2;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const spots = len > 360 ? [0.3, 0.75] : [0.4];
      for (const t of spots)
        perches.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z });
      grow(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    } else if (el.shape === 'garden-path') {
      // Only a path wide enough to peck on (a stepping-stone strip or a plaza).
      if (Math.min(el.width, el.height) >= 40) paths.push(box);
      grow(el.x, el.y, el.width, el.height);
      if (isPlazaPath(el.width, el.height)) blooms.push({ x: cx, y: el.y - 20 });
    } else if (el.shape === 'grass') {
      lawns.push(box);
      grow(el.x, el.y, el.width, el.height);
    } else if (el.shape === 'pond') {
      const s = Math.max(0.4, Math.min(1, Math.min(el.width, el.height) / 120));
      ponds.push({ ...box, id: el.id, z: pondWaterHeight(el.width, el.height), inset: 15.2 * s });
      grow(el.x, el.y, el.width, el.height);
    } else if (el.shape === 'river') {
      // A River (its own spec): water between its banks, along its length; the ducks keep inside its banks.
      const inset = riverBank(Math.min(el.width, el.height));
      ponds.push({ ...box, id: el.id, z: RIVER_WATER_Z * RISE, inset });
      grow(el.x, el.y, el.width, el.height);
    }
  }
  // Open grass a butterfly visits: a few points over each lawn, the same every time.
  for (const l of lawns) {
    const n = Math.min(4, Math.max(1, Math.round((l.w * l.h) / 160_000)));
    for (let i = 0; i < n; i++)
      blooms.push({
        x: l.x + l.w * (0.2 + 0.6 * ((i * 0.618) % 1)),
        y: l.y + l.h * (0.3 + 0.4 * ((i * 0.382) % 1)),
      });
  }
  // A grass floor is one lawn round everything; its plants count, and so does open ground among them.
  if (grassFloor && x1 > x0 && blooms.length === 0)
    blooms.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 });
  // Butterflies need a lawn under them: a tab without one (and not on grass) has none.
  const butterflyBlooms = lawns.length > 0 || grassFloor ? blooms : [];
  return {
    seed: wildSeed(tabId),
    perches,
    paths,
    blooms: butterflyBlooms,
    ponds,
    extent: x1 > x0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null,
  };
}

/** A key that changes only when a place wildlife reads does (its kind, id or box), for finding them again. */
export function wildlifeKey(
  elements: readonly Element[],
  tabId: string,
  grassFloor = false,
): string {
  let key = `${tabId}|${grassFloor ? 1 : 0}|`;
  for (const el of elements)
    if (el.type === 'shape' && READ_KINDS.has(el.shape))
      key += `${el.shape}:${el.id}:${el.x},${el.y},${el.width},${el.height},${el.rotation ?? 0},${el.chairFacing ?? ''};`;
  return key;
}

/** Whether a tab has anywhere wildlife lives (so a tab with none does no wildlife work). */
export function hasWildlife(p: WildlifePlaces): boolean {
  return p.perches.length >= 2 || p.paths.length > 0 || p.blooms.length > 0 || p.ponds.length > 0;
}
