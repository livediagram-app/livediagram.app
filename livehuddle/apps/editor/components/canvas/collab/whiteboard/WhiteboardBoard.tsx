'use client';

// The drawing view's board (docs/specs/009-elements/whiteboard.md "The drawing view"; blueprint "Behaviour and
// state"): the marks large in the board's 640 x 400 units, the stroke you are drawing, other people's pens and
// strokes in progress, and the pointer's work. The stroke being drawn is written straight into one path's `d`, and a
// peer's ink into its own layer at most once a frame, so a pointer move never re-renders the marks.

import { isComposingKey } from '@liveworkspace/ui';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  BOARD_H,
  BOARD_W,
  HIGHLIGHTER_OPACITY,
  HIGHLIGHTER_WIDTH,
  LABEL_TEXT_MAX,
  PEN_WIDTHS,
  WHITEBOARD_INK_HEX,
  type PenSize,
  type WhiteboardInk,
  type WhiteboardMark,
} from '@livehuddle/document';
import { catmullRomToBezierPath } from '@liveworkspace/model-core/polyline';
import { WhiteboardMarks } from './WhiteboardMarks';
import type { PeerInk } from './usePeerInk';

export type BoardTool = 'pen' | 'highlighter' | 'eraser' | 'text';

type Point = { x: number; y: number };

const lineD = (pts: readonly Point[]) =>
  pts.length === 1
    ? `M ${pts[0]!.x} ${pts[0]!.y} l 0.01 0`
    : catmullRomToBezierPath(pts as Point[], false, (n) => Math.round(n * 10) / 10);

const widthOf = (tool: BoardTool, size: PenSize) =>
  tool === 'highlighter' ? HIGHLIGHTER_WIDTH : PEN_WIDTHS[size];

