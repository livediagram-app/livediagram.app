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
  // The plate it prints on, 2 up to its model's plates (plates.ts); absent is the first.
  plate?: number;
};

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
  // How many plates it prints on, 2 to MODEL_MAX_PLATES (plates.ts); absent is one.
  plates?: number;
};

/** The limits (docs/specs/032-model/model-pages.md "A model page", "Parts, holes and groups"). */
// One model a tab (docs/specs/032-model/model-pages.md "One model a tab"): another model is another tab.
export const MODEL_MAX_PAGES = 1;
export const MODEL_MAX_PARTS = 300;
// The most plates a model prints on (plates.ts).
export const MODEL_MAX_PLATES = 9;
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

export const partName = (p: Pick<Part, 'name' | 'shape'>): string => p.name || SHAPE_NAMES[p.shape];

/** The default sides of a round shape: smooth. */
export const SMOOTH_SIDES = 64;

export const plateOf = (model: Pick<Model, 'plate'>) => PLATES[model.plate ?? DEFAULT_PLATE];

/** The model's plate surface: the one it names when its plate has it, else the plate's own. */
export function surfaceOf(model: Pick<Model, 'plate' | 'surface'>): SurfaceId {
  const offered: readonly SurfaceId[] = plateOf(model).surfaces;
  return model.surface && offered.includes(model.surface) ? model.surface : offered[0]!;
}

export const emptyModel = (): Model => ({ parts: [] });
