// A model page's viewport (docs/specs/032-model/model-pages.md "The viewport"): the plate as a grid, the model's built
// solids lit softly with a shadow on the plate, holes see-through and striped, the selection outlined with the gizmo
// on it, and the camera turned, panned and zoomed by the pointer. It draws only when something changed. Loaded with
// three.js only once a tab has a model page (runtime.ts).
import {
  AmbientLight,
  CanvasTexture,
  DirectionalLight,
  Euler,
  Group,
  HemisphereLight,
  LineSegments,
  MOUSE,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShadowMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { plateOf, type Model, type Vec3 } from '@livedesign/model-engine';
import type { BuiltModel, BuiltUnit, ModelBuilder } from '@livedesign/model-engine/build';
import type { CameraView, GizmoMode } from './model-ui';
import { BRAND, drawPlate, plateKeyOf } from './scene-plate';
import {
  boundsOnScreen,
  CameraRig,
  growBox,
  spanOnScreen,
  toScreen,
  viewAim,
  type CameraPose,
  type ScreenBox,
} from './scene-camera';
import { handleAt, sizeScale, styleGizmo } from './scene-gizmo';
import { SelectionMarks } from './scene-glow';
import { holeEdges, PartMaterials, unitGeometry } from './scene-units';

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
export type { CameraPose, ScreenBox } from './scene-camera';

export type SceneLook = { dark: boolean };

type UnitView = {
  unit: BuiltUnit;
  mesh: Mesh;
  outline: LineSegments | null;
  // Its glow while selected (scene-glow), and when its flare began.
  glow: Mesh | null;
  glowFrom: number;
  // Every part id the unit holds.
  ids: string[];
};

// How long a finished gesture's units are held for its rebuild before going back (an edit that changed nothing).
const HOLD_MS = 600;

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
  private gizmoStart: { matrix: Matrix4; position: Vector3; size: Vector3 } | null = null;
  // Shift held at the pointer's last move: a size drag keeps proportions.
  private shiftHeld = false;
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
    // The parts under a press on the selection, nearest first (click-through).
    behind?: string[][];
  } | null = null;
  // The plate's button on the plate (drawPlate), its two looks, and whether the pointer is over it.
  private plateButton: Mesh<PlaneGeometry, MeshBasicMaterial> | null = null;
  private plateButtonLooks: [CanvasTexture, CanvasTexture] | null = null;
  private plateButtonHover = false;
  private readonly materials = new PartMaterials();
  // The selection's glow and outline on each unit it takes.
  private readonly marks = new SelectionMarks(
    BRAND,
    () => this.units.values(),
    () => this.render(),
  );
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
    this.rig = new CameraRig(
      this.camera,
      this.controls,
      () => this.draw(),
      () => this.render(),
    );

    this.gizmo = new TransformControls(this.camera, input);
    this.gizmo.setSize(0.9);
    styleGizmo(this.gizmo);
    this.scene.add(this.gizmo.getHelper());
    this.gizmo.addEventListener('change', () => this.render());
    this.gizmo.addEventListener('dragging-changed', (e) => {
      const dragging = (e as unknown as { value: boolean }).value;
      this.controls.enabled = !dragging;
      this.gizmoDragging = dragging;
    });
    this.gizmo.addEventListener('mouseDown', () => {
      this.pivot.updateMatrix();
      const b = this.selectedBounds();
      this.gizmoStart = {
        matrix: this.pivot.matrix.clone(),
        position: this.pivot.position.clone(),
        size: b ? b.max.clone().sub(b.min) : new Vector3(1, 1, 1),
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
    // The first view fits the screen it lands on (a phone's tall one), until someone moves it.
    if (this.rig.untouched) this.view('home', false);
    this.render();
  }

  /** The model as built, its selection outlined and the gizmo on it. */
  setModel(model: Model, builder: ModelBuilder): void {
    // A finished gesture's units were held where it left them for this rebuild: it draws them there now.
    if (this.holding) {
      clearTimeout(this.holding);
      this.holding = 0;
      this.resetUnits();
    }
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
      // A hole's edges drawn crisp and dark, so its shape reads as a cut, not a ghost of a solid.
      if (unit.hole) {
        mesh.add(holeEdges(made.geometry));
        // After the solids, so a hole inside one draws over it.
        mesh.renderOrder = 1;
      }
      mesh.userData.order = made.order;
      mesh.userData.key = unit.key;
      this.world.add(mesh);
      const ids = this.idsOf(unit);
      this.units.set(unit.key, { unit, mesh, outline: null, glow: null, glowFrom: 0, ids });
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
    // A gesture under way carries on over the rebuilt units (their meshes are new).
    if (this.gizmoStart) this.followGizmo();
    else if (this.drag?.moved)
      for (const v of this.selectedViews()) v.mesh.position.copy(this.drag.delta);
  }

  // A finished gesture's edit is drawn by its rebuild a render later: until it arrives the units and the handles stay
  // where the gesture left them, rather than snapping back for a frame and jumping on. An edit that makes no change
  // (refused, or locked) brings no rebuild: after a moment they go back.
  private holding: ReturnType<typeof setTimeout> | 0 = 0;
  private holdUntilRebuild(): void {
    if (this.holding) clearTimeout(this.holding);
    this.holding = setTimeout(() => {
      this.holding = 0;
      if (this.disposed) return;
      this.resetUnits();
      this.placeGizmo();
      this.render();
    }, HOLD_MS);
  }

  private idsOf(unit: BuiltUnit): string[] {
    return unit.group
      ? this.model.parts.filter((p) => p.group === unit.key).map((p) => p.id)
      : [unit.key];
  }

  private materialFor(unit: BuiltUnit, partId: string): Material {
    if (unit.hole) return this.materials.hole();
    return this.materials.solid(this.model.parts.find((p) => p.id === partId)?.colour ?? '#9ca3af');
  }

  private dropUnit(view: UnitView): void {
    this.world.remove(view.mesh);
    view.mesh.geometry.dispose();
    for (const child of view.mesh.children)
      if (child.userData.holeEdges) (child as LineSegments).geometry.dispose();
    this.marks.drop(view);
    this.units.delete(view.unit.key);
  }

  setSelection(ids: Iterable<string>): void {
    const before = this.selection;
    this.selection = new Set(ids);
    this.marks.mark(before, this.selection);
    this.placeGizmo();
    this.render();
  }

  // The camera's moves: the View menu's glide, the zoom buttons', the kept pose.
  private readonly rig: CameraRig;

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

  /** Whether any of these parts is locked. */
  private lockedIn(ids: readonly string[]): boolean {
    if (!ids.length) return false;
    const on = new Set(ids);
    return this.model.parts.some((p) => p.locked && on.has(p.id));
  }

  private placeGizmo(): void {
    // Mid-gesture the handles stay in the hand: re-placing them would snap the pivot back under the pointer (a peer's
    // change or a rebuild arriving while a part is dragged by its handles).
    if (this.gizmoStart) return;
    const b = this.selectedBounds();
    // A locked part has no handles: nothing moves it (docs/specs/032-model/model-pages.md "Locking").
    if (!b || !this.host.canEdit() || this.lockedIn([...this.selection])) {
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
    // The centre ball slides the parts over the plate, as dragging them does: it never lifts them or sinks them into
    // the plate (the free move would follow the screen, which leans into the plate).
    if (this.mode === 'move' && this.gizmo.axis === 'XYZ')
      this.pivot.position.z = this.gizmoStart.position.z;
    if (this.mode === 'size') {
      // three keeps the grab's start and end (from the pivot, world space) on the controls, untyped.
      const g = this.gizmo as unknown as {
        axis: string | null;
        pointStart: Vector3;
        pointEnd: Vector3;
      };
      const grip = { axis: g.axis, from: g.pointStart, to: g.pointEnd };
      this.pivot.scale.copy(
        sizeScale(grip, this.gizmoStart.size, this.host.snap(), this.shiftHeld),
      );
    }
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
    this.holdUntilRebuild();
    this.render();
  }

  private ndc(e: PointerEvent): Vector2 {
    const r = this.input.getBoundingClientRect();
    return new Vector2(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -((e.clientY - r.top) / r.height) * 2 + 1,
    );
  }

  /** Every unit under the pointer, nearest first, each once, with where the ray first met it. */
  private stackAt(e: PointerEvent): { view: UnitView; point: Vector3 }[] {
    this.ray.setFromCamera(this.ndc(e), this.camera);
    const meshes = [...this.units.values()].map((v) => v.mesh);
    const out: { view: UnitView; point: Vector3 }[] = [];
    for (const h of this.ray.intersectObjects(meshes, false)) {
      const view = this.units.get(h.object.userData.key as string);
      if (view && !out.some((o) => o.view === view)) out.push({ view, point: h.point });
    }
    return out;
  }

  /** The unit under the pointer: the one drawn nearest, hole or solid, as the eye sees it. */
  private hit(e: PointerEvent): { view: UnitView; point: Vector3 } | null {
    return this.stackAt(e)[0] ?? null;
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
    // The gizmo's handle under the pointer is the gizmo's (looked up now: scene-gizmo.ts handleAt), but for Shift with
    // the Move or Turn handles: that picks the part under them (Shift on a size handle keeps proportions).
    const shiftPick = e.shiftKey && this.mode !== 'size';
    if (!shiftPick && handleAt(this.gizmo, this.ndc(e), e.button)) return;
    // The plate's button: a click opens its menu, and the press never turns the camera.
    if (this.overPlateButton(e)) {
      this.press = { x: e.clientX, y: e.clientY, ids: null, add: false, plate: true };
      this.controls.enabled = false;
      e.stopImmediatePropagation();
      return;
    }
    const stack = this.stackAt(e);
    const h = stack[0] ?? null;
    const add = e.shiftKey;
    // A press on a part: selected at once, so a drag moves it.
    const selected = !!h && h.view.ids.some((id) => this.selection.has(id));
    this.press = {
      x: e.clientX,
      y: e.clientY,
      ids: h ? h.view.ids : null,
      add,
      // Pressed again on the part already selected, with others behind it: a click (no drag) reaches the next one.
      behind: selected && !add ? stack.map((s) => s.view.ids) : undefined,
    };
    if (!h) return;
    if (!add && !selected) this.host.pick(h.view.ids, false);
    if (add || !this.host.canEdit() || this.lockedIn(h.view.ids)) {
      // Shift picks on release (the handles never take the press); nobody's drag turns the camera, and a locked part
      // does not move.
      this.controls.enabled = false;
      if (add) e.stopImmediatePropagation();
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
    this.shiftHeld = e.shiftKey;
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
      if (d.moved && d.delta.lengthSq() > 0) {
        // Held where it was dropped until the move's rebuild draws it there.
        this.host.moved([d.delta.x, d.delta.y, 0]);
        this.holdUntilRebuild();
      } else {
        if (!d.moved) this.clickThrough(press);
        this.resetUnits();
        this.placeGizmo();
      }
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

  /** A click on the part already selected with others under it picks the next one behind, round to the nearest
   *  again: what sits behind a part is always reachable without moving it. */
  private clickThrough(press: typeof this.press): void {
    const stack = press?.behind;
    if (!stack || stack.length < 2) return;
    const at = stack.findIndex((ids) => ids.some((id) => this.selection.has(id)));
    const next = stack[(at + 1) % stack.length]!;
    this.host.pick(next, false);
  }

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
    const key = plateKeyOf(this.model, this.dark);
    if (key === this.plateKey) return;
    this.plateKey = key;
    this.plateButtonLooks?.forEach((t) => t.dispose());
    const made = drawPlate({
      model: this.model,
      dark: this.dark,
      plate: this.plate,
      slot: this.plateSlot,
      renderer: this.renderer,
      canEdit: this.host.canEdit(),
      shadowPlane: this.shadowPlane,
      sun: this.sun,
      oldButton: this.plateButton,
    });
    this.plateButton = made.button;
    this.plateButtonLooks = made.looks;
  }

  /** Moves the camera to a view (Fit: around the selection, else the whole model). */
  view(name: CameraView, draw = true): void {
    const bounds = name === 'fit' ? (this.selectedBounds() ?? this.allBounds()) : null;
    const { fov, aspect } = this.camera;
    const { to, target, dist } = viewAim(name, plateOf(this.model), bounds, fov, aspect);
    this.rig.go(to, target, dist, draw);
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
    const slot = (plateOf(this.model).width / 36) * 1.4;
    return spanOnScreen(
      this.plateSlot,
      new Vector3(slot, 0, 0),
      this.camera,
      el.clientWidth,
      el.clientHeight,
    );
  }

  selectionBox(): ScreenBox | null {
    if (this.drag?.moved || this.gizmoDragging) return null;
    const b = this.selectedBounds();
    if (!b) return null;
    const el = this.renderer.domElement;
    const h = el.clientHeight;
    // Behind the camera: no box to stand by.
    const box = boundsOnScreen(b, this.camera, el.clientWidth, h);
    // The handles round the pivot reach past the parts: TransformControls draws them a fixed share of the view high
    // (its arrows about 0.15 of the height at size 1), so the bar stands clear of them too.
    const p =
      box && this.gizmo.object
        ? toScreen(this.pivot.position, this.camera, el.clientWidth, h)
        : null;
    return box && p ? growBox(box, p, 0.15 * this.gizmo.size * h) : box;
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

  /** The view as a picture without the selection's outline, glow or handles (the page's preview). They are hidden
   *  for the one frame, never detached: a gesture under way carries on, and the selection does not flare again. */
  stillNow(): string {
    const hidden = [
      this.gizmo.getHelper(),
      ...[...this.units.values()].flatMap((v) => [v.glow, v.outline]),
    ]
      .filter((m) => !!m)
      .map((m) => [m, m.visible] as const);
    for (const [m] of hidden) m.visible = false;
    const url = this.snapshot();
    for (const [m, shown] of hidden) m.visible = shown;
    this.render();
    return url;
  }

  /** Moves the camera toward what it looks at (factor under 1) or away (over 1): the zoom buttons'. */
  dolly(factor: number): void {
    this.rig.dolly(factor);
  }

  /** Where the camera is and what it looks at, to put back when this page's viewport is made again. */
  pose(): CameraPose {
    return this.rig.pose();
  }

  setPose(pose: CameraPose): void {
    this.rig.setPose(pose);
  }

  /** The built model the viewport shows (Export's). */
  builtModel(): BuiltModel | null {
    return this.built;
  }

  dispose(): void {
    this.disposed = true;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.marks.dispose();
    if (this.holding) clearTimeout(this.holding);
    this.rig.stop();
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
    this.materials.dispose();
    this.renderer.dispose();
  }
}
