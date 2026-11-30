import type { ShapeKind } from '@livehuddle/document';
import type { PendingDraw, WallTool } from '@/lib/draw-mode';
import type { PaletteTint } from '@/components/palette/palette-controls';

// The canvas tool (docs/specs/008-canvas/canvas-and-palette.md "Canvas tools"). Only two are picked, from the
// Edit | Walk toggle: 'select' (Edit) and 'avatar' (Walk, docs/specs/008-canvas/avatar-mode.md). 'pan' is Edit on a
// touch screen and in an embed (a drag on empty canvas pans), never picked. The Format painter's held 'format' tool
// left livehuddle (docs/specs/002-project-scope/not-in-livehuddle.md "Format Painter and Clear Styles").
export type CanvasTool = 'pan' | 'select' | 'avatar';

// The palette strip's inputs (docs/specs/007-editor/toolbar-layout.md): the canvas tool, the add
// handlers every tile calls, and the tab's state the tiles read.
export type PaletteProps = {
  canvasTool: CanvasTool;
  // Leaves Avatar mode (docs/specs/008-canvas/avatar-mode.md) for whichever tool preceded it. Fired when
  // the user picks any palette tile while walking, so the add lands instead of
  // being swallowed by the read-only canvas. Omit outside the editor.
  onExitAvatarMode?: () => void;
  // `opts` carries the creation-time choice for the kinds that have one
  // (docs/specs/009-elements/mode-button.md modes), so a tile per choice places
  // that choice rather than the factory default.
  onAddShape: (
    kind: ShapeKind,
    opts?: {
      mode?: import('@livehuddle/document').SelectionMode;
      plan?: string;
      variant?: string;
    },
  ) => void;
  // Sticker (docs/specs/010-palette/stickers.md): its own element kind, so its own handler; it never folds into the
  // selected shape. No icon handlers: livehuddle adds no icon (docs/specs/002-project-scope/not-in-livehuddle.md "Icons").
  onAddSticker: (stickerId: string) => void;
  // Drop a link-card / bookmark at the viewport centre. See docs/specs/009-elements/link-cards.md.
  onAddLinkCard: () => void;
  // Composite "Components" (docs/specs/008-canvas/canvas-and-palette.md): each arms the tap-or-drag draw gesture.
  // Callout needs no image and always shows; Hero (and the Tools-tab Avatar) carry an image, so they're gated on
  // image upload being available (onAddImage present).
  onAddAvatar: () => void;
  // Spawn an image placeholder + open the picker. Optional so
  // deployments without R2 (or view-role visitors) can omit it; the
  // Image palette entry hides when the handler is missing. See
  // docs/specs/009-elements/images.md.
  onAddImage?: () => void;
  // Disarm the armed tool: its tile pressed again (docs/specs/008-canvas/canvas-and-palette.md "Placement on add").
  onCancelDraw?: () => void;
  // The Room Builder (docs/specs/009-elements/room-builder.md): arms the room-walls gesture.
  onBeginRoomWalls?: (tool?: WallTool) => void;
  // Currently-queued draw-to-size intent, or null. When set, the
  // matching palette button (shape, text, sticky, image)
  // renders pressed so the user can see what's queued for the next
  // canvas drag. Only populated when user-preferences.drawToAdd is
  // on; otherwise null and no button shows the pressed treatment.
  pendingDraw?: PendingDraw | null;
  // Fired after a tile is used, so a surface that hangs the palette in a
  // popover (the Toolbar strip's More) can put it away.
  onTileUsed?: () => void;
  // Active tab theme's element colours, so the palette tiles preview the
  // theme: shape / device / annotation tiles render filled in the theme's
  // fill + stroke, line-art tools + icons tint to the stroke. Undefined (the
  // Default theme) leaves the palette in its default slate look. See docs/specs/008-canvas/canvas-and-palette.md.
  themeTint?: PaletteTint;
};
