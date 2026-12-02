// A model page's viewport (docs/specs/032-model/model-pages.md "The viewport"): the plate as a grid, the model's built
// solids lit softly with a shadow on the plate, holes see-through and striped, the selection outlined with the gizmo
// on it, and the camera turned, panned and zoomed by the pointer. It draws only when something changed. Loaded with
// three.js only once a tab has a model page (runtime.ts).
import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  Euler,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  MOUSE,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  RepeatWrapping,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { SURFACES, plateOf, surfaceOf, type Model, type Vec3 } from '@livedesign/model-engine';
import type { BuiltModel, BuiltUnit, ModelBuilder } from '@livedesign/model-engine/build';
import type { CameraView, GizmoMode } from './model-ui';

/** What the viewport asks of the editor. */
export type SceneHost = {
  canEdit: () => boolean;
  snap: () => number;
  /** A press picked a unit's parts (null: empty space); `add` is Shift. */
  pick: (ids: readonly string[] | null, add: boolean) => void;
  /** A finished drag or gizmo gesture, as one edit. */
  moved: (delta: Vec3) => void;
  turned: (turn: Vec3, pivot: Vec3) => void;
  sized: (factor: Vec3, pivot: Vec3) => void;
  /** A frame was drawn (the camera or the parts moved): the selection bar follows (selectionBox). */
  drawn?: () => void;
  /** The plate's button, printed on the plate before its name, was clicked (ModelPlateButton opens its menu). */
  plateButton?: () => void;
  /** A double-click on a part, after its first click picked it (a text part opens its words). */
  doubleClick?: () => void;
};

/** A box on the canvas, CSS px from its top left. */
export type ScreenBox = { left: number; top: number; right: number; bottom: number };

export type SceneLook = { dark: boolean };

/** The plate's name and size, printed flat (docs/specs/032-model/model-pages.md "The viewport"): a quad in the plate's
 *  front-left corner, its letters about 1/36 of the plate's width high, or null where no 2D canvas draws text. */
function plateLabel(
  text: string,
  plateWidth: number,
  ink: string,
  anisotropy: number,
): Mesh<PlaneGeometry> | null {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const px = 64;
  const font = `600 ${px}px ui-sans-serif, system-ui, sans-serif`;
  ctx.font = font;
  c.width = Math.ceil(ctx.measureText(text).width) + 16;
  c.height = Math.round(px * 1.4);
  ctx.font = font;
  ctx.fillStyle = ink;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 8, c.height / 2);
  const tex = new CanvasTexture(c);
  // Sharp at a glancing angle, so the letters never shimmer as the camera moves.
  tex.anisotropy = anisotropy;
  const height = (plateWidth / 36) * 1.4;
  const width = Math.min((height * c.width) / c.height, plateWidth - 8);
  const mesh = new Mesh(
    new PlaneGeometry(width, (width * c.height) / c.width),
    new MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      // Drawn just over the plate, its grid and the shadow layer, whatever the camera's distance.
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  );
  // Both it and the shadow layer are see-through: a fixed order keeps three.js from swapping them by distance as the
  // camera moves (the flicker).
  mesh.renderOrder = 2;
  mesh.userData.label = true;
  return mesh;
}

