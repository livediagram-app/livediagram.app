import { useEffect, useEffectEvent, useMemo, useRef, useState, type RefObject } from 'react';
import { wallLineEnd, type Element, type WallStart } from '@livehuddle/document';
import { pointerToCanvas } from '@/lib/canvas';
import { wallLineStartAt, wallReachAt } from '@/lib/wall-line-pick';
import type { CanvasProps } from '@/components/canvas/Canvas.types';

/** How far (screen px) a press must travel before its release ends the wall: a drag, not a click. */
export const WALL_DRAG_PX = 6;

type Pt = { x: number; y: number };

const NO_POINTS: Pt[] = [];

// The Wall tool's gesture (docs/specs/009-elements/room-builder.md "The Wall tool"), sibling to the Room Builder's
// useCanvasPolygonGesture: a press on an existing wall starts the Wall (a press anywhere else is claimed and does
// nothing), the pointer previews its run (square to that wall or on a 45-degree direction, Cmd / Ctrl free, snapped
// onto another wall at its end), and a second press, or the release of a drag from the start, ends it. Escape with a
// start placed clears it and stays armed; the editor's own Escape then disarms.
export function useCanvasWallLineGesture({
  pendingDraw,
  wrapperRef,
  viewportZoom,
  elements,
  onCommitWallLine,
}: Pick<CanvasProps, 'pendingDraw' | 'onCommitWallLine'> & {
  elements: readonly Element[];
  viewportZoom: number;
  wrapperRef: RefObject<HTMLDivElement | null>;
}) {
  const armed = pendingDraw?.type === 'wall-line';
  const [start, setStartState] = useState<WallStart | null>(null);
  const [cursor, setCursor] = useState<Pt | null>(null);
  // The start as placed, written with the state so a second press in the same frame reads it.
  const startRef = useRef<WallStart | null>(null);
  const setStart = (next: WallStart | null) => {
    startRef.current = next;
    setStartState(next);
  };
  const reset = () => {
    setStart(null);
    setCursor(null);
  };

  // Where the wall ends with the pointer at `client`.
  const endAt = (client: Pt, free: boolean): Pt | null => {
    const s = startRef.current;
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!s || !rect) return null;
    const raw = pointerToCanvas(client.x, client.y, rect, viewportZoom);
    return wallLineEnd(s, raw, elements, wallReachAt(s.at, viewportZoom), free);
  };

  // The commit: one Wall from the start to `end`. Too short a wall commits nothing (useShapeDrawing's
  // commitWallLine refuses it) and the tool stays armed for another start.
  const finish = (end: Pt) => {
    const s = startRef.current;
    reset();
    if (!s) return;
    onCommitWallLine?.(s.at, end);
  };

  // A primary press while armed: the start (only on a wall) or the end. Claims every press while armed, so a press
  // off every wall never falls through to another gesture.
  const beginWallLinePoint = (e: React.PointerEvent): boolean => {
    if (!armed) return false;
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect) return true;
    const client = { x: e.clientX, y: e.clientY };
    const free = e.metaKey || e.ctrlKey;
    if (startRef.current) {
      const end = endAt(client, free);
      if (end) finish(end);
      return true;
    }
    const raw = pointerToCanvas(client.x, client.y, rect, viewportZoom);
    const s = wallLineStartAt(elements, raw, client, viewportZoom);
    if (!s) return true;
    setStart(s);
    // A drag from the start ends the wall where it is released.
    const onUp = (up: PointerEvent) => {
      window.removeEventListener('pointerup', onUp, true);
      if (startRef.current !== s) return;
      if (Math.hypot(up.clientX - client.x, up.clientY - client.y) < WALL_DRAG_PX) return;
      const end = endAt({ x: up.clientX, y: up.clientY }, up.metaKey || up.ctrlKey);
      if (end) finish(end);
    };
    window.addEventListener('pointerup', onUp, true);
    return true;
  };

  // Clear the gesture whenever the intent disarms (commit, Escape via the editor's cancelDraw, or a tool switch).
  if (!armed && (start || cursor)) {
    setStartState(null);
    setCursor(null);
  }
  useEffect(() => {
    if (!armed) startRef.current = null;
  }, [armed]);

  // The rubber band follows the pointer, rAF-throttled, while a start is placed.
  const started = start !== null;
  const onMove = useEffectEvent((e: PointerEvent) =>
    endAt({ x: e.clientX, y: e.clientY }, e.metaKey || e.ctrlKey),
  );
  useEffect(() => {
    if (!armed || !started) return;
    let rafId: number | null = null;
    let latest: Pt | null = null;
    const listener = (e: PointerEvent) => {
      latest = onMove(e);
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        setCursor(latest);
      });
    };
    window.addEventListener('pointermove', listener);
    return () => {
      window.removeEventListener('pointermove', listener);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [armed, started]);

  // Escape with a start placed clears it, staying armed (capture-phase, so it wins over the editor's own Escape).
  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !startRef.current) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    reset();
  });
  useEffect(() => {
    if (!armed) return;
    const listener = (e: KeyboardEvent) => onKeyDown(e);
    window.addEventListener('keydown', listener, { capture: true });
    return () => window.removeEventListener('keydown', listener, { capture: true });
  }, [armed]);

  const wallLineVertices = useMemo(() => (start ? [start.at] : NO_POINTS), [start]);
  return {
    wallLineVertices,
    wallLineCursor: cursor,
    beginWallLinePoint,
  };
}
