'use client';

import { InSpace3DOverlay } from '@/components/canvas/space-3d/Space3DOverlay';
import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useViewportOf } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import type { View } from '@liveworkspace/workbench/lib/viewport-store';
import { AvatarWalker } from '@livehuddle/avatar/components/AvatarWalker';
import { AvatarSelfWalker } from '@livehuddle/avatar/components/AvatarSelfWalker';
import { AvatarPadArrivals } from '@livehuddle/avatar/components/AvatarPadArrivals';
import { useAvatarPadArrivals } from '@livehuddle/avatar/hooks/useAvatarPadArrivals';
import { useAvatarPose } from '@livehuddle/avatar/hooks/useAvatarPose';
import { poseFeet, poseWalking } from '@livehuddle/avatar/pose';
import { avatarStatusLabel, parseAvatarStatus } from '@livehuddle/avatar/status';
import { peerChipBearers, seatedChipShifts } from '@livehuddle/avatar/chair-sitters';
import { useChipWidthOf } from '@livehuddle/avatar/chip-widths';
import type { AvatarPoint } from '@livehuddle/avatar/walk';
import { isDrinkKind } from '@livehuddle/avatar/office-geometry';
import { headPoint } from '@livehuddle/avatar/speech';
import { avatarScale, peerAvatarConfig } from '@livehuddle/avatar/config';
import { reactionPose } from '@livehuddle/avatar/reactions';
import { ReactionBurst } from '@/components/canvas/ReactionBurst';
import { ReceptionistLayer } from './receptionist/ReceptionistLayer';
import { GatheringLayer } from './gathering/GatheringLayer';
import { PieceBubbleHost } from './PieceBubbleLayer';
import { RECEPTIONIST_LOOK } from '@/lib/receptionist/receptionist-look';
import { CallBubbles, useCallBubbleRects } from '@/components/calls/CallBubbles';
import { TalkingBars } from '@/components/calls/TalkingBars';
import { HearingRing } from '@/components/calls/HearingRing';
import { RaisedHands } from '@/components/calls/RaisedHands';
import { useCanvasCall } from '@/components/calls/useCanvasCall';
import { MiniViewHost } from '@/components/calls/mini-view/MiniViewHost';
import { useQuietForDoNotDisturb } from '@/lib/sounds/quiet';
import { usePieceMoments } from '@/components/canvas/collab/usePieceMoments';
import { useSocialPieces } from '@/components/canvas/collab/useSocialPieces';
import { useWhiteboardsNear } from '@/lib/whiteboard/near-whiteboard';
import { useWorkdayPieces } from '@/lib/office/useWorkdayPieces';
import { useTableGameScene } from '@/lib/table-games/useTableGameScene';
import { usePeerAvatarRows } from '@/hooks/collab/usePeerRows';
import { useCoarseMotion } from '@/hooks/collab/useCoarseMotion';
import { callPlacesOf } from '@/lib/calls/call-places';
import { loadAvatarSpeechLayer } from '@/lib/editor-deferred-code';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import type { Element as CanvasElement } from '@livehuddle/document';
import {
  builtIn3D,
  seatBehind,
  ENCLOSING_KINDS,
  seatLift,
  standsIn3D,
  standsRaised,
} from '@/lib/space-3d/space-3d-pieces';
import { seatRowBox } from '@/lib/space-3d/space-3d-rows';
import { turnQuarter } from '@/lib/space-3d/space-3d-turn';
import { spaceWalls } from '@/lib/space-3d/space-3d-walls';
import { wallLiftAt, wallsTallerThanFigures } from '@/lib/space-3d/space-3d-wall-lift';
import { useSpace3DTurn } from '@/components/canvas/space-3d/useSpace3DView';
import { useWayfindingPeople } from './wayfinding/useWayfindingPeople';
import { useFocusLights } from '@/lib/office/focus-lights';
import type { useCanvasAvatar } from './useCanvasAvatar';

// Speech bubbles (docs/specs/008-canvas/avatar-mode.md "Speech bubbles") load the first time somebody speaks:
// nothing on the canvas needs them before then.
const AvatarSpeechLayer = dynamic(loadAvatarSpeechLayer, { ssr: false });

// The footprint a burst is scaled against when it comes from the avatar panel rather than a pad: roughly a character,
// so the particles read as thrown by a person rather than by whatever size of pad last set one off.
const AVATAR_BURST_PX = 120;

const wholeView = (v: View) => v;

// Your own chip's key in the chip spread: no peer id is empty.
const SELF_CHIP = '';
// The Receptionist's chip's key: no peer id starts with a NUL.
const HOST_CHIP = '\u0000receptionist';
const HOST_SCALE = avatarScale(RECEPTIONIST_LOOK.size);

