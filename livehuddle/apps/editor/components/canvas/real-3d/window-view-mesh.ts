'use client';

// Every window's view and glow, one mesh and one shader (docs/specs/008-canvas/sky-and-weather.md "Window views"): the
// inside face shows the hour's sky with clouds drifting across it (the weather's own noise, scrolled), the panorama's
// view over it (each window's own, room-builder.md "Its View": city, countryside, sea or mountains) (window-view-art.ts) and its lights after dark; the outside face glows warm after dark.
// Each face is drawn only from its own side (the eye test the lit materials use, scene-look.ts), so by day you see
// through a window into the room from outside. Its inputs a frame are three uniforms. A window fades with its wall as
// the wall is cut down out of the way (sky-and-weather.md "A window goes with its wall"): one float a corner, written
// only while a wall's fade moves.

import * as THREE from 'three';
import { EYE } from './scene-look';
import { panoramaTexture, PANO_ROW_COUNT } from './window-view-art';
import { writePaneFades, type WindowPanes } from '@/lib/real-3d/window-views';
import type { SkyLook } from '@/lib/real-3d/time-of-day';

// Each view is two panorama rows (window-view-art.ts PANO_ROWS): its land at 2k, its lights at 2k + 1.
const ROWS = PANO_ROW_COUNT.toFixed(1);

const VERTEX = /* glsl */ `
attribute float side;
attribute vec3 inward;
attribute float fade;
attribute float view;
varying float vFade;
varying float vView;
varying vec2 vUv;
varying float vSide;
varying vec3 vPos;
varying vec3 vIn;
void main() {
  vUv = uv;
  vSide = side;
  vPos = position;
  vIn = inward;
  vFade = fade;
  vView = view;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uPano;
uniform sampler2D uNoise;
uniform vec4 uEye;
uniform float uTime;
uniform float uNight;
uniform float uWarm;
uniform float uGlow;
uniform float uView;
varying vec2 vUv;
varying float vSide;
varying vec3 vPos;
varying vec3 vIn;
varying float vFade;
varying float vView;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  // Which side the camera is on: the inside face shows only from inside, the outside face only from outside.
  vec3 toEye = uEye.xyz - vPos * uEye.w;
  bool fromInside = dot(vIn, toEye) * sign(uEye.w == 0.0 ? 1.0 : uEye.w) > 0.0;
  if ((vSide > 0.5) != fromInside || vFade < 0.01) discard;
  if (vSide < 0.5) {
    if (uGlow < 0.01) discard;
    gl_FragColor = vec4(vec3(1.0, 0.83, 0.5) * (0.85 + 0.15 * vUv.y), uGlow * 0.85 * vFade);
    return;
  }
  float v = vUv.y;
  vec3 dayTop = vec3(0.50, 0.71, 0.93), dayLow = vec3(0.83, 0.91, 0.98);
  vec3 warmTop = vec3(0.93, 0.62, 0.45), warmLow = vec3(1.0, 0.84, 0.58);
  vec3 nightTop = vec3(0.03, 0.06, 0.16), nightLow = vec3(0.09, 0.13, 0.28);
  float w = uWarm * (1.0 - uNight);
  vec3 sky = mix(mix(mix(dayLow, warmLow, w), nightLow, uNight), mix(mix(dayTop, warmTop, w), nightTop, uNight), v);
  // Stars, at night, high in the sky.
  float star = step(0.992, hash(floor(vUv * vec2(220.0, 70.0)))) * uNight * smoothstep(0.5, 0.9, v);
  sky += star * 0.8;
  // Clouds drifting across, darker and bluer at night, gold-edged in the evening.
  float c = texture2D(uNoise, vec2(vUv.x * 0.7 + uTime * 0.0025, v * 0.4 + 0.13)).r;
  float cloud = smoothstep(0.5, 0.82, c) * smoothstep(0.25, 0.75, v);
  vec3 cloudTone = mix(mix(vec3(1.0), vec3(1.0, 0.86, 0.72), w), vec3(0.2, 0.24, 0.36), uNight);
  sky = mix(sky, cloudTone, cloud * 0.85);
  // The window's own View (room-builder.md "Its View"), or on Auto the Space's (countryside on Grass, else the city).
  float k = vView < -0.5 ? (uView > 0.5 ? 1.0 : 0.0) : floor(vView + 0.5);
  float span = 1.0 / ${ROWS};
  float base = 1.0 - (2.0 * k + 1.0) * span;
  float lightsBase = base - span;
  vec2 at = vec2(fract(vUv.x), base + v * span);
  vec4 land = texture2D(uPano, at);
  float lit = texture2D(uPano, vec2(at.x, lightsBase + v * span)).r;
  vec3 tint = mix(mix(vec3(1.0), vec3(1.0, 0.86, 0.72), w), vec3(0.16, 0.2, 0.34), uNight);
  vec3 ground = land.rgb * tint + lit * vec3(1.0, 0.8, 0.42) * smoothstep(0.3, 0.8, uNight);
  gl_FragColor = vec4(mix(sky, ground, land.a), vFade);
}`;

