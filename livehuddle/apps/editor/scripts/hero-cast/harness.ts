// The landing hero's pictures (livehuddle docs/specs/019-marketing/marketing-site.md "Hero"), drawn by Real 3D itself:
// the same models (scene-pieces), lights and shadows (scene-look), outline ink (outline-pass), game characters
// (character-rig) and camera projection (projection.ts clipMatrix) a Space is drawn with, so the hero shows exactly
// what the editor shows. Bundled on its own by ./capture.mjs (never part of the app) and run in a headless browser:
// each piece and each character still is drawn at the middle of its own view, as the editor draws a piece in the
// middle of the screen, then cut to its ink and packed into one atlas for the furniture and one for the characters.

import * as THREE from 'three';
import { createShape, turnPiece, type Element, type ShapeElement } from '@livehuddle/document';
import { piecesMesh } from '@/lib/real-3d/scene-pieces';
import { clipMatrix, DEPTH_K } from '@/lib/real-3d/projection';
import { SPACE_3D_PERSPECTIVE_PX, SPACE_3D_TILT_DEG } from '@/lib/space-3d/space-3d-tilt';
import { YAW } from '@/lib/real-3d/figure-motion';
import { gameLook } from '@/lib/real-3d/game-look';
import { lookKey, type CharacterLook } from '@/lib/real-3d/character';
import { createLook, setEye } from '@/components/canvas/real-3d/scene-look';
import { buildGroup, SPRITE_UNIT } from '@/components/canvas/real-3d/real3d-scene-kit';
import { contactShadows } from '@/components/canvas/real-3d/contact-shadows';
import { createOutlinePass } from '@/components/canvas/real-3d/outline-pass';
import {
  CharacterKit,
  CharacterRig,
  type RigPose,
} from '@/components/canvas/real-3d/character-rig';
import { gamePack } from '@/components/canvas/real-3d/game-figure';

/** A piece to draw: its kind, its facing, and the share of its canvas size it is drawn at. */
export type PieceAsk = {
  key: string;
  kind: string;
  facing?: 'n' | 'e' | 's' | 'w';
  width?: number;
};

/** A still to draw: a look, the way it faces, and what it is doing. */
export type StillAsk = {
  key: string;
  config: Record<string, unknown>;
  shirt: string;
  facing: 'down' | 'up' | 'left' | 'right';
  /** Walking: the stride's place, 0..1; standing: null. */
  stride: number | null;
  wave: 0 | 1 | null;
  seated: boolean;
  holding: string | null;
};

/** One drawn picture: a PNG, its size in device px, and its anchor (the ground point under it) in device px. */
export type Drawn = {
  key: string;
  png: string;
  width: number;
  height: number;
  ax: number;
  ay: number;
};

const OUTLINE = 0x0f172a;
const VIEW = 900;

THREE.ColorManagement.enabled = false;
const renderer = new THREE.WebGLRenderer({
  alpha: true,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene();
const look = createLook(scene, renderer);
const camera = new THREE.Camera();
const outline = createOutlinePass({
  k: DEPTH_K,
  perspective: SPACE_3D_PERSPECTIVE_PX,
  ink: OUTLINE,
});
const mats = {
  solid: look.mats.solid,
  glass: look.mats.glass,
  line: new THREE.LineBasicMaterial({ color: OUTLINE, transparent: true, opacity: 0.3 }),
  shadow: new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  }),
};

/** Aims the live camera so canvas point (x, y) is the middle of a `VIEW` square, at `zoom` screen px a canvas px. */
function aim(x: number, y: number, zoom: number, ratio: number): void {
  const c = VIEW / 2;
  const stage = `perspective(${SPACE_3D_PERSPECTIVE_PX}px) rotateX(${SPACE_3D_TILT_DEG}deg)`;
  const world = `matrix(${zoom}, 0, 0, ${zoom}, ${-zoom * (x - c)}, ${-zoom * (y - c)})`;
  camera.projectionMatrix.fromArray(clipMatrix(stage, world, zoom, { width: VIEW, height: VIEW }));
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  setEye(camera.projectionMatrixInverse);
  renderer.setPixelRatio(ratio);
  renderer.setSize(VIEW, VIEW, false);
  outline.setSize(VIEW * ratio, VIEW * ratio);
  look.follow(x, y);
}

