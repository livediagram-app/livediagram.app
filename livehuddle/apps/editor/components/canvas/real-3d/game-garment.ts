'use client';

// The garments made in code over a game character's T-shirt body (docs/specs/008-canvas/3d-engine.md "Characters",
// Clothes; the data is lib/real-3d/game-garments.ts). Painted: long sleeves, cuffs, hem and collar bands, a pattern and
// front or back panels, in one lit figure material per look, from each vertex's place on the unposed body (so a pattern
// moves with the cloth and costs nothing per frame); a high neck painted up the neck. Modelled: a hood round the back
// of the neck and a skirt or coat tails from the waist, each skinned to the figure's own skeleton. Every material and
// shape is built once per body and look and shared by everyone wearing it.

import * as THREE from 'three';
import type { GameLook } from '@/lib/real-3d/game-look';
import { garmentKey, PRINT_CENTRE, type Garment } from '@/lib/real-3d/game-garments';
import { markFigure } from './figure-mark';

/** What a garment's paint is laid on: the top, the body's bare skin (arms, a neckline) or the head (its neck). */
const MODE = { top: 0, skin: 1, head: 2 } as const;
type Mode = (typeof MODE)[keyof typeof MODE];

/** A top's measures in its own (unposed) space: x across, y front (-) to back (+), z up. */
type Measure = {
  /** Half the body's width below the arms. */
  torso: number;
  /** Half its depth there. */
  depth: number;
  zMin: number;
  zMax: number;
  /** Half the width to the short sleeves' ends. */
  sleeve: number;
  /** Half the neck opening's width. */
  neck: number;
};

const MAX_PANELS = 8;

const measures = new Map<string, Measure>();
const painted = new Map<string, THREE.Material>();
const shapes = new Map<string, THREE.BufferGeometry>();
const plain = new Map<string, THREE.Material>();

function measure(g: THREE.BufferGeometry): Measure {
  const have = measures.get(g.uuid);
  if (have) return have;
  const p = g.getAttribute('position');
  let zMin = Infinity;
  let zMax = -Infinity;
  let sleeve = 0;
  for (let i = 0; i < p.count; i++) {
    zMin = Math.min(zMin, p.getZ(i));
    zMax = Math.max(zMax, p.getZ(i));
    sleeve = Math.max(sleeve, Math.abs(p.getX(i)));
  }
  const h = Math.max(1e-6, zMax - zMin);
  let torso = 0;
  let depth = 0;
  let neck = 0;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    if (z < zMin + 0.3 * h) {
      torso = Math.max(torso, Math.abs(p.getX(i)));
      depth = Math.max(depth, Math.abs(p.getY(i)));
    }
  }
  // The neck opening: the highest ring of the top within the body's width (a sleeve's top is lower and wider).
  for (let i = 0; i < p.count; i++)
    if (p.getZ(i) > zMax - 0.04 * h && Math.abs(p.getX(i)) < (torso || sleeve) * 0.8)
      neck = Math.max(neck, Math.abs(p.getX(i)));
  const m: Measure = {
    torso: torso || sleeve,
    depth: depth || torso || sleeve,
    zMin,
    zMax,
    sleeve,
    neck: Math.min(neck || Infinity, 0.5 * (torso || sleeve)),
  };
  measures.set(g.uuid, m);
  return m;
}

/** A bone's place in a skinned mesh's own (unposed) space, or null when the mesh has no such bone. */
function boneAt(mesh: THREE.Object3D, bone: string): THREE.Vector3 | null {
  const skinned = mesh as THREE.SkinnedMesh;
  const sk = skinned.skeleton;
  if (!sk) return null;
  const i = sk.bones.findIndex((b) => b.name === bone);
  if (i < 0 || !sk.boneInverses[i]) return null;
  return new THREE.Vector3()
    .applyMatrix4(sk.boneInverses[i].clone().invert())
    .applyMatrix4(skinned.bindMatrixInverse);
}

const VERTEX = /* glsl */ `
varying vec3 vGarment;`;

