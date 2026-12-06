import { usePublishElementKindTools } from '@/components/canvas/element-kind-tools';
import {
  canSendElements,
  sendElements,
} from '@liveworkspace/workbench/components/send-to-plan/send-menu-item';
import { useCallback } from 'react';
import {
  canSendKnowledgeHere,
  sendToKnowledge,
} from '@liveworkspace/workbench/components/send-to-knowledge/send-to-knowledge-entry';
import { captureSelected } from '@/lib/knowledge-send';
import { useCommentBadges } from '@liveworkspace/workbench/components/canvas/CommentBadgesContext';
import { useViewportOf } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import type { View } from '@liveworkspace/workbench/lib/viewport-store';
import {
  elementHasText,
  elementKindLabel,
  elementSupportsText,
  isBoxed,
  isCompoundPath,
  canAppendWebRow,
  cardinalityLabel,
  isConceptShape,
  isFlowchartStep,
  isMindNode,
  joinsEntities,
  type Element,
} from '@livediagram/document';
import { elementMenuAnchor } from '@liveworkspace/workbench/lib/context-menu-anchor';
import {
  useCanvasSelectionView,
  type CanvasSelectionInput,
} from '@/hooks/canvas/useCanvasSelectionView';
import { useSelectionOf } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import { selectionMoving, useCanvasGesture } from '@liveworkspace/workbench/lib/canvas-gesture';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import { FloatingToolbar } from '@liveworkspace/workbench/components/chrome/FloatingToolbar';
import { MultiSelectionToolbar, multiToolbarActs } from '@/components/canvas/MultiSelectionToolbar';
import { libraryDraftOf } from '@/lib/library-draft';
import { WEB_ROW_ACTION } from '@/lib/web-row-actions';
import { flowchartStepToolbarFor } from '@/components/flowchart/flowchart-step-toolbar';
import { SelectionPopover } from '@/components/canvas/SelectionPopover';
import { useInsertionSlot } from '@/lib/insertion-preview';
import { elementSelector } from '@liveworkspace/workbench/lib/canvas-selectors';
import { useElementTourOffer } from '@/lib/element-tour-offer';
import { ElementTourOffer } from '@/components/tour/ElementTourOffer';
import { useFaceControls } from '@/components/canvas/collab/face-controls';

// The floating selection toolbars (docs/specs/008-canvas/canvas-and-palette.md): the single-selection popover
// and the marquee multi-selection toolbar, each riding a sibling wrapper
// that mirrors the canvas transform so they counter-scale with zoom and
// float over the selection. Extracted from Canvas as one cohesive layer —
// What the toolbars read while nothing is selected: never drawn, so any fixed view will do.
const RESTING_VIEW: View = { zoom: 1, offset: { x: 0, y: 0 } };
const multiOf = (s: Selection) => s.multiSelectedIds;
const NO_ELEMENTS: CanvasProps['elements'] = [];