/** Draws the scene and cuts the picture to its ink, the anchor (the view's middle) kept. */
function snap(key: string, ratio: number): Drawn {
  outline.render(renderer, scene, camera);
  const src = renderer.domElement;
  const full = VIEW * ratio;
  const read = document.createElement('canvas');
  read.width = full;
  read.height = full;
  const rctx = read.getContext('2d', { willReadFrequently: true })!;
  rctx.drawImage(src, 0, 0, full, full);
  const data = rctx.getImageData(0, 0, full, full).data;
  let x0 = full;
  let y0 = full;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < full; y++)
    for (let x = 0; x < full; x++)
      if (data[(y * full + x) * 4 + 3]! > 2) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return { key, png: '', width: 0, height: 0, ax: 0, ay: 0 };
  x0 = Math.max(0, x0 - 1);
  y0 = Math.max(0, y0 - 1);
  const w = Math.min(full, x1 + 2) - x0;
  const h = Math.min(full, y1 + 2) - y0;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  out.getContext('2d')!.drawImage(read, x0, y0, w, h, 0, 0, w, h);
  return {
    key,
    png: out.toDataURL('image/png'),
    width: w,
    height: h,
    ax: full / 2 - x0,
    ay: full / 2 - y0,
  };
}

/** One piece, as Real 3D builds it, at the middle of its view. */
export function drawPiece(ask: PieceAsk, zoom: number, ratio: number): Drawn {
  const made = createShape(ask.kind as never, 0, 0) as ShapeElement & {
    width: number;
    height: number;
  };
  const sized = ask.width
    ? { ...made, width: ask.width, height: (made.height * ask.width) / made.width }
    : made;
  const el = (
    ask.facing ? turnPiece({ ...sized, id: ask.key }, ask.facing) : { ...sized, id: ask.key }
  ) as Element;
  const box = el as unknown as { x: number; y: number; width: number; height: number };
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const built = piecesMesh([el]);
  const group = buildGroup(built, mats);
  const ground = contactShadows(
    built.bounds,
    () => false,
    () => ask.kind,
  );
  group.group.add(ground.object);
  scene.add(group.group);
  aim(cx, cy, zoom, ratio);
  const drawn = snap(ask.key, ratio);
  scene.remove(group.group);
  group.dispose();
  ground.dispose();
  return drawn;
}

const kit = new CharacterKit();
const shadowGeo = new THREE.CircleGeometry(1, 16);

/** Waits for a look's game character to load, as a Space does before it dresses a figure in it. */
export async function loadLook(config: Record<string, unknown>): Promise<void> {
  const pack = gameLook(config).pack;
  for (let i = 0; i < 400 && !gamePack(pack); i++) await new Promise((r) => setTimeout(r, 50));
  if (!gamePack(pack)) throw new Error(`the ${pack} pack did not load`);
}

/** One character still, posed by the Space's own rig, at the middle of its view. */
export function drawStill(ask: StillAsk, zoom: number, ratio: number, scale: number): Drawn {
  const rig = new CharacterRig(look.mats.figure);
  const holder = new THREE.Group();
  const shadow = new THREE.Mesh(shadowGeo, mats.shadow);
  shadow.renderOrder = 1;
  holder.add(shadow, rig.root);
  scene.add(holder);
  const charLook = { ...(ask.config as CharacterLook), shirt: ask.shirt };
  const lk = lookKey(charLook);
  rig.wear(lk, kit.geometries(lk, charLook), charLook);
  rig.hold(ask.holding ? 'cup' : null, ask.holding);
  const unit = SPRITE_UNIT * scale;
  rig.root.scale.setScalar(unit);
  rig.root.rotation.z = YAW[ask.facing];
  const pose: RigPose = {
    walking: ask.stride !== null,
    seated: ask.seated,
    lift: 0,
    wave: ask.wave === null ? null : 0,
    holding: ask.holding,
    pose: null,
  };
  const seat = ask.seated ? { height: 17, lying: false, hipsBack: null } : null;
  // Settles the pose (the speed eases in), then plays on to the stride's or the wave's place.
  const dt = 1 / 60;
  let now = 0;
  for (let i = 0; i < 90; i++) rig.pose(pose, dt, unit, (now += dt * 1000), undefined, seat);
  const period = stridePeriod(rig);
  const extra = ask.stride !== null ? ask.stride * period : ask.wave === 1 ? 0.4 : 0;
  const steps = Math.round(extra / dt);
  for (let i = 0; i < steps; i++) rig.pose(pose, dt, unit, (now += dt * 1000), undefined, seat);
  const r = 7 * unit;
  shadow.scale.set(r, r * 0.6, 1);
  shadow.position.z = 0.4;
  aim(0, 0, zoom, ratio);
  const drawn = snap(ask.key, ratio);
  scene.remove(holder);
  rig.dispose();
  return drawn;
}

