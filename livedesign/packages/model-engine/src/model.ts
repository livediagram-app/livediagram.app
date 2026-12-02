// A model page's content (docs/specs/032-model/model-pages.md): its parts on a build plate, in millimetres, Z up,
// the plate's top at z = 0 and its centre at the origin.

/** The shapes a part may be. The first eight are the palette's Basic shapes; `text` and `outline` are extrusions of a
 *  flat outline (Text, Symbols, an imported or pasted drawing); `mesh` an imported model's triangles. */
export const PART_SHAPES = [
  'box',
  'cylinder',
  'sphere',
  'cone',
  'pyramid',
  'wedge',
  'torus',
  'tube',
  'text',
  'outline',
  'mesh',
] as const;
export type PartShape = (typeof PART_SHAPES)[number];

/** The shapes the Shapes group drops, in its order. */
export const SOLID_SHAPES = [
  'box',
  'cylinder',
  'sphere',
  'cone',
  'pyramid',
  'wedge',
  'torus',
  'tube',
] as const satisfies readonly PartShape[];

export type Vec3 = [number, number, number];

/** A flat outline: closed contours of [x, y] points, in the part's own unit square (0 to 1 on each side, y up),
 *  filled by `fill`. Text and pasted drawings keep theirs here, so every peer builds the same solid. */
export type Outline = { contours: [number, number][][]; fill: 'nonzero' | 'evenodd' };

export type Part = {
  id: string;
  shape: PartShape;
  // Its size before it is turned: width (X), depth (Y), height (Z), mm.
  size: Vec3;
  // Its centre on X and Y, and its bottom on Z (before it is turned), mm from the plate's centre.
  at: Vec3;
  // Its turn about X, then Y, then Z, degrees. Absent is unturned.
  turn?: Vec3;
  // A hole takes material away from the solids of its group. Absent is solid.
  hole?: true;
  // Locked: nothing moves, sizes, turns, restyles or deletes it until it is unlocked (keepLocked). Absent is free.
  locked?: true;
  // #rrggbb.
  colour: string;
  // The group it is in, by id. Absent is alone.
  group?: string;
  // Absent shows the shape's name.
  name?: string;
  // Shape settings, each only where its shape takes it.
  radius?: number; // box: corner radius, mm
  sides?: number; // cylinder, cone, pyramid: 3 to 64
  top?: number; // cone: the top's share of the base, 0 to 1
  wall?: number; // tube, box (open at the top when set): mm, kept as the part is sized
  thickness?: number; // torus: mm
  text?: string; // text
  font?: string; // text: a display face's id
  flip?: true; // text: mirrored, so its outline is made reflected when its text or font changes
  outline?: Outline; // text, outline
  mesh?: string; // mesh: its stored triangles' blob id (mesh.ts)
  // Textures cut into it (FINISHES), in order, at most FINISHES_MAX: a box, cylinder, tube, text or drawing's;
  // absent is smooth all over.
  finishes?: PartFinish[];
};

/** Where a finish goes: the part's walls, or its top. */
export type FinishPlace = 'sides' | 'top';

/** One finish on a part: a texture, where it goes, how deep its grooves are and how far apart (mm; absent is the
 *  texture's own, finishSettings), and which way they run (upright when absent; level; slanted). */
export type PartFinish = {
  kind: Exclude<FinishId, 'smooth'>;
  on: FinishPlace;
  depth?: number;
  spacing?: number;
  direction?: 'level' | 'slant';
};

/** The most finishes one part takes. */
export const FINISHES_MAX = 4;

/** The build surfaces, by the names their makers sell them under (docs/specs/032-model/model-pages.md "The build
 *  plate"): what the plate looks like in the view. */
// `colour` the sheet's own; `grain` a textured sheet's speckle.
export const SURFACES = {
  'textured-pei': { label: 'Textured PEI Plate', colour: '#a8834e', grain: true },
  'smooth-pei': { label: 'Smooth PEI Plate', colour: '#c4a062', grain: false },
  cool: { label: 'Cool Plate', colour: '#34363a', grain: false },
  supertack: { label: 'Cool Plate SuperTack', colour: '#2b2f36', grain: false },
  engineering: { label: 'Engineering Plate', colour: '#45474b', grain: true },
  'prusa-satin': { label: 'Satin Sheet', colour: '#3b3c38', grain: true },
  'prusa-smooth': { label: 'Smooth PEI Sheet', colour: '#b99559', grain: false },
  'prusa-textured': { label: 'Textured PEI Sheet', colour: '#9f7c47', grain: true },
} as const;
export type SurfaceId = keyof typeof SURFACES;

