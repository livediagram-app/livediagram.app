'use client';

import {
  cubicleDividerParts,
  festoonParts,
  isTvScreen,
  OUTDOOR_LIGHT_TONES,
  pieceMaterial,
  rugDrawnToSize,
  rugParts,
  type ShapeElement,
} from '@livehuddle/document';
import { AvatarPadView } from '@/components/canvas/collab/AvatarPadView';
import { FenceView } from '@/components/canvas/collab/FenceView';
import { FurnitureView, isFurnitureViewShape } from '@/components/canvas/collab/FurnitureView';
import {
  GardenFenceView,
  GardenSizedView,
  GardenPathView,
  GrassView,
  RoadView,
} from '@/components/canvas/collab/GardenViews';
import { CorridorView, DoorView, WallLineView } from '@/components/canvas/collab/RoomBuilderViews';
import { WindowView } from '@/components/canvas/collab/WindowView';
import { isTransportViewShape, TransportView } from '@/components/canvas/collab/TransportViews';
import { PondView } from '@/components/canvas/collab/PondView';
import { SwimmingPoolView } from '@/components/canvas/collab/SwimmingPoolView';
import { hasSocialFace, SocialFace } from '@/components/canvas/collab/SocialFaces';
import { hasWorkdayFace, WorkdayFace } from '@/components/canvas/collab/WorkdayFaces';
import { hasTeamFace, TeamFace } from '@/components/canvas/collab/TeamFaces';
import { hasWhiteboardFace, WhiteboardFace } from '@/components/canvas/collab/WhiteboardFace';
import { GatheringFace, hasGatheringFace } from '@/components/canvas/gathering/GatheringFaces';
import { RoomView, SizedPieceView } from '@/components/canvas/collab/RoomView';
import { RoomSignView } from '@/components/canvas/collab/RoomSignView';
import { ScreenView } from '@/components/canvas/collab/ScreenView';
import { TvView } from '@/components/canvas/collab/TvView';
import { StageView } from '@/components/canvas/collab/StageView';
import { TimerView } from '@/components/canvas/collab/TimerView';
import { useChairSitters, type SittersSource } from './chair-sitters-source';

// The pieces of a Space drawn as art (docs/specs/009-elements/office.md and its neighbours): the one place that
// says which view draws which kind, shared by the canvas (BoxedElementView) and the placement preview
// (docs/specs/010-palette/palette-drag-ghost.md "Placed pieces preview themselves"), so a preview is always the
// piece that lands. A new piece's art goes here.
export function hasPieceArt(kind: string): boolean {
  return (
    isFurnitureViewShape(kind) ||
    // The Pond (docs/specs/009-elements/social-pieces.md), drawn to its size.
    kind === 'pond' ||
    // The Swimming Pool (docs/specs/009-elements/venue-pieces.md), drawn to its size.
    kind === 'swimming-pool' ||
    kind === 'room' ||
    // The Corridor (docs/specs/009-elements/corridor.md), drawn to its size.
    kind === 'corridor' ||
    kind === 'door' ||
    // The Window (docs/specs/009-elements/room-builder.md "Window"), with its light.
    kind === 'window' ||
    // The Wall (docs/specs/009-elements/room-builder.md "Wall"), drawn to its size.
    kind === 'wall' ||
    kind === 'stage' ||
    kind === 'garden-path' ||
    // The Road (docs/specs/009-elements/road.md), drawn to its size.
    kind === 'road' ||
    // The River, Bridge and Train Line (docs/specs/009-elements/water-and-transport.md), drawn to their size.
    isTransportViewShape(kind) ||
    kind === 'grass' ||
    kind === 'garden-fence' ||
    // Festoon Lights (docs/specs/009-elements/outdoor-lights.md), drawn to its size.
    kind === 'festoon-lights' ||
    // The Cubicle Divider (docs/specs/009-elements/cubicle-divider.md), drawn to its size.
    kind === 'cubicle-divider' ||
    kind === 'fence' ||
    kind === 'avatar-pad' ||
    // The Screen and the Room Sign (docs/specs/009-elements/screen-and-room-sign.md): live faces drawn from the
    // call and presence; a preview (no snapshot yet) draws the idle Screen and a Free sign.
    kind === 'screen' ||
    kind === 'room-sign' ||
    // The Timer and Stopwatch (docs/specs/009-elements/timer-and-stopwatch.md): their live clock and controls; a
    // preview draws the idle face with no buttons.
    kind === 'timer' ||
    kind === 'stopwatch'
  );
}

