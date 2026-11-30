import { canvasIsBusy } from '@liveworkspace/workbench/lib/tab-style-ease';
import { imageBackingInsetAttribute } from '@livehuddle/document';
import type { View } from '@liveworkspace/workbench/lib/viewport-store';
import { CanvasFinishProvider } from '@liveworkspace/workbench/components/canvas/CanvasFinishContext';
import { LongPressRing } from '@liveworkspace/workbench/components/primitives/LongPressRing';
import {
  useViewportOf,
  useViewportStore,
} from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { useDoubleTapZoom } from '@/hooks/canvas/useDoubleTapZoom';
import { useSmallElementDoubleTap } from '@liveworkspace/workbench/hooks/canvas/useSmallElementDoubleTap';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusCanvasOnMount } from '@liveworkspace/workbench/hooks/canvas/useFocusCanvasOnMount';
import { spaceFloorLook, tabBackgroundStyle, worldPatternOrigin } from '@/lib/canvas-backgrounds';
import { useObservedSize } from '@liveworkspace/workbench/hooks/canvas/useObservedSize';
import { useNoCanvasTextSelection } from '@liveworkspace/workbench/hooks/canvas/useNoCanvasTextSelection';
import {
  useViewportTransform,
  viewportTransform,
} from '@liveworkspace/workbench/hooks/canvas/useViewportTransform';
import { canvasCursorClass } from '@/lib/canvas-chrome';
import { useDockPopovers } from '@/hooks/canvas/useDockPopovers';
import { drawIntentCursor } from '@/lib/draw-mode';
import { useCanvasPanAndMarquee } from '@/hooks/canvas/useCanvasPanAndMarquee';
import { useZoomControls } from '@liveworkspace/workbench/hooks/canvas/useZoomControls';
import { usePaletteDrop } from '@/hooks/canvas/usePaletteDrop';
import { isDarkCanvas } from '@/lib/dark-canvas';
import { CanvasSelectionToolbars } from '@/components/canvas/CanvasSelectionToolbars';
// Reused as the excludeIds argument to snapResizeBounds during draw-
// to-size: the new element doesn't exist yet, so there's nothing to
// exclude. A module-level frozen Set keeps the snap effect from
// allocating a new Set on every pointermove.

import { CanvasChrome } from '@/components/canvas/CanvasChrome';
import { CanvasElementsLayer } from '@/components/canvas/CanvasElementsLayer';
import { CanvasZoomProvider } from '@liveworkspace/workbench/components/canvas/CanvasZoomContext';
import { canvasGestureNow } from '@liveworkspace/workbench/lib/canvas-gesture';
import { useCanvasLongTaskLog } from '@liveworkspace/workbench/hooks/canvas/useCanvasLongTaskLog';
import { useSelectionStore } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { useKeyboardElementMenu } from '@liveworkspace/workbench/hooks/canvas/useKeyboardElementMenu';
import type { CanvasSelectionInput } from '@/hooks/canvas/useCanvasSelectionView';
import { withStableEventProps } from '@liveworkspace/workbench/components/primitives/withStableEventProps';
import { CanvasStillProvider } from '@/components/canvas/CanvasStillContext';
import { CanvasArrivalProvider } from '@liveworkspace/workbench/components/canvas/CanvasArrivalContext';
import { CanvasLiveRegion } from '@liveworkspace/workbench/components/canvas/CanvasLiveRegion';

