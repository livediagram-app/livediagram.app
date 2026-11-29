'use client';

// The weather on the scene (docs/specs/008-canvas/sky-and-weather.md "Weather"): rain streaks and the rings where they
// land, snow, and drifting cloud shadows. Each is one draw whose only input a frame is `uTime`: the drops' places come
// from precip-field.ts (none indoors), refilled only when the view's middle moves into another cell or the rooms
// change, and the GPU works out where each one is from the time alone, so everyone sees the same weather.

import * as THREE from 'three';
import { cellOf, fieldCapacity, precipField, type FieldKind } from '@/lib/real-3d/precip-field';
import type { Box } from '@/lib/real-3d/indoor-boxes';
import type { Weather } from '@/lib/real-3d/weather';

/** How high drops and flakes fall from, in canvas px (over a wall's top). */
export const PRECIP_TOP = 260;
export const RAIN_FALL = 900;
export const STREAK = 16;
export const SNOW_FALL = 60;
/** The cloud shadows: how far one pattern spans, the breeze, and how dark they get at most (D155). */
export const CLOUD_SPAN = 2400;
export const CLOUD_WIND = { x: 14, y: 4 } as const;
export const CLOUD_DARK = 0.16;
/** How big the cloud plane is round the view's middle. */
const CLOUD_PLANE = 16_000;

/** A soft, tileable noise of round blobs (0 to 1 in red), made once in plain numbers: no canvas needed. */
export function cloudNoise(size = 128, blobs = 26, seed = 7): THREE.DataTexture {
  const field = new Float32Array(size * size);
  let s = seed;
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let b = 0; b < blobs; b++) {
    const cx = rnd() * size;
    const cy = rnd() * size;
    const r = size * (0.08 + rnd() * 0.14);
    const k = 1 / (2 * r * r);
    for (let j = 0; j < size; j++) {
      // Wrapped distance, so the noise tiles.
      let dy = Math.abs(j - cy);
      dy = Math.min(dy, size - dy);
      if (dy > r * 3) continue;
      for (let i = 0; i < size; i++) {
        let dx = Math.abs(i - cx);
        dx = Math.min(dx, size - dx);
        field[j * size + i]! += Math.exp(-(dx * dx + dy * dy) * k);
      }
    }
  }
  let max = 0;
  for (const v of field) max = Math.max(max, v);
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < field.length; i++) {
    const v = Math.round((field[i]! / (max || 1)) * 255);
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const OFF = 'gl_Position = vec4(2.0, 2.0, 2.0, 1.0);';

const RAIN_VERTEX = /* glsl */ `
attribute float end;
uniform float uTime;
uniform float uAmount;
varying float vEnd;
void main() {
  float ph = position.z;
  // Fewer drops while it comes and goes.
  if (ph > uAmount) { ${OFF} return; }
  float fall = fract(uTime * ${(RAIN_FALL / PRECIP_TOP).toFixed(4)} + ph * 7.0);
  float z = ${PRECIP_TOP.toFixed(1)} * (1.0 - fall) + end * ${STREAK.toFixed(1)};
  vec2 xy = position.xy + vec2(0.12, 0.04) * z;
  vEnd = end;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(xy, z, 1.0);
}`;
const RAIN_FRAGMENT = /* glsl */ `
varying float vEnd;
void main() { gl_FragColor = vec4(0.82, 0.88, 0.98, 0.5 * (1.0 - vEnd * 0.7)); }`;

const RING_VERTEX = /* glsl */ `
attribute vec2 corner;
uniform float uTime;
uniform float uAmount;
varying vec2 vCorner;
varying float vT;
void main() {
  float ph = position.z;
  if (ph > uAmount) { ${OFF} return; }
  float t = fract(uTime / 0.7 + ph * 5.0);
  float r = mix(3.0, 11.0, t);
  vCorner = corner;
  vT = t;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy + corner * r, 0.5, 1.0);
}`;
const RING_FRAGMENT = /* glsl */ `
varying vec2 vCorner;
varying float vT;
void main() {
  float d = length(vCorner);
  float ring = smoothstep(0.72, 0.88, d) * (1.0 - smoothstep(0.9, 1.0, d));
  if (ring <= 0.0) discard;
  gl_FragColor = vec4(0.86, 0.92, 1.0, ring * (1.0 - vT) * 0.55);
}`;

const SNOW_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uAmount;
uniform float uSize;
void main() {
  float ph = position.z;
  if (ph > uAmount) { ${OFF} return; }
  float fall = fract(uTime * ${(SNOW_FALL / PRECIP_TOP).toFixed(4)} + ph * 3.0);
  float z = ${PRECIP_TOP.toFixed(1)} * (1.0 - fall);
  vec2 xy = position.xy + vec2(sin(uTime * 1.3 + ph * 40.0), cos(uTime * 0.9 + ph * 23.0)) * 6.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(xy, z, 1.0);
  gl_PointSize = uSize * (0.7 + 0.6 * fract(ph * 13.0));
}`;
const SNOW_FRAGMENT = /* glsl */ `
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  gl_FragColor = vec4(1.0, 1.0, 1.0, 0.92 * (1.0 - d * d));
}`;

const CLOUD_VERTEX = /* glsl */ `
varying vec2 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xy;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CLOUD_FRAGMENT = /* glsl */ `
uniform sampler2D uNoise;
uniform float uTime;
uniform float uAmount;
varying vec2 vWorld;
void main() {
  vec2 at = (vWorld - vec2(${CLOUD_WIND.x.toFixed(1)}, ${CLOUD_WIND.y.toFixed(1)}) * uTime) / ${CLOUD_SPAN.toFixed(1)};
  float n = texture2D(uNoise, at).r * 0.7 + texture2D(uNoise, at * 2.0 + 0.37).r * 0.3;
  float a = smoothstep(0.42, 0.78, n) * ${CLOUD_DARK.toFixed(3)} * uAmount;
  if (a <= 0.002) discard;
  gl_FragColor = vec4(0.06, 0.08, 0.14, a);
}`;

