// Whether an element has settings to show (docs/specs/008-canvas/canvas-and-palette.md "An element's settings open in
// a dialog"): the one rule the toolbar's Settings button, a right-click and a long press all read, so the settings
// dialog never opens empty. Lock is not a setting: it is on the toolbar too, so a dialog holding Lock alone never
// opens (the owner, 2026-11-30: "Fish Tank has a modal with no options in it, this should never happen"). Pure.

import {
  changesType,
  hasBuiltInDoorway,
  hasFreeSize,
  isAppBoardShape,
  isBoxed,
  isPoster,
  isRetiredElement,
  isWhiteboardShape,
  turnsWithFacing,
  type Element,
} from '@livehuddle/document';
import { receptionistPad } from '@/lib/receptionist/receptionist-day';

/**
 * What this session may change in an element's settings: the menu's own callbacks (EditorContextMenuProps), present
 * when the session may use them, and the tab's elements (which Avatar Pad is the Receptionist's).
 */
export type SettingsAbilities = {
  elements: readonly Element[];
  onSetPieceType?: unknown;
  onSetPadReceptionist?: unknown;
  onSetScreenSource?: unknown;
  onSetAppBoardSource?: unknown;
  onSetJukeboxSource?: unknown;
  onSetWindowView?: unknown;
  onClearArcadeScores?: unknown;
  onChoosePosterPicture?: unknown;
};

/** An Editor's settings: everything the editor's menu host hands the dialog (EditorContextMenuHost). */
export function editorSettingsAbilities(
  elements: readonly Element[],
  posterPicker: boolean,
): SettingsAbilities {
  return {
    elements,
    onSetPieceType: true,
    onSetPadReceptionist: true,
    onSetScreenSource: true,
    onSetAppBoardSource: true,
    onSetJukeboxSource: true,
    onSetWindowView: true,
    onClearArcadeScores: true,
    onChoosePosterPicture: posterPicker,
  };
}

/**
 * Whether the element has a section of its own (its row named for it), each condition the one ElementDataSections
 * renders its section under (docs/specs/002-project-scope/not-in-livehuddle.md "Format Painter and Clear Styles").
 */
export function hasOwnSection(can: SettingsAbilities, target: Element): boolean {
  if (target.type !== 'shape') return false;
  const kind: string = target.shape;
  // The kind-specific controls fold behind one row named for the element (canvas-and-palette.md "An element's own
  // settings open in a dialog"), so a piece's menu doesn't grow a band of bespoke rows.
  return (
    kind === 'portal' ||
    // Every piece that turns has its facing dial (furniture-facing.md "Turning a placed piece").
    turnsWithFacing(kind) ||
    // A Door's, Rug's, Corridor's or Meeting Table's type (docs/specs/009-elements/office.md "A piece's type").
    (changesType(kind) && !!can.onSetPieceType) ||
    hasBuiltInDoorway(target) ||
    // Every room's Walls, Solid or Glass (docs/specs/009-elements/office.md "Glass walls").
    kind === 'room' ||
    kind === 'stage' ||
    (kind === 'window' && !!can.onSetWindowView) ||
    // Only the tab's first pad is the Receptionist's (docs/specs/008-canvas/receptionist.md "Asking him to leave").
    (kind === 'avatar-pad' &&
      !!can.onSetPadReceptionist &&
      receptionistPad(can.elements)?.id === target.id) ||
    (kind === 'screen' && !!can.onSetScreenSource) ||
    (isAppBoardShape(kind) && !!can.onSetAppBoardSource) ||
    (kind === 'jukebox' && !!can.onSetJukeboxSource) ||
    (kind === 'arcade-machine' && !!can.onClearArcadeScores) ||
    isWhiteboardShape(kind)
  );
}

/** Whether the settings show the Size section (docs/specs/008-canvas/element-size.md "Scope"). */
export function showsSizeSection(target: Element): boolean {
  return isBoxed(target) && hasFreeSize(target);
}

/** Whether the settings show the content group: an Image's picture, a Link Card's link, a Poster's picture. */
export function showsContentGroup(can: SettingsAbilities, target: Element): boolean {
  return (
    target.type === 'image' ||
    target.type === 'link-card' ||
    (isPoster(target) && !!can.onChoosePosterPicture)
  );
}

/** Whether an element's settings dialog has at least one section: its own, Size, or its content. Lock never counts. */
export function hasElementSettings(can: SettingsAbilities, target: Element): boolean {
  const own = !isRetiredElement(target) && hasOwnSection(can, target);
  return own || showsSizeSection(target) || showsContentGroup(can, target);
}