import { useCanvasAvatar } from './useCanvasAvatar';
import { CanvasCharactersLayer } from './CanvasCharactersLayer';
import { PeopleArrows } from './people-arrows/PeopleArrows';
import { useCanvasPointer } from './useCanvasPointer';
import { useCanvasDrawTools } from './useCanvasDrawTools';
import { useOffscreenContent } from '@/hooks/canvas/useOffscreenContent';
import { TabLoadOverlay } from '@liveworkspace/workbench/components/canvas/TabLoadOverlay';
import { PaletteDragGhost } from '@/components/canvas/PaletteDragGhost';
import { PlacementPreview } from '@/components/canvas/collab/PlacementPreview';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import { useCanvasSurfaceGestures } from '@/hooks/canvas/useCanvasSurfaceGestures';
import { readPeerAvatarRows } from '@/hooks/collab/usePeerRows';
import { useCanvasSelectHandlers } from '@liveworkspace/workbench/hooks/canvas/useCanvasSelectHandlers';
import { SpeakingStageContext } from '@/components/canvas/collab/speaking-stage';
import { useStickyPeelVars } from '@liveworkspace/workbench/lib/sticky-peel-image';
import { isPieceControlPress } from '@/lib/piece-control';
import { useElementReader } from '@/components/canvas/collab/ElementReader';
import dynamic from 'next/dynamic';
import {
  loadReal3DLayer,
  loadSpace3DWalls,
  loadSpaceFloorGround,
} from '@/lib/editor-deferred-code';
import {
  space3DStageStyle,
  space3DTurned,
  useSpace3DTurn,
  useSpace3DTilt,
  useSpace3DView,
} from './space-3d/useSpace3DView';
import { useFloorPointer } from './space-3d/useFloorPointer';
import { useScenePresses } from './real-3d/useScenePresses';
import { SignpostHover } from './real-3d/SignpostHover';
import {
  InSpace3DOverlay,
  Space3DOverlayProvider,
  Space3DOverlayStage,
} from './space-3d/Space3DOverlay';

// The 3D view's walls (docs/specs/008-canvas/3d-view.md "Performance"): loaded the first time a walk wants them.
const Space3DWalls = dynamic(loadSpace3DWalls, { ssr: false });
// Real 3D (docs/specs/008-canvas/3d-engine.md): the WebGL scene, fetched the first time it shows.
const Real3DLayer = dynamic(loadReal3DLayer, { ssr: false });
// The tab's floor on the GPU (3d-view.md "The tab's floor is drawn, not painted"), fetched with the 3D view.
const SpaceFloorGround = dynamic(loadSpaceFloorGround, { ssr: false });

// The canvas boundary (docs/specs/008-canvas/canvas-performance.md "The canvas re-renders only for what it
// shows"): memoised, its `on…` props stable, so an editor render that changes nothing it shows stops here.
export const Canvas = withStableEventProps(CanvasView);

// The canvas is what shows the view (docs/specs/008-canvas/blueprints/viewport-store.md "Inside the
// canvas"): CanvasView subscribes to it; what it renders takes the view only where it shows it.
const zoomOf = (v: View) => v.zoom;
// livehuddle has no layers (docs/specs/006-document/layers.md): nothing is inert to the shared select handlers.
const NO_INERT_IDS = new Set<string>();

