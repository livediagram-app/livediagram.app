'use client';

// The time of day on the scene (docs/specs/008-canvas/sky-and-weather.md "Time of day"): the look (time-of-day.ts)
// set on the sun and the sky light, the night wash laid over the floor (night-wash.ts: navy outdoors, a faint warm
// white inside rooms), the rooms' ceiling light on everything inside them and the glow of every part lit from within
// (room-light.ts), the ceiling lights' pools on room floors (ceiling-lights.ts) and every lamp's glow (lamp-lights.ts:
// a pool under it, a halo round its shade and a bright core), one draw a layer for all of them. Nothing here adds a
// light to the scene or runs per frame: `apply` is called when the look changes.

import * as THREE from 'three';
import type { Look } from './scene-look';
import { mixColour, type SkyLook } from '@/lib/real-3d/time-of-day';
import type { Weather } from '@/lib/real-3d/weather';
import { nightWash } from '@/lib/real-3d/night-wash';
import type { Box } from '@/lib/real-3d/indoor-boxes';
import type { LampLight } from '@/lib/real-3d/lamp-lights';
import { ceilingLights } from '@/lib/real-3d/ceiling-lights';
import { anyFlicker, glowLayer, glowMaterial, type GlowSpot } from './glow-spots';
import { RoomLight } from './room-light';

/** The wash's tone inside a lit room, and how strong at full night (D156): a faint warm white, the floor lit. */
const INDOOR_TONE = 0xffe7c2;
const INDOOR_ALPHA = 0.1;
/** How high the wash lies: under the shadow catcher (0.3) and the contact shadows (0.4). */
const WASH_Z = 0.2;
/** The lamps' light: a warm cream; the ceiling lights' a warmer white. */
const LAMP_LIGHT = 0xffc979;
const CEILING_LIGHT = 0xffe2b0;
/** Each layer's strength at full glow (D297): the pools on the floor, the halos round the shades, the bright cores. */
export const GLOW_STRENGTH = { pool: 0.95, halo: 0.7, core: 1, ceiling: 0.3 } as const;
/** A core's radius against its halo's. */
const CORE_SHARE = 0.32;
/** The grey an overcast sky tends to. */
const OVERCAST = 0xb8c2cc;

/**
 * A soft round spot, white with its alpha falling off from the middle (`power` 2 a soft glow, lower a fuller pool):
 * made once, test-safe (no canvas).
 */
export function softSpot(size = 64, power = 2): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const dx = (i + 0.5) / size - 0.5;
      const dy = (j + 0.5) / size - 0.5;
      const d = Math.min(1, Math.hypot(dx, dy) * 2);
      const a = (1 - d) ** power * (1 - d * 0.3);
      const k = (j * size + i) * 4;
      data[k] = data[k + 1] = data[k + 2] = 255;
      data[k + 3] = Math.round(a * 255);
    }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** How the weather dims the sun and greys the sky. */
export function weathered(look: SkyLook, w: Weather): SkyLook {
  if (w.kind === 'clear' || w.amount <= 0) return look;
  const wet = w.kind === 'rain' || w.kind === 'snow';
  const sun = 1 - (wet ? 0.45 : 0.1) * w.amount;
  return {
    ...look,
    sunStrength: look.sunStrength * sun,
    skyColour: wet ? mixColour(look.skyColour, OVERCAST, 0.35 * w.amount) : look.skyColour,
  };
}

export class SkyLight {
  private readonly scene: THREE.Scene;
  private readonly look: Look;
  private readonly washOut: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly washIn: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly spot = softSpot();
  /** The pools' fuller spot: a lamp lights the ground well out from its foot before it fades. */
  private readonly poolSpot = softSpot(64, 1.25);
  private readonly quad = new THREE.PlaneGeometry(2, 2);
  private readonly poolMat: THREE.MeshBasicMaterial;
  private readonly haloMat: THREE.MeshBasicMaterial;
  private readonly coreMat: THREE.MeshBasicMaterial;
  private readonly ceilingMat: THREE.MeshBasicMaterial;
  private readonly rooms = new RoomLight();
  private lamps: THREE.InstancedMesh[] = [];
  private ceiling: THREE.InstancedMesh | null = null;
  private glow = 0;
  private night = 0;
  /** Whether a lamp on the board flickers (a lantern's candle, a torch's flame). */
  flickers = false;

  /** Whether the lamps are lit now. */
  get glowing(): boolean {
    return this.glow > 0.01;
  }

