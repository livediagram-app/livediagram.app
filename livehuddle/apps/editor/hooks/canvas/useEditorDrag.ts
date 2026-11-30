// Drag state machine for the canvas, lifted out of editor-page.tsx so
// the editor route stays focused on top-level orchestration and the
// drag math can be reasoned about (and tested) on its own. Pure
// behavioural extraction: every dispatcher and the global pointer-
// move / pointer-up effect are unchanged from their previous inline
// shape; only the surrounding closure has changed.
//
// Why a hook (not a lib helper): the drag state IS React state
// (setDrag triggers re-render so the wrapper element renders with the
// right cursor + the resize handles see the live drag), and the
// pointer-move effect attaches global listeners that have to be torn
// down via the effect-cleanup convention. Both are React-shaped, so
// they belong in a hook rather than a pure module.
//
// Why a deps ref: the pointer-move effect's listeners need to read
// `activeTab.elements`, `tick`, `zoomRef`, etc. on every move event,
// but we don't want to re-attach those listeners every render. A ref
// gives the effect a stable hook (one attach per drag start) plus a
// fresh view of the parent state on every fire.

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  acceptsInlineIcon,
  isBoxed,
  doorsFollowRooms,
  snapMovedDoors,
  snapMovedWallPieces,
  type Element,
} from '@livehuddle/document';
import { aimWallPiece } from '@/lib/real-3d/wall-aim';
import { freeHungSpots, settleReleased } from '@/lib/space-3d/room-clamp';
import { trackDuplicated } from '@/lib/element-telemetry';
import { isTechIconId } from '@liveworkspace/workbench/lib/tech-icons';
import { iconDropSide, pointerDelta, type DragState } from '@/lib/canvas';
import { elementHostsAtPoint } from '@liveworkspace/workbench/lib/dom-hit-test';
import type { EditorDragDeps, EditorDragApi } from './useEditorDrag.types';
import { applyShiftDuplicateSwap, type ShiftDupSwap } from './shift-duplicate-swap';
import {
  resizedElement,
  resolveBoxedMove,
  resolveBoxedResize,
  translateBoxedSelection,
} from './boxed-drag-resolve';
import { measureDrawnText } from '@liveworkspace/workbench/components/label-editor/plain-text-hug-measure';
import { useSnapGuideState } from './useSnapGuideState';
import { useBoxedDragHandlers } from './useBoxedDragHandlers';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { beginCanvasGesture } from '@liveworkspace/workbench/lib/canvas-gesture';
import { applyOverlay, clearLocalPreview, localPreview, setLocalPreview } from '@/lib/drag-preview';
import { dragWaitsToEngage, gestureOfDrag } from './drag-gesture';

// Screen-pixel distance the pointer must travel before a body drag
// actually starts moving the element. Below this a press (even one that
// wobbles a few pixels) just selects / opens the element for editing —
// it never nudges it. Distance-based, not time-based: a fast flick still
// covers far more than this, so real drags engage immediately. Resize /
// rotate grabs are deliberate handle pulls and aren't gated.
const DRAG_ENGAGE_PX = 4;

// Everything the move handler reads off a pointer event. Structural rather
// than `PointerEvent` so a coalesced move can outlive its event: a real PointerEvent keeps
// its fields on the prototype and so can't be copied with a spread.
type MovePointer = {
  clientX: number;
  clientY: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
};

