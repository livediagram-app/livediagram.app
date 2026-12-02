// The selection's handles, restyled (docs/specs/032-model/model-pages.md "Handles"): three's TransformControls keeps its
// picking and dragging, but what it draws is rebuilt here. Round shafts and smooth rings in place of its triangular
// ones, one arrow an axis with a gap at the centre, a ball for the free move, rounded tiles for the plane moves and
// rounded cubes for Size, in the compass's colours (as the Part panel's axis tags), amber under the pointer.
import {
  CylinderGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import type { GizmoMode } from './model-ui';

// Tailwind's red-500, green-600, blue-500 and amber-400.
export const GIZMO_COLOURS = {
  x: '#ef4444',
  y: '#16a34a',
  z: '#3b82f6',
  active: '#fbbf24',
} as const;

const SHAFT = 0.011;
const START = 0.1; // The gap at the centre, so the shafts never knot together.
const END = 0.5;
const SEGMENTS = 20;

type Axis = 'X' | 'Y' | 'Z';
// Each axis laid along +Y (the geometry's own up), turned onto its axis.
const TURN: Record<Axis, [number, number, number]> = {
  X: [0, 0, -Math.PI / 2],
  Y: [0, 0, 0],
  Z: [Math.PI / 2, 0, 0],
};

function shaft(): BufferGeometry {
  return new CylinderGeometry(SHAFT, SHAFT, END - START, SEGMENTS).translate(
    0,
    START + (END - START) / 2,
    0,
  );
}
function cone(): BufferGeometry {
  return new CylinderGeometry(0, 0.036, 0.12, 32).translate(0, END + 0.06, 0);
}
function cube(): BufferGeometry {
  return new RoundedBoxGeometry(0.075, 0.075, 0.075, 3, 0.018).translate(0, END + 0.0375, 0);
}
function tile(): BufferGeometry {
  const s = 0.12;
  const r = 0.024;
  const h = s / 2;
  const shape = new Shape();
  shape.moveTo(-h + r, -h);
  shape.lineTo(h - r, -h);
  shape.quadraticCurveTo(h, -h, h, -h + r);
  shape.lineTo(h, h - r);
  shape.quadraticCurveTo(h, h, h - r, h);
  shape.lineTo(-h + r, h);
  shape.quadraticCurveTo(-h, h, -h, h - r);
  shape.lineTo(-h, -h + r);
  shape.quadraticCurveTo(-h, -h, -h + r, -h);
  return new ShapeGeometry(shape, 8);
}
function ring(radius: number, arc: number): BufferGeometry {
  return new TorusGeometry(radius, SHAFT, 12, 128, arc * Math.PI * 2)
    .rotateY(Math.PI / 2)
    .rotateX(Math.PI / 2);
}

function piece(
  geometry: BufferGeometry,
  material: Material,
  name: string,
  at: [number, number, number] = [0, 0, 0],
  turn: [number, number, number] = [0, 0, 0],
): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  mesh.updateMatrix();
  geometry.applyMatrix4(mesh.matrix);
  mesh.position.set(0, 0, 0);
  mesh.rotation.set(0, 0, 0);
  mesh.name = name;
  mesh.renderOrder = Infinity;
  return mesh;
}

type GizmoInternals = {
  _gizmo: {
    gizmo: Record<'translate' | 'rotate' | 'scale', Object3D>;
    picker: Record<'translate' | 'rotate' | 'scale', Object3D>;
    materialLib: Record<string, MeshBasicMaterial>;
  };
};

/** The handle under a press (canvas coordinates, -1 to 1), if any. Looked up at the press, not trusted from the last
 *  hover: a touch never hovers, and the view or the part may have moved since the pointer last did. */
export function handleAt(
  controls: TransformControls,
  at: { x: number; y: number },
  button: number,
): string | null {
  if (!controls.object) return null;
  // three reads only x, y and button, as its own _getPointer gives them.
  if (!controls.dragging)
    controls.pointerHover({ x: at.x, y: at.y, button } as unknown as PointerEvent);
  return controls.axis;
}

/** Rebuilds what the handles draw. Their pickers, how they are grabbed, stay three's own, but for the middle ball and
 *  cube (drawn small, grabbed small) and the free turns (gone). */