const BAMBU_SURFACES = ['textured-pei', 'smooth-pei', 'cool', 'supertack', 'engineering'] as const;

/** The printers' plates, mm, each with the surfaces made for it, the one it ships with first. */
export const PLATES = {
  a1mini: { label: 'Bambu Lab A1 mini', width: 180, depth: 180, surfaces: BAMBU_SURFACES },
  bambu: { label: 'Bambu Lab A1, P1, P2S, X1', width: 256, depth: 256, surfaces: BAMBU_SURFACES },
  h2d: { label: 'Bambu Lab H2D', width: 350, depth: 320, surfaces: BAMBU_SURFACES },
  mk4: {
    label: 'Prusa MK4',
    width: 250,
    depth: 210,
    surfaces: ['prusa-satin', 'prusa-smooth', 'prusa-textured'],
  },
} as const satisfies Record<
  string,
  { label: string; width: number; depth: number; surfaces: readonly SurfaceId[] }
>;
export type PlateId = keyof typeof PLATES;
export const DEFAULT_PLATE: PlateId = 'bambu';

export type Model = {
  // In their order: the order they are listed and built in.
  parts: Part[];
  // Absent is the default plate.
  plate?: PlateId;
  // The plate's surface; absent (or one its plate has not) is the one it ships with.
  surface?: SurfaceId;
};

/** The limits (docs/specs/032-model/model-pages.md "A model page", "Parts, holes and groups"). */
// One model a tab (docs/specs/032-model/model-pages.md "One model a tab"): another model is another tab.
export const MODEL_MAX_PAGES = 1;
export const MODEL_MAX_PARTS = 300;
export const PART_SIZE_MIN = 0.1;
export const PART_SIZE_MAX = 1000;
export const PART_AT_MAX = 2000;
export const PART_SIDES_MIN = 3;
export const PART_SIDES_MAX = 64;
export const PART_TEXT_MAX = 100;
export const PART_NAME_MAX = 60;
export const PART_ID_MAX = 64;
// An outline's points in all its contours: a long word in a detailed face stays well inside it.
export const OUTLINE_POINTS_MAX = 20_000;
export const OUTLINE_CONTOURS_MAX = 2_000;

