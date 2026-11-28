// A pack's stride, measured once when it loads (docs/specs/008-canvas/3d-engine.md "Characters"): its walk or run is
// played over one cycle on a throwaway clone and its feet sampled, so each clip plays at the rate that keeps them
// planted (lib/real-3d/stride.ts), whatever ground the artist's clip happens to cover.

import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BODY } from '@/lib/real-3d/character';
import { groundSpeedOf, type ClipStride, type FootSample } from '@/lib/real-3d/stride';

const SAMPLES = 64;
const FEET = ['Foot.L', 'Foot.R'].map((n) => THREE.PropertyBinding.sanitizeNodeName(n));

/**
 * The clip's ground speed in sprite px a second at its own rate (`scale` sprite px to the pack's unit) and its cycle,
 * or null when it has no feet to read. The pack's scene is left as it was. glTF stands up +y and faces +z.
 */
export function clipStride(
  scene: THREE.Object3D,
  clip: THREE.AnimationClip | undefined,
  scale: number,
): ClipStride | null {
  if (!clip || clip.duration <= 0) return null;
  const model = cloneSkinned(scene);
  const feet = FEET.map((n) => model.getObjectByName(n)).filter((b): b is THREE.Object3D => !!b);
  if (feet.length === 0) return null;
  const mixer = new THREE.AnimationMixer(model);
  const action = mixer.clipAction(clip);
  action.play();
  const rows: FootSample[][] = feet.map(() => []);
  const v = new THREE.Vector3();
  for (let i = 0; i <= SAMPLES; i++) {
    action.time = (i / SAMPLES) * clip.duration;
    mixer.update(0);
    feet.forEach((f, k) => {
      // Only each foot's own chain is brought up to date, not the whole clone.
      f.updateWorldMatrix(true, false);
      v.setFromMatrixPosition(f.matrixWorld);
      rows[k]!.push({ up: v.y, fwd: v.z });
    });
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(model);
  // The pack is scaled so its height is the sprite's.
  const tall = BODY.height / Math.max(1e-6, scale);
  const ground = groundSpeedOf(rows, clip.duration / SAMPLES, tall) * scale;
  return ground > 0 ? { ground, cycle: clip.duration } : null;
}
