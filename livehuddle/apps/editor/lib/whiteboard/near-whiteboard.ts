'use client';

// Which Whiteboard your character stands at (docs/specs/009-elements/whiteboard.md "The face"; blueprint
// "Behaviour and state"): the board whose front band holds your feet shows its Draw bubble, and Enter or Space opens
// it. The boards are picked out of the board once per change of the elements; each step of your feet then checks
// only those, and the store changes only when the answer does, so a step re-renders nothing.

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';
import { isWhiteboardShape, type Element } from '@livehuddle/document';

/** How far round a board's front your feet may be for its bubble: the Notice Board's walk-up reach. */
export const WHITEBOARD_REACH = 32;

type Box = { id: string; x: number; y: number; width: number; height: number };
type Point = { x: number; y: number };

/** The board whose front band holds `feet`: its box's lower half widened by the reach, down to the reach below it. */
export function whiteboardAt(feet: Point, boards: readonly Box[]): string | null {
  for (const b of boards) {
    const x0 = b.x - WHITEBOARD_REACH;
    const x1 = b.x + b.width + WHITEBOARD_REACH;
    const y0 = b.y + b.height * 0.5;
    const y1 = b.y + b.height + WHITEBOARD_REACH;
    if (feet.x >= x0 && feet.x <= x1 && feet.y >= y0 && feet.y <= y1) return b.id;
  }
  return null;
}

let near: string | null = null;
const listeners = createListeners();

function setNear(id: string | null): void {
  if (near === id) return;
  near = id;
  listeners.notify();
}

/** Whether your character stands at this board; changes only for the board it concerns. */
export function useNearWhiteboard(id: string): boolean {
  return useSyncExternalStore(
    listeners.subscribe,
    () => near === id,
    () => false,
  );
}

/** The canvas's side: tracks your feet against the tab's boards while walking. */
export function useWhiteboardsNear({
  active,
  feet,
  elements,
}: {
  active: boolean;
  feet: Point | null;
  elements: readonly Element[];
}): void {
  const boards = useMemo(
    () =>
      elements.filter(
        (el): el is Element & Box => el.type === 'shape' && isWhiteboardShape(el.shape),
      ),
    [elements],
  );
  const fx = feet?.x;
  const fy = feet?.y;
  useEffect(() => {
    if (!active || fx === undefined || fy === undefined || boards.length === 0) {
      setNear(null);
      return;
    }
    setNear(whiteboardAt({ x: fx, y: fy }, boards));
  }, [active, fx, fy, boards]);
  useEffect(() => () => setNear(null), []);
}
