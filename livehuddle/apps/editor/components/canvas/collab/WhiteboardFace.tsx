'use client';

// A Whiteboard's live face (docs/specs/009-elements/whiteboard.md "The face"; blueprint "Files"): its marks on the
// writing area, a faint Draw Here while blank, and, while walking, the whole board one press that opens the drawing
// view, with the Draw bubble (and Enter or Space) while you stand at it. The view loads with lazy() the first time
// it opens, so none of it is in a Space's first load.

import { lazy, Suspense, useRef, useState } from 'react';
import {
  BOARD_H,
  BOARD_W,
  isWhiteboardShape,
  WHITEBOARD_AREA,
  type ShapeElement,
} from '@livehuddle/document';
import { pieceControlProps } from '@/lib/piece-control';
import { pieceBubbleSide, pieceBubbleStyle, useSideInView } from '@/lib/piece-bubble-style';
import { useNearWhiteboard } from '@/lib/whiteboard/near-whiteboard';
import { PieceBubblePortal } from '../PieceBubbleLayer';
import { Overlay, ReaderHit, overlayGrid } from './SocialFaces';
import { usePieceOpenKeys } from './usePieceOpenKeys';
import { WhiteboardMarks } from './whiteboard/WhiteboardMarks';

const WhiteboardDialog = lazy(() => import('./whiteboard/WhiteboardDialog'));

/** Whether a kind has the Whiteboard's face. */
export const hasWhiteboardFace = isWhiteboardShape;

export function WhiteboardFace({
  element,
  walking = false,
}: {
  element: ShapeElement;
  walking?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const near = useNearWhiteboard(element.id);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const side = useSideInView('above', bubbleRef);
  usePieceOpenKeys(walking && near && !open, () => setOpen(true));
  if (!isWhiteboardShape(element.shape)) return null;
  const area = WHITEBOARD_AREA[element.shape];
  const grid = overlayGrid(element);
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const blank = !element.whiteboardMarks || element.whiteboardMarks.length === 0;
  return (
    <Overlay element={element}>
      <svg
        viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
        preserveAspectRatio="none"
        className="absolute overflow-hidden"
        style={{
          left: pct(area.x, grid.width),
          top: pct(area.y, grid.height),
          width: pct(area.w, grid.width),
          height: pct(area.h, grid.height),
        }}
        aria-hidden
        data-whiteboard-face=""
      >
        {blank ? (
          <text
            x={BOARD_W / 2}
            y={BOARD_H / 2 + 12}
            textAnchor="middle"
            fontSize={36}
            fontWeight={600}
            fill="#94a3b8"
            opacity={0.55}
          >
            Draw Here
          </text>
        ) : (
          <WhiteboardMarks marks={element.whiteboardMarks} />
        )}
      </svg>
      {walking ? <ReaderHit label="Open the Whiteboard" onOpen={() => setOpen(true)} /> : null}
      {walking && near && !open ? (
        <PieceBubblePortal box={element}>
          <span
            ref={bubbleRef}
            data-bubble-side={side}
            data-whiteboard-bubble=""
            {...pieceControlProps}
            onClick={(e) => {
              e.stopPropagation();
              setOpen(true);
            }}
            className={`lh-coin-bubble pointer-events-auto absolute cursor-pointer ${pieceBubbleSide(side)} whitespace-nowrap rounded-xl border-2 border-slate-800 bg-white px-2 py-1 text-[10px] font-bold text-slate-800 shadow-md transition-colors hover:bg-amber-50 dark:border-slate-200 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800`}
            style={pieceBubbleStyle(side)}
          >
            Draw
          </span>
        </PieceBubblePortal>
      ) : null}
      {open ? (
        <Suspense fallback={null}>
          <WhiteboardDialog element={element} onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </Overlay>
  );
}
