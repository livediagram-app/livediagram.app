// docs/specs/008-canvas/sky-and-weather.md "Rooms are lit after dark": the shader patch, its shared values and the
// rooms it lights, and what keeping them costs.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  nearestRoomBoxes,
  patchRoomLight,
  ROOM_LIGHT_MAX,
  roomLightPatched,
  RoomLight,
} from './room-light';
import type { Box } from '@/lib/real-3d/indoor-boxes';

const box = (x: number, y: number): Box => ({ x0: x, y0: y, x1: x + 400, y1: y + 300 });

describe('the rooms’ light', () => {
  it('patches the Lambert shader once, its values shared by reference with every program', () => {
    patchRoomLight();
    patchRoomLight();
    expect(roomLightPatched()).toBe(true);
    const end = THREE.ShaderChunk.lights_fragment_end;
    expect(end.split('uRoomLight.w > 0.5').length).toBe(2);
    expect(THREE.ShaderChunk.lights_pars_begin).toContain(`uRoomBoxes[ ${ROOM_LIGHT_MAX} ]`);
    const u = THREE.ShaderLib.lambert.uniforms as Record<string, THREE.IUniform>;
    const cloned = THREE.UniformsUtils.clone(u);
    const { light, boxes, glow } = RoomLight.uniforms();
    expect(cloned.uRoomLight!.value).toBe(light);
    expect(cloned.uRoomBoxes!.value).toBe(boxes);
    expect(cloned.uPartGlow!.value).toBe(glow);
  });

  it('lights nothing by day, the rooms at night, and the glowing parts with the lamps', () => {
    const r = new RoomLight();
    r.setRooms([box(0, 0), box(500, 0)]);
    const { light, boxes, glow } = RoomLight.uniforms();
    r.setNight(0, 0);
    expect(light[3]).toBe(0);
    expect(glow[0]).toBe(0);
    r.setNight(1, 1);
    expect(light[3]).toBe(2);
    expect(light[0]).toBeGreaterThan(0.3);
    expect(glow[0]).toBeGreaterThan(0);
    expect(Array.from(boxes.subarray(4, 8))).toEqual([500, 0, 900, 300]);
    r.dispose();
    expect(light[3]).toBe(0);
  });

  it('keeps the nearest rooms to the view on a board of more, re-picked only in another cell', () => {
    const many = Array.from({ length: 200 }, (_, i) =>
      box((i % 20) * 500, Math.floor(i / 20) * 400),
    );
    const out = new Float32Array(ROOM_LIGHT_MAX * 4);
    expect(nearestRoomBoxes(many, { x: 0, y: 0 }, out)).toBe(ROOM_LIGHT_MAX);
    expect(Array.from(out.subarray(0, 4))).toEqual([0, 0, 400, 300]);
    const far = { x: 9500, y: 3700 };
    nearestRoomBoxes(many, far, out);
    expect(out[0]).toBeGreaterThan(8000);
    const r = new RoomLight();
    r.setRooms(many, { x: 0, y: 0 });
    r.setNight(1, 1);
    const { boxes } = RoomLight.uniforms();
    r.follow({ x: 100, y: 100 });
    expect(boxes[0]).toBe(0);
    r.follow(far);
    expect(boxes[0]).toBeGreaterThan(8000);
    expect(
      cpuMsOf(() => {
        for (let i = 0; i < 100; i++) nearestRoomBoxes(many, { x: i * 97, y: i * 31 }, out);
      }),
    ).toBeLessThan(cpuBudgetMs(15));
    expect(
      cpuMsOf(() => {
        for (let i = 0; i < 1000; i++) {
          r.setNight((i % 10) / 10, 1);
          r.follow({ x: 100 + (i % 50), y: 100 });
        }
      }),
    ).toBeLessThan(cpuBudgetMs(5));
    r.dispose();
  });
});