type CanvasAvatar = ReturnType<typeof useCanvasAvatar>;

// Every character on the tab and what rides on them (docs/specs/008-canvas/canvas-performance.md "Walking renders the
// characters, not the canvas"; blueprint: avatar-pose-store.md): the only part of the canvas that follows a step,
// yours or a peer's. It subscribes to your feet and the peers' characters, runs what reacts to where everyone stands
// (proximity audio, the pieces you walk up to, the pad beams, the game seats, who is where), and draws the
// characters, the hearing ring, the talking bars, raised hands, call bubbles and speech bubbles; what follows where
// everyone stands as a fact reads the coarse copy, not every frame. Inside the canvas's
// transformed wrapper, after the element layer, so the characters pan and zoom with the canvas and stand in front of
// what they walk over. Peers' characters draw whether or not you walk.
export function CanvasCharactersLayer({
  props,
  canvasAvatar,
  mainSize,
}: {
  props: CanvasProps;
  canvasAvatar: CanvasAvatar;
  mainSize: { width: number; height: number };
}) {
  const {
    avatar,
    avatarBurst,
    avatarLook,
    avatarStandingOn,
    avatarStatus,
    setAvatarBurst,
    sitsDown,
    speech,
    speechBubbles,
    walkElements,
    seatsOf,
    wayfinding,
  } = canvasAvatar;
  const { canvasTool } = props;
  const inMode = canvasTool === 'avatar';
  const remoteAvatars = usePeerAvatarRows(props.peers);
  // Your feet: null outside the mode. A hop, a wave or a reaction in place renders your character alone.
  const feet = useAvatarPose(avatar.poseStore, poseFeet);
  // The 3D view's sitter nudge (docs/specs/008-canvas/3d-view.md "Pieces stand up"): each sitter's piece by id, built
  // once per board change, so a seat's front edge is a lookup.
  const piecesById = useMemo(() => {
    const byId = new Map<string, Extract<CanvasElement, { type: 'shape' }>>();
    for (const el of props.elements) if (standsIn3D(el)) byId.set(el.id, el);
    return byId;
  }, [props.elements]);
  // The Stages a character stands up on (3d-view.md "A stage stands up"), once per board change.
  const stageBoxes = useMemo(
    () =>
      props.elements.filter(
        (el): el is Extract<CanvasElement, { type: 'shape' }> =>
          el.type === 'shape' && el.shape === 'stage',
      ),
    [props.elements],
  );
  // A table built row by row lifts its sitter to the chair or bench they are on (3d-view.md "Tables are built").
  // Turned (3d-view.md "Turning the camera"), a built table lies flat (no lift), and the lift follows the camera's side.
  const turn = useSpace3DTurn();
  const seatBox = (seatedOn: string, at: { x: number; y: number }) => {
    const piece = piecesById.get(seatedOn);
    if (!piece || !builtIn3D(piece)) return piece;
    return turnQuarter(turn) === 0 ? seatRowBox(piece, at) : null;
  };
  // The walls a standing figure leans into (3d-view.md "Against a wall"), once per board change while you walk.
  const figureWalls = useMemo(
    () => (inMode ? wallsTallerThanFigures(spaceWalls(props.elements)) : []),
    [inMode, props.elements],
  );
  // A sitter's lift is their seat's; one standing with a wall just behind is drawn towards the camera clear of it.
  const liftOf = (
    seatedOn: string | null | undefined,
    at: { x: number; y: number } | null,
    scale: number,
  ) =>
    seatedOn && at
      ? seatLift(seatBox(seatedOn, at), at, turn)
      : wallLiftAt(figureWalls, at, turn, scale);
  // Behind an enclosing piece (a Phone Booth seen from its back), the whole sitter is hidden, not just their legs.
  const behindOf = (
    seatedOn: string | null | undefined,
    at: { x: number; y: number } | null,
  ): boolean | 'whole' => {
    if (!seatedOn || !at || !seatBehind(seatBox(seatedOn, at), at, turn)) return false;
    const piece = piecesById.get(seatedOn);
    return piece?.type === 'shape' && ENCLOSING_KINDS.has(piece.shape) ? 'whole' : true;
  };
  const { zoom: viewportZoom, offset: viewportOffset } = useViewportOf(wholeView);
  // The coarse copy (blueprint: peer-motion-store.md "The coarse copy"): everyone's characters and your feet at most
  // 10 times a second while people walk, at once when someone appears, leaves, sits, stands or crosses a wall or a
  // stage's edge. What follows positions as a fact reads it; what draws a character reads the frames.
  const places = callPlacesOf(props.elements);
  const { remoteAvatars: coarseAvatars, feet: coarseFeet } = useCoarseMotion(
    props.peers,
    avatar.poseStore,
    places,
  );

  // The social pieces (docs/specs/009-elements/social-pieces.md): the jukebox whose area you stand in plays for you,
  // and the arcade machine you stand at asks for a coin.
  useSocialPieces({ active: inMode, feet, elements: walkElements });
  // The Whiteboard you stand at shows its Draw bubble (docs/specs/009-elements/whiteboard.md "The face").
  useWhiteboardsNear({ active: inMode, feet, elements: walkElements });
  // Piece moments (docs/specs/009-elements/piece-moments.md): a tree, a pond or a fire you walk right up to now and
  // then plays a small moment, on your screen alone.
  usePieceMoments({ active: inMode, feet, elements: walkElements });
  // The workday pieces (docs/specs/009-elements/workday-pieces.md): the reception desk you stand at welcomes you.
  useWorkdayPieces({ active: inMode, feet, elements: walkElements });
  // The Focus Lights and the Hot Desks' status dots (docs/specs/009-elements/team-pieces.md "Focus Light"): who sits at
  // each desk and their status, from the coarse copy, so a step costs nothing.
  useFocusLights({
    elements: walkElements,
    peers: coarseAvatars,
    self: inMode
      ? {
          name: props.selfParticipant.name,
          status: avatarStatus ?? null,
          seatedOn: avatar.seatedOn ?? null,
        }
      : null,
  });
  // Arrival beams on an Avatar Pad (docs/specs/009-elements/avatar-pad.md "The arrival"), yours and every peer's.
  const padArrivals = useAvatarPadArrivals({
    selfPlaced: avatar.placed,
    readSelf: avatar.readPos,
    selfColor: props.selfParticipant.color,
    peers: coarseAvatars,
    elements: walkElements,
  });
  // The game pieces (docs/specs/009-elements/social-pieces.md "A game"): who sits at each and may play, and the room.
  useTableGameScene({
    tabId: props.activeTabId ?? '',
    selfId: props.selfParticipant.id,
    selfColor: props.selfParticipant.color,
    seatedOn: avatar.seatedOn,
    seatClaim: avatar.seatClaim,
    takePart: !!props.takePart,
    peers: coarseAvatars,
    seatsOf,
    send: props.onCallSignal,
  });
  // Who is where, for the Directory, the Signpost and the Team Photo Wall (docs/specs/009-elements/directory.md).
  useWayfindingPeople({
    store: wayfinding.store,
    activeTabId: props.activeTabId,
    elements: props.elements,
    self: props.selfParticipant,
    selfConfig: avatarLook.config,
    selfFeet: inMode ? coarseFeet : null,
    remoteAvatars: coarseAvatars,
    tabPresence: props.tabPresence,
  });
  const selfScale = avatarScale(avatarLook.config.size);
  // Proximity audio (docs/specs/012-collaboration/proximity-audio.md): the call and its equaliser.
  const call = useCanvasCall({
    props,
    remoteAvatars,
    canvasTool,
    avatar: {
      pos: feet,
      walkTo: avatar.walkTo,
      seatedOn: avatar.seatedOn,
      standUp: avatar.standUp,
    },
    avatarScale: selfScale,
    viewport: {
      offset: viewportOffset,
      zoom: viewportZoom,
      width: mainSize.width,
      height: mainSize.height,
    },
    doNotDisturb: avatarStatus === 'dnd',
    coarse: { remoteAvatars: coarseAvatars, pos: coarseFeet },
  });
  // Do Not Disturb quiets the join and leave chimes and the nudge too (join-and-leave-sounds.md "Settings").
  useQuietForDoNotDisturb(avatarStatus === 'dnd');
  // Neighbours' chips spread so none covers another (docs/specs/008-canvas/avatar-mode.md "Seated neighbours' chips
  // never cover each other", "Standing neighbours' chips"): everyone sitting or standing still, the Receptionist while
  // he stands, and your own status chip while you sit or stand still wearing one, each at its measured width
  // (chip-widths.ts). Only chips within reach of another move.
  const selfWalking = useAvatarPose(avatar.poseStore, poseWalking);
  const selfSeated = !!avatar.seatedOn;
  const selfChipAt = inMode && (selfSeated || !selfWalking) ? feet : null;
  // Where the Receptionist stands, from his own layer: set as he stops and cleared as he sets off, never per frame.
  const [hostAt, setHostAt] = useState<AvatarPoint | null>(null);
  // Each chip's measured width, a new reader as chips are measured, so the spread runs again with the new widths.
  const chipWidthOf = useChipWidthOf();
  const chipShifts = useMemo(() => {
    // A walker is passed over before anything is parsed, so a room of walkers costs a flag read each per frame.
    const bearers = peerChipBearers(remoteAvatars);
    if (selfChipAt && avatarStatus)
      bearers.push({
        key: SELF_CHIP,
        x: selfChipAt.x,
        y: selfChipAt.y,
        scale: selfScale,
        seated: selfSeated,
        still: !selfSeated,
        name: '',
        status: avatarStatusLabel(avatarStatus),
      });
    if (inMode && hostAt)
      bearers.push({
        key: HOST_CHIP,
        x: hostAt.x,
        y: hostAt.y,
        scale: HOST_SCALE,
        seated: false,
        still: true,
        name: 'Receptionist',
      });
    return seatedChipShifts(bearers, chipWidthOf);
  }, [remoteAvatars, selfChipAt, avatarStatus, selfScale, selfSeated, inMode, hostAt, chipWidthOf]);
  // Where the camera and screen bubbles were laid out, so speech bubbles rise clear of them.
  const callBubbleRects = useCallBubbleRects();
  // You, as the mini view's first row (avatar-mode.md "The mini view"): new only when your look or status changes.
  const selfName = props.selfParticipant.name;
  const selfColour = props.selfParticipant.color;
  const miniSelf = useMemo(
    () => ({ name: selfName, color: selfColour, config: avatarLook.config, status: avatarStatus }),
    [selfName, selfColour, avatarLook.config, avatarStatus],
  );

  return (
    <>
      {/* Where people can hear you while you talk, on the floor under every character, unless Settings
        turned it off (docs/specs/012-collaboration/proximity-audio.md "Your hearing ring"). */}
      {props.settings.hearingRing !== false ? <HearingRing {...call.ring} /> : null}
      {remoteAvatars.map((peer) => {
        // Parsed, not trusted: an older peer omits the costume entirely and
        // a future one may send an option this build doesn't know.
        const config = peerAvatarConfig(peer.avatar.config);
        return (
          <AvatarWalker
            key={peer.id}
            pos={{ x: peer.avatar.x, y: peer.avatar.y }}
            facing={peer.avatar.facing}
            config={config}
            walking={peer.avatar.walking}
            stepFrame={peer.avatar.stepFrame}
            lift={peer.avatar.lift}
            wave={peer.avatar.wave}
            seated={sitsDown(peer.avatar.seatedOn)}
            // Parsed, not trusted: anything but a known drink draws an empty hand.
            holding={isDrinkKind(peer.avatar.holding) ? peer.avatar.holding : null}
            // Exactly `true` only: anything else is a hand down.
            handUp={peer.avatar.handUp === true}
            status={parseAvatarStatus(peer.avatar.status)}
            // Replayed locally from the kind + elapsed time in their packet, by
            // the same pure function the sender used (docs/specs/008-canvas/avatar-mode.md).
            pose={
              peer.avatar.reaction
                ? reactionPose(peer.avatar.reaction.kind, peer.avatar.reaction.elapsedMs)
                : null
            }
            shirt={peer.color}
            name={peer.name}
            standingOn={null}
            glideMs={peer.glideMs}
            chipShift={chipShifts.get(peer.id)}
            seatLift={liftOf(peer.avatar.seatedOn, peer.avatar, avatarScale(config.size))}
            seatBehind={behindOf(peer.avatar.seatedOn, peer.avatar)}
            raised={standsRaised(stageBoxes, peer.avatar)}
          />
        );
      })}
      {/* The Receptionist (docs/specs/008-canvas/receptionist.md): the host by the tab's Avatar Pad, drawn while you
        walk. Owns his own clock, so his frames redraw his layer alone. */}
      {inMode ? (
        <ReceptionistLayer
          active
          elements={props.elements}
          arrivals={padArrivals}
          self={feet}
          zoom={viewportZoom}
          onStanding={setHostAt}
          walls={figureWalls}
          chipShift={chipShifts.get(HOST_CHIP)}
        />
      ) : null}
      {/* A reaction burst (docs/specs/008-canvas/avatar-mode.md "Reactions") thrown around the character,
        at its canvas point, so it pans and zooms with the canvas it is celebrating. */}
      {feet && avatarBurst ? (
        <div
          className="pointer-events-none absolute"
          style={{ left: feet.x, top: feet.y, width: 0, height: 0 }}
        >
          <ReactionBurst
            reaction={avatarBurst.reaction}
            seed={avatarBurst.seed}
            // The character's own footprint, so the burst is scaled to a
            // person rather than to whatever pad happened to throw it.
            width={AVATAR_BURST_PX}
            height={AVATAR_BURST_PX}
            onDone={() => setAvatarBurst(null)}
          />
        </div>
      ) : null}
      {/* Your character, subscribed to its whole pose: a hop or a wave in place renders it alone. */}
      <AvatarSelfWalker
        poseStore={avatar.poseStore}
        config={avatarLook.config}
        seated={sitsDown(avatar.seatedOn)}
        holding={avatar.holding}
        handUp={avatar.handUp}
        status={avatarStatus}
        shirt={props.selfParticipant.color}
        standingOn={avatarStandingOn}
        chipShift={chipShifts.get(SELF_CHIP)}
        seatLift={liftOf(avatar.seatedOn, feet, selfScale)}
        seatBehind={behindOf(avatar.seatedOn, feet)}
        raised={standsRaised(stageBoxes, feet)}
      />
      {/* Who is talking, near and far (docs/specs/012-collaboration/proximity-audio.md "The talking equaliser"). */}
      <InSpace3DOverlay>
        <TalkingBars {...call.bars} />
      </InSpace3DOverlay>
      {/* Raised hands beside the heads, each a Let Speak for whoever may (meeting-rooms-and-stage.md). */}
      <InSpace3DOverlay>
        <RaisedHands {...call.hands} />
      </InSpace3DOverlay>
      {/* The mini view (docs/specs/008-canvas/avatar-mode.md "The mini view"): drawn into its own window while it is
        open, from the coarse copy, so a step renders nothing there. */}
      <MiniViewHost
        rows={coarseAvatars}
        self={miniSelf}
        tabId={props.activeTabId ?? ''}
        doNotDisturb={avatarStatus === 'dnd'}
      />
      {/* Camera and screen bubbles above the characters (docs/specs/012-collaboration/video-and-screen-bubbles.md). */}
      <InSpace3DOverlay>
        <CallBubbles {...call.bubbles} rectsRef={callBubbleRects} />
      </InSpace3DOverlay>
      {/* Arrival beams on an Avatar Pad (docs/specs/009-elements/avatar-pad.md), over the characters. */}
      <AvatarPadArrivals arrivals={padArrivals} />
      {/* The proximity bubbles of the piece you stand at (Insert Coin, Welcome), over every character and its chip
        (PieceBubbleLayer, Work Tracker 793). */}
      {/* In the 3D view they stand up over their piece in the overlay, sharp and never under the floor (the owner,
          2026-11-18: the reception desk's Welcome "is broken in 3d"). */}
      <InSpace3DOverlay>
        <PieceBubbleHost />
      </InSpace3DOverlay>
      {/* The gathering pieces (docs/specs/009-elements/gathering-pieces.md): the Balloons' crowd and banner, the
        garden's minutes, and the karaoke lyrics on the nearest Screen, drawn through the piece bubbles' host. */}
      <GatheringLayer
        active={inMode}
        elements={walkElements}
        selfX={coarseFeet?.x ?? null}
        selfY={coarseFeet?.y ?? null}
        selfOn={avatar.seatedOn ?? null}
        peers={coarseAvatars}
        takePart={!!props.takePart}
      />
      {/* Speech bubbles, in front of every character: yours and everyone's, and the composer above your
          own head while you type. Raised over the chips of a spread row (z-[1]) and the piece bubbles (z-[2]). */}
      <InSpace3DOverlay>
        {speechBubbles.length > 0 || speech.composerOpen ? (
          <div data-space-3d-group="" className="pointer-events-none absolute left-0 top-0 z-[3]">
            <AvatarSpeechLayer
              bubbles={speechBubbles}
              activeTabId={props.activeTabId ?? ''}
              zoom={viewportZoom}
              view={{
                offsetX: viewportOffset.x,
                width: mainSize.width,
                offsetY: viewportOffset.y,
                height: mainSize.height,
              }}
              peers={remoteAvatars}
              self={{ name: props.selfParticipant.name, colour: props.selfParticipant.color }}
              // Speech rises clear of camera and screen bubbles (video-and-screen-bubbles.md "Close together").
              obstacles={callBubbleRects}
              composer={
                speech.composerOpen && feet
                  ? {
                      head: headPoint(feet, selfScale),
                      coolingDown: speech.coolingDown,
                      onSend: (text) => speech.send(text, 'composer'),
                      onCancel: speech.closeComposer,
                    }
                  : null
              }
            />
          </div>
        ) : null}
      </InSpace3DOverlay>
    </>
  );
}