const shader = (
  vertexShader: string,
  fragmentShader: string,
  uniforms: Record<string, THREE.IUniform>,
) =>
  new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    // The stage's projection mirrors the floor (scene-look.ts ownNormals): the rings and the clouds are seen from below.
    side: THREE.DoubleSide,
  });

/** A field's geometry: three floats a drop in `position`, room for the whole field, drawn as far as it is filled. */
type Field = { kind: FieldKind; geo: THREE.BufferGeometry; buf: Float32Array; per: number };

export class WeatherLayers {
  private readonly scene: THREE.Scene;
  private readonly time = { value: 0 };
  private readonly amount = { value: 0 };
  private readonly size = { value: 3 };
  private readonly group = new THREE.Group();
  private rain: {
    field: Field;
    rings: Field;
    lines: THREE.LineSegments;
    ringMesh: THREE.Mesh;
  } | null = null;
  private snow: { field: Field; points: THREE.Points } | null = null;
  private clouds: { mesh: THREE.Mesh; noise: THREE.DataTexture } | null = null;
  private kind: Weather['kind'] = 'clear';
  private cellKey = '';
  private boxes: readonly Box[] = [];
  private readonly mats: THREE.Material[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.visible = false;
    scene.add(this.group);
  }

  /** What is drawn now: `clear`, or the weather kind. */
  get showing(): Weather['kind'] {
    return this.group.visible ? this.kind : 'clear';
  }

  /** The rooms rain keeps out of: refills the field on the next update. */
  setRooms(boxes: readonly Box[]): void {
    this.boxes = boxes;
    this.cellKey = '';
  }

  /** Sets the weather (call when it changes, at most every few seconds). */
  set(w: Weather): void {
    this.kind = w.kind;
    this.amount.value = w.amount;
    this.group.visible = w.kind !== 'clear' && w.amount > 0;
    if (!this.group.visible) return;
    this.ensureClouds();
    if (w.kind === 'rain') this.ensureRain();
    if (w.kind === 'snow') this.ensureSnow();
    if (this.rain) {
      this.rain.lines.visible = w.kind === 'rain';
      this.rain.ringMesh.visible = w.kind === 'rain';
    }
    if (this.snow) this.snow.points.visible = w.kind === 'snow';
    this.cellKey = '';
  }

