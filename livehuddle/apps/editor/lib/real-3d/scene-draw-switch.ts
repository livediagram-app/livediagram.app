// The end-to-end suite's switch for Real 3D's drawing (docs/specs/008-canvas/3d-engine.md "The test suite's switch";
// docs/specs/003-system-architecture/e2e-smoke.md): set to `off`, the scene is built, picked and paced as always but
// sends no frame to the GPU. Only the suite sets it.

import { SCENE_DRAW_KEY } from '@/lib/workbench-keys';

/** Whether the scene's drawing is switched off in this browser (never, unless the suite put the switch there). */
export function sceneDrawOff(
  storage: Pick<Storage, 'getItem'> | null = safeLocalStorage(),
): boolean {
  try {
    return storage?.getItem(SCENE_DRAW_KEY) === 'off';
  } catch {
    return false;
  }
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
