import {
  type ChairFacing,
  type Element,
  turnPiece,
  doorsFollowRooms,
  type ShapeElement,
  type RoomDoor,
  type RoomFloor,
  type RoomWalls,
  type RoomWallLookPick,
  roomWallLookPatch,
  GLASS_ROOM_VARIANT,
  retypePiece,
  retypeCorridorDoors,
  screenSourcePatch,
  appBoardSourcePatch,
  isAppBoardShape,
  type AppBoardKind,
  type ScreenSource,
  type WindowView,
  windowViewPatch,
} from '@livehuddle/document';
import { track } from '@/lib/telemetry';
import { turnGroup, turnsAQuarter } from '@/lib/quarter-turn';
import { shapeTelemetryToken } from '@/lib/element-telemetry';
import { makeShapePatcher } from '@/hooks/canvas/shape-patcher';
import { corridorDoorsNotice } from '@/lib/corridor-doors-notice';
import type { StagePatch } from '@/components/palette/StageMenuSection';

type DataShapeSetterDeps = {
  currentSelectionIds: () => Set<string>;
  commit: (mapElements: (els: Element[]) => Element[]) => void;
  // The board as it stands.
  elements: () => Element[];
  // Says something to the person (the editor's info toast): a corridor's Doors a Type change removed.
  notify?: (message: string) => void;
};

// The selection-wide setters for the content-bearing pieces: the
// furniture's turns and the Space pieces' settings. All resolve the selection and commit through the two shared
// handles, so they live together off useElementStyle.