export function useEditorDrag(deps: EditorDragDeps): EditorDragApi {
  const [drag, setDrag] = useState<DragState | null>(null);
  // Alignment guides for the active gesture. Set from the move-effect on
  // every boxed move / single-element resize, cleared on pointer-up. The
  // render layer (CanvasChrome) draws them as faint lines.
  // Cosmetic snap-guide overlay state (alignment + distribution guides),
  // coalesced through rAF. See useSnapGuideState.
  const { snapGuideStore, scheduleGuides, scheduleSnapTargets } = useSnapGuideState();
  // Whether the current body drag has crossed DRAG_ENGAGE_PX. Reset at the
  // start of each gesture (in the move effect below); flipped true once the
  // pointer travels far enough that the press is unambiguously a drag.
  const dragEngagedRef = useRef(false);
  // A begin* handler ARMS a checkpoint here instead of taking it at
  // pointer-down. It's flushed lazily on the first real `tick` (the first
  // actual mutation) in the move effect below, so a plain click that
  // selects an element, or a press that never mutates, leaves the undo
  // history untouched. Taking the checkpoint at
  // pointer-down pushed a no-op snapshot (and cleared the redo stack) on
  // every click, evicting real states from the bounded HISTORY_LIMIT.
  const checkpointPendingRef = useRef(false);
  // Shift-duplicate ghosting (docs/specs/008-canvas/shift-drag-duplicate.md). Holding Shift during a boxed move
  // swaps identities: the ORIGINAL elements park back at their start
  // position (keeping their ids), and a fresh CLONE set takes over the
  // cursor, rendered as a translucent ghost. `dupSwapRef` holds what's needed to swing back if Shift
  // is released (a ref, so mid-drag toggles don't churn the
  // pointer-listener effect); `shiftDupGhostIds` is the render-facing set
  // of CLONE ids to draw translucent.
  const dupSwapRef = useRef<ShiftDupSwap | null>(null);
  const [shiftDupGhostIds, setShiftDupGhostIds] = useState<ReadonlySet<string> | null>(null);
  // Stash deps on every render so the move-effect always reads
  // fresh values without re-subscribing global pointer listeners.
  const depsRef = useLatest(deps);
  // The gesture's preview (docs/specs/008-canvas/drag-preview.md): every write a drag makes lands
  // here, not in the document, and the document changes once, on release. `base` is the board as
  // the gesture found it (the overlay is what the gesture changed relative to it, so a
  // collaborator's change to another element is never undone), `virtual` the gesture's own result,
  // which the drag logic reads in place of the written document.
  const previewRef = useRef<{ tabId: string; base: Element[]; virtual: Element[] } | null>(null);
  const virtualTab = useEffectEvent(() => {
    const tab = depsRef.current.activeTab;
    const p = previewRef.current;
    return p && p.tabId === tab.id ? { ...tab, elements: p.virtual } : tab;
  });
  const previewTick = useEffectEvent((mapper: (els: Element[]) => Element[]) => {
    const tab = depsRef.current.activeTab;
    let p = previewRef.current;
    if (!p) {
      p = { tabId: tab.id, base: tab.elements, virtual: tab.elements };
      previewRef.current = p;
      debugLog('[drag-preview] begin', { tab: tab.id });
    }
    const next = { ...p, virtual: mapper(p.virtual) };
    previewRef.current = next;
    setLocalPreview(next.tabId, next.virtual, next.base);
  });
  // The preview becomes the document in one change: one checkpoint (for an edit of existing
  // elements; a creation drag never arms one), one write.
  const commitPreview = useEffectEvent(() => {
    const p = previewRef.current;
    previewRef.current = null;
    const overlay = localPreview();
    const count = overlay ? overlay.changed.size + overlay.removed.size + overlay.added.length : 0;
    clearLocalPreview(count > 0 ? 'landed' : 'cancelled');
    if (!p || !overlay || count === 0) return;
    if (checkpointPendingRef.current) {
      depsRef.current.markCheckpoint();
      checkpointPendingRef.current = false;
    }
    depsRef.current.tick((els) => applyOverlay(els, overlay));
    debugLog('[drag-preview] commit', { count });
  });
  const cancelPreview = useEffectEvent(() => {
    if (!previewRef.current) return;
    previewRef.current = null;
    clearLocalPreview('cancelled');
    debugLog('[drag-preview] cancel');
  });
  // The canvas going away mid-gesture writes nothing.
  useEffect(() => () => cancelPreview(), []);

  const { beginDrag } = useBoxedDragHandlers({
    depsRef,
    setDrag,
    checkpointPendingRef,
  });

  // Global pointer-move / pointer-up listeners. Attached once per
  // drag-start, torn down when the drag ends. Every fire reads
  // through depsRef so an external state change (zoom, selection,
  // active-tab swap) is reflected without re-attaching.
  useEffect(() => {
    // A gesture that ended by a route that neither committed nor cancelled keeps its result, as when
    // every tick was a write.
    if (!drag) {
      commitPreview();
      return;
    }
    // Each new gesture starts un-engaged: a body move must cross
    // DRAG_ENGAGE_PX before it nudges anything (see the move branch).
    dragEngagedRef.current = false;
    // The canvas gesture this drag is (docs/specs/008-canvas/canvas-performance.md): opened once it
    // engages, closed with the drag.
    let endGesture: (() => void) | null = null;
    const engageGesture = () => {
      endGesture ??= beginCanvasGesture(gestureOfDrag(drag));
    };
    if (!dragWaitsToEngage(drag)) engageGesture();
    // Cancel the drag (mirroring onUp's full cleanup: snap dots gone,
    // armed checkpoint + log flag disarmed so they can't leak into the
    // next gesture — once drag is null this effect tears down and onUp
    // never runs for this gesture).
    const cancelDrag = () => {
      cancelPreview();
      setDrag(null);
      scheduleGuides([]);
      scheduleSnapTargets([]);
      checkpointPendingRef.current = false;
      // A live shift-duplicate is torn down with the gesture: the clone set
      // goes (a no-op after the Escape path's cancelToCheckpoint already
      // restored, but pinch / second-touch cancels never restore) and the
      // selection swings back to the originals.
      const swap = dupSwapRef.current;
      if (swap) {
        dupSwapRef.current = null;
        setShiftDupGhostIds(null);
        depsRef.current.setSelectedId(swap.origSelectedId);
        depsRef.current.setMultiSelectedIds(swap.origMultiIds);
      }
    };
    // A pointer the system took back (a touch interrupted, a native drag starting from content in an
    // element) ends with `pointercancel` and no `pointerup`: the gesture is cancelled, as Escape cancels
    // it, rather than left live to follow a pointer with no button held and commit on a later release.
    const onPointerCancel = () => cancelDrag();
    // Cancel the drag immediately when a second touch finger lands — that
    // signals a pinch gesture, not a solo drag.
    const onSecondTouch = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && !e.isPrimary) {
        cancelDrag();
      }
    };
    const onMove = (e: MovePointer) => {
      if (depsRef.current.isPinchingRef?.current) {
        cancelDrag();
        return;
      }
      const activeTab = virtualTab();
      const { zoomRef } = depsRef.current;
      // Every branch below writes through this: into the gesture's preview, never the document.
      const tick = previewTick;
      // Screen-pixel delta into canvas-coord delta (invert the
      // current zoom).
      const { dx, dy } = pointerDelta(
        drag.startClientX,
        drag.startClientY,
        e.clientX,
        e.clientY,
        zoomRef.current,
      );
      // Hold Cmd / Ctrl while dragging to place freely: skip alignment +
      // distribution snapping and its guide lines for this gesture (docs/specs/008-canvas/snap-override.md).
      const noSnap = e.metaKey || e.ctrlKey;

      if (drag.mode === 'move') {
        // Drag-engage threshold: until the pointer has travelled past
        // DRAG_ENGAGE_PX (screen space), treat the press as a click:
        // select / open-to-edit without moving anything. Once engaged it
        // tracks the full delta from the start, so there's no jump.
        if (!dragEngagedRef.current) {
          const travelled = Math.hypot(
            e.clientX - drag.startClientX,
            e.clientY - drag.startClientY,
          );
          if (travelled < DRAG_ENGAGE_PX) return;
          dragEngagedRef.current = true;
          engageGesture();
        }
        // Alignment / distribution snapping + the guide lines live in
        // resolveBoxedMove; this handler applies the resolved
        // translation.
        const move = resolveBoxedMove({
          elements: activeTab.elements,
          startBounds: drag.startBounds,
          primaryId: drag.primaryId,
          dx,
          dy,
          noSnap,
          guidesOn: depsRef.current.alignmentGuidesRef.current ?? true,
        });
        scheduleGuides(move.guides, move.distGuides);
        tick((els) => {
          // Translate every dragged boxed element.
          const moved = translateBoxedSelection(els, drag.startBounds, move.tx, move.ty);
          // A moved door lands on the nearest wall (docs/specs/009-elements/room-builder.md "Door"), unless
          // Cmd / Ctrl places it freely. A wall piece goes back against the nearest wall (wall-pieces.md "Only on a
          // wall"), always.
          // In 3D it goes on the face of the wall it is aimed at (wall-pieces.md "Aimed at a wall in 3D").
          // Held on the face it was on last frame, so it slides along that wall (wall-pieces.md "Held on its wall").
          // What a moved room carries keeps its place on its walls (office.md "A Room carries what is in it").
          const carried = drag.carriedIds;
          const snapped = carried
            ? { has: (id: string) => drag.startBounds.has(id) && !carried.has(id) }
            : drag.startBounds;
          // Off any other piece on that wall as it goes, where it will land, never hidden inside one (wall-pieces.md
          // "Never over another").
          const walled = freeHungSpots(
            snapMovedWallPieces(moved, snapped, aimWallPiece, els),
            snapped,
          );
          return noSnap ? walled : snapMovedDoors(walled, snapped);
        });
        // Shift-duplicate identity swap (docs/specs/008-canvas/shift-drag-duplicate.md): holding Shift turns
        // this move into a copy by parking the originals and handing the
        // cursor to a fresh clone set, and releasing it swings back. All
        // of that lives in shift-duplicate-swap.ts; a true return means
        // it took the tick over and the plain translate above no longer
        // applies.
        const d = depsRef.current;
        if (
          applyShiftDuplicateSwap({
            drag,
            shiftKey: e.shiftKey,
            isReadOnly: d.isReadOnly,
            dx,
            dy,
            elements: activeTab.elements,
            swap: dupSwapRef.current,
            setSwap: (next) => {
              dupSwapRef.current = next;
            },
            setGhostIds: setShiftDupGhostIds,
            setDrag,
            ...d.readSelection(),
            setSelectedId: d.setSelectedId,
            setMultiSelectedIds: d.setMultiSelectedIds,
            tick,
          })
        ) {
          return;
        }
      } else {
        // Single + multi resize (union scaling, rotated projection,
        // resize snapping) all live in resolveBoxedResize; this handler
        // writes the resolved per-element bounds. `guides: null` means
        // the frame doesn't own the guide state (multi-resize never
        // scheduled it).
        const resize = resolveBoxedResize({
          elements: activeTab.elements,
          startBounds: drag.startBounds,
          primaryId: drag.primaryId,
          mode: drag.mode,
          dx,
          dy,
          shiftHeld: e.shiftKey,
          dragAspectLocked: drag.aspectLocked,
          guidesOn: depsRef.current.alignmentGuidesRef.current ?? true,
          noSnap,
        });
        if (!resize) return;
        if (resize.guides !== null) scheduleGuides(resize.guides);
        // A lone text box that fits or wraps hugs its text through the resize, in either
        // editor mode (docs/specs/007-editor/editor-modes.md "A text box's sizing").
        const textHug =
          drag.startBounds.size === 1
            ? {
                mode: drag.mode,
                constrain: drag.aspectLocked || e.shiftKey,
                measure: measureDrawnText(activeTab.font, activeTab.finish),
              }
            : null;
        // A resized room's Doors keep their place along its walls (docs/specs/009-elements/room-builder.md "It
        // rides its room"), in the same tick, so one undo takes back both.
        tick((els) =>
          doorsFollowRooms(
            els,
            els.map((el) => {
              if (!isBoxed(el)) return el;
              const next = resize.boundsById.get(el.id);
              return next ? resizedElement(el, next, textHug) : el;
            }),
          ),
        );
      }
    };
    const onUp = (e: PointerEvent) => {
      // Land on the final pointer position even if it arrived in the same
      // frame as a pending rAF (which the cleanup below cancels). Without
      // this a fast release drops up to one frame of movement, so the element
      // finishes a few pixels behind the cursor.
      flushMove();
      // Shift-duplicate finalisation (docs/specs/008-canvas/shift-drag-duplicate.md). The identity swap already
      // happened during the move (originals parked, a clone set on the
      // cursor); this either keeps the clones at the drop
      // point (a real shift-drop — they stay selected) or dissolves them
      // and finishes as a plain move of the originals (no displacement, or
      // Shift released exactly at the up with no intervening move event).
      // All inside the gesture's single undo step.
      // The gesture's result, as the release logic below reads it, then written in one change before
      // anything else writes (docs/specs/008-canvas/drag-preview.md).
      // Furniture let go inside a room settles clear of its walls, and a wall piece let go over another slides to the
      // nearest free spot on its wall (docs/specs/009-elements/office.md "Furniture stays inside its room",
      // wall-pieces.md "Never over another"): once, as part of the gesture's one change, never mid-drag. Cmd / Ctrl
      // places freely; what a moved room carries keeps its place.
      if (drag.mode === 'move' && previewRef.current && !(e.metaKey || e.ctrlKey)) {
        const carried = drag.carriedIds;
        const ids = new Set([...drag.startBounds.keys()].filter((id) => !carried?.has(id)));
        previewTick((els) => settleReleased(els, ids));
      }
      const released = virtualTab();
      commitPreview();
      const d = { ...depsRef.current, activeTab: released };
      if (drag.mode === 'move' && dupSwapRef.current) {
        const swap = dupSwapRef.current;
        dupSwapRef.current = null;
        setShiftDupGhostIds(null);
        const start = drag.startBounds.get(drag.primaryId);
        const current = d.activeTab.elements.find((el) => el.id === drag.primaryId);
        const movedAway =
          !!start &&
          !!current &&
          isBoxed(current) &&
          (current.x !== start.x || current.y !== start.y);
        if (movedAway && e.shiftKey) {
          // Resolve the clones off the live tab so the per-element Added
          // events report what actually landed, not what was cloned at
          // press time (docs/specs/017-telemetry/telemetry.md).
          trackDuplicated(
            d.activeTab.elements.filter((el) => swap.cloneIds.has(el.id)),
            'ShiftDrag',
          );
        } else {
          // Dissolve: remove the clones and land the ORIGINALS at the
          // release point, so a shift-up at the last moment still reads
          // as the plain move the user sees.
          const { dx: dropDx, dy: dropDy } = pointerDelta(
            drag.startClientX,
            drag.startClientY,
            e.clientX,
            e.clientY,
            d.zoomRef.current,
          );
          d.tick((els) => {
            const withoutClones = els.filter((el) => !swap.cloneIds.has(el.id));
            return translateBoxedSelection(
              withoutClones,
              swap.orig.startBounds,
              movedAway ? dropDx : 0,
              movedAway ? dropDy : 0,
            );
          });
          d.setSelectedId(swap.origSelectedId);
          d.setMultiSelectedIds(swap.origMultiIds);
        }
      }
      // Fold a dragged standalone icon shape into the shape it was
      // released over. Only on a real move (not a click), only when the
      // dragged element is a line-art 'icon' shape, and only when the
      // element directly beneath the cursor (skipping the dragged icon
      // itself) is a non-icon shape. Technology icons (docs/specs/010-palette/technology-icons.md) reuse the
      // 'icon' shape but are ALWAYS standalone — a coloured brand tile
      // folded beside a shape's text isn't meaningful and the inline-icon
      // renderer only knows line-art prims — so they're excluded here.
      if (drag.mode === 'move' && d.onIconElementDroppedOnShape) {
        const moved = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY) > 4;
        const dragged = d.activeTab.elements.find((el) => el.id === drag.primaryId);
        if (moved && dragged && dragged.type === 'shape' && dragged.shape === 'icon') {
          for (const { id, host } of elementHostsAtPoint(e.clientX, e.clientY)) {
            if (id === drag.primaryId) continue;
            // First real element beneath the icon. Fold in only if it's a
            // shape that hosts inline icons (regular shapes — not an icon or
            // a frame); otherwise leave the icon as a plain move, so an icon
            // dropped on a frame lands inside it as a standalone element.
            const target = d.activeTab.elements.find((el) => el.id === id);
            // The fold writes through the gesture (tick). A drag that moved nothing (the snap put
            // the icon back where it started) committed no preview and so marked no checkpoint:
            // mark it as the fold lands, so the fold is its own undo step rather than joining the
            // last one.
            const fold = (position: 'left' | 'right' | 'above' | 'below') => {
              if (checkpointPendingRef.current) {
                d.markCheckpoint();
                checkpointPendingRef.current = false;
              }
              d.onIconElementDroppedOnShape?.(drag.primaryId, id, position);
            };
            // Onto another icon: the dragged icon replaces it, keeping its box, place and style
            // (docs/specs/008-canvas/canvas-and-palette.md "Swapping an icon"); any icon, a tech mark too.
            if (target?.type === 'shape' && target.shape === 'icon') {
              fold('left');
            } else if (target && acceptsInlineIcon(target) && !isTechIconId(dragged.iconId)) {
              const rect = host.getBoundingClientRect();
              const position = iconDropSide(e.clientX, e.clientY, rect);
              fold(position);
            }
            break;
          }
        }
      }
      setDrag(null);
      scheduleGuides([]);
      scheduleSnapTargets([]);
      // Disarm any checkpoint the gesture never used (a click that
      // selected without moving), so it can't attach to a later one.
      checkpointPendingRef.current = false;
    };
    // Escape aborts the gesture (docs/specs/008-canvas/canvas-and-palette.md). Capture phase + swallow so
    // the editor-wide Escape handlers (deselect / zen exit) don't ALSO
    // fire on the same press — one Escape does exactly one thing.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !drag) return;
      e.preventDefault();
      e.stopPropagation();
      // Nothing was written while the gesture lasted, so cancelling drops its preview and the
      // elements are where the grab started, with no undo step left behind.
      cancelDrag();
    };
    // Coalesce element-drag commits to one per animation frame, the same way
    // the pan gesture already does (useCanvasPanAndMarquee).
    //
    // pointermove fires faster than React can paint: a trackpad or a 120Hz
    // pointer delivers well above 60 events a second, and every one of them
    // was paying a commit. Over a realistic drag (180 events across ~90
    // frames) this cuts DOM writes by ~18%.
    //
    // Deliberately NOT claimed: that this fixes any particular reported
    // slowness. It was written while chasing one and the measurements that
    // seemed to show a 20ms-per-move cost turned out to be measuring the test
    // harness, not the app. What it does do is stop committing work that the
    // next event in the same frame immediately throws away, which is the same
    // reasoning the pan path already applied.
    //
    // Dropping the intermediate events is lossless. Every branch of `onMove`
    // computes from the gesture's ANCHOR (`drag.startClientX` and friends)
    // and the event's absolute position, never by accumulating deltas, so the
    // frame that lands is identical whether or not the ones before it ran.
    // `onUp` flushes anything still pending first, so a gesture always ends
    // on the true final position rather than the last painted frame.
    // `moveScheduled` rather than a null check on the handle: it is set
    // BEFORE requestAnimationFrame is called and cleared inside the flush, so
    // it is correct even when the callback runs synchronously (which is how
    // the tests drive a frame). Guarding on the handle alone left it assigned
    // AFTER a synchronous flush had already cleared it, so it never returned
    // to null and every later move was dropped.
    let moveScheduled = false;
    let moveRaf: number | null = null;
    let pendingMove: MovePointer | null = null;
    const flushMove = () => {
      moveScheduled = false;
      moveRaf = null;
      const move = pendingMove;
      pendingMove = null;
      if (move) onMove(move);
    };
    const onPointerMove = (e: PointerEvent) => {
      // A SNAPSHOT for the same reason `onMove` takes one: a DOM event's
      // fields live on the prototype, and this one has to outlive the
      // handler by up to a frame.
      pendingMove = {
        clientX: e.clientX,
        clientY: e.clientY,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        shiftKey: e.shiftKey,
      };
      if (moveScheduled) return;
      moveScheduled = true;
      moveRaf = requestAnimationFrame(flushMove);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('pointerdown', onSecondTouch);
    window.addEventListener('keydown', onKey, true);
    return () => {
      endGesture?.();
      if (moveRaf !== null) cancelAnimationFrame(moveRaf);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('pointerdown', onSecondTouch);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [depsRef, drag, scheduleGuides, scheduleSnapTargets]);

  return {
    drag,
    shiftDupGhostIds,
    snapGuideStore,
    beginDrag,
  };
}
