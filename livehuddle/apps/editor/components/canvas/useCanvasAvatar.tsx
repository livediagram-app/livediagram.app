'use client';

import { answerMachine } from '@/lib/machine-answer';
import { isStandingSeatShape } from '@livehuddle/document';
import { useSeatStatus } from './useSeatStatus';
import { useStoreSlice } from '@liveworkspace/workbench/hooks/ui/useStoreSlice';
import { joinStores } from '@liveworkspace/workbench/lib/state-store';
import { useAvatarPose } from '@livehuddle/avatar/hooks/useAvatarPose';
import type { AvatarPose } from '@livehuddle/avatar/pose';
import type { SeatHolder } from '@livehuddle/avatar/seat-claims';
import {
  peerAvatarRowsOf,
  readPeerAvatarRows,
  usePeerAvatarSlice,
} from '@/hooks/collab/usePeerRows';
import type { PeerAvatar, PeerRowsSource } from '@/lib/peer-motion';
import type { AccessLevel } from '@livehuddle/api-schema';
import { speakingStageId } from './collab/speaking-stage';
import {
  sameSitters,
  seatedPeer,
  seatsOnBoard,
  sittersByChair,
} from '@livehuddle/avatar/chair-sitters';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createSittersSource } from './chair-sitters-source';
import {
  DEFAULT_BUTTON_MODE,
  callStages,
  isBoxed,
  roomZones,
  type ShapeElement,
} from '@livehuddle/document';
import { stageStanders } from '@/lib/calls/stage-presence';
import { track } from '@/lib/telemetry';
import { useAvatarSpeech } from '@livehuddle/avatar/hooks/useAvatarSpeech';
import { useSpeechBubbles } from '@livehuddle/avatar/speech-store';
import { avatarScale } from '@livehuddle/avatar/config';
import { useAvatarActionKeys } from '@livehuddle/avatar/hooks/useAvatarActionKeys';
import { useAvatarWalk } from '@livehuddle/avatar/hooks/useAvatarWalk';
import { avatarSpawnFromButton, type AvatarPoint } from '@livehuddle/avatar/walk';
import { seatsACharacter, drinkFromNow, type DrinkKind } from '@livehuddle/document';
import { closePods } from '@livehuddle/avatar/pod';