/** A colour's relative lightness, 0 to 1. */
function luminance(hex: string): number {
  const c = new Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

/** A textured sheet's speckle: fine light and dark dots, one tile every 20 mm, multiplied over the sheet's colour. */
function grainTexture(width: number, depth: number): CanvasTexture | null {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#e6e6e6';
  g.fillRect(0, 0, 128, 128);
  // A fixed sequence, so the plate looks the same every time it is drawn.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 1400; i++) {
    const v = Math.round(200 + rand() * 55);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(rand() * 128, rand() * 128, 1.5, 1.5);
  }
  const tex = new CanvasTexture(c);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(width / 20, depth / 20);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** The plate's button, printed on the plate as its name is: a rounded square with a plate in it, lit when the pointer
 *  is over it. */
function plateButtonTexture(ink: string, hover: boolean, anisotropy: number): CanvasTexture | null {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (!g) return null;
  g.beginPath();
  g.roundRect(6, 6, 116, 116, 26);
  g.fillStyle = hover ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.78)';
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = hover ? '#6366f1' : ink;
  g.stroke();
  // A plate seen at an angle, as the tools' plate glyph draws it.
  g.strokeStyle = hover ? '#6366f1' : '#475569';
  g.lineWidth = 8;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(26, 70);
  g.lineTo(54, 56);
  g.lineTo(102, 70);
  g.lineTo(74, 86);
  g.closePath();
  g.moveTo(26, 70);
  g.lineTo(26, 78);
  g.lineTo(74, 94);
  g.lineTo(102, 78);
  g.lineTo(102, 70);
  g.stroke();
  const tex = new CanvasTexture(c);
  tex.anisotropy = anisotropy;
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

const BRAND = 0x6366f1;
const STRIPE_MM = 3;

// A hole's look: a diagonal stripe, see-through.
let stripes: CanvasTexture | null = null;
function stripeTexture(): CanvasTexture {
  if (stripes) return stripes;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e2e8f0';
  g.fillRect(0, 0, 32, 32);
  g.strokeStyle = '#94a3b8';
  g.lineWidth = 5;
  for (const o of [-32, 0, 32]) {
    g.beginPath();
    g.moveTo(o, 32);
    g.lineTo(o + 32, 0);
    g.stroke();
  }
  stripes = new CanvasTexture(c);
  stripes.wrapS = stripes.wrapT = RepeatWrapping;
  stripes.colorSpace = SRGBColorSpace;
  return stripes;
}

/** The unit's mesh, its triangles sorted by part so each part draws in its own colour; `faceParts` maps each sorted
 *  triangle back to its part id (for picking). */
function unitGeometry(u: BuiltUnit): { geometry: BufferGeometry; order: string[] } | null {
  const m = u.mesh;
  if (!m || m.indices.length === 0) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(m.positions, 3));
  g.setAttribute('normal', new BufferAttribute(m.normals, 3));
  const tris = m.triPart.length;
  const byPart: number[][] = m.parts.map(() => []);
  for (let t = 0; t < tris; t++) byPart[m.triPart[t]!]!.push(t);
  const index = new Uint32Array(m.indices.length);
  let o = 0;
  const order: string[] = [];
  byPart.forEach((list, pi) => {
    if (!list.length) return;
    g.addGroup(o, list.length * 3, order.length);
    order.push(m.parts[pi]!);
    for (const t of list) {
      index[o++] = m.indices[t * 3]!;
      index[o++] = m.indices[t * 3 + 1]!;
      index[o++] = m.indices[t * 3 + 2]!;
    }
  });
  g.setIndex(new BufferAttribute(index, 1));
  if (u.hole) {
    // Stripes run across the surface whichever way it faces: u from x + y, v from z.
    const uv = new Float32Array((m.positions.length / 3) * 2);
    for (let i = 0, j = 0; i < m.positions.length; i += 3, j += 2) {
      uv[j] = (m.positions[i]! + m.positions[i + 1]!) / (STRIPE_MM * 2);
      uv[j + 1] = m.positions[i + 2]! / (STRIPE_MM * 2);
    }
    g.setAttribute('uv', new BufferAttribute(uv, 2));
  }
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return { geometry: g, order };
}

type UnitView = {
  unit: BuiltUnit;
  mesh: Mesh;
  outline: LineSegments | null;
  // Every part id the unit holds.
  ids: string[];
};

export class ModelScene {
  readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera: PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly gizmo: TransformControls;
  private readonly pivot = new Object3D();
  private readonly plate = new Group();
  private readonly world = new Group();
  private readonly shadowPlane: Mesh;
  private readonly sun: DirectionalLight;
  private readonly ray = new Raycaster();
  private units = new Map<string, UnitView>();
  private model: Model = { parts: [] };
  private built: BuiltModel | null = null;
  private selection = new Set<string>();
  private plateKey = '';
  // The centre of the square before the plate's label, on the plate (drawPlate).
  private readonly plateSlot = new Vector3();
  private frame = 0;
  private disposed = false;
  private mode: GizmoMode = 'move';
  private readonly host: SceneHost;
  private readonly input: HTMLElement;
  private gizmoStart: { matrix: Matrix4; position: Vector3 } | null = null;
  private gizmoDragging = false;
  private drag: {
    pointerId: number;
    plane: Plane;
    from: Vector3;
    delta: Vector3;
    x: number;
    y: number;
    moved: boolean;
  } | null = null;
  private press: {
    x: number;
    y: number;
    ids: string[] | null;
    add: boolean;
    plate?: true;
  } | null = null;
  // The plate's button on the plate (drawPlate), its two looks, and whether the pointer is over it.
  private plateButton: Mesh<PlaneGeometry, MeshBasicMaterial> | null = null;
  private plateButtonLooks: [CanvasTexture, CanvasTexture] | null = null;
  private plateButtonHover = false;
  private readonly materials = new Map<string, Material>();
  private readonly outlineMaterial = new LineBasicMaterial({ color: BRAND });
  private dark = false;

