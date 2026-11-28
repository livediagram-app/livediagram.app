'use client';

// The 3D view's drawn area (docs/specs/008-canvas/3d-view.md "Performance"; blueprint: 3d-view.md): the canvas
// rectangle round the view whose floor is laid and whose near pieces stand, chosen again only when the view has moved
// far. Shared by the page's floor layer (Space3DWalls) and the GPU ground (SpaceFloorGround), so both cover the same
// floor.

import { useEffect, useMemo, useState } from 'react';
import { useViewportStore } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import {
  areaMovedFar,
  turnedArea,
  viewArea,
  type SpaceArea,
} from '@/lib/space-3d/space-3d-cutaway';
import { arrivalIntroPlaying } from '@/lib/space-3d/arrival-intro';
import { useSpace3DQuarter } from './useSpace3DView';

export function useSpaceArea(size: { width: number; height: number }): SpaceArea {
  const viewport = useViewportStore();
  // The camera's quarter turns (3d-view.md "Turning the camera"): turned, the area reaches every way.
  const turned = useSpace3DQuarter() !== 0;
  const [ahead, setArea] = useState<SpaceArea>(() => viewArea(viewport.get(), size));
  // An arrival's zoom in (3d-view.md "Arriving") holds the area it started with, the whole Space, and the area is
  // chosen again as it ends: otherwise every frame of the zoom would re-render the floor and re-mark the pieces.
  useEffect(() => {
    const check = () => {
      if (arrivalIntroPlaying.get()) return;
      const next = viewArea(viewport.get(), size);
      setArea((prev) => (areaMovedFar(prev, next) ? next : prev));
    };
    check();
    const offView = viewport.subscribe(check);
    const offIntro = arrivalIntroPlaying.subscribe(check);
    return () => {
      offView();
      offIntro();
    };
  }, [viewport, size]);
  // Turned, the same middle reaches as far ahead every way.
  return useMemo(() => (turned ? turnedArea(ahead) : ahead), [ahead, turned]);
}