export class WindowViews {
  private readonly scene: THREE.Scene;
  private readonly material: THREE.ShaderMaterial;
  private readonly pano = panoramaTexture();
  private mesh: THREE.Mesh | null = null;
  private walls: readonly string[] = [];
  private fades: THREE.BufferAttribute | null = null;

  constructor(scene: THREE.Scene, noise: THREE.Texture) {
    this.scene = scene;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uPano: { value: this.pano.texture },
        uNoise: { value: noise },
        uEye: EYE,
        uTime: { value: 0 },
        uNight: { value: 0 },
        uWarm: { value: 0 },
        uGlow: { value: 0 },
        uView: { value: 0 },
      },
      transparent: true,
      side: THREE.DoubleSide,
    });
  }

  /** The windows' quads, rebuilt with the walls. */
  setPanes(p: WindowPanes): void {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh = null;
    }
    this.walls = p.walls;
    this.fades = null;
    if (p.count === 0) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p.positions, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(p.uvs, 2));
    g.setAttribute('side', new THREE.BufferAttribute(p.sides, 1));
    g.setAttribute('view', new THREE.BufferAttribute(p.views, 1));
    // The way into the room, the same for both faces of a window: from each outside face's corner to its inside face's.
    const inward = new Float32Array(p.count * 3);
    for (let q = 0; q < p.count; q += 12) {
      // Each window is 6 inside corners then 6 outside, at the same places either side of the pane.
      const dx = p.positions[q * 3]! - p.positions[(q + 6) * 3]!;
      const dy = p.positions[q * 3 + 1]! - p.positions[(q + 6) * 3 + 1]!;
      const l = Math.hypot(dx, dy) || 1;
      for (let k = 0; k < 12; k++) inward.set([dx / l, dy / l, 0], (q + k) * 3);
    }
    g.setAttribute('inward', new THREE.BufferAttribute(inward, 3));
    // Shown until the walls say otherwise: the next frame's fadeWith writes any wall already cut.
    this.fades = new THREE.BufferAttribute(new Float32Array(p.count).fill(1), 1);
    g.setAttribute('fade', this.fades);
    const mesh = new THREE.Mesh(g, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.mesh = mesh;
  }

  /** The hour's sky and the Space's view (countryside on Grass). */
  setLook(look: SkyLook, country: boolean): void {
    const u = this.material.uniforms;
    u.uNight!.value = look.night;
    u.uWarm!.value = look.warm;
    u.uGlow!.value = look.glow;
    u.uView!.value = country ? 1 : 0;
  }

  /** Each window's fade from its wall's (1 standing, 0 cut away): true when any changed, uploaded then only. */
  fadeWith(fadeOf: (wallId: string) => number): boolean {
    const f = this.fades;
    if (!f || !writePaneFades(this.walls, fadeOf, f.array as Float32Array)) return false;
    f.needsUpdate = true;
    return true;
  }

  /** A frame: the clouds' drift (held still under reduced motion). */
  tick(nowS: number): void {
    this.material.uniforms.uTime!.value = nowS;
  }

  dispose(): void {
    this.setPanes({
      positions: new Float32Array(),
      uvs: new Float32Array(),
      sides: new Float32Array(),
      views: new Float32Array(),
      count: 0,
      walls: [],
    });
    this.material.dispose();
    this.pano.release();
  }
}