  constructor(canvas: HTMLCanvasElement, input: HTMLElement, host: SceneHost) {
    this.host = host;
    this.input = input;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.setClearColor(0x000000, 0);
    this.camera = new PerspectiveCamera(35, 1.6, 1, 20000);
    this.camera.up.set(0, 0, 1);
    this.scene.add(this.world, this.plate, this.pivot);

    // Sky from above (+Z here; three.js's lights assume +Y), so a part's top reads its true colour.
    const sky = new HemisphereLight(0xffffff, 0xcbd5e1, 2.2);
    sky.position.set(0, 0, 1);
    this.scene.add(sky);
    this.scene.add(new AmbientLight(0xffffff, 0.4));
    this.sun = new DirectionalLight(0xffffff, 1.8);
    this.sun.position.set(-120, -200, 400);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun, this.sun.target);
    this.shadowPlane = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ opacity: 0.18 }));
    this.shadowPlane.receiveShadow = true;
    this.shadowPlane.position.z = 0.02;
    this.shadowPlane.renderOrder = 1;
    this.scene.add(this.shadowPlane);

    this.controls = new OrbitControls(this.camera, input);
    this.controls.zoomToCursor = true;
    this.controls.enableDamping = false;
    // The model fills its own stage (ModelStage), and the board under it never sees the press. Left (and middle) drag on empty space slides the view; right drag turns it, as Shift with the left does.
    this.controls.mouseButtons = { LEFT: MOUSE.PAN, MIDDLE: MOUSE.PAN, RIGHT: MOUSE.ROTATE };
    // A middle press never starts the browser's autoscroll.
    input.addEventListener('mousedown', this.onMiddle);
    input.addEventListener('dblclick', this.onDouble);
    this.controls.addEventListener('change', () => this.render());

    this.gizmo = new TransformControls(this.camera, input);
    this.gizmo.setSize(0.9);
    this.scene.add(this.gizmo.getHelper());
    this.gizmo.addEventListener('change', () => this.render());
    this.gizmo.addEventListener('dragging-changed', (e) => {
      const dragging = (e as unknown as { value: boolean }).value;
      this.controls.enabled = !dragging;
      this.gizmoDragging = dragging;
    });
    this.gizmo.addEventListener('mouseDown', () => {
      this.pivot.updateMatrix();
      this.gizmoStart = {
        matrix: this.pivot.matrix.clone(),
        position: this.pivot.position.clone(),
      };
    });
    this.gizmo.addEventListener('objectChange', () => this.followGizmo());
    this.gizmo.addEventListener('mouseUp', () => this.endGizmo());

    input.addEventListener('pointerdown', this.onDown, true);
    input.addEventListener('pointermove', this.onMove, true);
    input.addEventListener('pointerup', this.onUp, true);
    input.addEventListener('pointercancel', this.onCancel, true);
    this.view('home', false);
  }

  setLook(look: SceneLook): void {
    this.dark = look.dark;
    this.plateKey = '';
    this.drawPlate();
    this.render();
  }

  /** The buffer at the size shown on screen (css px times the canvas zoom and the screen's density), capped. */
  setSize(width: number, height: number, ratio: number): void {
    const cap = Math.min(1, 4096 / Math.max(width * ratio, height * ratio));
    this.renderer.setPixelRatio(ratio * cap);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.render();
  }

  /** The model as built, its selection outlined and the gizmo on it. */
  setModel(model: Model, builder: ModelBuilder): void {
    this.model = model;
    const built = builder.build(model);
    this.built = built;
    const seen = new Set<string>();
    for (const unit of built.units) {
      seen.add(unit.key);
      const had = this.units.get(unit.key);
      if (had && had.unit === unit) continue;
      if (had) this.dropUnit(had);
      const made = unitGeometry(unit);
      if (!made) continue;
      const mesh = new Mesh(
        made.geometry,
        made.order.map((id) => this.materialFor(unit, id)),
      );
      mesh.castShadow = !unit.hole;
      mesh.userData.order = made.order;
      mesh.userData.key = unit.key;
      this.world.add(mesh);
      const ids = this.idsOf(unit);
      this.units.set(unit.key, { unit, mesh, outline: null, ids });
    }
    for (const [key, view] of this.units) if (!seen.has(key)) this.dropUnit(view);
    // Colours may change with no change to the mesh.
    for (const view of this.units.values()) {
      const order = view.mesh.userData.order as string[];
      view.mesh.material = order.map((id) => this.materialFor(view.unit, id));
      view.ids = this.idsOf(view.unit);
    }
    this.drawPlate();
    this.setSelection(this.selection);
  }

  private idsOf(unit: BuiltUnit): string[] {
    return unit.group
      ? this.model.parts.filter((p) => p.group === unit.key).map((p) => p.id)
      : [unit.key];
  }

  private materialFor(unit: BuiltUnit, partId: string): Material {
    if (unit.hole) {
      const key = 'hole';
      let m = this.materials.get(key);
      if (!m) {
        m = new MeshStandardMaterial({
          map: stripeTexture(),
          transparent: true,
          opacity: 0.35,
          depthWrite: false,
          side: DoubleSide,
          roughness: 0.9,
        });
        this.materials.set(key, m);
      }
      return m;
    }
    const colour = this.model.parts.find((p) => p.id === partId)?.colour ?? '#9ca3af';
    let m = this.materials.get(colour);
    if (!m) {
      m = new MeshStandardMaterial({ color: new Color(colour), roughness: 0.55, metalness: 0.02 });
      this.materials.set(colour, m);
    }
    return m;
  }

  private dropUnit(view: UnitView): void {
    this.world.remove(view.mesh);
    view.mesh.geometry.dispose();
    if (view.outline) {
      view.mesh.remove(view.outline);
      view.outline.geometry.dispose();
    }
    this.units.delete(view.unit.key);
  }

  setSelection(ids: Iterable<string>): void {
    this.selection = new Set(ids);
    for (const view of this.units.values()) {
      const on = view.ids.some((id) => this.selection.has(id));
      if (on && !view.outline) {
        view.outline = new LineSegments(
          new EdgesGeometry(view.mesh.geometry, 30),
          this.outlineMaterial,
        );
        view.mesh.add(view.outline);
      } else if (!on && view.outline) {
        view.mesh.remove(view.outline);
        view.outline.geometry.dispose();
        view.outline = null;
      }
    }
    this.placeGizmo();
    this.render();
  }

  setMode(mode: GizmoMode): void {
    this.mode = mode;
    this.placeGizmo();
    this.render();
  }

  /** The units the selection takes. */
  private selectedViews(): UnitView[] {
    return [...this.units.values()].filter((v) => v.ids.some((id) => this.selection.has(id)));
  }

  private selectedBounds(): { min: Vector3; max: Vector3 } | null {
    const views = this.selectedViews();
    if (!views.length) return null;
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const v of views) {
      const b = v.mesh.geometry.boundingBox!;
      min.min(b.min);
      max.max(b.max);
    }
    return { min, max };
  }

  private placeGizmo(): void {
    const b = this.selectedBounds();
    if (!b || !this.host.canEdit()) {
      this.gizmo.detach();
      return;
    }
    const c = b.min.clone().add(b.max).multiplyScalar(0.5);
    // Sizing grows from the bottom, so a part on the plate stays on it.
    if (this.mode === 'size') c.z = b.min.z;
    // Where the gizmo stands before a body drag moves it; placed again mid-drag (a selection or model change), it
    // keeps following the drag rather than staying behind until the drag ends.
    this.pivotBase.copy(c);
    this.pivot.position.copy(c);
    if (this.drag?.moved) this.pivot.position.add(this.drag.delta);
    this.pivot.rotation.set(0, 0, 0);
    this.pivot.scale.set(1, 1, 1);
    this.gizmo.attach(this.pivot);
    this.gizmo.setMode(
      this.mode === 'move' ? 'translate' : this.mode === 'turn' ? 'rotate' : 'scale',
    );
    const snap = this.host.snap();
    this.gizmo.setTranslationSnap(snap > 0 ? snap : null);
    this.gizmo.setRotationSnap(((snap > 0 ? 15 : 1) * Math.PI) / 180);
    this.gizmo.setSpace('world');
  }

  // The gesture so far drawn on the selected units, without a rebuild.
  private followGizmo(): void {
    if (!this.gizmoStart) return;
    this.pivot.updateMatrix();
    const d = this.pivot.matrix.clone().multiply(this.gizmoStart.matrix.clone().invert());
    for (const v of this.selectedViews()) {
      v.mesh.matrixAutoUpdate = false;
      v.mesh.matrix.copy(d);
      v.mesh.matrixWorldNeedsUpdate = true;
    }
  }

  private resetUnits(): void {
    for (const v of this.units.values()) {
      v.mesh.matrix.identity();
      v.mesh.position.set(0, 0, 0);
      v.mesh.matrixAutoUpdate = true;
      v.mesh.updateMatrix();
    }
  }

  private endGizmo(): void {
    const start = this.gizmoStart;
    this.gizmoStart = null;
    if (!start) return;
    const p = this.pivot;
    const round = (v: number) => Math.round(v * 1000) / 1000;
    const pivot: Vec3 = [round(start.position.x), round(start.position.y), round(start.position.z)];
    if (this.mode === 'move') {
      const d = p.position.clone().sub(start.position);
      if (d.lengthSq() > 1e-8) this.host.moved([round(d.x), round(d.y), round(d.z)]);
    } else if (this.mode === 'turn') {
      const e = new Euler().setFromQuaternion(p.quaternion, 'ZYX');
      const turn: Vec3 = [e.x, e.y, e.z].map((r) => round((r * 180) / Math.PI)) as Vec3;
      if (turn.some((t) => t !== 0)) this.host.turned(turn, pivot);
    } else {
      const s = p.scale;
      if (Math.abs(s.x - 1) + Math.abs(s.y - 1) + Math.abs(s.z - 1) > 1e-4)
        this.host.sized([Math.abs(s.x), Math.abs(s.y), Math.abs(s.z)], pivot);
    }
    // The edit's rebuild draws the result; until then the units stay where the gesture left them.
    this.resetUnits();
    this.placeGizmo();
    this.render();
  }

  private ndc(e: PointerEvent): Vector2 {
    const r = this.input.getBoundingClientRect();
    return new Vector2(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -((e.clientY - r.top) / r.height) * 2 + 1,
    );
  }

  /** The unit under the pointer: its view and where the ray met it. */
  private hit(e: PointerEvent): { view: UnitView; point: Vector3 } | null {
    this.ray.setFromCamera(this.ndc(e), this.camera);
    const meshes = [...this.units.values()].map((v) => v.mesh);
    const hits = this.ray.intersectObjects(meshes, false);
    // A solid in front of a hole is the one picked; a hole alone is picked through its see-through face.
    const first =
      hits.find((h) => !this.units.get(h.object.userData.key as string)?.unit.hole) ?? hits[0];
    if (!first) return null;
    const view = this.units.get(first.object.userData.key as string);
    return view ? { view, point: first.point } : null;
  }

  /** Whether the pointer is over the plate's button (shown only to someone who may edit). */
  private overPlateButton(e: PointerEvent): boolean {
    const b = this.plateButton;
    if (!b?.visible) return false;
    this.ray.setFromCamera(this.ndc(e), this.camera);
    return this.ray.intersectObject(b, false).length > 0;
  }

  private readonly onDouble = (e: MouseEvent): void => {
    if (this.hit(e as PointerEvent)) this.host.doubleClick?.();
  };

  private readonly onMiddle = (e: MouseEvent): void => {
    if (e.button === 1) e.preventDefault();
  };

  private readonly onDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    // The gizmo's handle under the pointer is the gizmo's.
    if (this.gizmo.axis !== null && this.gizmo.object) return;
    // The plate's button: a click opens its menu, and the press never turns the camera.
    if (this.overPlateButton(e)) {
      this.press = { x: e.clientX, y: e.clientY, ids: null, add: false, plate: true };
      this.controls.enabled = false;
      e.stopImmediatePropagation();
      return;
    }
    const h = this.hit(e);
    const add = e.shiftKey;
    this.press = { x: e.clientX, y: e.clientY, ids: h ? h.view.ids : null, add };
    if (!h) return;
    // A press on a part: selected at once, so a drag moves it.
    const selected = h.view.ids.some((id) => this.selection.has(id));
    if (!add && !selected) this.host.pick(h.view.ids, false);
    if (add || !this.host.canEdit()) {
      // Shift picks on release; nobody's drag turns the camera.
      this.controls.enabled = false;
      return;
    }
    this.controls.enabled = false;
    this.drag = {
      pointerId: e.pointerId,
      plane: new Plane(new Vector3(0, 0, 1), -h.point.z),
      from: h.point.clone(),
      delta: new Vector3(),
      x: e.clientX,
      y: e.clientY,
      moved: false,
    };
    this.input.setPointerCapture(e.pointerId);
    e.stopImmediatePropagation();
  };

  private readonly onMove = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d && e.buttons === 0) this.hoverPlateButton(this.overPlateButton(e));
    if (!d || e.pointerId !== d.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
    d.moved = true;
    this.ray.setFromCamera(this.ndc(e), this.camera);
    const at = new Vector3();
    if (!this.ray.ray.intersectPlane(d.plane, at)) return;
    const snap = this.host.snap();
    const step = (v: number) =>
      snap > 0 ? Math.round(v / snap) * snap : Math.round(v * 100) / 100;
    d.delta.set(step(at.x - d.from.x), step(at.y - d.from.y), 0);
    for (const v of this.selectedViews()) v.mesh.position.copy(d.delta);
    this.pivot.position.copy(this.pivotBase).add(d.delta);
    this.render();
    e.stopImmediatePropagation();
  };

  private readonly pivotBase = new Vector3();

  private readonly onUp = (e: PointerEvent): void => {
    const d = this.drag;
    const press = this.press;
    this.press = null;
    this.controls.enabled = true;
    if (d && e.pointerId === d.pointerId) {
      this.drag = null;
      if (d.moved && d.delta.lengthSq() > 0) this.host.moved([d.delta.x, d.delta.y, 0]);
      this.resetUnits();
      this.placeGizmo();
      this.render();
      return;
    }
    if (!press || Math.hypot(e.clientX - press.x, e.clientY - press.y) >= 4) return;
    if (press.plate) {
      if (this.overPlateButton(e)) this.host.plateButton?.();
      return;
    }
    // A click: Shift adds or takes away; on empty space, the selection clears.
    if (press.add && press.ids) this.host.pick(press.ids, true);
    else if (!press.ids) this.host.pick(null, press.add);
  };

  private hoverPlateButton(over: boolean): void {
    if (over === this.plateButtonHover) return;
    this.plateButtonHover = over;
    this.input.style.cursor = over ? 'pointer' : '';
    const b = this.plateButton;
    const looks = this.plateButtonLooks;
    if (b && looks) {
      b.material.map = looks[over ? 1 : 0];
      b.material.needsUpdate = true;
      this.render();
    }
  }

  private readonly onCancel = (): void => {
    this.drag = null;
    this.press = null;
    this.controls.enabled = true;
    this.resetUnits();
    this.placeGizmo();
    this.render();
  };

  private drawPlate(): void {
    const p = plateOf(this.model);
    const surface = SURFACES[surfaceOf(this.model)];
    const key = `${p.label}:${p.width}x${p.depth}:${surface.label}:${this.dark}`;
    if (key === this.plateKey) return;
    this.plateKey = key;
    for (const c of [...this.plate.children]) {
      this.plate.remove(c);
      if (c instanceof Mesh || c instanceof LineSegments) (c.geometry as BufferGeometry).dispose();
      if (c === this.plateButton) this.plateButton.material.dispose();
      else if (c instanceof Mesh && (c.userData.label || c.userData.sheet)) {
        const m = c.material as MeshBasicMaterial;
        m.map?.dispose();
        m.dispose();
      }
    }
    const w = p.width / 2;
    const d = p.depth / 2;
    // The sheet in its surface's own colour, whatever the theme: a textured one speckled, a smooth one a little glossy.
    const light = luminance(surface.colour) > 0.45;
    const plateMesh = new Mesh(
      new PlaneGeometry(p.width, p.depth),
      new MeshStandardMaterial({
        color: surface.colour,
        roughness: surface.grain ? 1 : 0.55,
        map: surface.grain ? grainTexture(p.width, p.depth) : null,
      }),
    );
    plateMesh.userData.sheet = true;
    plateMesh.receiveShadow = true;
    this.plate.add(plateMesh);
    const line = (step: number) => {
      const pts: number[] = [];
      for (let x = Math.ceil(-w / step) * step; x <= w + 1e-6; x += step)
        pts.push(x, -d, 0.01, x, d, 0.01);
      for (let y = Math.ceil(-d / step) * step; y <= d + 1e-6; y += step)
        pts.push(-w, y, 0.01, w, y, 0.01);
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
      return g;
    };
    // The grid a shade off the sheet: darker on a light sheet, lighter on a dark one.
    const toward = light ? 0x000000 : 0xffffff;
    const fine = new Color(surface.colour).lerp(new Color(toward), 0.12);
    const strong = new Color(surface.colour).lerp(new Color(toward), 0.25);
    this.plate.add(new LineSegments(line(10), new LineBasicMaterial({ color: fine })));
    this.plate.add(new LineSegments(line(50), new LineBasicMaterial({ color: strong })));
    const edge = new BufferGeometry();
    edge.setAttribute(
      'position',
      new BufferAttribute(
        new Float32Array([
          -w,
          -d,
          0.02,
          w,
          -d,
          0.02,
          w,
          -d,
          0.02,
          w,
          d,
          0.02,
          w,
          d,
          0.02,
          -w,
          d,
          0.02,
          -w,
          d,
          0.02,
          -w,
          -d,
          0.02,
        ]),
        3,
      ),
    );
    this.plate.add(
      new LineSegments(edge, new LineBasicMaterial({ color: this.dark ? 0x64748b : 0x94a3b8 })),
    );
    // The front edge marked, so which way is front is never in doubt.
    const front = new Mesh(
      new PlaneGeometry(Math.min(40, p.width / 4), 3),
      new MeshStandardMaterial({ color: BRAND }),
    );
    front.position.set(0, -d - 3, 0);
    this.plate.add(front);
    const label = plateLabel(
      `${p.label} · ${surface.label} · ${p.width} x ${p.depth} mm`,
      p.width,
      new Color(surface.colour).lerp(new Color(toward), 0.45).getStyle(),
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    // A square before the words holds the plate's button (ModelPlateButton), the label's height across.
    const slot = (p.width / 36) * 1.4;
    this.plateSlot.set(-w + 4 + slot / 2, -d + 4 + slot / 2, 0);
    // The button in the square: printed on the plate as the name is, so it lies with it whatever the camera does.
    this.plateButtonLooks?.forEach((t) => t.dispose());
    this.plateButtonLooks = null;
    this.plateButton = null;
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    const rest = plateButtonTexture(this.dark ? '#94a3b8' : '#cbd5e1', false, aniso);
    const lit = plateButtonTexture('#6366f1', true, aniso);
    if (rest && lit) {
      const button = new Mesh(
        new PlaneGeometry(slot, slot),
        new MeshBasicMaterial({
          map: rest,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
      );
      button.renderOrder = 2;
      button.position.copy(this.plateSlot).setZ(0.05);
      button.visible = this.host.canEdit();
      this.plateButton = button;
      this.plateButtonLooks = [rest, lit];
      this.plate.add(button);
    }
    if (label) {
      const { width: lw, height: lh } = label.geometry.parameters;
      label.position.set(-w + 4 + slot + 2 + lw / 2, -d + 4 + lh / 2, 0.05);
      this.plate.add(label);
    }
    this.shadowPlane.scale.set(p.width * 3, p.depth * 3, 1);
    const cam = this.sun.shadow.camera;
    const r = Math.max(p.width, p.depth);
    cam.left = cam.bottom = -r;
    cam.right = cam.top = r;
    cam.near = 1;
    cam.far = 2000;
    cam.updateProjectionMatrix();
  }

  /** Moves the camera to a view (Fit: around the selection, else the whole model). */
  view(name: CameraView, draw = true): void {
    const p = plateOf(this.model);
    let target = new Vector3(0, 0, 0);
    let radius = Math.hypot(p.width, p.depth) / 2;
    if (name === 'fit') {
      const b = this.selectedBounds() ?? this.allBounds();
      if (b) {
        target = b.min.clone().add(b.max).multiplyScalar(0.5);
        radius = Math.max(5, b.max.clone().sub(b.min).length() / 2);
      }
    }
    // Fit leaves room round what it frames; the plate views frame the plate edge to edge.
    const dist =
      (radius / Math.sin(((this.camera.fov / 2) * Math.PI) / 180)) * (name === 'fit' ? 1.5 : 1.05);
    const dir =
      name === 'top'
        ? new Vector3(0, -0.0001, 1)
        : name === 'front'
          ? new Vector3(0, -1, 0.12)
          : name === 'right'
            ? new Vector3(1, 0, 0.12)
            : new Vector3(0.75, -1.1, 0.95);
    this.camera.position.copy(target.clone().add(dir.normalize().multiplyScalar(dist)));
    this.controls.target.copy(target);
    this.camera.near = Math.max(0.5, dist / 500);
    this.camera.far = dist * 20;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    if (draw) this.render();
  }

  private allBounds(): { min: Vector3; max: Vector3 } | null {
    const views = [...this.units.values()];
    if (!views.length) return null;
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const v of views) {
      min.min(v.mesh.geometry.boundingBox!.min);
      max.max(v.mesh.geometry.boundingBox!.max);
    }
    return { min, max };
  }

  /** Draws at the next frame (once however many changes ask). */
  render(): void {
    if (this.disposed || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.draw();
    });
  }

  private draw(): void {
    if (this.disposed) return;
    // Someone who may not edit (a Viewer, a Participant) reads the plate's name without its button.
    if (this.plateButton) this.plateButton.visible = this.host.canEdit();
    this.renderer.render(this.scene, this.camera);
    this.host.drawn?.();
  }

  /** The selection's box on the canvas, or null with nothing selected, or while it is dragged, turned or sized. */
  /** Where the plate's button goes on screen: the centre of the square before the plate's label, and its size; null
   *  when it is behind the camera. */
  plateSpot(): { x: number; y: number; size: number } | null {
    const el = this.renderer.domElement;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const slot = (plateOf(this.model).width / 36) * 1.4;
    const a = this.plateSlot.clone().project(this.camera);
    const b = this.plateSlot
      .clone()
      .add(new Vector3(slot, 0, 0))
      .project(this.camera);
    if (a.z > 1 || b.z > 1) return null;
    const ax = ((a.x + 1) / 2) * w;
    const ay = ((1 - a.y) / 2) * h;
    const bx = ((b.x + 1) / 2) * w;
    const by = ((1 - b.y) / 2) * h;
    return { x: ax, y: ay, size: Math.hypot(bx - ax, by - ay) };
  }

  selectionBox(): ScreenBox | null {
    if (this.drag?.moved || this.gizmoDragging) return null;
    const b = this.selectedBounds();
    if (!b) return null;
    const el = this.renderer.domElement;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    const v = new Vector3();
    for (const x of [b.min.x, b.max.x])
      for (const y of [b.min.y, b.max.y])
        for (const z of [b.min.z, b.max.z]) {
          v.set(x, y, z).project(this.camera);
          // Behind the camera: no box to stand by.
          if (v.z > 1) return null;
          const sx = ((v.x + 1) / 2) * w;
          const sy = ((1 - v.y) / 2) * h;
          box.left = Math.min(box.left, sx);
          box.right = Math.max(box.right, sx);
          box.top = Math.min(box.top, sy);
          box.bottom = Math.max(box.bottom, sy);
        }
    // The handles round the pivot reach past the parts: TransformControls draws them a fixed share of the view high
    // (its arrows about 0.15 of the height at size 1), so the bar stands clear of them too.
    if (this.gizmo.object) {
      v.copy(this.pivot.position).project(this.camera);
      const px = ((v.x + 1) / 2) * w;
      const py = ((1 - v.y) / 2) * h;
      const r = 0.15 * this.gizmo.size * h;
      box.left = Math.min(box.left, px - r);
      box.right = Math.max(box.right, px + r);
      box.top = Math.min(box.top, py - r);
      box.bottom = Math.max(box.bottom, py + r);
    }
    return box;
  }

  /** The view as a picture now (the page's preview when it leaves focus). */
  snapshot(type = 'image/png'): string {
    this.draw();
    return this.renderer.domElement.toDataURL(type);
  }

  /** Where the camera looks on the plate (a new part lands there). */
  viewCentre(): [number, number] {
    return [this.controls.target.x, this.controls.target.y];
  }

  /** The point on the plate's plane under a window point (a tile dropped there), mm; null where the ray misses it. */
  platePointAt(clientX: number, clientY: number): [number, number] | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    this.ray.setFromCamera(
      new Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1),
      this.camera,
    );
    const at = new Vector3();
    return this.ray.ray.intersectPlane(new Plane(new Vector3(0, 0, 1), 0), at)
      ? [at.x, at.y]
      : null;
  }

  /** The view as a picture without the selection's outline or the gizmo (the page's preview). */
  stillNow(): string {
    const sel = this.selection;
    const attached = this.gizmo.object;
    this.setSelection([]);
    this.gizmo.detach();
    const url = this.snapshot();
    this.setSelection(sel);
    if (attached) this.placeGizmo();
    return url;
  }

  /** Moves the camera toward what it looks at (factor under 1) or away (over 1): the zoom buttons'. */
  dolly(factor: number): void {
    const offset = this.camera.position.clone().sub(this.controls.target).multiplyScalar(factor);
    const dist = Math.min(Math.max(offset.length(), 5), 5000);
    this.camera.position.copy(this.controls.target.clone().add(offset.setLength(dist)));
    this.camera.near = Math.max(0.5, dist / 500);
    this.camera.far = dist * 20;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.render();
  }

  /** Where the camera is and what it looks at, to put back when this page's viewport is made again. */
  pose(): CameraPose {
    return { position: this.camera.position.toArray(), target: this.controls.target.toArray() };
  }

  setPose(pose: CameraPose): void {
    this.camera.position.fromArray(pose.position);
    this.controls.target.fromArray(pose.target);
    const dist = this.camera.position.distanceTo(this.controls.target);
    this.camera.near = Math.max(0.5, dist / 500);
    this.camera.far = dist * 20;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.render();
  }

  /** The built model the viewport shows (Export's). */
  builtModel(): BuiltModel | null {
    return this.built;
  }

  dispose(): void {
    this.disposed = true;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.input.removeEventListener('mousedown', this.onMiddle);
    this.input.removeEventListener('dblclick', this.onDouble);
    this.input.removeEventListener('pointerdown', this.onDown, true);
    this.input.removeEventListener('pointermove', this.onMove, true);
    this.input.removeEventListener('pointerup', this.onUp, true);
    this.input.removeEventListener('pointercancel', this.onCancel, true);
    this.gizmo.detach();
    this.gizmo.dispose();
    this.controls.dispose();
    this.plateButtonLooks?.forEach((t) => t.dispose());
    for (const v of [...this.units.values()]) this.dropUnit(v);
    for (const m of this.materials.values()) m.dispose();
    this.renderer.dispose();
  }
}

/** A still of a model from the Home view, `width` x `height` px (a page's preview, a page image). Its own WebGL
 *  canvas, released after. */
export type CameraPose = { position: [number, number, number]; target: [number, number, number] };

export function renderStill(
  model: Model,
  builder: ModelBuilder,
  width: number,
  height: number,
  look: SceneLook,
): string | null {
  const canvas = document.createElement('canvas');
  const input = document.createElement('div');
  let scene: ModelScene | null = null;
  try {
    scene = new ModelScene(canvas, input, {
      canEdit: () => false,
      snap: () => 1,
      pick: () => {},
      moved: () => {},
      turned: () => {},
      sized: () => {},
    });
    scene.setLook(look);
    scene.setSize(width, height, 1);
    scene.setModel(model, builder);
    scene.view('home', false);
    return scene.snapshot();
  } catch {
    return null;
  } finally {
    scene?.dispose();
    scene?.renderer.forceContextLoss();
  }
}