export function WhiteboardBoard({
  marks,
  tool,
  ink,
  size,
  drawing,
  peers,
  onStroke,
  onErase,
  onLabel,
  onPen,
}: {
  marks: readonly WhiteboardMark[] | undefined;
  tool: BoardTool;
  ink: WhiteboardInk;
  size: PenSize;
  /** Whether this viewer may draw now (not a Viewer, the board not full). */
  drawing: boolean;
  peers: readonly PeerInk[];
  onStroke: (tool: 'pen' | 'highlighter', points: Point[]) => void;
  onErase: (at: Point) => void;
  onLabel: (at: Point, text: string) => void;
  /** Where the pen is (null: left the board), whether it is down, and the stroke's new point. */
  onPen: (at: Point | null, down: boolean, point?: Point) => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const liveRef = useRef<SVGPathElement>(null);
  const stroke = useRef<{ id: number; points: Point[] } | null>(null);
  const [label, setLabel] = useState<Point | null>(null);

  const boardPoint = (e: { clientX: number; clientY: number }): Point => {
    const r = svgRef.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / Math.max(1, r.width)) * BOARD_W;
    const y = ((e.clientY - r.top) / Math.max(1, r.height)) * BOARD_H;
    return { x: Math.min(BOARD_W, Math.max(0, x)), y: Math.min(BOARD_H, Math.max(0, y)) };
  };

  const down = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!drawing || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const at = boardPoint(e);
    if (tool === 'text') {
      setLabel(at);
      return;
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (tool === 'eraser') {
      stroke.current = { id: e.pointerId, points: [] };
      onErase(at);
      onPen(at, true);
      return;
    }
    stroke.current = { id: e.pointerId, points: [at] };
    liveRef.current?.setAttribute('d', lineD([at]));
    onPen(at, true, at);
  };

  const move = (e: ReactPointerEvent<SVGSVGElement>) => {
    const at = boardPoint(e);
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) {
      if (drawing) onPen(at, false);
      return;
    }
    if (tool === 'eraser') {
      onErase(at);
      onPen(at, true);
      return;
    }
    // Coalesced samples, where the browser keeps them: a fast stroke keeps its curve.
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const samples = events.length > 0 ? events.map(boardPoint) : [at];
    for (const p of samples) s.points.push(p);
    liveRef.current?.setAttribute('d', lineD(s.points));
    onPen(at, true, at);
  };

  const up = (e: ReactPointerEvent<SVGSVGElement>) => {
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) return;
    stroke.current = null;
    liveRef.current?.setAttribute('d', '');
    if (tool === 'pen' || tool === 'highlighter') onStroke(tool, s.points);
    onPen(boardPoint(e), false);
  };

  // A tool changed mid-stroke (a key, a lost capture): the stroke is dropped, never half sent.
  useEffect(() => {
    stroke.current = null;
    liveRef.current?.setAttribute('d', '');
  }, [tool]);

  const count = marks?.length ?? 0;
  return (
    <div className="relative w-full">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
        role="img"
        aria-label={
          count === 0
            ? 'Whiteboard, blank'
            : `Whiteboard, ${count} ${count === 1 ? 'mark' : 'marks'}`
        }
        data-whiteboard-board=""
        className={`block aspect-[16/10] w-full touch-none select-none rounded-lg border border-slate-200 bg-[#fbfdff] shadow-inner dark:border-slate-600 ${
          drawing ? (tool === 'text' ? 'cursor-text' : 'cursor-crosshair') : 'cursor-default'
        }`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={() => {
          if (!stroke.current) onPen(null, false);
        }}
      >
        <WhiteboardMarks marks={marks} />
        <path
          ref={liveRef}
          d=""
          fill="none"
          stroke={WHITEBOARD_INK_HEX[ink]}
          strokeWidth={widthOf(tool, size)}
          strokeOpacity={tool === 'highlighter' ? HIGHLIGHTER_OPACITY : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
        <PeerLayer peers={peers} />
      </svg>
      {label ? (
        <LabelField
          at={label}
          ink={ink}
          onDone={(text) => {
            setLabel(null);
            if (text) onLabel(label, text);
          }}
        />
      ) : null}
    </div>
  );
}

function PeerLayer({ peers }: { peers: readonly PeerInk[] }) {
  return (
    <g pointerEvents="none" data-peer-ink="">
      {peers.map((p) => (
        <g key={p.id}>
          {p.points.length > 0 ? (
            <path
              d={lineD(p.points)}
              fill="none"
              stroke={WHITEBOARD_INK_HEX[p.ink]}
              strokeWidth={widthOf(p.tool, p.size)}
              strokeOpacity={p.tool === 'highlighter' ? HIGHLIGHTER_OPACITY : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          {p.x >= 0 ? (
            <g transform={`translate(${p.x} ${p.y})`}>
              <circle r={6} fill={p.color} stroke="#fff" strokeWidth={2} />
              <rect
                x={10}
                y={-22}
                rx={6}
                height={20}
                width={Math.max(30, p.name.length * 8 + 14)}
                fill={p.color}
              />
              <text x={17} y={-8} fontSize={13} fontWeight={600} fill="#fff">
                {p.name}
              </text>
            </g>
          ) : null}
        </g>
      ))}
    </g>
  );
}

function LabelField({
  at,
  ink,
  onDone,
}: {
  at: Point;
  ink: WhiteboardInk;
  onDone: (text: string) => void;
}) {
  const [text, setText] = useState('');
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  return (
    <input
      autoFocus
      value={text}
      maxLength={LABEL_TEXT_MAX}
      aria-label="Label"
      placeholder="Type a label"
      data-whiteboard-label=""
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (isComposingKey(e)) return;
        if (e.key === 'Enter') onDone(text.trim());
        if (e.key === 'Escape') onDone('');
      }}
      onBlur={() => onDone(text.trim())}
      className="absolute w-44 -translate-y-full rounded-md border border-brand-400 bg-white/95 px-1.5 py-0.5 text-sm font-semibold shadow-sm outline-none focus:ring-2 focus:ring-brand-500"
      style={{ left: pct(at.x, BOARD_W), top: pct(at.y, BOARD_H), color: WHITEBOARD_INK_HEX[ink] }}
    />
  );
}