export function styleGizmo(controls: TransformControls): void {
  controls.setColors(GIZMO_COLOURS.x, GIZMO_COLOURS.y, GIZMO_COLOURS.z, GIZMO_COLOURS.active);
  const inner = (controls as unknown as GizmoInternals)._gizmo;
  const lib = inner.materialLib;
  const solid: Record<Axis, Material> = { X: lib.xAxis!, Y: lib.yAxis!, Z: lib.zAxis! };
  const soft: Record<Axis, MeshBasicMaterial> = {
    X: lib.xAxisTransparent!,
    Y: lib.yAxisTransparent!,
    Z: lib.zAxisTransparent!,
  };
  for (const m of Object.values(soft)) {
    m.opacity = 0.32;
    m.side = DoubleSide;
  }
  const base = lib.xAxis!;
  const centre = base.clone();
  centre.color.set('#ffffff');
  centre.opacity = 0.55;

  const planes = (): Mesh[] => [
    piece(tile(), soft.Z, 'XY', [0.17, 0.17, 0]),
    piece(tile(), soft.X, 'YZ', [0, 0.17, 0.17], [0, Math.PI / 2, 0]),
    piece(tile(), soft.Y, 'XZ', [0.17, 0, 0.17], [-Math.PI / 2, 0, 0]),
  ];
  const axes: Axis[] = ['X', 'Y', 'Z'];
  const translate = [
    ...axes.flatMap((a) => [
      piece(shaft(), solid[a], a, undefined, TURN[a]),
      piece(cone(), solid[a], a, undefined, TURN[a]),
    ]),
    piece(new SphereGeometry(0.05, 32, 16), centre, 'XYZ'),
    ...planes(),
  ];
  const scale = [
    ...axes.flatMap((a) => [
      piece(shaft(), solid[a], a, undefined, TURN[a]),
      piece(cube(), solid[a], a, undefined, TURN[a]),
    ]),
    piece(new RoundedBoxGeometry(0.09, 0.09, 0.09, 3, 0.022), centre, 'XYZ'),
    ...planes(),
  ];
  const rotate = [
    piece(ring(0.5, 0.5), solid.X, 'X'),
    piece(ring(0.5, 0.5), solid.Y, 'Y', undefined, [0, 0, -Math.PI / 2]),
    piece(ring(0.5, 0.5), solid.Z, 'Z', undefined, [0, Math.PI / 2, 0]),
  ];
  // Turning is about one axis at a time, in the snap's steps: the free trackball and the screen ring turned a part on
  // all three axes at once, hard to aim and to put back (docs/specs/032-model/model-pages.md "Moving, turning and
  // sizing"). Their pickers go too, so the middle of the rings grabs nothing.
  for (const name of ['XYZE', 'E'])
    for (const p of inner.picker.rotate.children.filter((c) => c.name === name))
      inner.picker.rotate.remove(p);
  // The middle ball and cube are grabbed where they are drawn: three's own pickers for them reach four times as far,
  // over the arrows' roots, so a press on an arrow near the middle moved the part freely instead.
  for (const [mode, geometry] of [
    ['translate', new SphereGeometry(0.075, 16, 8)],
    ['scale', new RoundedBoxGeometry(0.13, 0.13, 0.13, 1, 0.02)],
  ] as const)
    for (const p of inner.picker[mode].children.filter((c) => c.name === 'XYZ')) {
      const m = p as Mesh;
      m.geometry.dispose();
      m.geometry = geometry;
    }
  replace(inner.gizmo.translate, translate);
  replace(inner.gizmo.scale, scale);
  replace(inner.gizmo.rotate, rotate);
}

function replace(group: Object3D, pieces: Mesh[]): void {
  for (const old of [...group.children]) {
    group.remove(old);
    (old as Mesh).geometry?.dispose();
  }
  for (const p of pieces) group.add(p);
}

// The least a size drag leaves on an axis, mm.
// How near the plate, mm, a part lifted or lowered by its handles is drawn down onto it.
export const PLATE_PULL = 2;

/** Where a move by the handles puts the pivot's height. The middle ball slides over the plate and never lifts (the free
 *  move follows the screen, which leans into the plate); a handle that moves up and down snaps the parts' *bottom* to
 *  the snap, not their middle, so it lines up with the plate and the grid whatever their height, and within
 *  PLATE_PULL of the plate it lands on it. */
