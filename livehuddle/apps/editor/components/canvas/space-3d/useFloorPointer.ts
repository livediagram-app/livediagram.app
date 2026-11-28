'use client';

// Editing in the 3D view (docs/specs/008-canvas/3d-view.md "Editing in 3D"): while the canvas is mounted, sets the
// pointer-to-floor unprojection every editing gesture reads (lib/space-3d/floor-pointer.ts), through the tilt, the
// camera's turn, the zoom and the pan as they are at the moment of each pointer event.

import { useEffect, type Ref } from 'react';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useCachedRect } from '@/hooks/ui/useCachedRect';
import { setFloorPointer } from '@/lib/space-3d/floor-pointer';
import { floorPointAt } from '@/lib/space-3d/space-3d-camera';
import { space3DTiltNow } from '@/lib/space-3d/space-3d-preference';
import { space3DTurn } from '@/lib/space-3d/space-3d-turn';

export function useFloorPointer(
  mainRef: Ref<HTMLElement>,
  zoom: number,
  readOffset: () => { x: number; y: number },
): void {
  const zoomNow = useLatest(zoom);
  const offsetNow = useLatest(readOffset);
  // The canvas's box, cached: measuring it per event forced a layout every pointer move.
  const mainRect = useCachedRect(mainRef);
  useEffect(() => {
    setFloorPointer((clientX, clientY) => {
      const tilt = space3DTiltNow();
      const rect = tilt === 0 ? null : mainRect();
      if (!rect) return null;
      return floorPointAt(
        { x: clientX, y: clientY },
        rect,
        { zoom: zoomNow.current, offset: offsetNow.current() },
        tilt,
        undefined,
        space3DTurn.get(),
      );
    });
    return () => setFloorPointer(null);
  }, [mainRect, zoomNow, offsetNow]);
}