const FRAGMENT = /* glsl */ `
varying vec3 vGarment;
uniform int gMode;
uniform vec4 gBox;
uniform float gNeckW;
uniform vec2 gArm;
uniform vec4 gSleeve;
uniform vec4 gCuff;
uniform vec4 gHem;
uniform float gHemRib;
uniform vec4 gCollar;
uniform vec4 gNeck;
uniform float gNeckZ;
uniform int gPattern;
uniform vec3 gPat;
uniform vec3 gPat2;
uniform vec3 gPatC;
uniform vec4 gRect[${MAX_PANELS}];
uniform vec4 gPanel[${MAX_PANELS}];
uniform int gPanels;
float gHash(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 garmentPaint(vec3 p, vec3 base) {
  vec3 col = base;
  if (gMode == 2) {
    if (gNeck.w > 0.5 && p.z < gNeckZ) {
      col = gNeck.rgb;
      if (fract(atan(p.y, p.x) * 3.8197) < 0.5) col *= 0.86;
    }
    return col;
  }
  float h = max(gBox.z - gBox.y, 1e-4);
  float ax = abs(p.x);
  if (gMode == 1) {
    if (ax < gArm.x) return gNeck.w > 0.5 ? gNeck.rgb : col;
    if (gSleeve.w < 0.5 || ax > gArm.y) return col;
    col = gSleeve.rgb;
    float a = (ax - gArm.x) / max(gArm.y - gArm.x, 1e-4);
    if (gPattern == 1 && fract(a * 2.5) < 0.45) col = gPat;
    if (gPattern == 2 && (fract(a * 4.0) < 0.16 || fract((p.y + p.z) / h * 5.0) < 0.16)) col = gPat;
    if (gCuff.w > 0.5 && a > 0.86) col = gCuff.rgb;
    return col;
  }
  float u = p.x / max(gBox.x, 1e-4);
  float v = (p.z - gBox.y) / h;
  if (gPattern == 1 && fract(v * 3.0 + 0.25) < 0.45) col = gPat;
  if (gPattern == 2) {
    bool cx = fract(p.x / h * 5.0) < 0.16;
    bool cz = fract(p.z / h * 5.0) < 0.16;
    if (cx || cz) col = gPat;
    if (cx && cz) col = gPat * 0.7;
  }
  if (gPattern == 3) {
    vec2 q = vec2(p.x, p.z) / h * 4.0 + (p.y < 0.0 ? vec2(0.0) : vec2(0.5));
    vec2 c = floor(q);
    float r = gHash(c);
    vec2 f = fract(q) - 0.5 - vec2(r - 0.5, fract(r * 7.0) - 0.5) * 0.3;
    if (length((f + vec2(-0.26, 0.24)) * vec2(1.0, 2.2)) < 0.16) col = gPat2;
    float d = length(f);
    if (d < 0.24) col = gPat;
    if (d < 0.08) col = gPatC;
  }
  if (gHem.w > 0.0 && v < gHem.w) {
    col = gHem.rgb;
    if (gHemRib > 0.5 && fract(p.x / h * 24.0) < 0.5) col *= 0.84;
  }
  // Round the neck only: the shoulders' tops are nearly as high.
  if (gCollar.w > 0.0 && v > 1.0 - gCollar.w && ax < gNeckW) col = gCollar.rgb;
  // Long sleeves start at the short sleeve's shoulder: a contrasting sleeve (a varsity's) is that colour all along.
  if (gSleeve.w > 0.5 && ax > gBox.x * 1.04) col = gSleeve.rgb;
  if (gCuff.w > 0.5 && gSleeve.w < 0.5 && ax > gBox.w - 0.06 * h) col = gCuff.rgb;
  float side = p.y < 0.0 ? -1.0 : 1.0;
  for (int i = 0; i < ${MAX_PANELS}; i++) {
    if (i >= gPanels) break;
    vec4 rc = gRect[i];
    vec4 pm = gPanel[i];
    if ((pm.w == 0.0 || pm.w == side) && u >= rc.x && u <= rc.y && v >= rc.z && v <= rc.w) col = pm.rgb;
  }
  return col;
}`;

const colourOf = (hex: string | undefined, on = 1) =>
  hex ? new THREE.Vector4(...new THREE.Color(hex).toArray(), on) : new THREE.Vector4(0, 0, 0, 0);

