// The sky on the scene (docs/specs/008-canvas/sky-and-weather.md): the light, the night wash and the lamps
// (sky-light.ts), the weather layers (weather-mesh.ts) and the window views (window-view-mesh.ts), and what a frame
// costs them.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { createLook } from './scene-look';
import { SkyLight, softSpot, weathered } from './sky-light';
import { RoomLight } from './room-light';
import { cloudNoise, WeatherLayers } from './weather-mesh';
import { WindowViews } from './window-view-mesh';
import {
  PANO_HEIGHT,
  PANO_ROW,
  PANO_ROWS,
  paintCity,
  paintCountry,
  paintMountains,
  paintSea,
  panoramaTexture,
} from './window-view-art';

// A 2D context that records every y it is asked to paint at (a fill's top and bottom, a path's points).
function recordingCtx() {
  const ys: number[] = [];
  const ctx = {
    fillStyle: '' as string | CanvasGradient | CanvasPattern,
    fillRect: (_x: number, y: number, _w: number, h: number) => ys.push(y, y + h),
    beginPath: () => {},
    moveTo: (_x: number, y: number) => ys.push(y),
    lineTo: (_x: number, y: number) => ys.push(y),
    closePath: () => {},
    fill: () => {},
    arc: (_x: number, y: number, r: number) => ys.push(y - r, y + r),
    ellipse: () => {},
  };
  return { ctx, ys };
}
import { skyPins } from './useSceneSky';
import { skyLookAt } from '@/lib/real-3d/time-of-day';
import { indoorAt, type Box } from '@/lib/real-3d/indoor-boxes';

const renderer = { shadowMap: { enabled: false, type: 0 } } as unknown as THREE.WebGLRenderer;
const ROOM: Box = { x0: 0, y0: 0, x1: 600, y1: 400 };

