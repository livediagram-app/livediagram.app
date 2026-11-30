import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { sceneDrawOff } from '@/lib/real-3d/scene-draw-switch';

// The editor's code that loads on demand (docs/specs/016-platform/web-performance.md), in one place so each
// surface's dynamic import and the prefetch below name the same module.
//
// - Surfaces someone opens (the Explorer, search, layers, tool panels): fetched
//   once the opened document has rendered and the page is idle, so a first open does not wait.

// Speech bubbles and the composer (docs/specs/008-canvas/avatar-mode.md "Speech bubbles"): fetched once someone who
// may speak enters Avatar mode, or when a bubble first arrives.
export const loadAvatarSpeechLayer = () =>
  import('@livehuddle/avatar/components/AvatarSpeechLayer').then((m) => m.AvatarSpeechLayer);

// The 3D view's walls (docs/specs/008-canvas/3d-view.md "Performance"): fetched the first time a walk wants them.
export const loadSpace3DWalls = () =>
  import('@/components/canvas/space-3d/Space3DWalls').then((m) => m.Space3DWalls);
// Real 3D (docs/specs/008-canvas/3d-engine.md): the WebGL scene, and the tab's floor on the GPU (3d-view.md "The tab's
// floor is drawn, not painted").
export const loadReal3DLayer = () => import('@/components/canvas/real-3d/Real3DLayer');
export const loadSpaceFloorGround = () => import('@/components/canvas/space-3d/SpaceFloorGround');

/**
 * The Space's 3D code and its characters' game packs, fetched as the editor mounts, in parallel with the document's
 * fetch (3d-engine.md "First load" "Never slower"): the code first, then both packs, so the opening screen never waits
 * on them one after the other. With the suite's switch the scene draws nothing and the screen waits on no frame, so the
 * packs are left to the first character drawn ("The test suite's switch"). Once a page; a failure is left to each
 * one's own load, which tries again.
 */
let space3DStarted = false;
export function prefetchSpace3D(drawOff: boolean = sceneDrawOff()): void {
  if (space3DStarted || typeof window === 'undefined') return;
  space3DStarted = true;
  void loadSpaceFloorGround().catch(() => {});
  void loadSpace3DWalls().catch(() => {});
  const code = loadReal3DLayer();
  if (drawOff) {
    void code.catch(() => {});
    return;
  }
  void code
    .then(() => import('@/components/canvas/real-3d/game-figure'))
    .then((m) => {
      m.gamePack('men');
      m.gamePack('women');
    })
    .catch(() => {});
}

export const loadExplorerPanel = () => import('@/components/panels/Explorer');
export const loadEditorSearchPanel = () =>
  import('@/components/panels/EditorSearchPanel').then((m) => m.EditorSearchPanel);
export const loadToolPanels = () => import('@/components/canvas/tool-panels');

// A piece's panel (web-performance.md "A piece's panel"): fetched as a pointer comes over the face's button, it takes
// focus, or someone walks, and drawn the first time it is opened (lazyPanel, @livehuddle/ui).
export const loadCalendarWallPanels = () =>
  import('@/components/canvas/collab/CalendarWallPopover');
export const loadSuggestionBoxPanels = () =>
  import('@/components/canvas/collab/SuggestionBoxPopover');
export const loadRoomSignReader = () =>
  import('@/components/canvas/collab/RoomSignReader').then((m) => m.RoomSignReader);
// A file on a Screen opened large, and Show on the Screen (docs/specs/009-elements/screen-and-room-sign.md): fetched as
// a pointer comes over a Screen showing a file, or over the menu's and the reader's Choose.
export const loadScreenFileOverlay = () =>
  import('@/components/canvas/collab/ScreenFileOverlayHost').then((m) => m.ScreenFileOverlayHost);
export const loadScreenSourceDialog = () =>
  import('@/components/dialogs/ScreenSourceDialog').then((m) => m.ScreenSourceDialogHost);
export const loadWayfindingPopover = () =>
  import('@/components/canvas/wayfinding/WayfindingPopover').then((m) => m.WayfindingPopover);

export const EDITOR_SURFACE_CODE = [
  loadExplorerPanel,
  loadEditorSearchPanel,
  loadToolPanels,
] as const;

// Element tours (docs/specs/007-editor/element-tours.md), mounted with the editor: a lazy panel
// (@liveworkspace/ui/lazy-panel), so the warm paint can have its code in before it paints and it draws in the paint's
// own commit.
export const ElementTourHost = lazyPanel('ElementTourHost', () =>
  import('@/components/tour/ElementTourHost').then((m) => m.ElementTourHost),
);
// The Receptionist's host (docs/specs/008-canvas/receptionist.md), mounted the first time a person walks, which a Space
// opened on the walk does with its warm paint.
export const ReceptionistHost = lazyPanel('ReceptionistHost', () =>
  import('@/components/tour/ReceptionistHost').then((m) => m.ReceptionistHost),
);

// What the warm paint (docs/specs/006-document/offline-mode.md "The code it draws is in first") waits for before it
// paints, at most WARM_PAINT_CODE_WAIT_MS: what it mounts with the canvas (Work Tracker 960). Anything left waiting on
// its code draws a beat late, behind React's reveal throttle.
export const WARM_PAINT_CODE = [ElementTourHost.preload, ReceptionistHost.preload] as const;