export function heldZ(
  grip: { axis: string | null; from: Vector3; to: Vector3 },
  start: { z: number; bottom: number },
  now: number,
  snap: number,
): number {
  if (grip.axis === 'XYZ') return start.z;
  if (!grip.axis?.includes('Z')) return now;
  const raw = start.bottom + (grip.to.z - grip.from.z);
  const bottom = Math.abs(raw) <= PLATE_PULL ? 0 : snap > 0 ? Math.round(raw / snap) * snap : raw;
  return start.z + (bottom - start.bottom);
}

/** Draws a handle drag so far on the pivot: a move's height (heldZ) and a size's scale (sizeScale); a turn is three's. */
export function followGrip(
  controls: TransformControls,
  pivot: Object3D,
  mode: GizmoMode,
  start: { position: Vector3; bottom: number; size: Vector3 },
  o: { snap: number; shift: boolean; plate: { width: number; depth: number } },
): void {
  // three keeps the grab's start and end (from the pivot, world space) on the controls, untyped.
  const g = controls as unknown as { axis: string | null; pointStart: Vector3; pointEnd: Vector3 };
  const grip = { axis: g.axis, from: g.pointStart, to: g.pointEnd };
  if (mode === 'move')
    pivot.position.z = heldZ(
      grip,
      { z: start.position.z, bottom: start.bottom },
      pivot.position.z,
      o.snap,
    );
  if (mode === 'size') pivot.scale.copy(sizeScale(grip, start.size, o.snap, o.shift, o.plate));
}

const MIN_SIZE = 0.2;

/** A size drag's scale, in millimetres: the handle's face follows the pointer (both sides grow on X and Y, which size
 *  from the middle; the top alone on Z, which sizes from the plate), rounded to the snap. three's own scale divides by
 *  how far from the middle the handle was taken, so a grab near the middle sized wildly. The middle cube sizes every
 *  way at once, by the drag along the selection's diagonal; Shift keeps proportions on an axis handle too. */
export function sizeScale(
  grip: { axis: string | null; from: Vector3; to: Vector3 },
  size: Vector3,
  snap: number,
  shift: boolean,
  // The plate's width and depth, mm: the selection grows no wider or deeper (plateFit's rule, drawn as it is dragged).
  plate: { width: number; depth: number } = { width: Infinity, depth: Infinity },
): Vector3 {
  const axis = grip.axis ?? '';
  const k = sizeFree(grip, size, snap, shift);
  const sides = [plate.width, plate.depth];
  const most = [size.x, size.y].map((now, i) =>
    k.getComponent(i) > 1 && now * k.getComponent(i) > sides[i]!
      ? Math.max(1, sides[i]! / now)
      : k.getComponent(i),
  );
  if (axis === 'XYZ' || (shift && axis.length === 1)) {
    const all = Math.min(most[0]!, most[1]!, k.x);
    return k.set(all, all, all);
  }
  return k.set(most[0]!, most[1]!, k.z);
}

function sizeFree(
  grip: { axis: string | null; from: Vector3; to: Vector3 },
  size: Vector3,
  snap: number,
  shift: boolean,
): Vector3 {
  const axis = grip.axis ?? '';
  const d = grip.to.clone().sub(grip.from);
  const to = (from: number, by: number) => {
    const mm = Math.max(MIN_SIZE, from + by);
    return (snap > 0 ? Math.max(snap, Math.round(mm / snap) * snap) : mm) / from;
  };
  if (axis === 'XYZ') {
    // Grown by the drag along the diagonal, the longest side landing on the snap.
    const grow = (size.length() + 2 * d.dot(size.clone().normalize())) / size.length();
    const long = Math.max(size.x, size.y, size.z);
    const k = to(long, long * grow - long);
    return new Vector3(k, k, k);
  }
  const k = new Vector3(
    axis.includes('X') ? to(size.x, 2 * d.x) : 1,
    axis.includes('Y') ? to(size.y, 2 * d.y) : 1,
    axis.includes('Z') ? to(size.z, d.z) : 1,
  );
  if (shift && axis.length === 1) {
    const one = axis === 'X' ? k.x : axis === 'Y' ? k.y : k.z;
    k.set(one, one, one);
  }
  return k;
}