describe('SkyLight', () => {
  it('leaves the day as it was and darkens the night floor, rooms lit warm', () => {
    const scene = new THREE.Scene();
    const look = createLook(scene, renderer);
    const sky = new SkyLight(scene, look);
    sky.setRooms([ROOM]);
    sky.apply(skyLookAt(13), false);
    expect(look.sun.intensity).toBe(1.75);
    expect(look.from).toEqual({ x: -620, y: 560, z: 1050 });
    const washes = scene.children.filter((o) => o instanceof THREE.Mesh && o.renderOrder === -3);
    expect(washes).toHaveLength(2);
    expect(washes.every((w) => !w.visible)).toBe(true);
    sky.apply(skyLookAt(23), false);
    expect(look.sun.intensity).toBeLessThan(0.6);
    expect(washes.every((w) => w.visible)).toBe(true);
    const [out, inside] = washes as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
    expect(inside!.material.opacity).toBeLessThan(out!.material.opacity);
    // On dark paper the wash is half as strong.
    const light = out!.material.opacity;
    sky.apply(skyLookAt(23), true);
    expect(out!.material.opacity).toBeCloseTo(light / 2, 5);
    sky.dispose();
    look.dispose();
  });

  it('lights the lamps after dark, three additive draws for every lamp', () => {
    const scene = new THREE.Scene();
    const look = createLook(scene, renderer);
    const sky = new SkyLight(scene, look);
    const lamp = { x: 10, y: 10, z: 90, halo: 26, px: 10, py: 10, poolZ: 0.6, pool: 60 };
    sky.setLamps([lamp, { ...lamp, x: 100 }, { ...lamp, x: 200, pool: 0 }]);
    const glows = () =>
      scene.children.filter((o) => o instanceof THREE.InstancedMesh && o.renderOrder !== -2);
    expect(glows()).toHaveLength(3);
    // The pools (one lamp throws none), the halos and the cores.
    expect(glows().map((g) => (g as THREE.InstancedMesh).count)).toEqual([2, 3, 3]);
    expect(
      glows().every(
        (g) => ((g as THREE.Mesh).material as THREE.Material).blending === THREE.AdditiveBlending,
      ),
    ).toBe(true);
    expect(sky.flickers).toBe(false);
    sky.apply(skyLookAt(13), false);
    expect(glows().every((g) => !g.visible)).toBe(true);
    expect(sky.glowing).toBe(false);
    sky.apply(skyLookAt(22), false);
    expect(glows().every((g) => g.visible)).toBe(true);
    expect(sky.glowing).toBe(true);
    sky.setLamps([{ ...lamp, flicker: 0.3 }]);
    expect(sky.flickers).toBe(true);
    sky.setLamps([]);
    expect(glows()).toHaveLength(0);
    expect(sky.flickers).toBe(false);
    sky.dispose();
    look.dispose();
  });

  it('lights the rooms after dark: ceiling pools, no shade inside, the shader light on', () => {
    const scene = new THREE.Scene();
    const look = createLook(scene, renderer);
    const sky = new SkyLight(scene, look);
    sky.setRooms([ROOM]);
    const ceiling = () =>
      scene.children.find((o) => o instanceof THREE.InstancedMesh && o.renderOrder === -2);
    expect((ceiling() as THREE.InstancedMesh).count).toBeGreaterThan(1);
    sky.apply(skyLookAt(13), false);
    expect(ceiling()!.visible).toBe(false);
    expect(RoomLight.uniforms().light[3]).toBe(0);
    sky.apply(skyLookAt(23), false);
    expect(ceiling()!.visible).toBe(true);
    expect(RoomLight.uniforms().light[3]).toBe(1);
    const washes = scene.children.filter((o) => o instanceof THREE.Mesh && o.renderOrder === -3);
    const inside = washes[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    expect(inside.material.color.getHex()).toBe(0xffe7c2);
    sky.setRooms([]);
    expect(ceiling()).toBeUndefined();
    sky.dispose();
    look.dispose();
  });

  it('dims the sun under rain and keeps a clear sky as it is', () => {
    const day = skyLookAt(13);
    expect(weathered(day, { kind: 'clear', amount: 0 })).toBe(day);
    expect(weathered(day, { kind: 'rain', amount: 1 }).sunStrength).toBeCloseTo(
      day.sunStrength * 0.55,
      5,
    );
    expect(weathered(day, { kind: 'clouds', amount: 1 }).sunStrength).toBeCloseTo(
      day.sunStrength * 0.9,
      5,
    );
  });

  it('applies a look within its budget', () => {
    const scene = new THREE.Scene();
    const look = createLook(scene, renderer);
    const sky = new SkyLight(scene, look);
    const looks = Array.from({ length: 100 }, (_, i) => skyLookAt(i * 0.24));
    const ms = cpuMsOf(() => looks.forEach((l) => sky.apply(l, false)));
    expect(ms).toBeLessThan(cpuBudgetMs(5));
    sky.dispose();
    look.dispose();
  });

  it('makes a soft spot, brightest in the middle', () => {
    const t = softSpot(16);
    const d = t.image.data as Uint8Array;
    expect(d[(8 * 16 + 8) * 4 + 3]).toBeGreaterThan(d[(0 * 16 + 0) * 4 + 3]!);
    t.dispose();
  });
});

describe('WeatherLayers', () => {
  it('rains outdoors only, refilling only when the middle moves cell', () => {
    const scene = new THREE.Scene();
    const w = new WeatherLayers(scene);
    w.setRooms([ROOM]);
    w.set({ kind: 'rain', amount: 1 });
    expect(w.showing).toBe('rain');
    w.update(1, { x: 300, y: 200 }, 1);
    const lines = scene.getObjectsByProperty('type', 'LineSegments')[0] as THREE.LineSegments;
    const count = lines.geometry.drawRange.count;
    expect(count).toBeGreaterThan(1000);
    const pos = lines.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) expect(indoorAt([ROOM], pos.getX(i), pos.getY(i))).toBe(false);
    // A frame in the same cell only sets the time.
    const ms = cpuMsOf(() => {
      for (let f = 0; f < 1000; f++) w.update(f / 60, { x: 300 + (f % 10), y: 200 }, 1);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(3));
    w.dispose();
  });

  it('snows as flakes, and shows nothing when clear', () => {
    const scene = new THREE.Scene();
    const w = new WeatherLayers(scene);
    w.set({ kind: 'snow', amount: 0.5 });
    w.update(1, { x: 0, y: 0 }, 2);
    expect(w.showing).toBe('snow');
    const points = scene.getObjectsByProperty('type', 'Points')[0] as THREE.Points;
    expect(points.geometry.drawRange.count).toBeGreaterThan(1000);
    w.set({ kind: 'clear', amount: 0 });
    expect(w.showing).toBe('clear');
    w.dispose();
  });

  it('measures a rain field refill', () => {
    const scene = new THREE.Scene();
    const w = new WeatherLayers(scene);
    w.set({ kind: 'rain', amount: 1 });
    const ms = cpuMsOf(() => {
      for (let i = 0; i < 10; i++) w.update(1, { x: i * 300, y: 0 }, 1);
    });
    // Ten refills of streaks and rings.
    expect(ms).toBeLessThan(cpuBudgetMs(40));
    w.dispose();
  });

  it('makes a tileable cloud noise', () => {
    const t = cloudNoise(32, 6);
    const d = t.image.data as Uint8Array;
    expect(Math.max(...d.filter((_, i) => i % 4 === 0))).toBe(255);
    t.dispose();
  });
});

describe('WindowViews', () => {
  it('builds one mesh for every window, pointing its faces into the room', () => {
    const scene = new THREE.Scene();
    const v = new WindowViews(scene, cloudNoise(16, 3));
    const positions = new Float32Array(12 * 3);
    // Inside face at y 2, outside at y -2.
    for (let k = 0; k < 12; k++) positions.set([k % 6, k < 6 ? 2 : -2, 60], k * 3);
    v.setPanes({
      positions,
      uvs: new Float32Array(24),
      sides: new Float32Array([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0]),
      views: new Float32Array(12).fill(2),
      count: 12,
      walls: ['front'],
    });
    const mesh = scene.children.find((o) => o instanceof THREE.Mesh) as THREE.Mesh;
    const inward = mesh.geometry.getAttribute('inward') as THREE.BufferAttribute;
    expect([inward.getX(0), inward.getY(0)]).toEqual([0, 1]);
    expect([inward.getX(11), inward.getY(11)]).toEqual([0, 1]);
    // Shown until its wall is cut down, then faded with it and uploaded; a still frame uploads nothing
    // (sky-and-weather.md "A window goes with its wall").
    // Each window's View rides along (room-builder.md "Its View").
    const view = mesh.geometry.getAttribute('view') as THREE.BufferAttribute;
    expect([view.getX(0), view.getX(11)]).toEqual([2, 2]);
    const fade = mesh.geometry.getAttribute('fade') as THREE.BufferAttribute;
    expect(fade.getX(0)).toBe(1);
    const before = fade.version;
    expect(v.fadeWith((id) => (id === 'front' ? 0 : 1))).toBe(true);
    expect([fade.getX(0), fade.getX(11)]).toEqual([0, 0]);
    expect(fade.version).toBeGreaterThan(before);
    expect(v.fadeWith(() => 0)).toBe(false);
    v.setLook(skyLookAt(22), true);
    const u = (mesh.material as THREE.ShaderMaterial).uniforms;
    expect(u.uNight!.value).toBe(1);
    expect(u.uView!.value).toBe(1);
    v.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('paints each view inside its own rows (room-builder.md "Its View")', () => {
    for (const [paint, land, lit] of [
      [paintCity, PANO_ROWS.city, PANO_ROWS.cityLights],
      [paintCountry, PANO_ROWS.country, PANO_ROWS.countryLights],
      [paintSea, PANO_ROWS.sea, PANO_ROWS.seaLights],
      [paintMountains, PANO_ROWS.mountains, PANO_ROWS.mountainsLights],
    ] as const) {
      const view = recordingCtx();
      const lights = recordingCtx();
      paint(view.ctx, lights.ctx);
      expect(view.ys.length).toBeGreaterThan(10);
      expect(lights.ys.length).toBeGreaterThan(0);
      expect(Math.min(...view.ys)).toBeGreaterThanOrEqual(land * PANO_ROW);
      expect(Math.max(...view.ys)).toBeLessThanOrEqual((land + 1) * PANO_ROW);
      expect(Math.min(...lights.ys)).toBeGreaterThanOrEqual(lit * PANO_ROW);
      expect(Math.max(...lights.ys)).toBeLessThanOrEqual((lit + 1) * PANO_ROW);
    }
    expect(PANO_HEIGHT).toBe(PANO_ROW * 8);
  });

  it('shares one panorama, freed with its last user', () => {
    const a = panoramaTexture();
    const b = panoramaTexture();
    expect(a.texture).toBe(b.texture);
    a.release();
    a.release();
    b.release();
    const c = panoramaTexture();
    expect(c.texture).not.toBe(a.texture);
    c.release();
  });
});

describe('the review pins', () => {
  it('reads an hour and a weather kind, and nothing else', () => {
    expect(skyPins('?sky=22&weather=rain')).toEqual({ hour: 22, weather: 'rain' });
    expect(skyPins('?sky=99&weather=hail')).toEqual({});
    expect(skyPins('')).toEqual({});
  });
});

describe('seen from above', () => {
  // The stage's projection mirrors the floor (scene-look.ts ownNormals), so a quad lying flat on it is seen from its
  // back: one-sided, three culls it and the night wash, the lamps' glow, the sun's shadows and the rain's rings vanish.
  it('draws every flat piece of the light and the weather on both sides', () => {
    const scene = new THREE.Scene();
    const look = createLook(scene, renderer);
    const sky = new SkyLight(scene, look);
    sky.setRooms([ROOM]);
    sky.setLamps([{ x: 10, y: 10, z: 90, halo: 26, px: 10, py: 10, poolZ: 0.6, pool: 60 }]);
    const w = new WeatherLayers(scene);
    w.set({ kind: 'rain', amount: 1 });
    const meshes: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes.push(o as THREE.Object3D);
    });
    // The washes, the pools, the halos, the catcher, the rings and the clouds.
    expect(meshes.length).toBeGreaterThanOrEqual(7);
    for (const m of meshes)
      expect(((m as THREE.Mesh).material as THREE.Material).side).toBe(THREE.DoubleSide);
    w.dispose();
    sky.dispose();
    look.dispose();
  });
});