function CanvasView(props: CanvasProps) {
  const {
    readOnly,
    tabBackgroundPattern,
    tabBackgroundColor,
    tabBackgroundOpacity,
    tabBackgroundPatternScale,
    tabWallColor,
    tabPatternColor,
    mainRef,
    isPinchingRef,
    setViewportOffset,
    setViewportZoom,
    elements,
    onSelectMarquee,
    canvasTool,
    onCanvasPointerMove,
    editingId,
    pendingDraw,
    onCommitDraw,
    onDeselect,
    onSelect,
    onCanvasContextMenu,
    onElementContextMenu,
    onMultiContextMenu,
    onShiftSelect,
    tabLoadState,
    onRetryTabLoad,
  } = props;
  // The zoom only: a pan, a walk's camera follow among them, moves the wrapper and the floor pattern
  // outside React (useViewportTransform below) and renders no canvas view
  // (docs/specs/008-canvas/blueprints/viewport-store.md "Inside the canvas").
  const viewportZoom = useViewportOf(zoomOf);
  // The view when a handler runs, for what is handed down and must keep its identity across pans and zooms.
  const viewportStore = useViewportStore();
  const readViewportOffset = useCallback(() => viewportStore.get().offset, [viewportStore]);

  const wrapperRef = useRef<HTMLDivElement>(null);

  // Nudge above the Fit button when everything on the canvas has scrolled out of view.
  // Long tasks, with the gesture they fell in, while the canvas-perf debug scope is on
  // (docs/specs/008-canvas/canvas-performance.md "Observability").
  useCanvasLongTaskLog(canvasGestureNow);
  // The canvas's size, for the pattern's zoom centre (worldPatternOrigin).
  const mainSize = useObservedSize(mainRef) ?? { width: 0, height: 0 };
  // No text selection starts on the canvas (docs/specs/008-canvas/canvas-performance.md "A press on the canvas
  // selects no text").
  useNoCanvasTextSelection(mainRef);
  // The backdrop for a view. In world space: the pattern pans and zooms with the elements, so they
  // stay on the same dots at any zoom (worldPatternOrigin).
  const backdropFor = (v: View) =>
    tabBackgroundStyle(
      tabBackgroundPattern,
      worldPatternOrigin(v.offset, v.zoom, { w: mainSize.width, h: mainSize.height }),
      tabBackgroundColor,
      tabPatternColor,
      tabBackgroundOpacity,
      tabBackgroundPatternScale * v.zoom,
    );
  // The same backdrop for the 3D view's floor, in canvas px (Space3DWalls): one object per look, so a render keeps it.
  const spaceFloor = useMemo(
    () =>
      tabBackgroundStyle(
        tabBackgroundPattern,
        { x: 0, y: 0 },
        tabBackgroundColor,
        tabPatternColor,
        tabBackgroundOpacity,
        tabBackgroundPatternScale,
      ),
    [
      tabBackgroundPattern,
      tabBackgroundColor,
      tabPatternColor,
      tabBackgroundOpacity,
      tabBackgroundPatternScale,
    ],
  );
  // The same look for the GPU ground (SpaceFloorGround): the colour and the pattern tile.
  const spaceFloorGround = useMemo(
    () =>
      spaceFloorLook(
        tabBackgroundPattern,
        tabBackgroundColor,
        tabPatternColor,
        tabBackgroundOpacity,
        tabBackgroundPatternScale,
      ),
    [
      tabBackgroundPattern,
      tabBackgroundColor,
      tabPatternColor,
      tabBackgroundOpacity,
      tabBackgroundPatternScale,
    ],
  );
  // The view now, for this render's wrapper and backdrop; every pan after it is written straight to
  // them (docs/specs/008-canvas/blueprints/viewport-store.md "Inside the canvas").
  const view = useViewportTransform(wrapperRef, mainRef, (v) => {
    const position = backdropFor(v).backgroundPosition;
    return position === undefined ? undefined : String(position);
  });

  // Pan tracking. viewportOffset is owned by the page (so element placement
  // can reason about the visible viewport); we just read/write through props.
  // The selection lives in the store (docs/specs/008-canvas/blueprints/selection-store.md): the canvas
  // reads it when a handler runs and subscribes only to the narrow slices it draws.
  const selectionStore = useSelectionStore();
  // Which panel is open as a popover off its button (the Toolbar Explorer,
  // the cluster popovers). See useDockPopovers; the popover anchor math is
  // the tested computeDockAnchor.
  const {
    activeDockPanel,
    setActiveDockPanel,
    activeDockAnchor,
    setActiveDockAnchor,
    handleDockButtonClick,
  } = useDockPopovers(mainRef);

  // Pan + marquee + held-Space machinery lives in
  // useCanvasPanAndMarquee. The hook owns the pointerdown / move
  // / up listeners and the rect-vs-element marquee intersection,
  // exposes pan / marquee state + setters back so the canvas's
  // own pointerdown handlers can drive it, and exposes the
  // spaceHeldRef the pointerdown reads to decide pan vs marquee (and
  // spaceHeld, its state twin, for the cursor).
  const { pan, setPan, marquee, marqueeStore, setMarquee, spaceHeldRef, spaceHeld } =
    useCanvasPanAndMarquee({
      viewportZoom,
      setViewportOffset,
      elements,
      wrapperRef,
      onDeselect,
      onSelectMarquee,
      onShiftSelect,
      currentSelection: () => {
        const { selectedId, multiSelectedIds } = selectionStore.get();
        return new Set([...multiSelectedIds, ...(selectedId ? [selectedId] : [])]);
      },
      isPinchingRef,
    });

  // Palette drag-drop onto the canvas (onDragOver / onDrop), lifted into
  // usePaletteDrop so the canvas body keeps to layout + pointer routing.
  const paletteDrop = usePaletteDrop({
    onDropFile: props.onDropFile,
    // A tile DRAGGED onto the canvas is an edit too (docs/specs/008-canvas/avatar-mode.md), so it leaves
    // Avatar mode the same way a tile click does — otherwise the element
    // landed while the canvas still read as read-only.
    onDropPalette: props.onDropPalette
      ? (kind, x, y, art) => {
          if (canvasTool === 'avatar') props.onExitAvatarMode?.();
          props.onDropPalette?.(kind, x, y, art);
        }
      : undefined,
    viewportZoom,
    wrapperRef,
  });

  const {
    zoomIn: handleZoomIn,
    zoomOut: handleZoomOut,
    setZoomTo: handleSetZoom,
  } = useZoomControls(setViewportZoom);

  // Selection-display derivation (primary element, bounds, and every
  // "show this chrome?" predicate) lives in lib/canvas-selection.ts so
  // it's unit-tested. Memoised because it walks the elements. The chrome that derives it lays a drag in
  // progress over these elements itself (useCanvasSelectionView), so a preview frame renders the
  // chrome and not this canvas (docs/specs/008-canvas/canvas-performance.md "A move re-renders what moved").
  const selectionInput = useMemo<CanvasSelectionInput>(
    () => ({
      elements,
      editingId,
      readOnly,
      elementMenuOpen: props.elementMenuOpen === true,
    }),
    [elements, editingId, readOnly, props.elementMenuOpen],
  );

  const { handlePointerMoveCanvas, handlePointerLeaveCanvas } = useCanvasPointer({
    onCanvasPointerMove,
    wrapperRef,
    viewportZoom,
  });

  // Peers' characters are read where they are drawn (CanvasCharactersLayer) and here only as by-value facts, so
  // nobody's step renders this canvas (docs/specs/008-canvas/canvas-performance.md "Walking renders the characters,
  // not the canvas").
  const canvasAvatar = useCanvasAvatar({
    props,
    peers: props.peers,
    canvasTool,
    elements,
    mainRef,
    wrapperRef,
    readViewportOffset,
    viewportZoom,
    setViewportOffset,
  });
  const {
    avatar,
    avatarLook,
    avatarStatus,
    playAvatarBurst,
    pressModeButton,
    pressAvatarPad,
    resolvePortal,
    setAvatarStatus,
    sittersOf,
    speakingStage,
    speech,
  } = canvasAvatar;

  const cursorClass = canvasCursorClass({
    pendingDraw: !!pendingDraw,
    pan: !!pan,
    marquee: !!marquee,
    canvasTool,
    spaceHeld,
  });

  // Stable selection-routing wrappers for the memo'd element views, see useCanvasSelectHandlers.
  const { handleElementContextSelect, handleArrowSelect, handleElementClick } =
    useCanvasSelectHandlers({
      inertIds: NO_INERT_IDS,
      readSelection: selectionStore.get,
      onSelect,
      onDeselect,
      onShiftSelect,
      onElementContextMenu,
      onMultiContextMenu,
    });
  // The Menu key or Shift+F10 on the canvas opens the selected element's menu: the toolbar has no `…` to Tab to
  // (docs/specs/004-interface-design/canvas-accessibility.md "Keyboard traversal").
  useKeyboardElementMenu(mainRef, selectionStore.get, handleElementContextSelect);

  const {
    drawDrag,
    drawHover,
    polygonVertices,
    polygonCursor,
    handlePolygonDoubleClick,
    beginPendingDrawOrPolygon,
  } = useCanvasDrawTools({
    props,
    pendingDraw,
    elements,
    viewportZoom,
    wrapperRef,
    isPinchingRef,
    onCommitDraw,
  });

  // Bare-surface press routing (capture intercepts, background context
  // menu, pan-vs-marquee) lives in useCanvasSurfaceGestures; the JSX
  // below mounts its handlers verbatim.
  const doubleTap = useDoubleTapZoom(mainRef, viewportStore, { id: props.activeTabId, elements });
  const smallElementTap = useSmallElementDoubleTap(doubleTap.onElement);
  const stickyPeel = useStickyPeelVars();
  // A walking click on a reading piece opens it large (docs/specs/008-canvas/avatar-mode.md "The reader").
  const elementReader = useElementReader(elements, canvasTool === 'avatar');
  // The 3D view (docs/specs/008-canvas/3d-view.md), always: the stage tilts the world back, in Edit and Walk alike
  // (3d-view.md "Editing in 3D"); `[` and `]` turn the camera.
  useSpace3DView(true);
  const spaceTurn = useSpace3DTurn();
  const spaceTilt = useSpace3DTilt();
  const spaceTurned = space3DTurned(spaceTurn);
  // While editing, a press on a model goes to its piece (3d-view.md "Editing in 3D"; the scene is WebGL, 3d-engine.md).
  useScenePresses(canvasTool !== 'avatar', mainRef);
  // A Signpost's arms say where they walk to on hover (docs/specs/009-elements/team-pieces.md "In Real 3D").
  const hasSignpost = useMemo(
    () => (elements ?? []).some((el) => el.type === 'shape' && el.shape === 'signpost'),
    [elements],
  );
  const offscreenContent = useOffscreenContent(
    elements,
    mainRef,
    undefined,
    spaceTurned !== undefined,
  );
  useFloorPointer(mainRef, viewportZoom, readViewportOffset);
  // The overlay's world layer, where what floats over a head is drawn (Space3DOverlay).
  const [space3DOverlayNode, setSpace3DOverlayNode] = useState<HTMLElement | null>(null);
  const space3DOverlay = useMemo(
    () => ({ on: true, node: space3DOverlayNode }),
    [space3DOverlayNode],
  );
  const surface = useCanvasSurfaceGestures({
    canvasTool,
    middleMousePan: props.settings?.middleMousePan !== false,
    pendingDraw,
    whiteboard: false,
    readViewportOffset,
    viewportZoom,
    mainRef,
    wrapperRef,
    spaceHeldRef,
    setPan,
    setMarquee,
    avatar,
    readPeerAvatars: () => readPeerAvatarRows(props.peers),
    onPushPeer: props.onAvatarPush,
    elements,
    onReadElement: elementReader.open,
    beginPendingDrawGesture: beginPendingDrawOrPolygon,
    onCanvasContextMenu,
    onDeselect,
    // On the bare board a finger's double-tap zooms in on the spot; a mouse's double-click makes nothing, a Space
    // holding no text (docs/specs/008-canvas/canvas-and-palette.md "Double-tap to zoom", "Quick text drop").
    onCanvasDoubleClick: (x, y, byFinger) => {
      if (byFinger) doubleTap.onCanvas({ x, y });
    },
  });

  // Focus the canvas on mount, so a paste works before the first click (useFocusCanvasOnMount).
  useFocusCanvasOnMount(mainRef);
  return (
    // This canvas's tab's finish (docs/specs/008-canvas/finish.md), over the editor's active tab's.
    <CanvasFinishProvider finish={props.tabFinish}>
      <main
        ref={mainRef}
        // In the tab order (docs/specs/004-interface-design/canvas-accessibility.md): keyboard users Tab to the canvas as
        // one stop, then Tab / Shift+Tab walk the elements (useCanvasA11y,
        // engaged only while this surface itself is focused — the marker
        // attribute below is how the hook recognises it). The role stays
        // the main landmark (not "application") because the floating
        // panels render inside it and must keep normal SR navigation.
        tabIndex={0}
        aria-label="Canvas"
        data-region="canvas"
        data-canvas-a11y-root=""
        onPointerMove={handlePointerMoveCanvas}
        onPointerLeave={handlePointerLeaveCanvas}
        onDragOver={paletteDrop.onDragOver}
        onDrop={paletteDrop.onDrop}
        onPointerDownCapture={(e) => {
          surface.onPointerDownCapture(e);
          // A piece's own control is never a double-tap on its piece either (lib/piece-control).
          if (!e.isPropagationStopped() && !isPieceControlPress(e.target))
            smallElementTap.onPointerDownCapture(e);
        }}
        // A dark backdrop deepens the sticky paper-peel (docs/specs/008-canvas/canvas-and-palette.md): the shadow
        // ink is tuned for light paper and vanishes on a dark wall. Flagged
        // here so the peel's CSS can respond without knowing about themes.
        data-dark-canvas={isDarkCanvas(tabBackgroundColor) ? '' : undefined}
        // The Tab Style colour ease scopes to the canvas (@liveworkspace/workbench/lib/tab-style-ease.ts); on a busy
        // Space it eases this surface alone, the parts snapping (canvasIsBusy).
        data-canvas-root=""
        data-canvas-busy={canvasIsBusy(elements.length) ? '' : undefined}
        data-space-view=""
        data-space-turned={spaceTurned}
        data-real-3d=""
        onContextMenuCapture={surface.onContextMenuCapture}
        onContextMenu={surface.onContextMenu}
        onPointerUp={surface.onContextMenuPointerUp}
        onPointerDown={surface.onPointerDown}
        onDoubleClick={(e) => {
          if (e.target !== e.currentTarget) return;
          if (handlePolygonDoubleClick()) return;
          surface.onSurfaceDoubleClick(e);
        }}
        // A finger's double-tap on an element too small to work on frames it before it edits (useSmallElementDoubleTap).
        onDoubleClickCapture={smallElementTap.onDoubleClickCapture}
        // focus-visible ring only: pointer focus stays outline-free, but a
        // keyboard user Tabbing to the canvas sees where they landed.
        // overflow-clip, not overflow-hidden: a hidden box still scrolls (focus revealing a label
        // editor past the bottom edge, a scrollIntoView), and the corner chrome positioned in it (the
        // bottom-right cluster, the Map) rode up the screen by every scroll and stayed there. A
        // clipped box clips the same and can never scroll (docs/specs/008-canvas/canvas-and-palette.md).
        className={`relative flex-1 touch-none select-none overflow-clip outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-400/70 [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent] ${
          pendingDraw ? '' : cursorClass
        }`}
        style={{
          // The sticky notes' paper peel, as a picture (sticky-peel-image.ts).
          ...stickyPeel,
          ...backdropFor(view),
          // Mirror the inner-wrapper cursor on <main>. The inner div is
          // `absolute inset-0` but its CSS transform scales it (zoom),
          // so when zoom is below 1 the hit area shrinks and the
          // surrounding "letterbox" gap falls through to <main>. Without
          // setting cursor here too, the user would see the OS default
          // arrow in that gap while a draw-to-size intent is pending.
          ...(pendingDraw ? { cursor: drawIntentCursor(pendingDraw) } : null),
        }}
      >
        {/* SR-only polite live region (docs/specs/004-interface-design/canvas-accessibility.md): selection / delete / undo
          announcements land here. */}
        <CanvasLiveRegion />
        {/* The tab's floor, drawn on the GPU under the stage (3d-view.md "The tab's floor is drawn, not painted"). */}
        <SpaceFloorGround size={mainSize} look={spaceFloorGround} />
        {/* The 3D view's stage (docs/specs/008-canvas/3d-view.md "The camera"): the camera's tilt about the canvas's
          middle, round the world layer; a plain box that takes no press of its own. */}
        <div
          data-space-stage=""
          className="pointer-events-none absolute inset-0"
          data-space-turn-target=""
          style={space3DStageStyle(spaceTurn, spaceTilt)}
        >
          <div
            ref={wrapperRef}
            data-canvas-content=""
            onPointerDown={surface.onWrapperPointerDown}
            onDoubleClick={(e) => {
              // The Room Builder's closing double-click (docs/specs/009-elements/room-builder.md) wins over
              // the add-text double-click while the intent is armed.
              if (handlePolygonDoubleClick()) return;
              surface.onWrapperDoubleClick(e);
            }}
            // Avatar mode (docs/specs/008-canvas/avatar-mode.md): the mode is read-only, so the canvas layer
            // ignores pointer events (a per-element capture guard can't catch every select path) and every click falls
            // through to <main>, where the capture handler turns it into a walk.
            className={`absolute inset-0 origin-center touch-none ${
              canvasTool === 'avatar' ? 'pointer-events-none' : 'pointer-events-auto'
            } ${pendingDraw ? '' : cursorClass}`}
            // The same, said to the element plane's children, which take presses of their own (globals.css).
            data-elements-inert={canvasTool === 'avatar' ? '' : undefined}
            // The inset the white under each picture needs at this zoom (docs/specs/009-elements/images.md "The white under
            // a picture"): an attribute the stylesheet reads for the pictures alone, so no picture re-renders on zoom and
            // nothing else restyles; it changes only below 50%.
            {...imageBackingInsetAttribute(viewportZoom)}
            style={{
              // Translate is in canvas-coords (applied first); scale is centred
              // on the wrapper so zooming keeps the viewport centre stable.
              transform: viewportTransform(view),
              // In 3D the zoom scales height too, so walls and characters grow with the floor (3d-view.md "The camera").
              scale: `1 1 ${viewportZoom}`,
              // Draw-mode cursor: every intent gets a custom inline-SVG
              // cursor (crosshair at the pointer tip plus a small glyph
              // hinting at what's about to land). Without this, tool
              // intents inherited the default arrow cursor because the
              // wrapper drops its Tailwind cursor- class above when
              // pendingDraw is set, leaving no cursor specified at all.
              ...(pendingDraw ? { cursor: drawIntentCursor(pendingDraw) } : null),
            }}
          >
            <CanvasStillProvider still={false}>
              <CanvasArrivalProvider
                tabId={props.activeTabId ?? ''}
                loaded={props.activeTabLoaded ?? true}
                count={elements.length}
              >
                {/* The zoom reaches only the counter-scaled parts of each element
              (docs/specs/008-canvas/canvas-performance.md). */}
                <CanvasZoomProvider zoom={viewportZoom}>
                  <SpeakingStageContext value={speakingStage}>
                    <CanvasElementsLayer
                      {...props}
                      // Portal travel is resolved HERE (Canvas owns the viewport + the avatar),
                      // so the prop from the host is overridden with the local resolver.
                      portalResolver={resolvePortal}
                      // Chair (docs/specs/009-elements/chair.md): occupancy resolved here, where peer presence
                      // lives, rather than threaded from the page.
                      chairSitters={sittersOf}
                      // Pressing a Selection Mode button that hands out Avatar mode drops
                      // the character at THAT button (see avatarSpawn), not the viewport
                      // centre: you pressed a thing on the canvas, so the character should
                      // appear where you pressed it.
                      // None for a Participant, who is always walking: its buttons draw inert.
                      onPressModeButton={props.onPressModeButton ? pressModeButton : undefined}
                      onPressAvatarPad={pressAvatarPad}
                      onPressFocusButton={props.onPressFocusButton}
                      selectionInput={selectionInput}
                      handleArrowSelect={handleArrowSelect}
                      handleElementClick={handleElementClick}
                      handleElementContextSelect={handleElementContextSelect}
                    />
                  </SpeakingStageContext>
                </CanvasZoomProvider>
              </CanvasArrivalProvider>
            </CanvasStillProvider>
            {/* Drafts and the avatars: editor-only. */}
            {/* Where the placed piece being added would land (docs/specs/010-palette/palette-drag-ghost.md
            "Placed pieces preview themselves"). */}
            <PlacementPreview
              pendingDraw={pendingDraw}
              elements={elements}
              wrapperRef={wrapperRef}
              zoom={viewportZoom}
              drawing={!!drawDrag}
            />
            {/* Avatar mode (docs/specs/008-canvas/avatar-mode.md): the walking characters and what rides on them,
            INSIDE the transformed wrapper so they pan / zoom with the canvas, and after the element layer so
            they stand in front of the content they walk over. */}
            {/* The 3D view's floor, under the scene's walls (Space3DWalls). */}
            <Space3DWalls
              elements={elements}
              size={mainSize}
              // The tab's background on the tilted floor (3d-view.md "What it shows"): in canvas px, unzoomed.
              floor={spaceFloor}
              // The tab's walls, in evening light on a dark canvas (3d-view.md "Themes").
              wallColor={tabWallColor}
              darkCanvas={isDarkCanvas(tabBackgroundColor)}
            />
            <Space3DOverlayProvider value={space3DOverlay}>
              {/* The figures are the scene's; their chips and bubbles stand over it, in the overlay. */}
              <InSpace3DOverlay>
                <CanvasCharactersLayer
                  props={props}
                  canvasAvatar={canvasAvatar}
                  mainSize={mainSize}
                />
              </InSpace3DOverlay>
            </Space3DOverlayProvider>
          </div>
        </div>
        <Real3DLayer
          elements={elements}
          tabId={props.activeTabId ?? ''}
          turn={spaceTurn}
          paletteKey={`${tabWallColor ?? ''}|${isDarkCanvas(tabBackgroundColor)}`}
          pictureSource={props.imageContext}
          grassFloor={tabBackgroundPattern === 'grass'}
          // The first load's screen waits for the board built from the tab's loaded content (3d-engine.md "First load").
          boardLoaded={tabLoadState !== 'loading'}
          weather={props.tabWeather ?? null}
          timeOfDay={props.tabTimeOfDay ?? null}
        />
        <SignpostHover mainRef={mainRef} on={hasSignpost} />
        {/* The horizon the tilted floor fades into (docs/specs/008-canvas/3d-view.md "What it shows"). */}
        <div
          aria-hidden
          data-space-fog=""
          className="pointer-events-none absolute inset-x-0 top-0 h-[20%]"
        />
        {/* Over the world and its horizon: speech, cards, call bubbles and hands, never hidden by a wall. */}
        <Space3DOverlayStage
          data-space-turn-target=""
          style={space3DStageStyle(spaceTurn, spaceTilt)}
          zoom={viewportZoom}
          onNode={setSpace3DOverlayNode}
        />

        <CanvasSelectionToolbars
          props={props}
          selectionInput={selectionInput}
          mainSize={mainSize}
        />

        {/* People arrows (docs/specs/008-canvas/people-arrows.md): the way to the people on the tab you cannot see,
          over the canvas and under its controls. */}
        <PeopleArrows peers={props.peers} />

        <CanvasChrome
          {...props}
          mainSize={mainSize}
          avatarConfig={avatarLook.config}
          onChangeAvatarField={avatarLook.setField}
          onRandomiseAvatar={avatarLook.randomise}
          avatarStatus={avatarStatus}
          onSetAvatarStatus={setAvatarStatus}
          onSendAvatarMessage={
            speech.speaking ? (text: string) => speech.send(text, 'panel') : undefined
          }
          avatarSpeechCooling={speech.coolingDown}
          onAvatarReaction={avatar.playReaction}
          avatarHandUp={avatar.handUp}
          onAvatarBurst={playAvatarBurst}
          offscreenContent={offscreenContent}
          marquee={marqueeStore}
          drawDrag={drawDrag}
          drawHover={drawHover}
          polygonVertices={polygonVertices}
          polygonCursor={polygonCursor}
          wrapperRef={wrapperRef}
          activeDockPanel={activeDockPanel}
          setActiveDockPanel={setActiveDockPanel}
          activeDockAnchor={activeDockAnchor}
          setActiveDockAnchor={setActiveDockAnchor}
          handleDockButtonClick={handleDockButtonClick}
          handleZoomIn={handleZoomIn}
          handleZoomOut={handleZoomOut}
          handleSetZoom={handleSetZoom}
        />
        {/* Lazy per-tab load (docs/specs/006-document/per-tab-storage.md). Last child + z-[var(--z-overlay)] so it covers the
          canvas AND the floating palette, blocking any edit that would
          otherwise overwrite an unfetched tab's real content. */}
        {tabLoadState && tabLoadState !== 'ready' ? (
          <TabLoadOverlay state={tabLoadState} onRetry={() => onRetryTabLoad?.()} />
        ) : null}
        {/* Drag-to-add ghost (docs/specs/010-palette/palette-drag-ghost.md): previews where a dragged palette shape
          will land, following the cursor over the canvas. */}
        <PaletteDragGhost zoom={viewportZoom} />
        {/* Touch long-press "hold" ring at the finger: the docs/specs/008-canvas/canvas-and-palette.md
            press-and-hold affordance that opens the context menu on touch. */}
        <LongPressRing point={surface.canvasLongPress.pressPoint} />
        {elementReader.reader}
      </main>
    </CanvasFinishProvider>
  );
}