// Which machine a drink came from, as the telemetry names it (docs/specs/009-elements/office.md "Telemetry").
const DRINK_TELEMETRY: Record<DrinkKind, string> = {
  water: 'WaterCooler',
  coffee: 'CoffeeMachine',
  juice: 'DrinksCabinet',
  soda: 'DrinksFridge',
};
import { seatOnArrival } from '@livehuddle/avatar/seat-claims';
import { useSeatYield } from '@livehuddle/avatar/hooks/useSeatYield';
import { useAvatarConfig } from '@livehuddle/avatar/hooks/useAvatarConfig';
import type { Reaction } from '@livehuddle/document';
import { usePortalTravel } from '@/components/canvas/portal-travel';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import type { RemoteAvatarRow } from '@/lib/presence-rows';
import { useAssignRef, useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { loadAvatarSpeechLayer } from '@/lib/editor-deferred-code';
import { bindAvatar } from '@/lib/avatar-bindings';
import { useWalkIn } from './useWalkIn';
import { useSeatedScreenFrame } from './useSeatedScreenFrame';
import { useSeatZoom } from './useSeatZoom';
import { useWayfinding } from './wayfinding/useWayfinding';

// This editor's facts for Avatar mode (lib/avatar-bindings.ts), before any of it renders: every avatar view and
// hook is reached through the canvas, which loads this module first.
bindAvatar();

type CanvasAvatarInput = {
  props: CanvasProps;
  // Peers' characters (lib/peer-motion): read here only as by-value facts and when a handler runs, so a peer's step
  // never renders the canvas (docs/specs/008-canvas/canvas-performance.md "Walking renders the characters, not the
  // canvas"); CanvasCharactersLayer subscribes to them.
  peers: PeerRowsSource;
  canvasTool: CanvasProps['canvasTool'];
  elements: CanvasProps['elements'];
  mainRef: CanvasProps['mainRef'];
  wrapperRef: React.RefObject<HTMLDivElement | null>;
  // The view's offset, read when the walk or the Walk In needs it: a pan renders nothing
  // (docs/specs/008-canvas/blueprints/viewport-store.md "Inside the canvas").
  readViewportOffset: () => { x: number; y: number };
  viewportZoom: number;
  setViewportOffset: CanvasProps['setViewportOffset'];
};

// The canvas's avatar (docs/specs/008-canvas/avatar-mode.md): the walking character and its look, status and
// bursts, speech bubbles, the chairs it and every peer sit in, shoves from peers, what it stands on, and portal
// travel (docs/specs/009-elements/portal-element.md). Composed into Canvas, which draws what it returns.
export function useCanvasAvatar({
  props,
  peers,
  canvasTool,
  elements,
  mainRef,
  wrapperRef,
  readViewportOffset,
  viewportZoom,
  setViewportOffset,
}: CanvasAvatarInput) {
  // Avatar mode (docs/specs/008-canvas/avatar-mode.md): the walking character's position / facing / step
  // frame, its click-to-walk entry point, and the camera follow. Owns its own
  // rAF loop, dormant unless the tool is active.
  // The character's gender / clothing / hair / size (docs/specs/008-canvas/avatar-mode.md), persisted per
  // browser. Owned here because both the sprite and the avatar palette (down in
  // CanvasChrome) read it, and it outlives any one walk.
  const avatarLook = useAvatarConfig({ active: canvasTool === 'avatar' });
  // Where the next entry into Avatar mode should place the character, when it
  // was entered by pressing a button on the canvas. Cleared once used, so a
  // later entry from the palette spawns at the viewport centre as before.
  const avatarSpawnRef = useRef<AvatarPoint | null>(null);
  // Opening walking from a Walk In button sets the same one-shot spot (docs/specs/008-canvas/avatar-mode.md
  // "Opening walking"); declared before the walk, whose entry reads it.
  useWalkIn({
    walkIn: props.walkIn,
    scale: avatarScale(avatarLook.config.size),
    spawnAtRef: avatarSpawnRef,
    mainRef,
    wrapperRef,
    viewportZoom,
    readViewportOffset,
    setViewportOffset,
  });
  // Pressing an Avatar Pad (docs/specs/009-elements/avatar-pad.md "Pressing it") starts the walk on that pad.
  const avatarSpawnPadRef = useRef<string | null>(null);
  const pressAvatarPad = (element: ShapeElement) => {
    avatarSpawnPadRef.current = element.id;
    props.onPressAvatarPad?.(element);
  };
  const pressModeButton = (element: ShapeElement) => {
    // The whole figure just below the button, centred on it, and only for a press that enters the mode.
    const spawn = avatarSpawnFromButton(
      element,
      element.mode ?? DEFAULT_BUTTON_MODE,
      canvasTool,
      avatarScale(avatarLook.config.size),
    );
    if (spawn) avatarSpawnRef.current = spawn;
    props.onPressModeButton?.(element);
  };
  // Declared before the hook that fills it: the walk hook's chair callback
  // needs `sitOn`, which the same hook returns (see enterPortalRef below for
  // the identical knot).
  // The burst the avatar panel has asked for, if any (docs/specs/008-canvas/avatar-mode.md "Reactions").
  // Ephemeral: nothing is stored and nothing is replayed.
  const [avatarBurst, setAvatarBurst] = useState<{ reaction: Reaction; seed: number } | null>(null);
  const avatarBurstSeq = useRef(0);
  // A character walks among what is drawn.
  const walkElements = elements;
  // The seat you sat on as of the last render: the walk below returns it and takes the status it sets, so the status
  // reads it one render behind, caught up during render (never an effect) as soon as the walk reports a change.
  const [statusSeat, setStatusSeat] = useState<string | null>(null);
  // Your status in Avatar mode (docs/specs/008-canvas/avatar-mode.md "Status"), cleared on leaving it, with the status a
  // seat piece sets laid over it while you sit there (docs/specs/009-elements/workday-pieces.md "Statuses a piece sets").
  const [avatarStatus, setAvatarStatus] = useSeatStatus(
    canvasTool === 'avatar',
    statusSeat,
    walkElements,
  );
  // Which peers sit where (docs/specs/009-elements/chair.md "Occupancy is presence"), by value: a walking peer sits
  // nowhere, so their steps change none of it.
  const seatHolders = usePeerAvatarSlice(peers, seatHoldersOf, sameSeatHolders);
  // An Office Pod whose two seats peers hold has its door shut (docs/specs/009-elements/office.md "Office Pod"): the
  // walk's copy of the board says so, so its doorway blocks. The same array while no pod is full.
  // Keyed on who sits where, by value: a new walk scene would rebuild the walls and the route grid.
  const seatedKey = useMemo(
    () =>
      seatHolders
        .flatMap((peer) => (peer.seatedOn ? [peer.seatedOn] : []))
        .sort()
        .join('\n'),
    [seatHolders],
  );
  const walkScene = useMemo(
    () =>
      closePods(
        walkElements,
        seatedKey ? seatedKey.split('\n').map((seatedOn) => ({ seatedOn })) : [],
      ),
    [walkElements, seatedKey],
  );
  // The standing peers' feet as they are now: read from a timer after landing (the hello wave), so through a ref, not
  // the presence this render had (a guest's list of who is here comes a moment after the pad does).
  const peersNow = useRef(peers);
  useLayoutEffect(() => {
    peersNow.current = peers;
  }, [peers]);
  const readStandingPeers = useCallback(
    () =>
      readPeerAvatarRows(peersNow.current)
        .filter((peer) => !peer.avatar.seatedOn)
        .map((peer) => ({ x: peer.avatar.x, y: peer.avatar.y })),
    [],
  );
  const avatar = useAvatarWalk({
    active: canvasTool === 'avatar',
    // livehuddle's camera keeps the character in the middle (docs/specs/008-canvas/avatar-mode.md "The camera").
    camera: 'centred',
    config: avatarLook.config,
    status: avatarStatus,
    onToggleGender: avatarLook.toggleGender,
    elements: walkScene,
    mainRef,
    wrapperRef,
    readViewportOffset,
    viewportZoom,
    setViewportOffset,
    spawnAtRef: avatarSpawnRef,
    spawnPadRef: avatarSpawnPadRef,
    resumeKey: props.activeTabId,
    onPresence: props.onAvatarPresence,
    peers: props.avatarPeers,
    // Arriving on a pad beside whoever stands on it (avatar-pad.md "Somebody on the pad already"); a seated peer is on
    // a seat, not the pad.
    readOthers: readStandingPeers,
    // Walking the character into a portal travels through it (docs/specs/009-elements/portal-element.md) — the same
    // action the portal's own click fires.
    onWalkIntoPortal: (element) => enterPortalRef.current(element),
    // Chair (docs/specs/009-elements/chair.md): walking onto one sits the character down, snapped to
    // the seat point so it sits ON the chair rather than wherever it arrived.
    // A desk or a sofa does the same (docs/specs/009-elements/chair.md "Desk and sofa"): a sofa seats
    // the character on the free cushion nearest where it walked in.
    onWalkIntoChair: (element, feet, aim) => {
      if (!seatsACharacter(element.shape)) return;
      // The seat nobody holds nearest the click (or the feet, walked in by keys), facing away from the back (a meeting
      // table's seats each face the table, docs/specs/009-elements/office.md "Meeting Table"); every seat taken stops
      // us beside the piece (docs/specs/009-elements/chair.md "Sitting", "Which seat").
      const arrival = seatOnArrival(
        { ...element, shape: element.shape },
        feet,
        readPeerAvatarRows(peers).map((peer) => peer.avatar),
        aim,
      );
      if ('stopAt' in arrival) avatarRef.current?.stepAside(arrival.stopAt);
      else avatarRef.current?.sitOn(element.id, arrival.sit, arrival.sit.facing, arrival.sit.index);
    },
    // A water cooler or a coffee machine (docs/specs/009-elements/office.md "Using it"): a drink in the hand,
    // and the machine answers on your screen.
    onWalkIntoDrink: (element) => {
      // A Food Truck gives one only while it is open (water-and-transport.md "Food Truck").
      const drink = drinkFromNow(element.shape, new Date());
      if (!drink) return;
      avatarRef.current?.giveDrink(drink);
      answerMachine(element.id);
      track('Canvas', 'Used', DRINK_TELEMETRY[drink]);
    },
  });
  if (avatar.seatedOn !== statusSeat) setStatusSeat(avatar.seatedOn);
  // Who stands rather than sits in what they hold (workday-pieces.md "How each one walks"): the standing seats' ids,
  // once per board change, so drawing each character is one look-up.
  const standingSeats = useMemo(() => {
    const ids = new Set<string>();
    for (const el of walkElements)
      if (el.type === 'shape' && isStandingSeatShape(el.shape)) ids.add(el.id);
    return ids;
  }, [walkElements]);
  const sitsDown = useCallback(
    (seatedOn: string | null | undefined) => !!seatedOn && !standingSeats.has(seatedOn),
    [standingSeats],
  );
  // Sitting facing a Screen frames it with you (docs/specs/008-canvas/avatar-mode.md "The camera", Work Tracker 1427).
  useSeatedScreenFrame({
    active: canvasTool === 'avatar',
    seatedOn: sitsDown(avatar.seatedOn) ? avatar.seatedOn : null,
    poseStore: avatar.poseStore,
    elements: walkElements,
    mainRef,
    viewportZoom,
    readViewportOffset,
    setViewportOffset,
    setViewportZoom: props.setViewportZoom,
  });
  // Ten seconds in a seat eases the view in a step; standing up eases it back (avatar-mode.md "The camera").
  useSeatZoom({
    active: canvasTool === 'avatar',
    seatedOn: sitsDown(avatar.seatedOn) ? avatar.seatedOn : null,
    poseStore: avatar.poseStore,
    elements: walkElements,
    mainRef,
    viewportZoom,
    readViewportOffset,
    setViewportOffset,
    setViewportZoom: props.setViewportZoom,
    following: !!props.followingName,
  });
  // The editor's Fit, entry centring and zoom anchor read the character's live feet through this.
  const noAvatarAtRef = useRef<(() => AvatarPoint | null) | null>(null);
  useAssignRef(props.avatarAtRef ?? noAvatarAtRef, avatar.readPos);
  // A fresh seed each press, so pressing the same reaction twice replays rather than continuing.
  const playAvatarBurst = (reaction: Reaction) => {
    avatarBurstSeq.current += 1;
    setAvatarBurst({ reaction, seed: avatarBurstSeq.current });
    // A burst played, never which (docs/specs/008-canvas/avatar-mode.md "Telemetry").
    track('Canvas', 'Used', 'AvatarReaction');
  };
  // The palette's Actions and React on the keyboard (docs/specs/008-canvas/avatar-mode.md "Keyboard actions").
  useAvatarActionKeys({
    active: canvasTool === 'avatar',
    onReaction: avatar.playReaction,
    onBurst: playAvatarBurst,
  });
  // `sitOn` is returned by the very hook whose callback needs it, so the call
  // goes through a ref — declared above, repointed here, read at arrival time.
  // Same shape as `enterPortalRef` below, for the same reason.
  const avatarRef = useLatest<ReturnType<typeof useAvatarWalk> | null>(avatar);
  // Two people who sat on one seat at once: the later claim stands up beside it
  // (docs/specs/009-elements/chair.md "Occupancy is presence").
  useSeatYield({
    seatedOn: avatar.seatedOn,
    claim: avatar.seatClaim,
    elements: walkElements,
    peers: seatHolders,
    onYield: avatar.stepAside,
  });
  // Speech bubbles (docs/specs/008-canvas/avatar-mode.md "Speech bubbles"): an Editor or a Participant says
  // something above their character's head; everyone on the tab sees it float away.
  const speech = useAvatarSpeech({
    active: canvasTool === 'avatar',
    // The session's own say (docs/specs/013-workspace/share-roles.md): an Editor or a Participant, never by
    // whether the canvas is read-only.
    canSpeak: !!props.takePart,
    placed: avatar.placed,
    readFeet: avatar.readPos,
    scale: avatarScale(avatarLook.config.size),
    tabId: props.activeTabId ?? '',
    onSay: props.onAvatarSay,
  });
  const speechBubbles = useSpeechBubbles();
  // The composer's code fetched as soon as someone who may speak is in the mode, so the first Enter finds it in and
  // the words typed straight after it land in its box, not on the editor's shortcuts.
  useEffect(() => {
    if (speech.speaking) void loadAvatarSpeechLayer();
  }, [speech.speaking]);

  // Who is sitting in each chair, from PRESENCE — never from the document. Our
  // own character plus every peer's, keyed by chair id, so a chair empties by
  // itself the moment its occupant leaves the mode, changes tab or drops off.
  // Kept by value: presence rebuilds the peers' list often (a join, a colour), and a new map would
  // render every element view for chairs nobody sits in.
  // Stages show who stands on them the same way (docs/specs/012-collaboration/meeting-rooms-and-stage.md "The stage shows
  // who is on it"): merged in under the stage's id. Worked out on every step, but kept by value, so a stage re-renders
  // only when who is on it changes.
  const stages = useMemo(() => callStages(elements, roomZones(elements)), [elements]);
  // The stage you speak from, if any: its On Stage badge adds Everyone Can Hear You on your screen
  // (meeting-rooms-and-stage.md "You are told you are on it"). A string, so it changes only on and off a stage.
  const selfLevel: AccessLevel = props.canShareScreen
    ? 'edit'
    : props.takePart
      ? 'participate'
      : 'view';
  // A slice of the pose by value, so the canvas renders when you step on or off a stage, never for a step.
  const inMode = canvasTool === 'avatar';
  const speakingStage = useAvatarPose(
    avatar.poseStore,
    useCallback(
      (pose: AvatarPose) => speakingStageId(inMode ? pose.pos : null, stages, selfLevel),
      [inMode, stages, selfLevel],
    ),
  );
  // Each sitter on the seat they hold (docs/specs/009-elements/chair.md "Occupancy is presence"), so a sofa or a
  // table rings the exact seat, and at their drawn size, so the name pill clears the highest head.
  const seatsOf = useMemo(() => seatsOnBoard(walkElements), [walkElements]);
  const selfScale = avatarScale(avatarLook.config.size);
  // Your pose and the peers' characters read as one, and kept by value (sameSitters): the canvas renders when somebody
  // sits, stands up or steps on or off a stage, never for a step (docs/specs/008-canvas/canvas-performance.md "Walking
  // renders the characters, not the canvas").
  const everyone = useMemo(
    () => joinStores(avatar.poseStore, peers.motion.avatars),
    [avatar.poseStore, peers.motion.avatars],
  );
  const selfColor = props.selfParticipant.color;
  const selectSitters = useCallback(
    ([pose, avatars]: readonly [AvatarPose, ReadonlyMap<string, PeerAvatar>]) => {
      const rows = peerAvatarRowsOf(peers, avatars as Map<string, PeerAvatar>);
      const byChair = sittersByChair(
        {
          name: 'You',
          color: selfColor,
          seatedOn: avatar.seatedOn,
          seat: avatar.seatClaim,
          scale: selfScale,
        },
        rows.map((peer) => seatedPeer(peer)),
        seatsOf,
      );
      const onStage = stageStanders(
        stages,
        pose.pos ? { at: pose.pos, color: selfColor } : null,
        rows.map((peer) => ({
          name: peer.name,
          color: peer.color,
          at: { x: peer.avatar.x, y: peer.avatar.y },
        })),
      );
      for (const [id, standers] of onStage) byChair.set(id, standers);
      return byChair;
    },
    [peers, selfColor, avatar.seatedOn, avatar.seatClaim, selfScale, seatsOf, stages],
  );
  const chairSitters = useStoreSlice(everyone, selectSitters, sameSitters);
  // One source for the life of the canvas, so the element views' memo always holds; each chair reads its own row and
  // re-renders alone when somebody sits in it or stands up (docs/specs/008-canvas/canvas-performance.md, Work Tracker
  // 1185). Written after the commit that worked the sitters out.
  const [sittersOf] = useState(createSittersSource);
  useLayoutEffect(() => sittersOf.set(chairSitters), [sittersOf, chairSitters]);
  // Somebody pushed us (docs/specs/008-canvas/avatar-mode.md): slide along their direction, once per push.
  // Keyed on the sequence number, not the vector, so two identical shoves in a
  // row both land.
  const lastShoveRef = useRef<number | null>(null);
  // `avatar` is a fresh object every render; the shove is the trigger, so the
  // push itself is an effect event.
  const applyShove = useEffectEvent((dx: number, dy: number) => avatar.shove(dx, dy));
  useEffect(() => {
    const shove = props.avatarShove;
    if (!shove || shove.seq === lastShoveRef.current) return;
    lastShoveRef.current = shove.seq;
    applyShove(shove.dx, shove.dy);
  }, [props.avatarShove]);

  // Bounds of whatever the avatar is standing on, for its "you are here" ring.
  const avatarStandingOn = useMemo(() => {
    if (!avatar.standingOnId) return null;
    const el = elements.find((e) => e.id === avatar.standingOnId);
    return el && isBoxed(el) ? { x: el.x, y: el.y, width: el.width, height: el.height } : null;
  }, [avatar.standingOnId, elements]);
  const { enterPortal, resolvePortal } = usePortalTravel({
    elements,
    tabs: props.portalTabs,
    activeTabId: props.activeTabId,
    onFollowLink: props.onFollowLink,
    onTravelToTab: props.onTravelToTab,
    mainRef,
    setViewportOffset,
    teleportTo: avatar.teleportTo,
    loadedTabIds: props.portalTabsLoaded,
    loadTabs: props.onLoadPortalTabs,
  });
  // Portals (docs/specs/009-elements/portal-element.md): the camera centres on the paired portal and the walking
  // character steps out of it — see usePortalTravel.
  //
  // `enterPortal` needs the avatar hook (to place the character) and the hook
  // needs `enterPortal` (for the walk-in), so the callback goes through a ref:
  // declared here, repointed on every render, read at call time.
  const enterPortalRef = useLatest<(from: ShapeElement) => void>(enterPortal);
  // The Directory and the Elevator (docs/specs/009-elements/directory.md, elevator.md): who is where, Walk There, Go
  // and rides, handed to their faces through the portal resolver the element layer already carries.
  const walking = canvasTool === 'avatar';
  const wayfinding = useWayfinding({
    walking,
    activeTabId: props.activeTabId,
    tabs: props.portalTabs,
    loadedTabIds: props.portalTabsLoaded,
    loadFloors: props.onLoadPortalTabs,
    elements,
    avatar,
    enterWalking: () => {
      if (!walking) props.onEnterAvatarMode?.();
    },
    onFollowLink: props.onFollowLink,
    onTravelToTab: props.onTravelToTab,
    mainRef,
    setViewportOffset,
  });
  const resolveFace = useCallback(
    (element: ShapeElement) =>
      // The Signpost and the Team Photo Wall (team-pieces.md) read the same store: the tab's places, who is here.
      element.shape === 'directory' ||
      element.shape === 'elevator' ||
      element.shape === 'stairs' ||
      element.shape === 'signpost' ||
      element.shape === 'photo-wall'
        ? { targetName: null, wayfinding }
        : resolvePortal(element),
    [resolvePortal, wayfinding],
  );
  return {
    avatar,
    avatarBurst,
    avatarLook,
    avatarStandingOn,
    avatarStatus,
    playAvatarBurst,
    pressModeButton,
    pressAvatarPad,
    resolvePortal: resolveFace,
    setAvatarBurst,
    setAvatarStatus,
    sittersOf,
    sitsDown,
    speakingStage,
    speech,
    speechBubbles,
    // For the characters layer: the board the walk sees, each piece's seats and who is where.
    walkElements,
    seatsOf,
    wayfinding,
  };
}

// The peers sitting down, as the seat rules read them (seat-claims SeatHolder): their place only matters for a claim
// an older peer left out.
function seatHoldersOf(rows: readonly RemoteAvatarRow[]): SeatHolder[] {
  const held: SeatHolder[] = [];
  for (const { avatar } of rows) if (avatar.seatedOn) held.push(avatar);
  return held;
}

function sameSeatHolders(a: readonly SeatHolder[], b: readonly SeatHolder[]): boolean {
  return (
    a.length === b.length &&
    a.every((h, i) => {
      const o = b[i]!;
      return (
        h.seatedOn === o.seatedOn &&
        h.x === o.x &&
        h.y === o.y &&
        h.seat?.index === o.seat?.index &&
        h.seat?.at === o.seat?.at &&
        h.seat?.tie === o.seat?.tie
      );
    })
  );
}