  /** A frame: the time, the flakes' size on screen, and the field round the view's middle when it moved cell. */
  update(nowS: number, focus: { x: number; y: number }, pxPerUnit: number): void {
    if (!this.group.visible) return;
    this.time.value = nowS;
    this.size.value = Math.max(1.5, Math.min(12, 3 * pxPerUnit));
    this.clouds?.mesh.position.set(focus.x, focus.y, 0.35);
    const c = cellOf(focus.x, focus.y);
    const key = `${this.kind}:${c.cx},${c.cy}`;
    if (key === this.cellKey) return;
    this.cellKey = key;
    if (this.kind === 'rain' && this.rain) {
      this.fill(this.rain.field, focus);
      this.fill(this.rain.rings, focus);
    }
    if (this.kind === 'snow' && this.snow) this.fill(this.snow.field, focus);
  }

  private fill(f: Field, focus: { x: number; y: number }): void {
    const n = precipField(focus, this.boxes, f.kind, f.buf);
    const pos = f.geo.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    // Each drop's numbers repeated for each of its vertices.
    for (let i = 0; i < n; i++)
      for (let v = 0; v < f.per; v++)
        arr.set(f.buf.subarray(i * 3, i * 3 + 3), (i * f.per + v) * 3);
    pos.needsUpdate = true;
    f.geo.setDrawRange(0, f.geo.index ? n * 6 : n * f.per);
  }

  private field(
    kind: FieldKind,
    per: number,
    extra?: (geo: THREE.BufferGeometry, cap: number) => void,
  ): Field {
    const cap = fieldCapacity(kind);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * per * 3), 3));
    extra?.(geo, cap);
    geo.setDrawRange(0, 0);
    return { kind, geo, buf: new Float32Array(cap * 3), per };
  }

  private keep<M extends THREE.Material>(m: M): M {
    this.mats.push(m);
    return m;
  }

  private ensureRain(): void {
    if (this.rain) return;
    const field = this.field('rain', 2, (geo, cap) => {
      const end = new Float32Array(cap * 2);
      for (let i = 0; i < cap; i++) end[i * 2 + 1] = 1;
      geo.setAttribute('end', new THREE.BufferAttribute(end, 1));
    });
    const rings = this.field('ring', 4, (geo, cap) => {
      const corner = new Float32Array(cap * 8);
      const index = new Uint32Array(cap * 6);
      for (let i = 0; i < cap; i++) {
        corner.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8);
        const b = i * 4;
        index.set([b, b + 1, b + 2, b, b + 2, b + 3], i * 6);
      }
      geo.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
      geo.setIndex(new THREE.BufferAttribute(index, 1));
    });
    const u = { uTime: this.time, uAmount: this.amount };
    const lines = new THREE.LineSegments(
      field.geo,
      this.keep(shader(RAIN_VERTEX, RAIN_FRAGMENT, u)),
    );
    const ringMesh = new THREE.Mesh(rings.geo, this.keep(shader(RING_VERTEX, RING_FRAGMENT, u)));
    lines.renderOrder = 5;
    ringMesh.renderOrder = -1;
    for (const o of [lines, ringMesh]) {
      o.frustumCulled = false;
      this.group.add(o);
    }
    this.rain = { field, rings, lines, ringMesh };
  }

  private ensureSnow(): void {
    if (this.snow) return;
    const field = this.field('snow', 1);
    const points = new THREE.Points(
      field.geo,
      this.keep(
        shader(SNOW_VERTEX, SNOW_FRAGMENT, {
          uTime: this.time,
          uAmount: this.amount,
          uSize: this.size,
        }),
      ),
    );
    points.frustumCulled = false;
    points.renderOrder = 5;
    this.group.add(points);
    this.snow = { field, points };
  }

  private ensureClouds(): void {
    if (this.clouds) return;
    const noise = cloudNoise();
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(CLOUD_PLANE, CLOUD_PLANE),
      this.keep(
        shader(CLOUD_VERTEX, CLOUD_FRAGMENT, {
          uNoise: { value: noise },
          uTime: this.time,
          uAmount: this.amount,
        }),
      ),
    );
    mesh.renderOrder = -2;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.clouds = { mesh, noise };
  }

  dispose(): void {
    this.scene.remove(this.group);
    this.rain?.field.geo.dispose();
    this.rain?.rings.geo.dispose();
    this.snow?.field.geo.dispose();
    this.clouds?.mesh.geometry.dispose();
    this.clouds?.noise.dispose();
    this.mats.forEach((m) => m.dispose());
  }
}
