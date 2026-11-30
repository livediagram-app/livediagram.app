// The first load's build stages for Real3DLayer (lib/real-3d/scene-ready.ts, 3d-engine.md "First load"): the code is in
// once the layer mounts, and the board once the walls, roofs, pieces and grass are built from the tab's loaded content.
// Called after the hooks that build them, so its effects run after theirs in the same commit (effects run in order).

import { useEffect } from 'react';
import { sceneReady } from '@/lib/real-3d/scene-ready';

/** `board` is what the builds above ran on (any value that changes with it): a board built once loaded counts. */
export function useSceneReadyStages(boardLoaded: boolean, board: unknown): void {
  useEffect(() => sceneReady.stage('code'), []);
  useEffect(() => {
    if (boardLoaded) sceneReady.stage('board');
  }, [boardLoaded, board]);
}