  constructor(scene: THREE.Scene, look: Look) {
    this.scene = scene;
    this.look = look;
    const washMat = () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        // The stage's projection mirrors the floor (scene-look.ts ownNormals): a floor-flat quad is seen from its back.
        side: THREE.DoubleSide,
      });
    this.washOut = new THREE.Mesh(new THREE.BufferGeometry(), washMat());
    this.washIn = new THREE.Mesh(new THREE.BufferGeometry(), washMat());
    this.washIn.material.color.setHex(INDOOR_TONE);
    for (const m of [this.washOut, this.washIn]) {
      m.renderOrder = -3;
      m.frustumCulled = false;
      m.visible = false;
      scene.add(m);
    }
    this.poolMat = glowMaterial(this.poolSpot, LAMP_LIGHT);
    this.haloMat = glowMaterial(this.spot, LAMP_LIGHT);
    this.coreMat = glowMaterial(this.spot, 0xfff4dc);
    this.ceilingMat = glowMaterial(this.spot, CEILING_LIGHT);
    this.setRooms([]);
  }

  /** Keeps the rooms the shader lights nearest the view on a board of many (call each frame; cheap). */
  follow(focus: { x: number; y: number }): void {
    this.rooms.follow(focus);
  }

  /** The wash's two meshes, rebuilt for the rooms (call only when they change). */
  setRooms(boxes: readonly Box[]): void {
    const w = nightWash(boxes);
    const lay = (mesh: THREE.Mesh, flat: Float32Array) => {
      const xyz = new Float32Array((flat.length / 2) * 3);
      for (let i = 0, k = 0; i < flat.length; i += 2, k += 3) {
        xyz[k] = flat[i]!;
        xyz[k + 1] = flat[i + 1]!;
        xyz[k + 2] = WASH_Z;
      }
      mesh.geometry.dispose();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(xyz, 3));
      mesh.geometry = g;
    };
    lay(this.washOut, w.outdoor);
    lay(this.washIn, w.indoor);
    this.rooms.setRooms(boxes);
    if (this.ceiling) {
      this.scene.remove(this.ceiling);
      this.ceiling.geometry.dispose();
      this.ceiling.dispose();
    }
    const spots = ceilingLights(boxes).map((c) => ({ x: c.x, y: c.y, z: 0.5, r: c.r, flicker: 0 }));
    this.ceiling = glowLayer(this.quad, this.ceilingMat, spots);
    if (this.ceiling) {
      this.ceiling.renderOrder = -2;
      this.ceiling.visible = this.night > 0.01;
      this.scene.add(this.ceiling);
    }
  }

  /** The lamps' pools, halos and cores, rebuilt for the board's lamps (call only when they change). */
  setLamps(lights: readonly LampLight[]): void {
    for (const m of this.lamps) {
      this.scene.remove(m);
      m.geometry.dispose();
      m.dispose();
    }
    this.lamps = [];
    this.flickers = false;
    if (lights.length === 0) return;
    const pools: GlowSpot[] = [];
    const halos: GlowSpot[] = [];
    const cores: GlowSpot[] = [];
    for (const l of lights) {
      const flicker = l.flicker ?? 0;
      if (l.pool > 0) pools.push({ x: l.px, y: l.py, z: l.poolZ, r: l.pool, flicker });
      halos.push({ x: l.x, y: l.y, z: l.z, r: l.halo, flicker });
      cores.push({ x: l.x, y: l.y, z: l.z + 0.2, r: l.halo * CORE_SHARE, flicker });
    }
    this.flickers = anyFlicker(halos);
    const layers: [GlowSpot[], THREE.Material, number][] = [
      [pools, this.poolMat, -1],
      [halos, this.haloMat, 1],
      [cores, this.coreMat, 2],
    ];
    for (const [spots, mat, order] of layers) {
      const mesh = glowLayer(this.quad, mat, spots);
      if (!mesh) continue;
      mesh.renderOrder = order;
      mesh.visible = this.glow > 0.01;
      this.scene.add(mesh);
      this.lamps.push(mesh);
    }
  }

  /** Sets the look (with the weather's dimming) on the sun, the sky, the wash and the lamps. */
  apply(look: SkyLook, darkPaper: boolean): void {
    const { sun, sky, from } = this.look;
    sun.color.setHex(look.sunColour);
    sun.intensity = look.sunStrength;
    sky.color.setHex(look.skyColour);
    sky.groundColor.setHex(look.groundColour);
    sky.intensity = look.skyStrength;
    from.x = look.sunFrom.x;
    from.y = look.sunFrom.y;
    from.z = look.sunFrom.z;
    const alpha = look.wash.alpha * (darkPaper ? 0.5 : 1);
    this.washOut.material.color.setHex(look.wash.colour);
    this.washOut.material.opacity = alpha;
    // Indoors the ceiling lights are on: no shade reaches in, only a faint warm white that grows with the night.
    this.washIn.material.opacity = INDOOR_ALPHA * look.night;
    this.washOut.visible = alpha > 0.005;
    this.washIn.visible = this.washIn.material.opacity > 0.005;
    this.glow = look.glow;
    this.night = look.night;
    this.rooms.setNight(look.night, look.glow);
    this.poolMat.opacity = GLOW_STRENGTH.pool * look.glow;
    this.haloMat.opacity = GLOW_STRENGTH.halo * look.glow;
    this.coreMat.opacity = GLOW_STRENGTH.core * look.glow;
    this.ceilingMat.opacity = GLOW_STRENGTH.ceiling * look.night;
    for (const m of this.lamps) m.visible = look.glow > 0.01;
    if (this.ceiling) this.ceiling.visible = look.night > 0.01;
  }

  dispose(): void {
    this.setLamps([]);
    if (this.ceiling) {
      this.scene.remove(this.ceiling);
      this.ceiling.geometry.dispose();
      this.ceiling.dispose();
    }
    this.rooms.dispose();
    for (const m of [this.washOut, this.washIn]) {
      this.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    for (const m of [this.poolMat, this.haloMat, this.coreMat, this.ceilingMat]) m.dispose();
    this.spot.dispose();
    this.poolSpot.dispose();
    this.quad.dispose();
  }
}