/** The uniforms that paint a garment on one of its surfaces. */
export function garmentUniforms(
  g: Garment,
  mode: Mode,
  m: Measure,
  arm: [number, number],
  neckZ: number,
): Record<string, THREE.IUniform> {
  const panels = (g.panels ?? []).slice(0, MAX_PANELS);
  const rects = Array.from({ length: MAX_PANELS }, (_, i) => {
    const p = panels[i];
    return p ? new THREE.Vector4(p.u[0], p.u[1], p.v[0], p.v[1]) : new THREE.Vector4();
  });
  const looks = Array.from({ length: MAX_PANELS }, (_, i) => {
    const p = panels[i];
    if (!p) return new THREE.Vector4();
    const c = new THREE.Color(p.colour);
    return new THREE.Vector4(c.r, c.g, c.b, p.side === 'front' ? -1 : p.side === 'back' ? 1 : 0);
  });
  const pattern = g.pattern ? { stripes: 1, check: 2, print: 3 }[g.pattern.kind] : 0;
  return {
    gMode: { value: mode },
    gBox: { value: new THREE.Vector4(m.torso, m.zMin, m.zMax, m.sleeve) },
    gNeckW: { value: m.neck * 1.45 },
    gArm: { value: new THREE.Vector2(...arm) },
    gSleeve: { value: colourOf(g.sleeves) },
    gCuff: { value: colourOf(g.cuffs) },
    gHem: { value: g.hem ? colourOf(g.hem.colour, g.hem.depth) : colourOf(undefined) },
    gHemRib: { value: g.hem?.ribbed ? 1 : 0 },
    gCollar: { value: g.collar ? colourOf(g.collar.colour, g.collar.depth) : colourOf(undefined) },
    gNeck: { value: colourOf(g.neck) },
    gNeckZ: { value: neckZ },
    gPattern: { value: pattern },
    gPat: { value: new THREE.Color(g.pattern?.colour ?? '#000000') },
    gPat2: { value: new THREE.Color(g.pattern?.colour2 ?? g.pattern?.colour ?? '#000000') },
    gPatC: { value: new THREE.Color(PRINT_CENTRE) },
    gRect: { value: rects },
    gPanel: { value: looks },
    gPanels: { value: panels.length },
  };
}

