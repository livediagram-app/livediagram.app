// Entering and leaving Avatar mode (useAvatarWalk.ts, docs/specs/008-canvas/avatar-mode.md): where the character
// appears, what leaving resets, and the route grid built ahead in idle time. Called by useAvatarWalk in its place.

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { mergePose, type AvatarPose } from '../pose';
import type { DrinkKind } from '../office-geometry';
import type { AvatarSceneElement } from '../scene';
import { fenceReachFor, type FenceSegment } from '../collision';
import { freeSpawnPoint, spawnBody, spawnHalfWidth } from '../spawn-point';
import { avatarScale, type AvatarConfig } from '../config';
import { NO_KEYS_HELD, type AvatarHeldKeys } from './useAvatarKeys';
import { freePadSpot, padEntry, type AvatarPadBox } from '../pad';
import type { SeatClaim } from '../seat-claims';
import { avatarBindings } from '../bindings';
import type { NavGrid } from '../pathing';
import { viewportOffsetCentredOn, type AvatarFacing, type AvatarPoint } from '../walk';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { StateStore } from '@liveworkspace/workbench/lib/state-store';
import type { AvatarSnapshot, HeldDrink, PlayingReaction, WalkRects } from './avatarWalkTypes';

/** How long a travel's landing stays the entry's start (a tab switch re-entering the walk soon after). */
const ARRIVAL_FRESH_MS = 4000;
/** How long a walk on to a tab still loading waits for its pieces before it stays where it arrived. */
const TAB_LOAD_WAIT_MS = 5000;

/**
 * How long after landing on the pad the character waves hello (docs/specs/009-elements/avatar-pad.md "A wave on
 * arrival"): once the 3D arrival's overview has held and its zoom is settling on the character (arrival-intro.ts,
 * 500 ms hold and 1400 ms zoom), so the wave is seen close up.
 */
export const PAD_WAVE_DELAY_MS = 1600;

