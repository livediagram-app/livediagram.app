// Avatar mode state (docs/specs/008-canvas/avatar-mode.md), lifted out of Canvas the same way
// useSpotlight is: the click-to-walk handler, the jump, the look toggle, the
// per-frame animation loop, and the camera nudge all read one source of truth.
//
// The avatar lives in CANVAS coordinates (unlike the spotlight beam, which
// is screen-space): it stands ON the canvas, so it has to pan and zoom
// with the content. Position is the FEET, so it stands on the point you
// clicked rather than being centred over it. Nothing here is persisted or
// written to the change log; the only thing that leaves the browser is the
// ephemeral presence snapshot handed to `onPresence` for peers (docs/specs/008-canvas/avatar-mode.md
// Realtime), which the room relays like a cursor.

import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { createStateStore } from '@liveworkspace/workbench/lib/state-store';
import { useAssignRef } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { mergePose, NO_POSE, type AvatarPose } from '../pose';
import { seatsACharacter, type DrinkKind } from '../office-geometry';
import { useModelFootprintsOn } from './useModelFootprintsOn';
import { hasSceneBox, isSceneShape, type AvatarSceneElement } from '../scene';
import {
  clearOfFences,
  fenceReachFor,
  fenceSearchReach,
  fenceSegments,
  sameFences,
  seatSolidBox,
  seatSolidSegments,
  standOffSeat,
  type FenceSegment,
} from '../collision';
import { avatarScale } from '../config';
import { AVATAR_HAND_UP_MS, type AvatarReactionKind } from '../reactions';
import { useAvatarKeys, NO_KEYS_HELD, type AvatarHeldKeys } from './useAvatarKeys';
import { changesSeat, newSeatClaim, seatCountOn, type SeatClaim } from '../seat-claims';
import { avatarBindings } from '../bindings';
import { buildNavGrid, findWalkPath, NAV_CELL, type NavGrid } from '../pathing';
import { steerDirection } from '../walk-stick';
import { useAvatarStick } from './useAvatarStick';
import {
  elementUnderFeet,
  hitTestAvatar,
  AVATAR_JUMP_VELOCITY,
  AVATAR_SHOVE_DISTANCE,
  type AvatarFacing,
  type AvatarPoint,
} from '../walk';
import { NO_FENCES, type UseAvatarWalkOptions } from './avatarWalkTypes';
import { useAvatarWalkArrivals } from './useAvatarWalkArrivals';
import { useAvatarWalkCamera } from './useAvatarWalkCamera';
import { useAvatarWalkEntry } from './useAvatarWalkEntry';
import { useAvatarWalkLoop } from './useAvatarWalkLoop';
import { useAvatarWalkPresence } from './useAvatarWalkPresence';

export { FENCE_SETTLE_MS } from './avatarWalkTypes';

/** How far a point lies outside a box (0 inside it). */
function distToBox(
  p: AvatarPoint,
  b: { x: number; y: number; width: number; height: number },
): number {
  const dx = Math.max(b.x - p.x, 0, p.x - (b.x + b.width));
  const dy = Math.max(b.y - p.y, 0, p.y - (b.y + b.height));
  return Math.hypot(dx, dy);
}

