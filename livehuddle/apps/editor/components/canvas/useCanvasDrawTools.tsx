'use client';

import type { CanvasProps } from '@/components/canvas/Canvas.types';
import { useCanvasDrawGesture } from '@/components/canvas/useCanvasDrawGesture';
import { useCanvasPolygonGesture } from '@/components/canvas/useCanvasPolygonGesture';
import { useCanvasWallLineGesture } from '@/components/canvas/useCanvasWallLineGesture';

type CanvasDrawToolsInput = {
  props: CanvasProps;
  wrapperRef: React.RefObject<HTMLDivElement | null>;
  viewportZoom: number;
} & Pick<CanvasProps, 'pendingDraw' | 'elements' | 'isPinchingRef' | 'onCommitDraw'>;

// The canvas's drawing gestures, composed in their order of precedence: the Wall tool's start on a wall and the Room
// Builder's click-to-place corners (docs/specs/009-elements/room-builder.md), then the draw-to-size of an armed
// tile. (The Path and Fill tools and the Polygon left with the element engine's part 4,
// docs/specs/002-project-scope/not-in-livehuddle.md "The element engine".)
export function useCanvasDrawTools({
  props,
  pendingDraw,
  elements,
  viewportZoom,
  wrapperRef,
  isPinchingRef,
  onCommitDraw,
}: CanvasDrawToolsInput) {
  const { drawDrag, drawHover, beginPendingDrawGesture } = useCanvasDrawGesture({
    pendingDraw,
    elements,
    wrapperRef,
    viewportZoom,
    isPinchingRef,
    onCommitDraw,
  });

  // The Room Builder's click-to-place gesture, composed IN FRONT of the drag-based draw gesture:
  // while room-walls is armed it claims every draw-intercept press as a corner placement.
  const { polygonVertices, polygonCursor, beginPolygonPoint, handlePolygonDoubleClick } =
    useCanvasPolygonGesture({
      pendingDraw,
      wrapperRef,
      viewportZoom,
      onCommitRoomWalls: props.onCommitRoomWalls,
    });
  // The Wall tool's start-on-a-wall gesture (room-builder.md "The Wall tool"), in front too: while wall-line is armed
  // it claims every press as the wall's start or end.
  const { wallLineVertices, wallLineCursor, beginWallLinePoint } = useCanvasWallLineGesture({
    pendingDraw,
    elements,
    wrapperRef,
    viewportZoom,
    onCommitWallLine: props.onCommitWallLine,
  });
  const wallLineArmed = pendingDraw?.type === 'wall-line';
  const beginPendingDrawOrPolygon = (e: React.PointerEvent): boolean =>
    beginWallLinePoint(e) || beginPolygonPoint(e) || beginPendingDrawGesture(e);
  // The preview draws whichever click-to-place tool is armed (CanvasDrawPreview): its start and rubber band.
  return {
    drawDrag,
    drawHover,
    polygonVertices: wallLineArmed ? wallLineVertices : polygonVertices,
    polygonCursor: wallLineArmed ? wallLineCursor : polygonCursor,
    // A double-click while a Wall is drawn adds no text.
    handlePolygonDoubleClick: () => handlePolygonDoubleClick() || wallLineArmed,
    beginPendingDrawOrPolygon,
  };
}
