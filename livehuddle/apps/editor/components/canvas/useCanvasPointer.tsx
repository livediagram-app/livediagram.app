'use client';

import { useCachedRect } from '@/hooks/ui/useCachedRect';
import { pointerToCanvas } from '@/lib/canvas';
import type { CanvasProps } from '@/components/canvas/Canvas.types';

type CanvasPointerInput = Pick<CanvasProps, 'onCanvasPointerMove'> & {
  wrapperRef: React.RefObject<HTMLDivElement | null>;
  viewportZoom: number;
};

// Where the pointer is over the canvas: the canvas-coords position broadcast to peers.
export function useCanvasPointer({
  onCanvasPointerMove,
  wrapperRef,
  viewportZoom,
}: CanvasPointerInput) {
  // Broadcast the local pointer position to peers (canvas-coords).
  // Throttling lives in page.tsx so the Canvas stays prop-driven.
  // The canvas's box, measured when it moves or resizes rather than on every pointer move: measuring there forced a
  // layout of the whole page each move (the owner, 2026-11-27, asked for top-notch performance; 3d-engine.md
  // "Performance").
  const readRect = useCachedRect(wrapperRef);
  const handlePointerMoveCanvas = (e: React.PointerEvent) => {
    const rect = readRect();
    if (!rect) return;
    const { x: sx, y: sy } = pointerToCanvas(e.clientX, e.clientY, rect, viewportZoom);
    onCanvasPointerMove(sx, sy, e.target);
  };
  const handlePointerLeaveCanvas = () => {
    onCanvasPointerMove(null, null);
  };
  return {
    handlePointerMoveCanvas,
    handlePointerLeaveCanvas,
  };
}
