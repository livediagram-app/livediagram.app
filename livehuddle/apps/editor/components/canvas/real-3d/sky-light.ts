'use client';

// The time of day on the scene (docs/specs/008-canvas/sky-and-weather.md "Time of day"): the look (time-of-day.ts)
// set on the sun and the sky light, the night wash laid over the floor (night-wash.ts: navy outdoors, a fainter warm
// tone inside rooms) and every lamp's glow (lamp-lights.ts: a halo round its shade and a pool under it), two draws
// for all the lamps. Nothing here adds a light to the scene or runs per frame: `apply` is called when the look changes.

import * as THREE from 'three';
import type { Look } from './scene-look';
import { mixColour, type SkyLook } from '@/lib/real-3d/time-of-day';
import type { Weather } from '@/lib/real-3d/weather';
import { nightWash } from '@/lib/real-3d/night-wash';
import type { Box } from '@/lib/real-3d/indoor-boxes';
import type { LampLight } from '@/lib/real-3d/lamp-lights';

/** The wash's tone inside a lit room, and its share of the outdoor wash (D156). */
const INDOOR_TONE = 0x3a2810;
const INDOOR_SHARE = 0.25;
/** How high the wash lies: under the shadow catcher (0.3) and the contact shadows (0.4). */
const WASH_Z = 0.2;
/** The lamps' light: a warm cream. */
const LAMP_LIGHT = 0xffd58a;
/** The grey an overcast sky tends to. */
const OVERCAST = 0xb8c2cc;

/** A soft round spot, white with its alpha falling off from the middle: made once, test-safe (no canvas). */
export function softSpot(size = 64): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const dx = (i + 0.5) / size - 0.5;
      const dy = (j + 0.5) / size - 0.5;
      const d = Math.min(1, Math.hypot(dx, dy) * 2);
      const a = (1 - d) ** 2 * (1 - d * 0.3);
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
  private readonly quad = new THREE.PlaneGeometry(2, 2);
  private readonly poolMat: THREE.MeshBasicMaterial;
  private readonly haloMat: THREE.MeshBasicMaterial;
  private pools: THREE.InstancedMesh | null = null;
  private halos: THREE.InstancedMesh | null = null;
  private glow = 0;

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
    const glowMat = (opacity: number) =>
      new THREE.MeshBasicMaterial({
        color: LAMP_LIGHT,
        map: this.spot,
        transparent: true,
        opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
    this.poolMat = glowMat(0);
    this.haloMat = glowMat(0);
    this.setRooms([]);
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
  }

  /** The lamps' halos and pools, rebuilt for the board's lamps (call only when they change). */
  setLamps(lights: readonly LampLight[]): void {
    for (const m of [this.pools, this.halos]) if (m) this.scene.remove(m);
    this.pools?.dispose();
    this.halos?.dispose();
    this.pools = this.halos = null;
    if (lights.length === 0) return;
    const pools = new THREE.InstancedMesh(this.quad, this.poolMat, lights.length);
    const halos = new THREE.InstancedMesh(this.quad, this.haloMat, lights.length);
    const m = new THREE.Matrix4();
    lights.forEach((l, i) => {
      pools.setMatrixAt(i, m.makeScale(l.pool, l.pool, 1).setPosition(l.px, l.py, l.poolZ));
      halos.setMatrixAt(i, m.makeScale(l.halo, l.halo, 1).setPosition(l.x, l.y, l.z));
    });
    pools.renderOrder = -1;
    for (const mesh of [pools, halos]) {
      mesh.frustumCulled = false;
      mesh.visible = this.glow > 0.01;
      this.scene.add(mesh);
    }
    this.pools = pools;
    this.halos = halos;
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
    // Indoors stays lit: only the night's share of the wash reaches in, warm.
    this.washIn.material.opacity = alpha * INDOOR_SHARE * look.night;
    this.washOut.visible = alpha > 0.005;
    this.washIn.visible = this.washIn.material.opacity > 0.005;
    this.glow = look.glow;
    this.poolMat.opacity = 0.5 * look.glow;
    this.haloMat.opacity = 0.55 * look.glow;
    for (const m of [this.pools, this.halos]) if (m) m.visible = look.glow > 0.01;
  }

  dispose(): void {
    this.setLamps([]);
    for (const m of [this.washOut, this.washIn]) {
      this.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    this.poolMat.dispose();
    this.haloMat.dispose();
    this.spot.dispose();
    this.quad.dispose();
  }
}
