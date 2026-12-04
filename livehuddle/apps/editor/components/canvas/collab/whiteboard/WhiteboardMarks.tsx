'use client';

// A Whiteboard's marks as SVG in the board's own 640 x 400 units (docs/specs/009-elements/whiteboard.md "The face",
// "The drawing view"): the face on the canvas and the drawing view draw the same marks the same way, highlighters
// under the pens and labels, as the export and the 3D texture do (whiteboardMarksSvg, paint-board.ts). Memoised on
// the marks array, which changes only when a mark lands, goes or the board is cleared.

import { memo } from 'react';
import {
  HIGHLIGHTER_OPACITY,
  LABEL_SIZE,
  strokePathD,
  strokeWidth,
  WHITEBOARD_INK_HEX,
  type WhiteboardMark,
} from '@livehuddle/document';

function Mark({ m }: { m: WhiteboardMark }) {
  const ink = WHITEBOARD_INK_HEX[m.ink];
  if (m.tool === 'text')
    return (
      <text
        x={m.x}
        y={m.y}
        fontSize={LABEL_SIZE}
        fontWeight={600}
        fill={ink}
        data-board-mark={m.id}
      >
        {m.text}
      </text>
    );
  return (
    <path
      d={strokePathD(m)}
      fill="none"
      stroke={ink}
      strokeWidth={strokeWidth(m)}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeOpacity={m.tool === 'highlighter' ? HIGHLIGHTER_OPACITY : undefined}
      data-board-mark={m.id}
    />
  );
}

export const WhiteboardMarks = memo(function WhiteboardMarks({
  marks,
}: {
  marks: readonly WhiteboardMark[] | undefined;
}) {
  if (!marks || marks.length === 0) return null;
  return (
    <g>
      {marks.map((m) => (m.tool === 'highlighter' ? <Mark key={m.id} m={m} /> : null))}
      {marks.map((m) => (m.tool === 'highlighter' ? null : <Mark key={m.id} m={m} />))}
    </g>
  );
});