/** The model palette (docs/specs/032-model/model-pages.md "The Part panel"): filament colours. */
export const MODEL_PALETTE = [
  { name: 'White', hex: '#f4f4f5' },
  { name: 'Black', hex: '#27272a' },
  { name: 'Grey', hex: '#9ca3af' },
  { name: 'Red', hex: '#e5484d' },
  { name: 'Orange', hex: '#f97316' },
  { name: 'Yellow', hex: '#facc15' },
  { name: 'Green', hex: '#22c55e' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Purple', hex: '#8b5cf6' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Brown', hex: '#a16207' },
] as const;

/** Each shape's name, as the 3D tools and a part with no name show it. */
export const SHAPE_NAMES: Record<PartShape, string> = {
  box: 'Box',
  cylinder: 'Cylinder',
  sphere: 'Sphere',
  cone: 'Cone',
  pyramid: 'Pyramid',
  wedge: 'Wedge',
  torus: 'Torus',
  tube: 'Tube',
  text: 'Text',
  outline: 'Drawing',
  mesh: 'Model',
};

/** A part's name: a text part's is its words, anything else its own name or its shape's. */
export const partName = (p: Pick<Part, 'name' | 'shape'> & { text?: string }): string =>
  (p.shape === 'text' && p.text?.trim()) || p.name || SHAPE_NAMES[p.shape];

/** The default sides of a round shape: smooth. */
export const SMOOTH_SIDES = 64;

export const plateOf = (model: Pick<Model, 'plate'>) => PLATES[model.plate ?? DEFAULT_PLATE];

/** The model's plate surface: the one it names when its plate has it, else the plate's own. */
export function surfaceOf(model: Pick<Model, 'plate' | 'surface'>): SurfaceId {
  const offered: readonly SurfaceId[] = plateOf(model).surfaces;
  return model.surface && offered.includes(model.surface) ? model.surface : offered[0]!;
}

export const emptyModel = (): Model => ({ parts: [] });

/** The finishes (docs/specs/032-model/model-pages.md "The Part panel"): a texture cut into a part's walls, inward only,
 *  its top and bottom left flat. Round ones twist, so only a cylinder or tube takes them. */
export const FINISHES = {
  smooth: { label: 'Smooth', line: 'Plain walls', round: false, depth: 0, spacing: 0 },
  ribbed: { label: 'Ribbed', line: 'Upright ribs', round: false, depth: 0.8, spacing: 3 },
  fluted: {
    label: 'Fluted',
    line: 'Round flutes, like a column',
    round: false,
    depth: 1,
    spacing: 5,
  },
  wavy: { label: 'Wavy', line: 'A soft wave all round', round: false, depth: 1, spacing: 8 },
  ridged: { label: 'Ridged', line: 'Level grooves for grip', round: false, depth: 0.6, spacing: 2 },
  knurled: {
    label: 'Knurled',
    line: 'Diamonds, like a tool grip',
    round: true,
    depth: 0.7,
    spacing: 2.5,
  },
  twisted: { label: 'Twisted', line: 'Ribs that spiral up', round: true, depth: 0.9, spacing: 4 },
  waffle: { label: 'Waffle', line: 'A grid of square studs', round: false, depth: 0.8, spacing: 4 },
  stepped: {
    label: 'Stepped',
    line: 'Level steps, like a terrace',
    round: false,
    depth: 1,
    spacing: 3,
  },
  dimpled: {
    label: 'Dimpled',
    line: 'Round dimples, like a golf ball',
    round: true,
    depth: 0.8,
    spacing: 4,
  },
} as const;
export type FinishId = keyof typeof FINISHES;

/** Whether part `p` can take finish `f`: the shapes that stand straight up, a round finish a round one alone. */
export function takesFinish(p: Pick<Part, 'shape'>, f: FinishId): boolean {
  if (f === 'smooth') return true;
  if (FINISHES[f].round) return p.shape === 'cylinder' || p.shape === 'tube';
  return (
    p.shape === 'box' ||
    p.shape === 'cylinder' ||
    p.shape === 'tube' ||
    p.shape === 'text' ||
    p.shape === 'outline'
  );
}

/** Whether part `p` takes finish `kind` on `place`: any texture goes on a top of a part that takes finishes at all. */
export function takesFinishOn(p: Pick<Part, 'shape'>, kind: FinishId, place: FinishPlace): boolean {
  return place === 'top' ? takesFinish(p, 'ribbed') : takesFinish(p, kind);
}

/** Part `p`'s finishes it can take, in order. */
export const finishesOf = (p: Pick<Part, 'shape' | 'finishes'>): PartFinish[] =>
  (p.finishes ?? []).filter((f) => takesFinishOn(p, f.kind, f.on));

/** The model with each of `ids` given the finishes in `list` it takes (none: smooth all over). */
export function setFinishes(
  model: Model,
  ids: Iterable<string>,
  list: readonly PartFinish[],
): Model {
  const on = new Set(ids);
  return {
    ...model,
    parts: model.parts.map((p) => {
      if (!on.has(p.id)) return p;
      const { finishes: _, ...rest } = p;
      const kept = list.filter((f) => takesFinishOn(p, f.kind, f.on)).slice(0, FINISHES_MAX);
      return kept.length ? { ...rest, finishes: kept.map((f) => ({ ...f })) } : rest;
    }),
  };
}

/** A finish's depth and spacing limits, mm. */
export const FINISH_DEPTH_MIN = 0.1;
export const FINISH_DEPTH_MAX = 5;
export const FINISH_SPACING_MIN = 1;
export const FINISH_SPACING_MAX = 40;

/** Finish `f`'s depth and spacing on part `p`, mm: its own, else its texture's; a depth never past a quarter of the
 *  part's narrower side, so the walls stay whole. */
export function finishSettings(
  p: Pick<Part, 'size'>,
  f: Pick<PartFinish, 'kind' | 'depth' | 'spacing' | 'direction'>,
): { depth: number; spacing: number; direction?: 'level' | 'slant' } {
  const own = FINISHES[f.kind];
  const depth = Math.min(
    Math.max(FINISH_DEPTH_MIN, Math.min(FINISH_DEPTH_MAX, f.depth ?? own.depth)),
    Math.min(p.size[0], p.size[1]) / 4,
  );
  const spacing = Math.max(
    FINISH_SPACING_MIN,
    Math.min(FINISH_SPACING_MAX, f.spacing ?? own.spacing),
  );
  return { depth, spacing, ...(f.direction ? { direction: f.direction } : {}) };
}
