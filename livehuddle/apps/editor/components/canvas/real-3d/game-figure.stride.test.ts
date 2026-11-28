// A game character's walk keeps its feet planted (docs/specs/008-canvas/3d-engine.md "Characters"): played on the
// real packs, at every size's walk and run, a foot on the ground moves no more than a few percent of the ground the
// body covers, and the cadence is a person's. Measured on the figure itself, moved along at the speed as a scene does.
import fs from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { AVATAR_RUN_FACTOR, avatarWalkSpeed } from '@livehuddle/avatar/walk';
import { AVATAR_SIZE_SCALE } from '@livehuddle/avatar/size-scale';
import { BODY } from '@/lib/real-3d/character';
import { gameLook } from '@/lib/real-3d/game-look';
import { GameFigure } from './game-figure';
import { SPRITE_UNIT } from './real3d-scene-kit';

async function loadPack(pack: 'men' | 'women') {
  const buf = fs.readFileSync(new URL(`./characters/${pack}.glb`, import.meta.url));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const gltf = await new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>(
    (res, rej) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(ab, '', res, rej),
  );
  const box = new THREE.Box3().setFromObject(gltf.scene);
  return {
    scene: gltf.scene,
    clips: new Map(gltf.animations.map((c) => [c.name, c])),
    scale: BODY.height / (box.max.y - box.min.y),
  };
}

const still = { seated: false, waving: false, seatHeight: 0 };
const DT = 1 / 60;

/**
 * Walks a figure straight ahead at `speed` sprite px a second for `seconds` and measures its planted feet: the slip
 * (how far a foot on the ground moves over the ground, as a share of the ground covered while it is down) and the
 * steps a second (each foot's landings).
 */
function walk(fig: GameFigure, speed: number, seconds = 4) {
  const holder = new THREE.Group();
  holder.add(fig.object);
  const feet = ['FootL', 'FootR']
    .map((n) => fig.object.getObjectByName(n))
    .filter((b): b is THREE.Object3D => !!b);
  const v = new THREE.Vector3();
  const rows: { y: number; z: number; body: number }[][] = feet.map(() => []);
  // Settle into the stride first.
  for (let i = 0; i < 60; i++) fig.update(DT, speed, still);
  let body = 0;
  for (let i = 0; i < seconds / DT; i++) {
    body += speed * DT;
    holder.position.y = body;
    fig.update(DT, speed, still);
    holder.updateMatrixWorld(true);
    feet.forEach((f, k) => {
      f.getWorldPosition(v);
      rows[k]!.push({ y: v.y, z: v.z, body });
    });
  }
  // Each stretch a foot stays down: how far it drifts over the ground (its world position, first to last) against how
  // far the body went meanwhile.
  let drift = 0;
  let covered = 0;
  let landings = 0;
  for (const r of rows) {
    const low = Math.min(...r.map((p) => p.z));
    const down = (p: { z: number }) => p.z < low + BODY.height * 0.008;
    let from = -1;
    for (let i = 0; i <= r.length; i++) {
      const on = i < r.length && down(r[i]!);
      if (on && from < 0) from = i;
      if (on || from < 0) continue;
      const a = r[from]!;
      const b = r[i - 1]!;
      if (from > 0 && i < r.length && b.body > a.body) {
        landings += 1;
        drift += Math.abs(b.y - a.y);
        covered += b.body - a.body;
      }
      from = -1;
    }
  }
  return { slip: covered > 0 ? drift / covered : 1, steps: landings / seconds };
}

describe('the walk keeps its feet planted', () => {
  for (const pack of ['men', 'women'] as const)
    it(`plants the ${pack}' feet at every size's walk and run`, async () => {
      const p = await loadPack(pack);
      const look = gameLook({ gender: pack === 'men' ? 'male' : 'female' });
      for (const [size, scale] of Object.entries(AVATAR_SIZE_SCALE)) {
        const walkSpeed = avatarWalkSpeed(scale) / (SPRITE_UNIT * scale);
        for (const [gait, speed] of [
          ['walk', walkSpeed],
          ['run', walkSpeed * AVATAR_RUN_FACTOR],
        ] as const) {
          const m = walk(new GameFigure(p, look), speed);
          const at = `${size} ${gait}`;
          // Before 2026-11-28 a planted foot slid 64 to 79 percent of the ground covered.
          expect(m.slip, at).toBeLessThan(0.05);
          expect(m.steps, at).toBeGreaterThan(gait === 'walk' ? 1.4 : 2.3);
          expect(m.steps, at).toBeLessThan(gait === 'walk' ? 2.5 : 3.6);
        }
      }
    });
});

describe('starting and stopping', () => {
  it('fades the stride in over about a tenth of a second and out to the idle over about a fifth, from where it held', async () => {
    const p = await loadPack('men');
    const fig = new GameFigure(p, gameLook({ gender: 'male' }));
    const walkSpeed =
      avatarWalkSpeed(AVATAR_SIZE_SCALE.regular) / (SPRITE_UNIT * AVATAR_SIZE_SCALE.regular);
    const stride = () => (fig as unknown as { stride: number }).stride;
    for (let i = 0; i < 6; i++) fig.update(DT, walkSpeed, still);
    expect(stride()).toBeGreaterThan(0.85);
    for (let i = 0; i < 60; i++) fig.update(DT, walkSpeed, still);
    // Stopped: the stride holds, and the feet close up under the body as it fades (no more than half a step).
    const feet = ['FootL', 'FootR'].map((n) => fig.object.getObjectByName(n)!);
    fig.object.updateMatrixWorld(true);
    const at = feet.map((f) => f.getWorldPosition(new THREE.Vector3()));
    const planted = at[0]!.z < at[1]!.z ? 0 : 1;
    for (let i = 0; i < 6; i++) fig.update(DT, 0, still);
    fig.object.updateMatrixWorld(true);
    const moved = feet[planted]!.getWorldPosition(new THREE.Vector3()).distanceTo(at[planted]!);
    expect(moved).toBeLessThan(5);
    for (let i = 0; i < 12; i++) fig.update(DT, 0, still);
    expect(stride()).toBeLessThan(0.15);
    for (let i = 0; i < 30; i++) fig.update(DT, 0, still);
    expect(stride()).toBe(0);
  });
});