// Canvas passes its props and what the selection is derived from; the toolbars read the selection
// from the store, so a selection change re-renders them and not the canvas.
export function CanvasSelectionToolbars({
  props,
  selectionInput,
  quickRingOpen,
}: {
  props: CanvasProps;
  selectionInput: CanvasSelectionInput;
  // A quick-connect ring owns the space around the element while open; the
  // popover fades out (kept mounted) so it animates away and back.
  quickRingOpen: boolean;
}) {
  const {
    selected,
    selectionBounds,
    selectedLocked,
    showPopover,
    showPlus,
    multiToolbarBounds,
    showMultiToolbar,
  } = useCanvasSelectionView(selectionInput, props.activeTabId ?? '');
  const multiSelectedIds = useSelectionOf(multiOf);
  // The element tour's Play button (docs/specs/007-editor/element-tours.md): ElementTourHost decides it; drawn beside the toolbar.
  const tourOffer = useElementTourOffer(selected?.id ?? null);
  // The toolbars mirror the canvas transform, so they follow the view, but only while they show:
  // with nothing selected a zoom renders none of this (docs/specs/008-canvas/blueprints/viewport-store.md).
  const showing = selected !== null || showMultiToolbar;
  const { zoom: viewportZoom, offset: viewportOffset } = useViewportOf(
    useCallback((v: View) => (showing ? v : RESTING_VIEW), [showing]),
  );
  // Insert-between preview (docs/specs/021-event-storming/event-storming.md): the toolbars anchor to element BOUNDS,
  // and the preview slides elements by a render-time transform their bounds
  // know nothing about — so while a slot is open they would float over empty
  // canvas. They fade out the same way they do for a quick-connect ring, and
  // come back the moment the drag ends.
  const insertionOpen = useInsertionSlot() !== null;
  const commentsShown = useCommentBadges();
  // While a selection is moved, resized or reshaped the toolbars stand down and stop measuring
  // (docs/specs/008-canvas/canvas-performance.md); they come back at the new place when it ends.
  const moving = selectionMoving(useCanvasGesture());
  const toolbarsStale = quickRingOpen || insertionOpen || moving;
  const multiStale = insertionOpen || moving;
  const {
    elements,
    readOnly,
    canvasTool,
    onDuplicateSelected,
    onToggleLockSelected,
    onDeleteSelected,
    onOpenComments,
    onOpenElementContextMenu,
    onOpenMultiContextMenu,
  } = props;
  // The multi-selection's members, read once and only while its toolbar may show.
  const multiElements = showMultiToolbar
    ? elements.filter((el) => multiSelectedIds.has(el.id))
    : NO_ELEMENTS;
  // A read-only session's (Participant, Viewer) multi-selection toolbar holds only the sends, as its single popover
  // does, so it shows only when one of them applies (make-plan-cards.md "Who sees what").
  const multiShown = showMultiToolbar && multiToolbarActs(readOnly, multiElements);
  // An element kind's own verbs go to the top of its element menu, not this toolbar (element-kind-tools.tsx).
  // Mind map (docs/specs/009-elements/mind-node.md): Add Child / Add Sibling, not on a locked node (growing re-lays the
  // map); a Participant grows maps too. Flowchart (docs/specs/009-elements/flowchart.md): Add Step / Add Branch, Step
  // Type and Lane. A relationship joining two entities: its cardinality presets.
  const kindEditor =
    readOnly || selectedLocked || !selected
      ? null
      : props.canEditMindOutline?.(selected.id) && props.onEditMindOutline
        ? { kind: 'outline' as const, open: () => props.onEditMindOutline!(selected.id) }
        : (props.kindEditor?.(selected) ?? null);
  // A collaboration element's own main controls, as its face offers them now.
  const faceControls = useFaceControls(readOnly || selectedLocked ? null : selected?.id);
  usePublishElementKindTools(selected?.id ?? null, {
    ...(faceControls.length ? { controls: faceControls } : {}),
    ...((!readOnly || !!props.participantPalette) &&
    !selectedLocked &&
    selected &&
    isMindNode(selected)
      ? {
          onAddMindChild: () => props.onGrowMindNode(selected.id, 'child'),
          onAddMindSibling: () => props.onGrowMindNode(selected.id, 'sibling'),
        }
      : {}),
    ...((!readOnly || !!props.participantPalette) &&
    !selectedLocked &&
    selected &&
    isFlowchartStep(selected)
      ? {
          flowchartStep: flowchartStepToolbarFor(
            props.elements,
            selected,
            props.onGrowMindNode,
            props.flowchartActions,
          ),
        }
      : {}),
    // A concept graphic's add (owner 2026-11-19): its Quick Style toolbar offers it as a mind node's offers Add Child.
    ...(!readOnly &&
    !selectedLocked &&
    props.onAppendWebRow &&
    selected?.type === 'shape' &&
    isConceptShape(selected.shape) &&
    canAppendWebRow(selected) &&
    WEB_ROW_ACTION[selected.shape]
      ? {
          addRow: {
            ...WEB_ROW_ACTION[selected.shape]!,
            onAdd: () => props.onAppendWebRow?.(selected.id),
          },
        }
      : {}),
    // The element's own edit dialog, where it has one and this person may open it.
    ...(kindEditor ? { editor: kindEditor } : {}),
    // A table grows from here too: a row at its foot, a column at its right (the ring's adds, as buttons).
    ...(!readOnly && !selectedLocked && selected?.type === 'table'
      ? { table: { onAddRow: props.onAddTableRow, onAddColumn: props.onAddTableColumn } }
      : {}),
    // Save to Library (liveworkspace/docs/specs/006-media/libraries.md): at the bar's right, apart from the rest.
    saveToLibrary: readOnly || !selected ? undefined : () => libraryDraftOf([selected]),
    cardinality:
      !readOnly &&
      !selectedLocked &&
      props.entityActions &&
      selected?.type === 'arrow' &&
      joinsEntities(selected, elements)
        ? {
            current: cardinalityLabel(selected),
            onPick: props.entityActions.setCardinalitySelected,
          }
        : undefined,
  });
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
      {/* Hide the selection toolbar while a quick-connect ring is open — its
          options own the space around the element, and a toolbar on top just
          competes for clicks. Kept mounted and faded out (not unmounted) so
          it animates away as the ring opens and back in when it closes. */}
      {showPopover && selectionBounds && canvasTool !== 'spotlight' ? (
        <div
          className="pointer-events-none absolute inset-0 z-[var(--z-overlay)] origin-center"
          style={{
            transform: `scale(${viewportZoom}) translate(${viewportOffset.x}px, ${viewportOffset.y}px)`,
            opacity: toolbarsStale ? 0 : 1,
            // Transition visibility too so it stays interactive through the
            // fade-out then goes non-interactive (hidden) at the end.
            visibility: toolbarsStale ? 'hidden' : 'visible',
            transition:
              'opacity var(--transition-duration-micro) ease, visibility var(--transition-duration-micro) ease',
          }}
        >
          <SelectionPopover
            bounds={selectionBounds}
            canvasOffset={viewportOffset}
            zoom={viewportZoom}
            suspended={moving}
            title={selected ? `Selected ${elementKindLabel(selected)}` : 'Selected Element'}
            // In a read-only session we mount the popover with just
            // `onOpenComments` (below): a Participant reads and posts
            // comments, a Viewer only reads them. No other edit affordance
            // applies: every other handler becomes undefined and the
            // matching button drops out.
            locked={readOnly ? undefined : selectedLocked}
            // Edit text: on every text-CAPABLE element, even before it has
            // a label — an empty shape's "Add Text" button teaches that
            // text can be added. Enters inline edit mode (same path as
            // double-click); kinds with no label carry no button.
            onEditText={
              !readOnly && selected && elementSupportsText(selected)
                ? () => props.onBeginEdit(selected.id)
                : undefined
            }
            hasText={selected ? elementHasText(selected) : false}
            // A path's points (docs/specs/023-draw-mode/path-tool.md "Editing"): its edit mode, the
            // Path tool put down first when it is still in hand.
            onEditPoints={
              // A combined shape edits as a whole (docs/specs/007-editor/editor-modes.md "Pages moved to livedocuments").
              !readOnly && !selectedLocked && selected?.type === 'path' && !isCompoundPath(selected)
                ? () => {
                    if (props.pendingDraw) props.onCancelDraw();
                    props.onBeginEdit(selected.id);
                  }
                : undefined
            }
            onDuplicate={readOnly ? undefined : selected ? onDuplicateSelected : undefined}
            // Intra-layer z-order (docs/specs/006-document/layers.md): stack within the element's own
            // band. The element menu's Bring to Front moves LAYERS; these
            // are the missing nudge for two things on the same one.
            onBringToFront={readOnly || !selected ? undefined : props.onBringSelectedToFront}
            onSendToBack={readOnly || !selected ? undefined : props.onSendSelectedToBack}
            onToggleLock={readOnly ? undefined : onToggleLockSelected}
            onDelete={readOnly ? undefined : onDeleteSelected}
            // The comment button is a read-only session's only (Participant and Viewer). Editors
            // reach comments via the right-click / ellipsis context menu (gated !isReadOnly), so the
            // toolbar button was a duplicate for them; a read-only session has no context menu, so
            // the toolbar is its way into a thread.
            // Not where the reader has no comments to open (an embed's viewer, a Community visitor).
            // A Viewer writes no comment (docs/specs/013-workspace/share-roles.md): it reads the thread an
            // element has, behind Show Comments, and gets no button on one with none.
            onOpenComments={
              readOnly && selected && commentsShown && (props.takePart || hasComments(selected))
                ? () => onOpenComments(selected.id)
                : undefined
            }
            // Send to Plan (liveworkspace/docs/specs/004-index/send-to-plan.md): a read-only session's way in; an Editor's is the element menu.
            onSendToPlan={
              readOnly && selected && canSendElements([selected])
                ? () => sendElements([selected])
                : undefined
            }
            // Send to Knowledge Base (docs/specs/013-workspace/send-to-knowledge.md): as Send to Plan, a read-only
            // session's way in; an Editor's is the element menu's Resources.
            onSendToKnowledge={
              readOnly && selected && canSendKnowledgeHere()
                ? () => sendToKnowledge(captureSelected([selected.id]))
                : undefined
            }
            commentsReadOnly={!props.takePart}
            onOpenContextMenu={
              readOnly
                ? undefined
                : selected && onOpenElementContextMenu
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
            // Close to the element whenever no "+" sits in the gap: read-only, and boxed kinds that show none (an
            // annotation, an event-storming board). An arrow keeps the wide gap: its move
            // frame sits there, and a toolbar over it would take the press that drags the arrow.
            compact={readOnly || (!showPlus && !!selected && isBoxed(selected))}
            aside={tourOffer ? <ElementTourOffer offer={tourOffer} /> : undefined}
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
          Gated on a true marquee multi-selection (2+); read-only, only its sends. */}
      {multiShown && multiToolbarBounds && canvasTool !== 'spotlight' ? (
        <div
          className="pointer-events-none absolute inset-0 z-[var(--z-overlay)] origin-center"
          style={{
            transform: `scale(${viewportZoom}) translate(${viewportOffset.x}px, ${viewportOffset.y}px)`,
            opacity: multiStale ? 0 : 1,
            visibility: multiStale ? 'hidden' : 'visible',
            transition:
              'opacity var(--transition-duration-micro) ease, visibility var(--transition-duration-micro) ease',
          }}
        >
          <FloatingToolbar
            bounds={multiToolbarBounds}
            canvasOffset={viewportOffset}
            zoom={viewportZoom}
            suspended={moving}
            title={`Selected Elements (${multiSelectedIds.size})`}
          >
            <MultiSelectionToolbar
              readOnly={readOnly}
              allLocked={multiElements.every((el) => el.locked === true)}
              selectedElements={multiElements}
              onDuplicate={props.onDuplicateMultiSelected}
              onSaveToLibrary={readOnly ? undefined : () => libraryDraftOf(multiElements)}
              onDelete={props.onDeleteMultiSelected}
              onToggleLock={props.onToggleLockMultiSelected}
              onFilter={readOnly ? undefined : props.onFilterMultiSelected}
              onExport={props.onExportMultiSelected}
              onOpenContextMenu={readOnly ? undefined : onOpenMultiContextMenu}
            />
          </FloatingToolbar>
        </div>
      ) : null}
    </>
  );
}

// Whether an element carries a comment thread to read (resolved ones included: a reader opens those too).
function hasComments(el: Element): boolean {
  return isBoxed(el) && (el.commentThread?.comments.length ?? 0) > 0;
}
