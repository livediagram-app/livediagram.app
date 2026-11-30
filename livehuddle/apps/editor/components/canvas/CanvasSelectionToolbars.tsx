import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useViewportOf } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import type { View } from '@liveworkspace/workbench/lib/viewport-store';
import {
  elementKindLabel,
  isBoxed,
  isPoster,
  isRetiredElement,
  posterPicture,
  pieceFacing,
} from '@livehuddle/document';
import { turnsAQuarter } from '@/lib/quarter-turn';
import { elementMenuAnchor } from '@liveworkspace/workbench/lib/context-menu-anchor';
import {
  useCanvasSelectionView,
  type CanvasSelectionInput,
} from '@/hooks/canvas/useCanvasSelectionView';
import { useSelectionOf } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import { selectionMoving, useCanvasGesture } from '@liveworkspace/workbench/lib/canvas-gesture';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import { FloatingToolbar } from '@/components/chrome/FloatingToolbar';
import { MultiSelectionToolbar } from '@/components/canvas/MultiSelectionToolbar';
import { FacingToolbarButton } from './FacingToolbarButton';
import { editorSettingsAbilities, hasElementSettings } from '@/components/palette/element-settings';
import { SelectionPopover } from '@/components/canvas/SelectionPopover';
import { elementSelector } from '@liveworkspace/workbench/lib/canvas-selectors';
import { useDuplicateOrigin } from '@/lib/duplicate-origin';
import {
  useSpace3DShowing,
  useSpace3DTurn,
  useSpace3DTilt,
} from '@/components/canvas/space-3d/useSpace3DView';
import { screenBoxOf, screenRectOf } from '@/lib/space-3d/space-3d-camera';
import {
  real3DCornersOf,
  real3DModelsVersion,
  subscribeReal3DModels,
} from '@/lib/real-3d/real-3d-pick';

type Rect = { x: number; y: number; width: number; height: number };
const NO_OFFSET = { x: 0, y: 0 };
const NO_SIZE = { width: 0, height: 0 };

// The floating selection toolbars (docs/specs/008-canvas/canvas-and-palette.md): the single-selection popover
// and the marquee multi-selection toolbar, each riding a sibling wrapper
// that mirrors the canvas transform so they counter-scale with zoom and
// float over the selection. Extracted from Canvas as one cohesive layer —
// What the toolbars read while nothing is selected: never drawn, so any fixed view will do.
const RESTING_VIEW: View = { zoom: 1, offset: { x: 0, y: 0 } };
const multiOf = (s: Selection) => s.multiSelectedIds;