/** A figure material with a garment painted over it: its own colours elsewhere. Shared per source and garment. */
function paint(
  src: THREE.Material,
  key: string,
  uniforms: () => Record<string, THREE.IUniform>,
): THREE.Material {
  const k = `${src.uuid}/${key}`;
  const have = painted.get(k);
  if (have) return have;
  const m = markFigure(src.clone());
  // The figure mark's own set-up (both sides, the ink pass's alpha), run first.
  const figure = m.onBeforeCompile.bind(m);
  const u = uniforms();
  m.userData.garment = u;
  m.onBeforeCompile = (shader, renderer) => {
    figure(shader, renderer);
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${VERTEX}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGarment = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${FRAGMENT}`)
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n  diffuseColor.rgb = garmentPaint(vGarment, diffuseColor.rgb);',
      );
  };
  m.customProgramCacheKey = () => 'figure-garment';
  painted.set(k, m);
  return m;
}

function plainMaterial(colour: string): THREE.Material {
  let m = plain.get(colour);
  if (!m) {
    m = markFigure(new THREE.MeshLambertMaterial({ color: colour, name: 'Garment' }));
    plain.set(colour, m);
  }
  return m;
}

/** Skin weights for a shape: each vertex's bones (by index in the skeleton) and weights, up to three. */
function skinned(
  g: THREE.BufferGeometry,
  weigh: (x: number, y: number, z: number) => [number, number][],
): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const idx = new Uint16Array(p.count * 4);
  const w = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    weigh(p.getX(i), p.getY(i), p.getZ(i)).forEach(([b, k], j) => {
      idx[i * 4 + j] = b;
      w[i * 4 + j] = k;
    });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
  return g;
}

/** A skirt (all round, the front only, or open at the front) from the waist to `to` of the way to the knee. */
/**
 * The legs' reach about the body at each height, in the top's space: each legs vertex carried from its own part's space
 * by the Hips bone (as the legs stand unposed), binned by height. A skirt is cut wide enough to clear them.
 */
function legsReach(
  top: THREE.SkinnedMesh,
  legs: THREE.SkinnedMesh[],
  z0: number,
  z1: number,
  bins: number,
): { x: number; y: number }[] {
  const out = Array.from({ length: bins + 1 }, () => ({ x: 0, y: 0 }));
  const into = (m: THREE.SkinnedMesh, bone: string) => {
    const i = m.skeleton.bones.findIndex((b) => b.name === bone);
    return i < 0 ? null : m.skeleton.boneInverses[i]!;
  };
  const toTop = into(top, 'Hips');
  if (!toTop) return out;
  const fromTop = toTop.clone().invert();
  const v = new THREE.Vector3();
  for (const l of legs) {
    const own = into(l, 'Hips');
    if (!own) continue;
    const m = new THREE.Matrix4()
      .copy(top.bindMatrixInverse)
      .multiply(fromTop)
      .multiply(own)
      .multiply(l.bindMatrix);
    const p = l.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      const t = (z0 - v.z) / Math.max(1e-6, z0 - z1);
      if (t < 0 || t > 1) continue;
      const b = out[Math.round(t * bins)]!;
      b.x = Math.max(b.x, Math.abs(v.x));
      b.y = Math.max(b.y, Math.abs(v.y));
    }
  }
  return out;
}

function skirtShape(
  top: THREE.SkinnedMesh,
  legs: THREE.SkinnedMesh[],
  s: NonNullable<Garment['skirt']>,
): THREE.BufferGeometry | null {
  const key = `${top.geometry.uuid}/${legs.map((l) => l.geometry.uuid).join('+')}/skirt/${s.to}/${s.arc}`;
  const have = shapes.get(key);
  if (have) return have;
  const bones = top.skeleton.bones;
  const hips = bones.findIndex((b) => b.name === 'Hips');
  const legL = bones.findIndex((b) => b.name === 'UpperLegL');
  const legR = bones.findIndex((b) => b.name === 'UpperLegR');
  const knee = boneAt(top, 'LowerLegL');
  const hip = boneAt(top, 'UpperLegL');
  if (hips < 0 || legL < 0 || legR < 0 || !knee || !hip) return null;
  const m = measure(top.geometry);
  const h = m.zMax - m.zMin;
  const z0 = m.zMin + 0.12 * h;
  const z1 = z0 + (knee.z - z0) * s.to;
  const flare = 1.2 + 0.3 * s.to;
  // Angles round the body: front is -y, at 1.5 pi.
  const [a0, a1] =
    s.arc === 'front'
      ? [1.5 * Math.PI - 1.15, 1.5 * Math.PI + 1.15]
      : s.arc === 'open'
        ? [1.5 * Math.PI + 0.42, 3.5 * Math.PI - 0.42]
        : [0, 2 * Math.PI];
  const rings = 6;
  const reach = legsReach(top, legs, z0, z1, rings);
  const segs = s.arc === 'round' ? 32 : 24;
  const pos: number[] = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const z = z0 + (z1 - z0) * t;
    const k = 1 + (flare - 1) * t;
    // At least the body's width at the waist, and clear of the legs (with room for their swing) all the way down.
    const rx = Math.max(m.torso * 1.04 * k, reach[r]!.x * 1.15);
    const ry = Math.max(m.depth * 1.08 * k, reach[r]!.y * 1.45);
    for (let i = 0; i <= segs; i++) {
      const a = a0 + ((a1 - a0) * i) / segs;
      pos.push(Math.cos(a) * rx, Math.sin(a) * ry, z);
    }
  }
  const index: number[] = [];
  for (let r = 0; r < rings; r++)
    for (let i = 0; i < segs; i++) {
      const a = r * (segs + 1) + i;
      const b = a + segs + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const side = Math.sign(hip.x) || 1;
  skinned(g, (x, _y, z) => {
    // Down the skirt it follows the thighs more, each side its own.
    const t = Math.min(1, Math.max(0, (z0 - z) / Math.max(1e-6, z0 - z1)));
    const s2 = Math.max(-1, Math.min(1, (x * side) / Math.max(1e-6, Math.abs(hip.x))));
    const leg = 0.7 * t;
    const l = leg * (0.5 + 0.5 * s2);
    const rr = leg - l;
    return [
      [hips, 1 - leg],
      [legL, l],
      [legR, rr],
    ];
  });
  shapes.set(key, g);
  return g;
}

/** A hood lying round the back of the neck, open at the front. */
function hoodShape(top: THREE.SkinnedMesh): THREE.BufferGeometry | null {
  const key = `${top.geometry.uuid}/hood`;
  const have = shapes.get(key);
  if (have) return have;
  const chest = top.skeleton.bones.findIndex((b) => b.name === 'Chest');
  if (chest < 0) return null;
  const m = measure(top.geometry);
  const h = m.zMax - m.zMin;
  const g = new THREE.TorusGeometry(m.neck * 1.3, m.neck * 0.55, 10, 24, Math.PI + 1.0);
  // The ring lies flat about the neck, its gap at the front (-y), sitting on the shoulders and a little back.
  g.rotateZ(-0.5);
  g.scale(1, 1.15, 0.75);
  g.translate(0, m.depth * 0.18, m.zMax - 0.04 * h);
  skinned(g, () => [[chest, 1]]);
  shapes.set(key, g);
  return g;
}

/** A shape on the figure, skinned to the top's skeleton in the top's own space. */
function wear(top: THREE.SkinnedMesh, g: THREE.BufferGeometry, colour: string, name: string): void {
  const mesh = new THREE.SkinnedMesh(g, plainMaterial(colour));
  mesh.name = name;
  mesh.position.copy(top.position);
  mesh.quaternion.copy(top.quaternion);
  mesh.scale.copy(top.scale);
  mesh.bind(top.skeleton, top.bindMatrix);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  top.parent?.add(mesh);
}

/**
 * Dresses a figure in its look's garment: paints the top, the body's skin and the head's neck, and adds the hood or
 * skirt. `partOf` answers a mesh's part name (as loaded); `name` turns a look's part name into that form.
 */
export function dressGarment(
  model: THREE.Object3D,
  look: GameLook,
  partOf: (o: THREE.Object3D) => string,
  name: (n: string) => string,
): void {
  const g = look.garment;
  if (!g) return;
  const head = name(look.parts[0]);
  const body = name(look.parts[1]);
  const top: THREE.SkinnedMesh[] = [];
  const skin: THREE.SkinnedMesh[] = [];
  const legs: THREE.SkinnedMesh[] = [];
  const legsPart = name(look.parts[2]);
  const headSkin: THREE.SkinnedMesh[] = [];
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const part = partOf(o);
    const mat = m.material.name;
    if (part === body && (look.top ?? []).includes(mat)) top.push(m);
    else if (part === body && mat === 'Skin') skin.push(m);
    else if (part === head && mat === 'Skin') headSkin.push(m);
    else if (part === legsPart && m.isSkinnedMesh) legs.push(m);
  });
  const main = top[0];
  if (!main) return;
  const m = measure(main.geometry);
  const wrist = boneAt(main, 'WristL');
  const arm: [number, number] = [
    m.torso * 0.85,
    wrist ? Math.abs(wrist.x) - 0.02 * (m.zMax - m.zMin) : m.sleeve * 2,
  ];
  const key = `${garmentKey(g)}/${main.geometry.uuid}`;
  for (const t of top)
    t.material = paint(t.material as THREE.Material, `top/${key}`, () =>
      garmentUniforms(g, MODE.top, m, arm, 0),
    );
  if (g.sleeves || g.neck)
    for (const s of skin)
      s.material = paint(s.material as THREE.Material, `skin/${key}`, () =>
        garmentUniforms(g, MODE.skin, m, arm, 0),
      );
  if (g.neck)
    for (const s of headSkin) {
      const at = boneAt(s, 'Head');
      if (!at) continue;
      s.material = paint(s.material as THREE.Material, `head/${key}/${s.geometry.uuid}`, () =>
        garmentUniforms(g, MODE.head, m, arm, at.z),
      );
    }
  if (!main.isSkinnedMesh) return;
  if (g.hood) {
    const hood = hoodShape(main);
    if (hood) wear(main, hood, g.hood, 'garment:hood');
  }
  if (g.skirt) {
    const skirt = skirtShape(main, legs, g.skirt);
    if (skirt) wear(main, skirt, g.skirt.colour, 'garment:skirt');
  }
}
