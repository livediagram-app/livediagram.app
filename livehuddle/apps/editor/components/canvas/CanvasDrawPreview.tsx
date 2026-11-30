import { useCanvasViewKey } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import type { RefObject } from 'react';
import { dropsAtOwnSize, ROOM_WALL } from '@livehuddle/document';
import type { PendingDraw } from '@/lib/draw-mode';
import { drawnDragBox } from '@/lib/draw-commit';
import { useCanvasClientOrigin } from '@liveworkspace/workbench/hooks/canvas/useCanvasClientOrigin';
import { real3DScreenAt } from '@/lib/real-3d/real-3d-pick';

type CanvasDrawPreviewProps = {
  drawDrag: { startX: number; startY: number; currentX: number; currentY: number } | null;
  polygonVertices: { x: number; y: number }[];
  polygonCursor: { x: number; y: number } | null;
  pendingDraw: PendingDraw | null;
  wrapperRef: RefObject<HTMLDivElement | null>;
  // The canvas size. With the view, read from the viewport store here, it is what the wrapper's
  // origin follows (useCanvasViewKey), so the chrome around this takes no view.
  mainSize: { width: number; height: number };
};

// Live previews shown while a draw gesture is in flight: the Room Builder's
// walls and the draw-to-size box (a dashed rect). Pure SVG/markup; split out of CanvasChrome.
export function CanvasDrawPreview({
  drawDrag,
  polygonVertices,
  polygonCursor,
  pendingDraw,
  wrapperRef,
  mainSize,
}: CanvasDrawPreviewProps) {
  const { viewportZoom, viewKey } = useCanvasViewKey(mainSize);
  // The Room Builder (docs/specs/009-elements/room-builder.md) previews its walls, at wall thickness, and the Wall tool
  // (room-builder.md "The Wall tool") its one wall: its start and the rubber band to its end.
  const roomWalls = pendingDraw?.type === 'room-walls' || pendingDraw?.type === 'wall-line';
  const showsPolygon = roomWalls && polygonVertices.length > 0;
  // A placed piece has no box to draw: it previews itself (PlacementPreview, docs/specs/010-palette/palette-drag-ghost.md
  // "Placed pieces preview themselves").
  const showsBox =
    !!drawDrag &&
    !!pendingDraw &&
    !(pendingDraw.type === 'shape' && dropsAtOwnSize(pendingDraw.kind));
  // Where canvas (0, 0) sits on screen, measured only while a preview shows.
  const origin = useCanvasClientOrigin(wrapperRef, showsPolygon || showsBox, viewKey);
  // The drawings in progress (the Room Builder's walls, the draw-to-size box).
  const drafts = (
    <>
      {/* The Room Builder's preview (docs/specs/009-elements/room-builder.md): the placed walls, a rubber-band
            segment to the live cursor, a dot per corner, and a snap ring on
            the START corner once the cursor is within closing range. */}
      {showsPolygon
        ? (() => {
            const rect = origin;
            if (!rect) return null;
            // In Real 3D the corners lie on the scene's floor, where they were pressed (QA 2026-11-29: the draft was
            // drawn on the flat plan, far from the corners placed).
            const toClient = (p: { x: number; y: number }) =>
              real3DScreenAt(p.x, p.y) ?? {
                x: rect.left + p.x * viewportZoom,
                y: rect.top + p.y * viewportZoom,
              };
            // A wall's thickness on screen: one canvas px at the first corner, as the scene draws it there.
            const at = toClient(polygonVertices[0]!);
            const step = toClient({ x: polygonVertices[0]!.x + 1, y: polygonVertices[0]!.y });
            const wallPx = ROOM_WALL * (Math.hypot(step.x - at.x, step.y - at.y) || viewportZoom);
            const pts = polygonVertices.map(toClient);
            const cursor = polygonCursor ? toClient(polygonCursor) : null;
            const first = polygonVertices[0]!;
            // The gesture snaps the band to the start corner when a press there closes the room
            // (useCanvasPolygonGesture's onStartCorner).
            const nearStart =
              !!polygonCursor &&
              polygonVertices.length >= 3 &&
              polygonCursor.x === first.x &&
              polygonCursor.y === first.y;
            const d =
              pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') +
              (cursor
                ? ` L ${nearStart ? pts[0]!.x : cursor.x} ${nearStart ? pts[0]!.y : cursor.y}`
                : '');
            return (
              <svg
                aria-hidden
                className="pointer-events-none fixed inset-0 z-[var(--z-chrome)] h-screen w-screen"
              >
                {/* The walls as they will stand, and the closing wall back to the first corner, dashed. */}
                <path
                  d={d}
                  fill="none"
                  stroke="var(--color-brand-500)"
                  strokeOpacity={0.3}
                  strokeWidth={wallPx}
                  strokeLinejoin="miter"
                />
                {pts.length >= 2 && !nearStart && pendingDraw?.type === 'room-walls' ? (
                  <path
                    d={`M ${cursor?.x ?? pts[pts.length - 1]!.x} ${cursor?.y ?? pts[pts.length - 1]!.y} L ${pts[0]!.x} ${pts[0]!.y}`}
                    fill="none"
                    stroke="var(--color-brand-500)"
                    strokeOpacity={0.6}
                    strokeWidth={1}
                    strokeDasharray="4 4"
                  />
                ) : null}
                <path
                  d={d}
                  fill="none"
                  stroke="var(--color-brand-500)"
                  strokeWidth={1.5}
                  strokeLinejoin="round"
                />
                {pts.map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r={3} fill="var(--color-brand-500)" />
                ))}
                {nearStart ? (
                  <circle
                    cx={pts[0]!.x}
                    cy={pts[0]!.y}
                    r={8}
                    fill="none"
                    stroke="var(--color-brand-500)"
                    strokeWidth={2}
                  />
                ) : null}
              </svg>
            );
          })()
        : null}

      {showsBox && drawDrag && pendingDraw
        ? (() => {
            const rect = origin;
            if (!rect) return null;
            // The box the commit will actually mint, not the raw drag: an
            // embed is fitted to 16:9 inside it (docs/specs/009-elements/youtube-video.md), so the outline
            // has to be the fitted one or the user sizes against a rectangle
            // they never get. Shared with buildDrawnBoxed so they can't drift.
            const box = drawnDragBox(
              pendingDraw,
              drawDrag.startX,
              drawDrag.startY,
              drawDrag.currentX,
              drawDrag.currentY,
            );
            // In Real 3D the box lies on the scene's floor: its four corners as the camera sees them.
            const corners = [
              real3DScreenAt(box.x, box.y),
              real3DScreenAt(box.x + box.width, box.y),
              real3DScreenAt(box.x + box.width, box.y + box.height),
              real3DScreenAt(box.x, box.y + box.height),
            ];
            if (corners.every(Boolean))
              return (
                <svg
                  aria-hidden
                  className="pointer-events-none fixed inset-0 z-[var(--z-chrome)] h-screen w-screen"
                >
                  <polygon
                    points={corners.map((c) => `${c!.x},${c!.y}`).join(' ')}
                    fill="var(--color-brand-500)"
                    fillOpacity={0.1}
                    stroke="var(--color-brand-500)"
                    strokeDasharray="4 4"
                  />
                </svg>
              );
            const widthPx = Math.max(box.width * viewportZoom, 1);
            const heightPx = Math.max(box.height * viewportZoom, 1);
            // Every box draws to size as a dashed rect: a shape's own art arrives when it lands. The diagram shapes'
            // outlines previewed here left with the element engine's part 5
            // (docs/specs/002-project-scope/not-in-livehuddle.md "The element engine").
            return (
              <div
                aria-hidden
                className="pointer-events-none fixed z-[var(--z-chrome)]"
                style={{
                  left: rect.left + box.x * viewportZoom,
                  top: rect.top + box.y * viewportZoom,
                  width: widthPx,
                  height: heightPx,
                }}
              >
                <div
                  className="h-full w-full border border-dashed border-brand-500 bg-brand-500/10"
                  style={{ borderRadius: '4px' }}
                />
              </div>
            );
          })()
        : null}
    </>
  );
  return (
    <>
      {/* Draw-to-size preview. drawDrag holds canvas coords; convert
          to client coords via the wrapper rect + viewportZoom so the
          overlay aligns with the canvas content under it: a dashed
          brand box with a translucent brand fill. */}
      {drafts}
    </>
  );
}
