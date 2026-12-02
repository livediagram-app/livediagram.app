// The model viewport's build plate (docs/specs/032-model/model-pages.md "The viewport"): the sheet in its surface's colour,
// its grid, edge and front mark, its name printed flat and the plate's button beside it. Drawn by ModelScene (scene.ts).
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { SURFACES, plateOf, surfaceOf, type Model } from '@livedesign/model-engine';

export const BRAND = 0x6366f1;

/** The plate's name and size, printed flat (docs/specs/032-model/model-pages.md "The viewport"): a quad in the plate's
 *  front-left corner, its letters about 1/36 of the plate's width high, or null where no 2D canvas draws text. */
function plateLabel(
  text: string,
  plateWidth: number,
  ink: string,
  anisotropy: number,
  // The room it has along the front edge, mm: the letters shrink to fit it.
  room: number,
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
  const width = Math.min((height * c.width) / c.height, room);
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

/** What changes the plate's look: when it is the same, the plate is not drawn again. */
export function plateKeyOf(model: Model, dark: boolean): string {
  const p = plateOf(model);
  const surface = SURFACES[surfaceOf(model)];
  return `${p.label}:${p.width}x${p.depth}:${surface.label}:${dark}`;
}

export type PlateButton = {
  button: Mesh<PlaneGeometry, MeshBasicMaterial> | null;
  looks: [CanvasTexture, CanvasTexture] | null;
};

export type PlateStage = {
  model: Model;
  dark: boolean;
  plate: Group;
  // The centre of the square before the label, set here.
  slot: Vector3;
  renderer: WebGLRenderer;
  canEdit: boolean;
  shadowPlane: Mesh;
  sun: DirectionalLight;
  // The button drawn last time, released with the rest.
  oldButton: Mesh<PlaneGeometry, MeshBasicMaterial> | null;
};

/** Clears the plate group and draws it again for the model's plate and surface; returns its new button. */
export function drawPlate(s: PlateStage): PlateButton {
  const p = plateOf(s.model);
  const surface = SURFACES[surfaceOf(s.model)];
  for (const c of [...s.plate.children]) {
    s.plate.remove(c);
    if (c instanceof Mesh || c instanceof LineSegments) (c.geometry as BufferGeometry).dispose();
    if (c === s.oldButton) s.oldButton.material.dispose();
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
  s.plate.add(plateMesh);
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
  s.plate.add(new LineSegments(line(10), new LineBasicMaterial({ color: fine })));
  s.plate.add(new LineSegments(line(50), new LineBasicMaterial({ color: strong })));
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
  s.plate.add(
    new LineSegments(edge, new LineBasicMaterial({ color: s.dark ? 0x64748b : 0x94a3b8 })),
  );
  // The front edge marked, so which way is front is never in doubt.
  const front = new Mesh(
    new PlaneGeometry(Math.min(40, p.width / 4), 3),
    new MeshStandardMaterial({ color: BRAND }),
  );
  front.position.set(0, -d - 3, 0);
  s.plate.add(front);
  // A square before the words holds the plate's button (ModelPlateButton), the label's height across.
  const slot = (p.width / 36) * 1.4;
  const label = plateLabel(
    // The grid's scale too, so how big a part is can be read off the squares.
    `${p.label} · ${surface.label} · ${p.width} x ${p.depth} mm · 1 square = 1 cm`,
    p.width,
    new Color(surface.colour).lerp(new Color(toward), 0.45).getStyle(),
    s.renderer.capabilities.getMaxAnisotropy(),
    // From after the button's square to 4 mm short of the plate's right edge.
    p.width - 8 - slot - 2,
  );
  s.slot.set(-w + 4 + slot / 2, -d + 4 + slot / 2, 0);
  // The button in the square: printed on the plate as the name is, so it lies with it whatever the camera does.
  let made: PlateButton = { button: null, looks: null };
  const aniso = s.renderer.capabilities.getMaxAnisotropy();
  const rest = plateButtonTexture(s.dark ? '#94a3b8' : '#cbd5e1', false, aniso);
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
    button.position.copy(s.slot).setZ(0.05);
    button.visible = s.canEdit;
    made = { button, looks: [rest, lit] };
    s.plate.add(button);
  }
  if (label) {
    const { width: lw, height: lh } = label.geometry.parameters;
    label.position.set(-w + 4 + slot + 2 + lw / 2, -d + 4 + lh / 2, 0.05);
    s.plate.add(label);
  }
  s.shadowPlane.scale.set(p.width * 3, p.depth * 3, 1);
  const cam = s.sun.shadow.camera;
  const r = Math.max(p.width, p.depth);
  cam.left = cam.bottom = -r;
  cam.right = cam.top = r;
  cam.near = 1;
  cam.far = 2000;
  cam.updateProjectionMatrix();
  return made;
}