export function PieceArt({
  element,
  stroke,
  fill,
  animClass,
  sittersSource,
  walking = false,
  onPressAvatarPad,
  live = false,
}: {
  element: ShapeElement;
  stroke: string;
  fill: string;
  animClass?: string;
  // Whoever presence says sits in a chair, desk or sofa (docs/specs/009-elements/chair.md), or stands on a stage
  // (docs/specs/012-collaboration/meeting-rooms-and-stage.md "The stage shows who is on it"); absent in a preview.
  // Read here, by this piece alone, so a sit re-renders the chair and not the board (Work Tracker 1185).
  sittersSource?: SittersSource;
  // The viewer is in Avatar mode: a reading piece's whole face opens it in the reader
  // (docs/specs/008-canvas/avatar-mode.md "The reader").
  walking?: boolean;
  // An Avatar Pad is pressable (docs/specs/009-elements/avatar-pad.md "Pressing it"); absent in a preview.
  onPressAvatarPad?: (element: ShapeElement) => void;
  // On the canvas, not a placement preview: a Timer or Stopwatch ticks, chimes and shows its controls.
  live?: boolean;
}) {
  const kind = element.shape;
  const sitters = useChairSitters(sittersSource, element.id);
  // A patterned rug (docs/specs/009-elements/office.md "Rug types") is drawn to its size; the Oval is furniture art.
  if (rugDrawnToSize(element))
    return (
      <SizedPieceView
        parts={rugParts(element.width, element.height, element.variant)}
        width={element.width}
        height={element.height}
        stroke={stroke}
        floor={fill}
        animClass={animClass}
        label="Rug"
      />
    );
  // A chair, a desk or a sofa (docs/specs/009-elements/chair.md "Facing"): the furniture itself, drawn for its
  // facing, plus whoever is sitting in it.
  if (isFurnitureViewShape(kind)) {
    const art = (
      <FurnitureView
        element={element}
        stroke={stroke}
        fill={fill}
        sitters={sitters}
        animClass={animClass}
      />
    );
    // A social piece's live face over its art (docs/specs/009-elements/social-pieces.md): the notice board's notes,
    // the clock's hands, the jukebox's button, the arcade's bubble.
    if (hasSocialFace(kind))
      return (
        <>
          {art}
          <SocialFace element={element} walking={walking} />
        </>
      );
    // A Whiteboard's face (docs/specs/009-elements/whiteboard.md "The face"): its drawing and, walking, its press.
    if (hasWhiteboardFace(kind))
      return (
        <>
          {art}
          <WhiteboardFace element={element} walking={walking} />
        </>
      );
    // A gathering piece's pills (docs/specs/009-elements/gathering-pieces.md): the board, Celebrate, Sing, Water.
    if (hasGatheringFace(kind))
      return (
        <>
          {art}
          <GatheringFace element={element} />
        </>
      );
    // A team piece's face (docs/specs/009-elements/team-pieces.md): the calendar's month, the suggestion box's button.
    if (hasTeamFace(kind))
      return (
        <>
          {art}
          <TeamFace element={element} walking={walking} />
        </>
      );
    // A workday piece's face (docs/specs/009-elements/workday-pieces.md): the reception desk's Welcome, the office dog.
    if (hasWorkdayFace(kind))
      return (
        <>
          {art}
          <WorkdayFace element={element} />
        </>
      );
    return art;
  }
  switch (kind) {
    // A room (office.md "Room"): its floor, walls and doorway; its name is the ordinary label on the back wall.
    case 'room':
      return <RoomView element={element} stroke={stroke} floor={fill} animClass={animClass} />;
    // A Corridor (corridor.md): its floor and the walls down its sides.
    case 'corridor':
      return <CorridorView element={element} stroke={stroke} floor={fill} animClass={animClass} />;
    // A Door (room-builder.md "Door"): a doorway turned onto its wall.
    case 'door':
      return <DoorView element={element} stroke={stroke} floor={fill} animClass={animClass} />;
    // A Window (room-builder.md "Window"): glass in its wall and the light it lets in.
    case 'window':
      return <WindowView element={element} stroke={stroke} floor={fill} animClass={animClass} />;
    // A Wall (room-builder.md "Wall"): its plaster or glass run.
    case 'wall':
      return <WallLineView element={element} stroke={stroke} floor={fill} animClass={animClass} />;
    // A stage (office.md "Stage"): its top, front edge and plate; its name is the ordinary label on the plate.
    case 'stage':
      return (
        <StageView
          element={element}
          stroke={stroke}
          floor={fill}
          animClass={animClass}
          standers={sitters}
        />
      );
    // A garden path, grass and a garden fence (office.md), drawn to their size.
    case 'garden-path':
      return (
        <GardenPathView element={element} stroke={stroke} floor={fill} animClass={animClass} />
      );
    case 'road':
      return <RoadView element={element} stroke={stroke} floor={fill} animClass={animClass} />;
    case 'river':
    case 'bridge':
    case 'train-line':
      return <TransportView element={element} stroke={stroke} floor={fill} animClass={animClass} />;
    case 'festoon-lights':
      return (
        <GardenSizedView
          parts={festoonParts(element.width, element.height)}
          element={element}
          stroke={stroke}
          seat={OUTDOOR_LIGHT_TONES.iron}
          label="Festoon Lights"
          animClass={animClass}
        />
      );
    // A Cubicle Divider (cubicle-divider.md): its fabric panel along its longer side, in its fill when it has one.
    case 'cubicle-divider':
      return (
        <GardenSizedView
          parts={cubicleDividerParts(element.width, element.height)}
          element={element}
          stroke={stroke}
          seat={pieceMaterial('cubicle-divider', element.fillColor)}
          label="Cubicle Divider"
          animClass={animClass}
        />
      );
    case 'pond':
      return <PondView element={element} stroke={stroke} floor={fill} animClass={animClass} />;
    case 'swimming-pool':
      return (
        <SwimmingPoolView element={element} stroke={stroke} floor={fill} animClass={animClass} />
      );
    case 'grass':
      return <GrassView element={element} floor={fill} animClass={animClass} />;
    case 'garden-fence':
      return <GardenFenceView element={element} stroke={stroke} animClass={animClass} />;
    // A fence (fence.md): posts and rails.
    case 'fence':
      return <FenceView element={element} stroke={stroke} animClass={animClass} />;
    // An Avatar Pad (avatar-pad.md): the teleport platform characters start on.
    case 'screen':
      // The TV stands free on its cabinet (screen-and-room-sign.md "TV").
      return isTvScreen(element) ? (
        <TvView element={element} animClass={animClass} />
      ) : (
        <ScreenView element={element} animClass={animClass} />
      );
    case 'room-sign':
      return <RoomSignView element={element} animClass={animClass} />;
    case 'timer':
    case 'stopwatch':
      return <TimerView element={element} live={live} />;
    case 'avatar-pad':
      return (
        <AvatarPadView
          stroke={stroke}
          animClass={animClass}
          onPress={onPressAvatarPad ? () => onPressAvatarPad(element) : undefined}
        />
      );
    default:
      return null;
  }
}
