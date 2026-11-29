'use client';

// A live wall screen's page in Real 3D (docs/specs/008-canvas/3d-engine.md "A live wall screen shows its page"): what a
// Plan Board's or a Screen's face shows, portalled into the layer under the scene's canvas (lib/real-3d/wall-screens),
// at its layout width. The scene's frame loop sizes it to its face's proportions, lays it on the face and shows it
// (useWallScreens), so this writes no transform and re-renders only when what it shows changes. It takes no pointer:
// a press on the face reaches the scene, which opens it. Without a 3D scene it renders nothing and the face draws flat.
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  useWallScreenHost,
  WALL_SLOT_ATTR,
  WALL_SLOT_SHOW_ATTR,
  WALL_SLOT_WIDTH_ATTR,
} from '@/lib/real-3d/wall-screens';

/** Whether this face lays its page on the 3D scene's wall (a scene draws, and the face knows its element). */
export function useWallScreenSlotted(elementId: string | undefined): boolean {
  return useWallScreenHost() !== null && !!elementId;
}

export function WallScreenSlot({
  elementId,
  width,
  show,
  background,
  children,
}: {
  elementId: string | undefined;
  /** The layout width the page is drawn at (the frame's own), before it is laid on its face. */
  width: number;
  /** It shows something to see (a ready frame, a title card, a lock): only then does the scene open its window. */
  show: boolean;
  background: string;
  children: ReactNode;
}) {
  const host = useWallScreenHost();
  if (!host || !elementId) return null;
  const attrs = {
    [WALL_SLOT_ATTR]: elementId,
    [WALL_SLOT_WIDTH_ATTR]: width,
    [WALL_SLOT_SHOW_ATTR]: show ? '' : undefined,
  };
  // Hidden and unplaced until the frame loop lays it on its face; its type sized to its own width (cqw).
  const style: CSSProperties = { width, background, containerType: 'size' };
  return createPortal(
    <div
      {...attrs}
      className="invisible absolute left-0 top-0 origin-top-left overflow-hidden"
      style={style}
    >
      {children}
    </div>,
    host,
  );
}