export function useAvatarWalkEntry<E extends AvatarSceneElement>({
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
  fences,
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
}: {
  active: boolean;
  setSeatedOn: Dispatch<SetStateAction<string | null>>;
  setSeatClaim: Dispatch<SetStateAction<SeatClaim | null>>;
  setDrink: Dispatch<SetStateAction<HeldDrink | null>>;
  poseStore: StateStore<AvatarPose>;
  activeRef: RefObject<boolean>;
  stopWalk: () => void;
  heldRef: RefObject<AvatarHeldKeys>;
  liftRef: RefObject<number>;
  jumpVyRef: RefObject<number>;
  waveStartRef: RefObject<number | null>;
  reactionRef: RefObject<PlayingReaction | null>;
  /** Wakes the walk loop, so a reaction started from here plays. */
  wakeRef?: RefObject<() => void>;
  publishedLookRef: RefObject<string | null>;
  onPresence?: (snapshot: AvatarSnapshot | null) => void;
  seatedRef: RefObject<string | null>;
  claimRef: RefObject<SeatClaim | null>;
  holdingRef: RefObject<DrinkKind | null>;
  posRef: RefObject<AvatarPoint | null>;
  setPos: (at: AvatarPoint) => void;
  setFacing: (facing: AvatarFacing) => void;
  rects: () => WalkRects | null;
  viewportCentre: () => AvatarPoint | null;
  viewportZoom: number;
  config: AvatarConfig;
  fences: FenceSegment[];
  spawnPadRef?: React.MutableRefObject<string | null>;
  spawnAtRef?: React.MutableRefObject<AvatarPoint | null>;
  arrivalRef?: React.MutableRefObject<{ at: AvatarPoint; when: number } | null>;
  resumeKey?: string | undefined;
  elements: readonly E[];
  setViewportOffset: (offset: AvatarPoint) => void;
  follow: (at: AvatarPoint, r: WalkRects) => void;
  navGrid: () => NavGrid | null;
  readOthers?: () => readonly AvatarPoint[];
  walkAsideRef?: RefObject<(to: AvatarPoint) => void>;
}) {
  // Entry: spawn at the viewport centre, or keep the remembered spot when it
  // is still on screen (so a quick detour to Select doesn't teleport the
  // avatar, but panning away (or switching tabs) gives you a fresh one at
  // hand instead of one stranded off-screen).
  // The body reads the live viewport (rects, centre, zoom) at the moment `active` flips, as an effect
  // event, so a zoom or pan never re-runs it (which would needlessly re-spawn).
  //
  // Leaving the mode drops any walk / hop in progress (the position stays) and
  // vacates the chair, like disconnecting does. What render shows of that is
  // reset while rendering, keyed on `active`; the loop's refs and the
  // publish to peers are reset by the effect below.
  // The hello wave waiting to play after landing on the pad, cancelled by leaving the mode.
  const waveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelWave = () => {
    if (waveTimerRef.current !== null) clearTimeout(waveTimerRef.current);
    waveTimerRef.current = null;
  };
  // Waves hello once the view has come to it, unless it has already set off, sat down or started another move.
  const waveOnLanding = (at: AvatarPoint, pad?: AvatarPadBox) => {
    cancelWave();
    waveTimerRef.current = setTimeout(() => {
      waveTimerRef.current = null;
      const now = posRef.current;
      if (!activeRef.current || reactionRef.current || seatedRef.current) return;
      if (!now || now.x !== at.x || now.y !== at.y) return;
      // Somebody's presence came in after we landed and they stand right here (a guest's list of who is on the tab
      // arrives a moment after the pad does): step off beside them first, then wave (avatar-pad.md "Somebody on the pad
      // already").
      if (pad && readOthers) {
        const to = freePadSpot(pad, readOthers());
        if (to.x !== at.x || to.y !== at.y) {
          walkAsideRef?.current(to);
          waveOnLanding(to);
          return;
        }
      }
      reactionRef.current = { kind: 'wave', startedAt: performance.now() };
      wakeRef?.current();
    }, PAD_WAVE_DELAY_MS);
  };
  useEffect(() => cancelWave, []);
  // The key the character was last left on (avatar-mode.md "Where it appears on entry"): a detour to Edit and back on
  // the same tab resumes there.
  const leftOnRef = useRef<string | undefined>(undefined);
  // When an entry found the tab with no pieces yet (performance.now()), else 0: the arrival runs again as they come.
  const awaitingRef = useRef(0);
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (!active) {
      setSeatedOn(null);
      setSeatClaim(null);
      setDrink(null);
    }
  }
  const enterOrLeave = useEffectEvent((isActive: boolean) => {
    if (!isActive) {
      if (activeRef.current) leftOnRef.current = resumeKey;
      awaitingRef.current = 0;
      cancelWave();
      // Nothing drawn: the walk, hop, wave and reaction end with the mode, and the spot stays in the ref.
      poseStore.set((prev) =>
        mergePose(prev, { pos: null, walking: false, lift: 0, wave: null, pose: null }),
      );
      activeRef.current = false;
      stopWalk();
      heldRef.current = { ...NO_KEYS_HELD };
      liftRef.current = 0;
      jumpVyRef.current = 0;
      waveStartRef.current = null;
      reactionRef.current = null;
      publishedLookRef.current = null;
      // Tell peers to drop our character.
      onPresence?.(null);
      seatedRef.current = null;
      claimRef.current = null;
      holdingRef.current = null;
      return;
    }
    activeRef.current = true;
    awaitingRef.current = 0;
    // The remembered spot shows again; the entry below may move it.
    if (posRef.current) setPos(posRef.current);
    const r = rects();
    const centre = viewportCentre();
    const onScreen = (p: AvatarPoint) => {
      if (!r) return false;
      const sx = r.wrapper.left + p.x * viewportZoom;
      const sy = r.wrapper.top + p.y * viewportZoom;
      return sx >= r.main.left && sx <= r.main.right && sy >= r.main.top && sy <= r.main.bottom;
    };
    // Put down clear of the fences and room walls it lands beside (docs/specs/009-elements/fence.md "What does not
    // walk"): a spawn inside a wall's reach otherwise opened held there, where a click past the wall did nothing
    // (Work Tracker #437). One put down in a wall itself stays, free to walk off either side. One that would appear inside
    // a footprint (a pool's water, a plant's pot) appears on the nearest free floor instead (Work Tracker #610), a body's
    // height below any water.
    const reach = fenceReachFor(avatarScale(config.size));
    // A body's height clear below water (a pool, a pond), tallest hair and the coping included, at the character's
    // size (Work Tracker 706, 800).
    const body = spawnBody(avatarScale(config.size));
    // And half its width clear beside water (Work Tracker 800).
    const half = spawnHalfWidth(avatarScale(config.size));
    const place = (point: AvatarPoint) => {
      const clear = freeSpawnPoint(point, fences, reach, body, half);
      posRef.current = clear;
      setPos(clear);
      setFacing('down');
    };
    // A travel just landed the character (a lift, stairs, a portal): it starts there, on the new tab, over the pad.
    const arrival = arrivalRef?.current ?? null;
    if (arrivalRef) arrivalRef.current = null;
    if (arrival && performance.now() - arrival.when < ARRIVAL_FRESH_MS) {
      if (spawnPadRef) spawnPadRef.current = null;
      if (spawnAtRef) spawnAtRef.current = null;
      posRef.current = arrival.at;
      setPos(arrival.at);
      waveOnLanding(arrival.at);
      return;
    }
    // An Avatar Pad on the tab (docs/specs/009-elements/avatar-pad.md "Starting on the pad") is the board's
    // entrance: it wins over the button and the remembered spot, and the view comes to it when it is off screen.
    const pressedPad = spawnPadRef?.current ?? null;
    if (spawnPadRef) spawnPadRef.current = null;
    // Back from a detour to Edit on the same tab: the character carries on where it was left while that is on screen
    // (the owner, 2026-11-30: popping into Edit to move a chair must not send you back to reception). A press on a
    // pad or a button is a fresh instruction and still wins.
    const left = leftOnRef.current;
    leftOnRef.current = undefined;
    const kept = posRef.current;
    if (
      !pressedPad &&
      !spawnAtRef?.current &&
      resumeKey !== undefined &&
      left === resumeKey &&
      kept &&
      onScreen(kept)
    ) {
      if (freeSpawnPoint(kept, fences, reach, body, half) !== kept) place(kept);
      return;
    }
    const pressed = pressedPad ? elements.filter((el) => el.id === pressedPad) : [];
    const entry = padEntry(pressed.length > 0 ? pressed : elements, centre, onScreen);
    if (entry) {
      if (spawnAtRef) spawnAtRef.current = null;
      // Beside whoever stands on it already, never on top of them.
      place(readOthers ? freePadSpot(entry.pad, readOthers()) : entry.feet);
      if (entry.recentre && r) {
        setViewportOffset(
          viewportOffsetCentredOn(
            { ...entry.feet, width: 0, height: 0 },
            { width: r.main.width, height: r.main.height },
          ),
        );
      }
      waveOnLanding(posRef.current!, entry.pad);
      avatarBindings.track('Canvas', 'Used', 'AvatarPadArrival');
      return;
    }
    // A button asked for the character HERE: honour it even if the remembered
    // position is still on screen, since the press is a fresh instruction.
    const requested = spawnAtRef?.current ?? null;
    if (requested) {
      if (spawnAtRef) spawnAtRef.current = null;
      place(requested);
      // A low Walk In put it within the follow margin of an edge, or just past it (feet under the bottom-right
      // cluster or the tab bar): the view comes just far enough to bring it in, as the walk's camera follow does (Work
      // Tracker #484). Opening walking sets the same spot before its fit, which replaces this and judges the view again.
      if (r) follow(posRef.current!, r);
      return;
    }
    // Nothing on the tab yet and nothing asked for (a share link or a reload walking before its pieces arrive): it
    // stands in the middle for now and arrives again as they come, so it still lands on the pad (QA 2026-11-30: a guest
    // opening Level 2 stood in a meeting room). A button's spot, or a pad placed later, never moves it.
    awaitingRef.current = elements.length === 0 ? performance.now() : 0;
    if (!centre) return;
    const current = posRef.current;
    if (!(current && onScreen(current))) place(centre);
    // The remembered spot stays, unless a wall or a piece was put beside it or on it while the mode was off.
    else if (freeSpawnPoint(current, fences, reach, body, half) !== current) place(current);
  });
  useEffect(() => {
    enterOrLeave(active);
  }, [active]);
  // Walking on to another tab (the tab bar, a tab link; avatar-mode.md "Changing tab") is a fresh arrival there: the
  // spot on the tab you left could be inside a wall or a chair here, so the character arrives as any entry does (its
  // Avatar Pad, else the middle of the view). A travel's landing (a lift, the stairs) still wins, as it arrives with
  // the switch.
  // A tab still loading has no pieces yet: the arrival runs again as they come, so it still lands on the pad.
  const keyRef = useRef(resumeKey);
  const arriveOnNewTab = useEffectEvent(() => {
    if (!activeRef.current) return;
    enterOrLeave(false);
    leftOnRef.current = undefined;
    posRef.current = null;
    enterOrLeave(true);
  });
  useEffect(() => {
    if (keyRef.current === resumeKey) return;
    keyRef.current = resumeKey;
    arriveOnNewTab();
  }, [resumeKey]);
  const loaded = elements.length > 0;
  useEffect(() => {
    const since = awaitingRef.current;
    if (!loaded || since === 0) return;
    awaitingRef.current = 0;
    if (performance.now() - since < TAB_LOAD_WAIT_MS) arriveOnNewTab();
  }, [loaded]);
  // Build the route grid while the browser is idle after the walls change (docs/specs/008-canvas/avatar-mode.md
  // "Finding the way"), so the next click routes at once: ~13 ms on a 100-room board, once per change, never per frame.
  const prebuild = useEffectEvent(() => {
    navGrid();
  });
  useEffect(() => {
    if (!active || fences.length === 0) return;
    const idle = globalThis.requestIdleCallback;
    if (idle) {
      const handle = idle(() => prebuild(), { timeout: 1000 });
      return () => globalThis.cancelIdleCallback(handle);
    }
    const handle = setTimeout(() => prebuild(), 200);
    return () => clearTimeout(handle);
  }, [active, fences, config.size]);
}