export function useAvatarWalk<E extends AvatarSceneElement>({
  active,
  config,
  status = null,
  onToggleGender,
  elements,
  mainRef,
  wrapperRef,
  viewportOffset,
  readViewportOffset,
  viewportZoom,
  setViewportOffset,
  spawnAtRef,
  resumeKey,
  spawnPadRef,
  onPresence,
  peers,
  readOthers,
  onWalkIntoPortal,
  onWalkIntoChair,
  onWalkIntoReactionPad,
  onWalkIntoDrink,
  camera = 'edge',
}: UseAvatarWalkOptions<E>) {
  // What the sprite draws frame to frame (the feet, facing, step, hop, wave and a reaction's pose), held in a store
  // rather than state (docs/specs/008-canvas/canvas-performance.md "Walking renders the characters, not the canvas";
  // blueprint: avatar-pose-store.md): a step renders what subscribes to it, never the canvas that owns this hook.
  // Its `pos` is null outside the mode; the loop's `posRef` remembers the spot through a detour to another tool
  // (Canvas stays mounted), so coming back finds the avatar where you left it.
  const [poseStore] = useState(() => createStateStore<AvatarPose>(NO_POSE));
  // Whether the mode is on, as the last enter or leave set it: a position set while it is off moves the ref only.
  const activeRef = useRef(false);
  // The facing as last drawn, for the presence snapshots and the seat's turn.
  const facingRef = useRef<AvatarFacing>('down');
  const show = (patch: Partial<AvatarPose>) => {
    if (patch.facing) facingRef.current = patch.facing;
    if (!activeRef.current) return;
    poseStore.set((prev) => mergePose(prev, patch));
  };
  const setPos = (at: AvatarPoint) => show({ pos: at });
  const setFacing = (facing: AvatarFacing) => show({ facing });
  // Chair (docs/specs/009-elements/chair.md): the chair this character is sitting on, or null when
  // standing. Kept in state (the sprite and the presence packet both read it)
  // AND in a ref (the rAF tick and walkTo read it between renders).
  const [seatedOn, setSeatedOn] = useState<string | null>(null);
  // Our claim on the seat (docs/specs/009-elements/chair.md "Occupancy is presence"): which one, when and the
  // tiebreak, so a peer who sat on it at the same moment settles who keeps it the way we do.
  const [seatClaim, setSeatClaim] = useState<SeatClaim | null>(null);
  const claimRef = useRef<SeatClaim | null>(null);
  // A drink in the hand (docs/specs/009-elements/office.md "Using it"): presence, like the seat, and put down
  // after DRINK_HOLD_MS or on leaving the mode.
  // `seq` changes with every drink taken, so taking the same drink again restarts its minute.
  const [drink, setDrink] = useState<{ kind: DrinkKind; seq: number } | null>(null);
  const holdingRef = useRef<DrinkKind | null>(null);

  // Loop-internal state. Refs (not state) because the rAF tick reads and
  // writes these many times between renders.
  const posRef = useRef<AvatarPoint | null>(null);
  // Fences (docs/specs/009-elements/fence.md): the lines the walk may not cross, worked out once per
  // change to the elements rather than per frame.
  // Only while the mode is on: a scan of the whole tab on every edit is wasted when nobody is walking.
  // Turned pieces block where their 3D models stand while the 3D view draws (office-geometry.ts setModelFootprints).
  const model = useModelFootprintsOn();
  const fences = useMemo(
    () => (active ? fenceSegments(elements) : NO_FENCES),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `model` changes what fenceSegments reads
    [active, elements, model],
  );
  // Seats are solid (docs/specs/009-elements/chair.md "Seats are solid"): their boxes, kept apart from the walls (a seat
  // snap and the carry of a sitter measure the walls alone), and the two together, which the walk routes round and
  // steps against. Once per change to the board, never per frame.
  const seatSolids = useMemo(
    () => (active ? seatSolidSegments(elements) : NO_FENCES),
    [active, elements],
  );
  const walkFences = useMemo(
    () => (seatSolids.length > 0 ? fences.concat(seatSolids) : fences),
    [fences, seatSolids],
  );
  // The seat a click-walk is going to sit in, which that walk may pass into, and `through` when no way round reaches
  // it (a seat in the middle of a packed row): that walk then steps against the walls alone, as walks did before.
  const passRef = useRef<{ seat: string | null; through: boolean }>({ seat: null, through: false });
  // The step list with one seat left out, kept while the board and the seat stay the same (the step test indexes a
  // list once, by identity, so a fresh filter every frame would rebuild that index every frame).
  const passFencesRef = useRef<{
    base: readonly FenceSegment[];
    seat: string;
    list: FenceSegment[];
  } | null>(null);
  const stepFences = (): readonly FenceSegment[] => {
    const pass = passRef.current;
    if (pass.through) return fences;
    if (!pass.seat) return walkFences;
    const kept = passFencesRef.current;
    if (kept && kept.base === walkFences && kept.seat === pass.seat) return kept.list;
    const seat = pass.seat;
    const list = walkFences.filter((f) => f.seat !== seat);
    passFencesRef.current = { base: walkFences, seat, list };
    return list;
  };
  const targetRef = useRef<AvatarPoint | null>(null);
  // Finding the way (docs/specs/008-canvas/avatar-mode.md "Finding the way"): the route's legs still to walk after
  // the one `targetRef` holds, and where the walk is going in the end (the click), which sitting and arriving ask.
  const legsRef = useRef<AvatarPoint[]>([]);
  const destRef = useRef<AvatarPoint | null>(null);
  // Where the last click-walk was going, kept past its end (the feet often arrive on a seat as the walk ends) until
  // the keys steer, a push or a teleport moves the character, or a seat is chosen by it: the seat a click on a bench
  // aims at (docs/specs/009-elements/chair.md "Which seat", Work Tracker 706).
  const aimRef = useRef<AvatarPoint | null>(null);
  // The route grid, built when someone walks after the walls changed (never per frame, never while nobody walks).
  // The route grids, built when someone walks after the walls changed (never per frame, never while nobody walks): the
  // walls and seats every walk routes round, and the walls alone for the one walk that passes through to its seat.
  type NavCache = { fences: readonly FenceSegment[]; reach: number; grid: NavGrid | null };
  const navRef = useRef<NavCache | null>(null);
  const wallsNavRef = useRef<NavCache | null>(null);
  const gridFor = (
    list: readonly FenceSegment[],
    cache: { current: NavCache | null },
  ): NavGrid | null => {
    if (list.length === 0) return null;
    const reach = fenceReachFor(avatarScale(config.size));
    const nav = cache.current;
    // By value: an edit that moves no wall (typing on a sticky, a peer dragging a card) makes new lists of the same
    // lines, and the grid built over them still stands rather than being built again (~20 ms on a big office).
    if (nav && nav.reach === reach && sameFences(nav.fences, list)) {
      nav.fences = list;
      return nav.grid;
    }
    const grid = buildNavGrid(list, reach);
    cache.current = { fences: list, reach, grid };
    return grid;
  };
  // The route grid for the walls and seats as they are now: the one already built, else built here (useAvatarWalk
  // builds it ahead in idle time, below, so a click seldom pays for it).
  const navGrid = (): NavGrid | null => gridFor(walkFences, navRef);
  const stopWalk = () => {
    targetRef.current = null;
    legsRef.current = [];
    destRef.current = null;
    passRef.current = { seat: null, through: false };
  };
  const heldRef = useRef<AvatarHeldKeys>({ ...NO_KEYS_HELD });
  // Wakes the animation loop after an action sets it something to do (useAvatarWalkLoop.ts); a no-op off the mode.
  const wakeRef = useRef<() => void>(() => {});
  const travelledRef = useRef(0);
  // Jump physics + when the current wave started (null = not waving).
  const liftRef = useRef(0);
  const jumpVyRef = useRef(0);
  const waveStartRef = useRef<number | null>(null);
  // Which reaction is playing and when it started (performance.now()).
  const reactionRef = useRef<{ kind: AvatarReactionKind; startedAt: number } | null>(null);
  // Portals (docs/specs/009-elements/portal-element.md): the element the feet were on last frame (so a walk-in
  // fires once, on arrival), and the portal the character was just teleported
  // into — ignored until it steps off, so a portal doesn't ping-pong.
  const lastUnderFeetRef = useRef<string | null>(null);
  const arrivedPortalRef = useRef<string | null>(null);
  // A travel's landing (a lift, stairs, a portal, the Directory's Go): where the character stands on the new tab. The
  // entry honours it over the tab's Avatar Pad and its centre (avatar-mode.md "Changing tab"), so a ride never lands
  // on the pad and walks from where it stood on the floor before.
  const arrivalRef = useRef<{ at: AvatarPoint; when: number } | null>(null);
  // Fires once when the current walk target is reached, then clears itself.
  const arriveRef = useRef<(() => void) | null>(null);
  // A turn to make on arriving (walkTo's `face`), set by the arrival and drawn by the loop in that same frame.
  const turnRef = useRef<AvatarFacing | null>(null);
  const seatedRef = useRef<string | null>(null);
  // The costume last published as a standing snapshot; null = nothing published
  // since the mode was entered. Keeps the entry publish to once per change.
  const publishedLookRef = useRef<string | null>(null);
  // A raised hand (docs/specs/008-canvas/avatar-mode.md "Raise Hand"): a held state like the drink, in state for the
  // walker and in a ref for the snapshots.
  const [handUp, setHandUp] = useState(false);
  const handUpRef = useRef(false);
  // The seat in a presence snapshot: the piece, and our claim on it only while seated (a walk sends ~30 a second);
  // and a raised hand, only while it is up.
  const seatFields = () => ({
    seatedOn: seatedRef.current,
    ...(claimRef.current ? { seat: claimRef.current } : null),
    ...(handUpRef.current ? { handUp: true as const } : null),
  });
  // NOTE: posRef is deliberately NOT re-synced from `pos` on every render. The
  // LOOP owns the position; `pos` is a copy for rendering. Assigning
  // `posRef.current = pos` here used to walk the character BACKWARDS whenever
  // two animation frames landed between React commits (the render reset the ref
  // to the older committed position, so the next frame stepped from there
  // again) — which is why a diagonal, where the camera-follow queues extra
  // renders on both axes at once, jittered visibly.
  // The camera: the rects, the edge follow, the centred step and the entry point (useAvatarWalkCamera.ts).
  const { rects, follow, centreStep, viewportCentre } = useAvatarWalkCamera({
    mainRef,
    wrapperRef,
    viewportOffset,
    readViewportOffset,
    viewportZoom,
    setViewportOffset,
  });

  // A walk the entry can start (stepping off someone on the pad), filled in once walkTo exists below.
  const walkAsideRef = useRef<(to: AvatarPoint) => void>(() => {});
  // Entry and leaving the mode (useAvatarWalkEntry.ts).
  useAvatarWalkEntry({
    active,
    setSeatedOn,
    setSeatClaim,
    setDrink,
    poseStore,
    activeRef,
    stopWalk,
    heldRef,
    liftRef,
    jumpVyRef,
    waveStartRef,
    reactionRef,
    wakeRef,
    publishedLookRef,
    onPresence,
    seatedRef,
    claimRef,
    holdingRef,
    posRef,
    setPos,
    setFacing,
    rects,
    viewportCentre,
    viewportZoom,
    config,
    fences: walkFences,
    spawnPadRef,
    spawnAtRef,
    arrivalRef,
    resumeKey,
    elements,
    setViewportOffset,
    follow,
    navGrid,
    readOthers,
    walkAsideRef,
  });

  // Click / tap anywhere on the canvas: walk there. Arrow-key steering wins
  // while keys are held (the walk target would fight it). `onArrive` fires once
  // when the character reaches the point — clicking a PEER walks over and
  // shoves them (docs/specs/008-canvas/avatar-mode.md), and the shove has to land on arrival, not on click.
  // `face`: the way to turn on arriving, toward the piece walked up to (an Arcade Machine, the Reception Desk:
  // avatar-mode.md "Walking up to a piece"), rather than the way the last step happened to go.
  const walkTo = (point: AvatarPoint, onArrive?: () => void, face?: AvatarFacing) => {
    if (steerDirection(heldRef.current)) return;
    // Seated (docs/specs/009-elements/chair.md "Any movement stands you up", Work Tracker #560): a walk anywhere but the
    // piece you sit on stands you up and walks on, in the one gesture. A press on your own seat keeps you in it; a
    // press on another seat of the same piece (a sofa's other cushion) walks you over to it, and arriving there sits
    // you on it as a first press would, or beside the piece when it is taken ("Changing seats", Work Tracker 1562).
    // The feet never leave the piece, so the arrival hook (which fires on a change of what is underfoot) cannot.
    let arrive = onArrive;
    // Changing seats on the piece you sit on: the walk stays inside it (chair.md "Standing up puts you just outside").
    let samePiece: string | null = null;
    if (seatedRef.current) {
      const seated = seatedRef.current;
      if (elementUnderFeet(elements, point) === seated) {
        const el = elements.find((e) => e.id === seated);
        const feet = posRef.current;
        if (
          !el ||
          !feet ||
          !isSceneShape(el) ||
          !seatsACharacter(el.shape) ||
          !hasSceneBox(el) ||
          !changesSeat({ ...el, shape: el.shape }, point, claimRef.current, feet)
        )
          return;
        arrive = () => {
          const at = posRef.current;
          if (!seatedRef.current && at) onWalkIntoChair?.(el, at, point);
          onArrive?.();
        };
        samePiece = seated;
      }
      standUp(samePiece === null);
    }
    // Routed round the walls and seats in the way (findWalkPath); with nothing in the way, the straight line it always
    // was. A press on a seat opens that one piece for this walk (chair.md "Seats are solid"): the route goes round the
    // rest to its side nearest the press, then steps in; when no way round comes near it, the walk goes as walks did
    // before the seats were solid, so a free seat can always be sat in.
    const from = posRef.current;
    const under = samePiece ?? elementUnderFeet(elements, point);
    const goal = under && seatSolidBox(seatSolids, under) ? under : null;
    passRef.current = { seat: goal, through: false };
    let route = from ? findWalkPath(navGrid(), from, point) : [point];
    const end = route[route.length - 1]!;
    if (from && goal && (end.x !== point.x || end.y !== point.y)) {
      const box = seatSolidBox(seatSolids, goal)!;
      const reach = fenceReachFor(avatarScale(config.size));
      if (distToBox(end, box) <= fenceSearchReach(reach) + 2 * NAV_CELL) route = [...route, point];
      else {
        passRef.current = { seat: goal, through: true };
        route = findWalkPath(gridFor(fences, wallsNavRef), from, point);
      }
    }
    targetRef.current = route[0]!;
    legsRef.current = route.slice(1);
    destRef.current = point;
    aimRef.current = point;
    arriveRef.current = face
      ? () => {
          // The loop draws it with the arriving frame, over the last step's facing.
          turnRef.current = face;
          arrive?.();
        }
      : (arrive ?? null);
    wakeRef.current();
  };

  // Take a shove from a peer: slide a short way along their direction. It walks
  // rather than teleports, so both people see the same little stumble, and it
  // drops whatever walk was in progress — being pushed interrupts you.
  // A seated character cannot be pushed (docs/specs/009-elements/chair.md "Sitting"): the push is ignored.
  const shove = (dx: number, dy: number) => {
    const from = posRef.current;
    if (!from || seatedRef.current) return;
    // A direction that is not a number (a hand-made push) would walk the character to NaN for good: ignored.
    const len = Math.hypot(dx, dy);
    if (!Number.isFinite(len) || len === 0) return;
    heldRef.current = { ...NO_KEYS_HELD };
    arriveRef.current = null;
    aimRef.current = null;
    // Direct, never routed: a push is a stumble, not a walk somewhere.
    stopWalk();
    targetRef.current = {
      x: from.x + (dx / len) * AVATAR_SHOVE_DISTANCE,
      y: from.y + (dy / len) * AVATAR_SHOVE_DISTANCE,
    };
    wakeRef.current();
  };

  // Play one of the panel's reactions (docs/specs/008-canvas/avatar-mode.md). It performs ON THE SPOT, so
  // any walk in progress is dropped — sliding through a routine looks like a
  // bug — and re-clicking restarts it rather than queueing.
  const performReaction = (kind: AvatarReactionKind) => {
    stopWalk();
    heldRef.current = { ...NO_KEYS_HELD };
    reactionRef.current = { kind, startedAt: performance.now() };
    wakeRef.current();
    // A move performed, never which (docs/specs/008-canvas/avatar-mode.md "Telemetry").
    avatarBindings.track('Canvas', 'Used', 'AvatarAction');
  };

  // Chair (docs/specs/009-elements/chair.md): sit down. Snaps the feet to the seat point (so the
  // figure sits ON the chair rather than wherever it happened to arrive),
  // turns the figure the way the seat points, drops any walk in progress, and
  // remembers the chair so the sprite draws a seated pose and peers see the
  // seat taken.
  // `index` is which of the piece's seats, carried with when we sat in our claim, and the room is told at once so the
  // seat reads taken before anyone else walks into it.
  // A seat beside a wall snaps the feet clear of the wall's reach (Work Tracker #493), so standing up never leaves
  // the character able to step only away from it.
  const sitOn = (chairId: string, at: AvatarPoint, seatFacing: AvatarFacing, index = 0) => {
    const seat = clearOfFences(at, fences, fenceReachFor(avatarScale(config.size)), true);
    stopWalk();
    arriveRef.current = null;
    heldRef.current = { ...NO_KEYS_HELD };
    posRef.current = seat;
    setPos(seat);
    setFacing(seatFacing);
    seatedRef.current = chairId;
    setSeatedOn(chairId);
    // Sitting down, never where (docs/specs/009-elements/chair.md "Telemetry").
    avatarBindings.track('Canvas', 'Used', 'Sit');
    // The claim says how many seats the piece has, so a table that later grows or shrinks reads the seat it was
    // (chair.md "A table that loses seats").
    const claim = newSeatClaim(index, undefined, undefined, seatCountOn(elements, chairId));
    claimRef.current = claim;
    setSeatClaim(claim);
    // Remembered as "what the feet are on" so standing up and staying put
    // doesn't immediately re-seat the character.
    lastUnderFeetRef.current = chairId;
    publishIdle(seat, seatFacing);
  };

  const unseat = () => {
    seatedRef.current = null;
    claimRef.current = null;
    setSeatedOn(null);
    setSeatClaim(null);
  };

  // Standing up frees the seat for everyone at once, not at the next heartbeat, and puts you just outside the piece
  // (chair.md "Standing up puts you just outside the piece"): a step off the edge of its box nearest your seat, clear
  // of the walls, so the move that stood you up never walks out through the piece. `out` false keeps the feet where
  // they are (changing seats on the same piece).
  const standUp = (out = true) => {
    const seat = seatedRef.current;
    if (!seat) return;
    unseat();
    let at = posRef.current;
    const box = out && at ? seatSolidBox(seatSolids, seat) : null;
    if (at && box) {
      const reach = fenceReachFor(avatarScale(config.size));
      at = standOffSeat(box, at, walkFences, reach);
      posRef.current = at;
      setPos(at);
      lastUnderFeetRef.current = elementUnderFeet(elements, at);
    }
    if (at) publishIdle(at);
  };

  // Stop at a point without walking there (docs/specs/009-elements/chair.md "Sitting"): beside a piece whose seats are
  // all taken, or beside a seat a peer sat in first. Stands up if seated, drops any walk, and does not count as
  // arriving on whatever is under the new spot, so stepping aside never seats you somewhere else.
  // The spot is put clear of any wall it lands beside (Work Tracker #493), as an entry is.
  const stepAside = (to: AvatarPoint) => {
    const point = clearOfFences(to, fences, fenceReachFor(avatarScale(config.size)));
    stopWalk();
    arriveRef.current = null;
    heldRef.current = { ...NO_KEYS_HELD };
    if (seatedRef.current) unseat();
    posRef.current = point;
    setPos(point);
    lastUnderFeetRef.current = elementUnderFeet(elements, point);
    publishIdle(point);
  };

  // Space: hop, and wave the flag for the hop plus a short tail. Ignored
  // while already airborne so the jump can't be re-triggered mid-flight.
  const jump = () => {
    if (liftRef.current > 0) return;
    jumpVyRef.current = AVATAR_JUMP_VELOCITY;
    liftRef.current = 0.001; // off the ground, so the loop takes over
    waveStartRef.current = performance.now();
    wakeRef.current();
  };

  // Right-click ON the character toggles male / female (docs/specs/008-canvas/avatar-mode.md). Returns
  // true when the press actually landed on the figure, so the caller knows
  // whether the right-click was consumed. The hit box follows the Size choice.
  const toggleLookAt = (point: AvatarPoint): boolean => {
    const feet = posRef.current;
    if (!feet || !hitTestAvatar(feet, point, liftRef.current, avatarScale(config.size)))
      return false;
    onToggleGender();
    return true;
  };

  useAvatarKeys({
    active,
    heldRef,
    // Steering cancels a click-walk so the two never pull in opposite
    // directions.
    onSteer: () => {
      stopWalk();
      aimRef.current = null;
      // An arrow key stands you up and walks on (docs/specs/009-elements/chair.md "Any movement stands you up"); keys
      // typed into a field never reach here (useAvatarKeys' isTypingTarget guard).
      standUp();
      // The arrow is held as this returns: the loop's first frame reads it.
      wakeRef.current();
    },
    onJump: jump,
  });
  // The touch walk stick (avatar-mode.md "Walking", blueprints/walk-stick.md): steers as the arrows do, the same
  // steer standing you up.
  useAvatarStick({
    active,
    heldRef,
    onSteer: () => {
      stopWalk();
      aimRef.current = null;
      standUp();
    },
    wakeRef,
  });

  // The animation loop (useAvatarWalkLoop.ts).
  useAvatarWalkLoop({
    active,
    posRef,
    heldRef,
    targetRef,
    destRef,
    legsRef,
    arriveRef,
    turnRef,
    stopWalk,
    stepFences,
    config,
    status,
    camera,
    reactionRef,
    liftRef,
    jumpVyRef,
    waveStartRef,
    travelledRef,
    facingRef,
    holdingRef,
    rects,
    centreStep,
    follow,
    show,
    onPresence,
    seatFields,
    wakeRef,
  });

  // The standing and idle snapshots, the drink and the heartbeat (useAvatarWalkPresence.ts).
  const { standingOnId, isActive, publishIdle, giveDrink } = useAvatarWalkPresence({
    active,
    config,
    status,
    onPresence,
    peers,
    elements,
    fences,
    poseStore,
    publishedLookRef,
    facingRef,
    seatFields,
    holdingRef,
    posRef,
    heldRef,
    targetRef,
    liftRef,
    waveStartRef,
    reactionRef,
    seatedRef,
    setPos,
    drink,
    setDrink,
  });

  // Raise Hand (docs/specs/008-canvas/avatar-mode.md "Raise Hand"): a press raises it, the next lowers it, and any
  // other Behaviour lowers it before it plays. Up or down is told to the room at once unless a performance under way
  // is already publishing (its next packet carries it).
  const setHand = (up: boolean) => {
    if (handUpRef.current === up) return;
    handUpRef.current = up;
    setHandUp(up);
    if (posRef.current && activeRef.current && !reactionRef.current && !targetRef.current)
      publishIdle(posRef.current);
  };
  const lowerHand = useEffectEvent(() => setHand(false));
  useEffect(() => {
    if (!handUp) return;
    // Leaving the mode lowers it; else it comes down by itself after AVATAR_HAND_UP_MS.
    const t = window.setTimeout(() => lowerHand(), active ? AVATAR_HAND_UP_MS : 0);
    return () => window.clearTimeout(t);
  }, [handUp, active]);
  const playReaction = (kind: AvatarReactionKind) => {
    if (kind === 'raise-hand') {
      setHand(!handUpRef.current);
      avatarBindings.track('Canvas', 'Used', 'AvatarAction');
      return;
    }
    if (handUpRef.current) {
      handUpRef.current = false;
      setHandUp(false);
    }
    performReaction(kind);
  };

  // Portals (docs/specs/009-elements/portal-element.md): drop the character at a point (the far portal's threshold),
  // without walking there. `arrivedPortalId` is remembered so standing in the exit
  // portal doesn't immediately trigger it again.
  // `travel`: a jump to another tab (a lift, stairs, the Directory's Go), whose landing the next entry keeps.
  const teleportTo = (point: AvatarPoint, arrivedPortalId?: string, travel = false) => {
    stopWalk();
    aimRef.current = null;
    heldRef.current = { ...NO_KEYS_HELD };
    posRef.current = point;
    setPos(point);
    arrivalRef.current = travel ? { at: point, when: performance.now() } : null;
    arrivedPortalRef.current = arrivedPortalId ?? null;
    lastUnderFeetRef.current = arrivedPortalId ?? null;
    // A jump on this tab is told to the room at once (portal-element.md "Travelling"): nothing else would until the
    // next step or heartbeat, so peers, and the call's hearing, kept the character where it left. Travel says
    // nothing here: the packet would carry the tab being left.
    if (!travel && activeRef.current) publishIdle(point);
  };

  // Carried with a seat, and arriving on a piece (useAvatarWalkArrivals.ts).
  useAvatarWalkArrivals({
    active,
    isActive,
    standingOnId,
    elements,
    fences,
    config,
    seatedRef,
    claimRef,
    posRef,
    facingRef,
    destRef,
    aimRef,
    lastUnderFeetRef,
    arrivedPortalRef,
    setPos,
    setFacing,
    publishIdle,
    setSeatClaim,
    stepAside,
    onWalkIntoPortal,
    onWalkIntoChair,
    onWalkIntoReactionPad,
    onWalkIntoDrink,
  });

  // The entry's walk aside, handed over in an insertion effect (before any effect of the commit runs), never while
  // rendering: a ref declared earlier, to break the cycle between the entry and the walk (react-state-and-effects.md).
  useAssignRef(walkAsideRef, (to: AvatarPoint) => walkTo(to));

  return {
    // What the sprite draws frame to frame (AvatarSelfWalker subscribes to it; useAvatarPose takes a slice).
    poseStore,
    // In the mode with a position: changes when the character appears or goes, never for a step.
    placed: isActive,
    // The live position (the loop owns it), for handlers and the editor's Fit and zoom anchor; null outside the mode.
    readPos: () => (active ? posRef.current : null),
    // The walls and footprints the walk keeps to, for a click that picks where to stand (a crowded front, front-spot.ts).
    readFences: () => walkFences,
    standingOnId: isActive ? standingOnId : null,
    seatedOn,
    seatClaim,
    holding: active ? (drink?.kind ?? null) : null,
    // Whether your hand is raised (Raise Hand), for the walker and the Actions card's pressed state.
    handUp: active && handUp,
    giveDrink,
    sitOn,
    standUp: () => standUp(),
    stepAside,
    walkTo,
    jump,
    playReaction,
    teleportTo,
    toggleLookAt,
    shove,
  };
}