export function useDataShapeSetters({
  currentSelectionIds,
  commit,
  elements,
  notify,
}: DataShapeSetterDeps) {
  // Every piece of furniture that turns (docs/specs/009-elements/furniture-facing.md "A turn"): a facing picked from
  // the element menu, or a quarter turn from the Rotate buttons, the command palette or a multi-selection. Each piece
  // turns about its own centre, its box taking the turned drawing's proportions; a piece that does not turn stays as
  // it is. One change, so one undo step, reported once under the first piece turned.
  // True when something turned, so the R key is taken only by a selection holding a piece that turns.
  const turnSelection = (turn: (el: ShapeElement) => ShapeElement): boolean => {
    const ids = currentSelectionIds();
    if (ids.size === 0) return false;
    const turns = (el: Element): el is ShapeElement => ids.has(el.id) && turnsAQuarter(el);
    const first = elements().find(turns);
    if (!first) return false;
    // A turned Corridor carries the Doors and Windows on its walls (corridor.md "Doors snap onto them").
    commit((els) =>
      doorsFollowRooms(
        els,
        els.map((el) => (turns(el) ? turn(el) : el)),
      ),
    );
    track('Element', 'Changed', shapeTelemetryToken(first.shape));
    return true;
  };
  const setChairFacingSelected = (facing: ChairFacing) => {
    turnSelection((el) => turnPiece(el, facing));
  };
  // Several pieces turn as one, about their middle, so a set keeps its shape (quarter-turn.ts `turnGroup`).
  const turnSelected = (quarters: number) => {
    const ids = currentSelectionIds();
    const group = turnGroup(
      elements().filter((el): el is ShapeElement => el.type === 'shape' && ids.has(el.id)),
      quarters,
    );
    return turnSelection((el) => group.get(el.id) ?? el);
  };

  // Room (docs/specs/009-elements/office.md "Room"): which wall the doorway is in.
  const setRoomDoorSelected = makeShapePatcher({
    currentSelectionIds,
    commit,
    matches: (kind) => kind === 'room',
  });
  const setRoomDoor = (door: RoomDoor) => setRoomDoorSelected({ roomDoor: door }, 'Room');
  // And its walls (office.md "Glass walls"): Glass stores `variant: 'glass'`, Solid clears it.
  const setRoomWalls = (walls: RoomWalls) =>
    setRoomDoorSelected({ variant: walls === 'glass' ? GLASS_ROOM_VARIANT : undefined }, 'Room');
  // And its floor (office.md "Floors"): a type (Floorboards clears it) and a floor colour, which is the room's fill.
  const setRoomFloor = (floor: RoomFloor) =>
    setRoomDoorSelected({ floor: floor === 'boards' ? undefined : floor }, 'Room');
  const setRoomFloorColour = (hex: string) =>
    setRoomDoorSelected({ fillColor: hex, fillSwatch: undefined }, 'Room');
  // And a solid room's paint and wallpaper (office.md "Wall paint and wallpaper"): Default and None clear their field.
  const setRoomWallLook = (pick: RoomWallLookPick) =>
    setRoomDoorSelected(roomWallLookPatch(pick), 'Room');

  // A piece's type (docs/specs/009-elements/office.md "A piece's type"): every selected piece of `kind` changed in
  // place, others left alone; a Door on a wall stays inside it, and keeps its type when the new one is wider than the
  // wall (retypePiece). One change, reported once, and nothing at all when no piece changes.
  const setPieceTypeSelected = (kind: string, type: string) => {
    const ids = currentSelectionIds();
    const retype = (els: readonly Element[]) => (el: Element) =>
      ids.has(el.id) && el.type === 'shape' && el.shape === kind ? retypePiece(el, type, els) : el;
    // A corridor's Doors and Windows move onto its new walls in the same change, one no wall holds removed
    // (office.md "A Corridor's Doors move to its new walls", Work Tracker 1453): one Undo puts them all back.
    const step = (els: Element[]) => retypeCorridorDoors(els, els.map(retype(els)));
    const now = elements();
    if (!now.some((el) => retype(now)(el) !== el)) return;
    const { removed } = step(now);
    commit((els) => step(els).elements);
    track('Element', 'Changed', shapeTelemetryToken(kind));
    const notice = corridorDoorsNotice(removed);
    if (notice) notify?.(notice);
  };

  // Stage (docs/specs/012-collaboration/meeting-rooms-and-stage.md "The stage's way in"): Who Can Speak and Show
  // Cameras, on every selected stage and nothing else.
  const patchStages = makeShapePatcher({
    currentSelectionIds,
    commit,
    matches: (kind) => kind === 'stage',
  });
  const setStageSelected = (patch: StagePatch) => patchStages(patch, 'Stage');
  // A Screen's source (docs/specs/009-elements/screen-and-room-sign.md "Choosing what it shows"): a file, a video or
  // nothing, one at a time, so each clears the other's fields (screenSourcePatch).
  const patchScreens = makeShapePatcher({
    currentSelectionIds,
    commit,
    matches: (kind) => kind === 'screen',
  });
  const setScreenSourceSelected = (source: ScreenSource) =>
    patchScreens(screenSourcePatch(source), 'Screen');
  // The same patch on one Screen by id: Show on the Screen and the file overlay's Show This Tab on the Screen, which
  // edit the Screen they opened from, not the selection.
  const setScreenSourceOf = (id: string, source: ScreenSource) =>
    makeShapePatcher({
      currentSelectionIds: () => new Set([id]),
      commit,
      matches: (kind) => kind === 'screen',
    })(screenSourcePatch(source), 'Screen');
  // An app board's file (docs/specs/009-elements/app-boards.md; team-pieces.md "Plan Board"): the Screen's patch on one
  // board by id, keeping no words of the file (appBoardSourcePatch): its name and its tab's name are stored empty, so
  // no title is in the Space. Counted under the board's own kind (`Element · Changed · Diagram-board`).
  const setAppBoardSourceOf = (id: string, source: ScreenSource, kind: AppBoardKind) =>
    makeShapePatcher({
      currentSelectionIds: () => new Set([id]),
      commit,
      matches: isAppBoardShape,
    })(appBoardSourcePatch(source), kind.charAt(0).toUpperCase() + kind.slice(1));
  // An Avatar Pad's Receptionist (docs/specs/008-canvas/receptionist.md "Asking him to leave"): the menu's switch on
  // the selected pad, and Ask to Leave on his pad by id. Here clears the flag; leaving sets it.
  const receptionistPatch = (here: boolean) => ({ receptionistLeft: here ? undefined : true });
  const setReceptionistSelected = makeShapePatcher({
    currentSelectionIds,
    commit,
    matches: (kind) => kind === 'avatar-pad',
  });
  const setPadReceptionistSelected = (here: boolean) =>
    setReceptionistSelected(receptionistPatch(here), 'AvatarPad');
  const setPadReceptionistOf = (id: string, here: boolean) =>
    makeShapePatcher({
      currentSelectionIds: () => new Set([id]),
      commit,
      matches: (kind) => kind === 'avatar-pad',
    })(receptionistPatch(here), 'AvatarPad');
  // A Jukebox's source (docs/specs/009-elements/social-pieces.md); undefined clears it.
  const patchJukeboxes = makeShapePatcher({
    currentSelectionIds,
    commit,
    matches: (kind) => kind === 'jukebox',
  });
  const setJukeboxSourceSelected = (source: string | undefined) =>
    patchJukeboxes({ jukeboxSource: source }, 'Jukebox');

  // A Window's View (docs/specs/009-elements/room-builder.md "Its View"): on every selected window, Auto clearing it.
  const patchWindows = makeShapePatcher({
    currentSelectionIds,
    commit,
    matches: (kind) => kind === 'window',
  });
  const setWindowViewSelected = (view: WindowView) => patchWindows(windowViewPatch(view), 'Window');

  return {
    setChairFacingSelected,
    turnSelected,
    setRoomDoorSelected: setRoomDoor,
    setRoomWallsSelected: setRoomWalls,
    setRoomFloorSelected: setRoomFloor,
    setRoomFloorColourSelected: setRoomFloorColour,
    setRoomWallLookSelected: setRoomWallLook,
    setPieceTypeSelected,
    setStageSelected,
    setScreenSourceSelected,
    setScreenSourceOf,
    setAppBoardSourceOf,
    setPadReceptionistSelected,
    setPadReceptionistOf,
    setJukeboxSourceSelected,
    setWindowViewSelected,
  };
}