/** How long one stride (both feet) takes at the walk's pace, from the game character's own walk clip. */
function stridePeriod(rig: CharacterRig): number {
  const game = (rig as unknown as { game: { actions?: { walk?: THREE.AnimationAction } } | null })
    .game;
  const walk = game?.actions?.walk;
  if (!walk || !walk.timeScale) return 1;
  return walk.getClip().duration / walk.timeScale;
}

/** The stride period the walks are drawn at, for the keyframes to play the frames at the same pace. */
export function walkPeriod(config: Record<string, unknown>, scale: number): number {
  const rig = new CharacterRig(look.mats.figure);
  const charLook = config as CharacterLook;
  const lk = lookKey(charLook);
  rig.wear(lk, kit.geometries(lk, charLook), charLook);
  const unit = SPRITE_UNIT * scale;
  const pose: RigPose = {
    walking: true,
    seated: false,
    lift: 0,
    wave: null,
    holding: null,
    pose: null,
  };
  for (let i = 0; i < 90; i++) rig.pose(pose, 1 / 60, unit, i * 16, undefined, null);
  const p = stridePeriod(rig);
  rig.dispose();
  return p;
}

const load = (d: Drawn) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    if (!d.png) return reject(new Error(`${d.key} drew nothing`));
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`${d.key} did not decode`));
    img.src = d.png;
  });

/** Where a piece sits in the furniture atlas, and its anchor, in device px. */
export type PiecePlace = {
  x: number;
  y: number;
  width: number;
  height: number;
  ax: number;
  ay: number;
};

/**
 * Packs the pictures: every piece on shelves in one atlas, and the stills in rows (one per character, each still in a
 * frame of one size with its feet at one point), so a character's strip is its row. Both WebP, at `quality`.
 */
export async function pack(
  pieces: Drawn[],
  stills: Drawn[],
  rows: string[][],
  quality: number,
): Promise<{
  furniture: string;
  cast: string;
  places: Record<string, PiecePlace>;
  frame: { width: number; height: number; ax: number; ay: number };
  sizes: { furniture: [number, number]; cast: [number, number] };
}> {
  const PAD = 2;
  const MAX = 2048;
  const places: Record<string, PiecePlace> = {};
  let x = 0;
  let y = 0;
  let shelf = 0;
  let wide = 0;
  // A piece Real 3D leaves to the floor (a rug: drawn flat on the tilted floor, never modelled) drew nothing: the hero
  // lays it on its floor the same way.
  for (const d of [...pieces].filter((p) => p.png).sort((a, b) => b.height - a.height)) {
    if (x + d.width > MAX) {
      x = 0;
      y += shelf + PAD;
      shelf = 0;
    }
    places[d.key] = { x, y, width: d.width, height: d.height, ax: d.ax, ay: d.ay };
    x += d.width + PAD;
    wide = Math.max(wide, x);
    shelf = Math.max(shelf, d.height);
  }
  const furniture = document.createElement('canvas');
  furniture.width = Math.max(1, wide);
  furniture.height = Math.max(1, y + shelf);
  const fctx = furniture.getContext('2d')!;
  for (const d of pieces)
    if (d.png) fctx.drawImage(await load(d), places[d.key]!.x, places[d.key]!.y);

  const byKey = new Map(stills.map((d) => [d.key, d]));
  const left = Math.ceil(Math.max(...stills.map((d) => d.ax)));
  const right = Math.ceil(Math.max(...stills.map((d) => d.width - d.ax)));
  const top = Math.ceil(Math.max(...stills.map((d) => d.ay)));
  const bottom = Math.ceil(Math.max(...stills.map((d) => d.height - d.ay)));
  const frame = { width: left + right, height: top + bottom, ax: left, ay: top };
  const cast = document.createElement('canvas');
  cast.width = Math.max(1, frame.width * Math.max(...rows.map((r) => r.length)));
  cast.height = Math.max(1, frame.height * rows.length);
  const cctx = cast.getContext('2d')!;
  for (const [r, row] of rows.entries())
    for (const [i, key] of row.entries()) {
      const d = byKey.get(key);
      if (!d) throw new Error(`no still ${key}`);
      cctx.drawImage(await load(d), i * frame.width + left - d.ax, r * frame.height + top - d.ay);
    }
  return {
    furniture: furniture.toDataURL('image/webp', quality),
    cast: cast.toDataURL('image/webp', quality),
    places,
    frame,
    sizes: { furniture: [furniture.width, furniture.height], cast: [cast.width, cast.height] },
  };
}

Object.assign(window, { heroCast: { drawPiece, drawStill, loadLook, walkPeriod, pack } });