// Canvas passes its props and what the selection is derived from; the toolbars read the selection
// from the store, so a selection change re-renders them and not the canvas.
export function CanvasSelectionToolbars({
  props,
  selectionInput,
  mainSize = NO_SIZE,
}: {
  props: CanvasProps;
  selectionInput: CanvasSelectionInput;
  /** The canvas's box, which the 3D view's camera projects into. */
  mainSize?: { width: number; height: number };
}) {
  const { selected, selectionBounds, showPopover, multiToolbarBounds, showMultiToolbar } =
    useCanvasSelectionView(selectionInput, props.activeTabId ?? '');
  const multiSelectedIds = useSelectionOf(multiOf);
  // The toolbars mirror the canvas transform, so they follow the view, but only while they show:
  // with nothing selected a zoom renders none of this (docs/specs/008-canvas/blueprints/viewport-store.md).
  const showing = selected !== null || showMultiToolbar;
  const { zoom: viewportZoom, offset: viewportOffset } = useViewportOf(
    useCallback((v: View) => (showing ? v : RESTING_VIEW), [showing]),
  );
  // Straight after a Duplicate, the toolbar over the copies keeps off what they were copied from
  // (canvas-and-palette.md "Selection popover", Work Tracker 849): null for every other selection.
  const selectedIds = useMemo(
    () => (showMultiToolbar ? [...multiSelectedIds] : selected ? [selected.id] : []),
    [showMultiToolbar, multiSelectedIds, selected],
  );
  const flatAvoid = useDuplicateOrigin(selectedIds, props.elements);
  // The 3D view (docs/specs/008-canvas/3d-view.md "Editing in 3D"): the toolbars ride the screen, over the piece as
  // the tilted, turned camera draws it (its model's top included), rather than a flat transform that would put them
  // over the piece's footprint as if the plan were flat, covering the piece and drifting off it as the view moves.
  const in3D = useSpace3DShowing();
  const turn = useSpace3DTurn();
  const tilt = useSpace3DTilt();
  // Re-placed when the scene rebuilds its models (a dropped piece lands in its new place a frame after the board).
  // The version is handed to real3DCornersOf, so the React Compiler's memo of the call sees the rebuild.
  const modelsVersion = useSyncExternalStore(
    subscribeReal3DModels,
    real3DModelsVersion,
    real3DModelsVersion,
  );
  const view = { zoom: viewportZoom, offset: viewportOffset };
  // A modelled piece is boxed by its model as drawn; anything else (a note, a picture) by its footprint on the floor.
  const onScreen = (r: Rect, ids: Iterable<string>) => {
    const corners = real3DCornersOf(ids, modelsVersion);
    return corners.length
      ? screenBoxOf(corners, mainSize, view, tilt, undefined, turn)
      : screenRectOf(r, 0, mainSize, view, tilt, undefined, turn);
  };
  const avoid = in3D && flatAvoid ? onScreen(flatAvoid, []) : flatAvoid;
  const anchorZoom = in3D ? 1 : viewportZoom;
  const anchorOffset = in3D ? NO_OFFSET : viewportOffset;
  const wrapperTransform = in3D
    ? undefined
    : `scale(${viewportZoom}) translate(${viewportOffset.x}px, ${viewportOffset.y}px)`;
  const popoverBounds =
    in3D && selectionBounds && selected
      ? onScreen(selectionBounds, [selected.id])
      : selectionBounds;
  const multiBounds =
    in3D && multiToolbarBounds
      ? onScreen(multiToolbarBounds, multiSelectedIds)
      : multiToolbarBounds;
  // While a selection is moved, resized or reshaped the toolbars stand down and stop measuring
  // (docs/specs/008-canvas/canvas-performance.md); they come back at the new place when it ends.
  const moving = selectionMoving(useCanvasGesture());
  const toolbarsStale = moving;
  const multiStale = moving;
  const {
    elements,
    readOnly,
    onDuplicateSelected,
    onDeleteSelected,
    onOpenElementContextMenu,
    onOpenMultiContextMenu,
  } = props;
  // An Editor's toolbar on a retired element's placeholder holds Delete alone (docs/specs/002-project-scope/
  // not-in-livehuddle.md "What it does", Work Tracker 639): it takes no text, copy or look step there, and its menu's
  // Size stays a right-click away. No element's toolbar turns or reorders it (not-in-livehuddle.md "Element looks,
  // layers, opacity and rotation").
  const editable = !readOnly && !!selected && !isRetiredElement(selected);
  // A piece that turns turns from the toolbar in one press, and one with settings of its own opens them in one
  // (canvas-and-palette.md "Selection popover"; the owner, 2026-11-29: "rotating is annoying atm").
  const turns = !!selected && editable && turnsAQuarter(selected);
  const { onTurnSelected, onOpenElementTools } = props;
  // Settings only where the dialog has something in it: never for Lock alone, which is on the toolbar already
  // (element-settings.ts; the owner, 2026-11-30: a Fish Tank's Settings opened an empty dialog).
  const posterPicker = !!props.imageContext?.posterPicker;
  const hasSettings = useMemo(
    () =>
      !!selected && hasElementSettings(editorSettingsAbilities(elements, posterPicker), selected),
    [selected, elements, posterPicker],
  );
  const multiTurns =
    !readOnly &&
    showMultiToolbar &&
    elements.some((el) => multiSelectedIds.has(el.id) && turnsAQuarter(el));
  return (
    <>
      {/* SelectionPopover rides on a sibling wrapper that mirrors
          the canvas transform but lives AFTER the floating panels in
          DOM order. z-[var(--z-overlay)] on every viewport: lifts the toolbar
          above panels (Palette, Explorer, Activity, Zoom /
          ZoomControls, the TabBar footer) so it
          stays visible whether the selected element sits near a
          panel-pinned corner on desktop OR overlaps the bottom
          dock on mobile. The previous mobile-only z-[var(--z-canvas)] was an
          older design choice that hid the toolbar behind chrome,
          which made multi-select edit ops awkward on a phone.
          Canvas elements stay in the original wrapper at z-auto
          and continue to be visually covered by panels where they
          overlap. */}
      {/* A Participant or a Viewer gets no selection toolbar: every button on it is an Editor's. Its Send to Plan went
          with the sticky notes (docs/specs/002-project-scope/not-in-livehuddle.md "The Write category"). */}
      {showPopover && popoverBounds && !readOnly ? (
        <div
          className="pointer-events-none absolute inset-0 z-[var(--z-overlay)] origin-center"
          style={{
            transform: wrapperTransform,
            opacity: toolbarsStale ? 0 : 1,
            // Transition visibility too so it stays interactive through the
            // fade-out then goes non-interactive (hidden) at the end.
            visibility: toolbarsStale ? 'hidden' : 'visible',
            transition:
              'opacity var(--transition-duration-micro) ease, visibility var(--transition-duration-micro) ease',
          }}
        >
          <SelectionPopover
            bounds={popoverBounds}
            canvasOffset={anchorOffset}
            zoom={anchorZoom}
            suspended={moving}
            avoid={avoid}
            title={selected ? `Selected ${elementKindLabel(selected)}` : 'Selected Element'}
            onDuplicate={editable ? onDuplicateSelected : undefined}
            onChoosePicture={
              editable && isPoster(selected) && props.imageContext?.posterPicker
                ? () => props.imageContext?.onOpenPicker?.(selected.id)
                : undefined
            }
            pictureLabel={posterPicture(selected) ? 'Change Picture' : 'Choose Picture'}
            onTurn={turns && onTurnSelected ? onTurnSelected : undefined}
            facingControl={
              turns && onTurnSelected && selected?.type === 'shape' ? (
                <FacingToolbarButton facing={pieceFacing(selected)} onTurn={onTurnSelected} />
              ) : undefined
            }
            // Every element's settings, in one dialog (canvas-and-palette.md "An element's settings open in a dialog"),
            // in place of the `…` menu it replaced.
            onOpenSettings={
              selected && editable && onOpenElementTools && hasSettings
                ? () => onOpenElementTools(selected.id)
                : undefined
            }
            settingsLabel={selected ? `${elementKindLabel(selected)} Settings` : undefined}
            onDelete={readOnly ? undefined : onDeleteSelected}
            onLock={editable ? props.onLockSelected : undefined}
            onOpenContextMenu={
              !editable || (selected && onOpenElementTools)
                ? undefined
                : onOpenElementContextMenu
                  ? (x, y) => {
                      // Open from the element's top-right corner (same as a
                      // right-click, via elementMenuAnchor), NOT under the
                      // toolbar's ⋯ button, so the menu doesn't cover the
                      // element. Fall back to the button coords if the
                      // element node can't be found.
                      const rect = document
                        .querySelector(elementSelector(selected.id))
                        ?.getBoundingClientRect();
                      const anchor = rect ? elementMenuAnchor(rect) : { x, y };
                      onOpenElementContextMenu(selected.id, anchor.x, anchor.y);
                    }
                  : undefined
            }
            // Close to every box (livehuddle has no quick-connect "+" in the gap,
            // docs/specs/002-project-scope/not-in-livehuddle.md#quick-connect) and in read-only. An arrow keeps the
            // wide gap: its move frame sits there, and a toolbar over it would take the press that drags the arrow.
            compact={readOnly || (!!selected && isBoxed(selected))}
          />
        </div>
      ) : null}

      {/* Marquee multi-selection toolbar — floats over the selection's union
          bounds (above, or below when there's no room) instead of pinning to
          the top of the screen, mirroring the single-selection popover. Rides
          the same canvas-transform sibling wrapper so it counter-scales with
          zoom. Anchored on `multiToolbarBounds` (which spans arrows too) rather
          than the boxed-only resize box, so an arrow-only / mixed marquee still
          gets the toolbar — and its "More" entry into the Flow / animate menu.
          Gated on a true marquee multi-selection (2+), never in view-only. */}
      {showMultiToolbar && multiBounds ? (
        <div
          className="pointer-events-none absolute inset-0 z-[var(--z-overlay)] origin-center"
          style={{
            transform: wrapperTransform,
            opacity: multiStale ? 0 : 1,
            visibility: multiStale ? 'hidden' : 'visible',
            transition:
              'opacity var(--transition-duration-micro) ease, visibility var(--transition-duration-micro) ease',
          }}
        >
          <FloatingToolbar
            bounds={multiBounds}
            canvasOffset={anchorOffset}
            zoom={anchorZoom}
            suspended={moving}
            avoid={avoid}
            title={`Selected Elements (${multiSelectedIds.size})`}
          >
            <MultiSelectionToolbar
              selectedElements={elements.filter((el) => multiSelectedIds.has(el.id))}
              onDuplicate={props.onDuplicateMultiSelected}
              onDelete={props.onDeleteMultiSelected}
              onFilter={readOnly ? undefined : props.onFilterMultiSelected}
              onExport={props.onExportMultiSelected}
              onLock={readOnly ? undefined : props.onLockSelected}
              onTurn={multiTurns ? onTurnSelected : undefined}
              onOpenContextMenu={readOnly ? undefined : onOpenMultiContextMenu}
            />
          </FloatingToolbar>
        </div>
      ) : null}
    </>
  );
}
