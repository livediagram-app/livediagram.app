// The seat camera (docs/specs/008-canvas/avatar-mode.md "Settling into a seat brings you closer"): one hook for every
// seat you sit in. A second after you sit the view eases to the seat's view (lib/office/seat-camera.ts: a step closer,
// or the Screen ahead and you together); standing up eases back from wherever the view is to the zoom you sat down
// with, centred on you as you walk off. One ease for both ways, interruptible from its current view; it never snaps
// and never frames anything on the way out. Runs on sitting down, its one timer and standing up, never on a step: the
// ease is an animation frame loop only while it moves.
import { useEffect, useRef, type Dispatch, type Ref, type SetStateAction } from 'react';
import type { Element } from '@livehuddle/document';
import type { AvatarPose } from '@livehuddle/avatar/pose';
import type { AvatarPoint } from '@livehuddle/avatar/walk';
import type { StateStore } from '@liveworkspace/workbench/lib/state-store';
import type { ViewPose } from '@liveworkspace/workbench/lib/viewport-glide';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { SELF_MEDIA_ID } from '@/lib/calls/calls-media-store';
import { meetingLive } from '@/lib/office/meeting-live';
import { screenAhead, type FrameBox } from '@/lib/office/seated-screen-frame';
import {
  centredOn,
  easeSeatView,
  SEAT_CAMERA,
  seatCameraSkips,
  seatCameraView,
} from '@/lib/office/seat-camera';

// A zoom within this of another is the same zoom (a float compare would be brittle).
const SAME_ZOOM = 0.001;

/** The Screens whose room you stand in now, as the Screens themselves work it out (meeting-live.ts). */
export function screensInYourRoom(elements: readonly Element[]): FrameBox[] {
  const out: FrameBox[] = [];
  for (const el of elements) {
    if (el.type !== 'shape' || el.shape !== 'screen') continue;
    const live = meetingLive(el.id);
    if (live && 'inside' in live && live.inside.some((p) => p.id === SELF_MEDIA_ID))
      out.push({ x: el.x, y: el.y, width: el.width, height: el.height });
  }
  return out;
}

export function useSeatCamera(input: {
  // Avatar mode is on.
  active: boolean;
  // The seat you sit in (null standing, or in a seat you stand in).
  seatedOn: string | null;
  poseStore: StateStore<AvatarPose>;
  elements: readonly Element[];
  mainRef: Ref<HTMLElement>;
  viewportZoom: number;
  readViewportOffset: () => AvatarPoint;
  setViewportOffset: (offset: AvatarPoint) => void;
  setViewportZoom: Dispatch<SetStateAction<number>>;
  // You are following someone's view (follow-me-viewport.md): theirs wins.
  following: boolean;
}): void {
  const latest = useLatest(input);
  // The zoom you sat down with, kept from seat to seat and through a way out still running (sitting again mid-way
  // goes back to it); cleared once the view is back at it, or when nothing moved.
  const homeRef = useRef<number | null>(null);
  // The seat camera moved the view off `homeRef` and has not yet put it back.
  const movedRef = useRef(false);
  // The way in, once it started: the zoom it aims at, and `landed` once there (a zoom read before then is its own).
  const inRef = useRef<{ set: number; landed: boolean } | null>(null);
  const stopRef = useRef<() => void>(() => {});
  useEffect(() => () => stopRef.current(), []);

  const { active, seatedOn } = input;
  useEffect(() => {
    const l = latest.current;
    const set = (v: ViewPose) => {
      latest.current.setViewportZoom(v.zoom);
      latest.current.setViewportOffset(v.offset);
    };
    const done = () => {
      homeRef.current = null;
      movedRef.current = false;
    };
    if (!active) {
      // Leaving the mode frames the tab; nothing to put back.
      done();
      inRef.current = null;
      stopRef.current();
      return;
    }
    if (!seatedOn) {
      const home = homeRef.current;
      const eased = inRef.current;
      inRef.current = null;
      if (home === null) return;
      // Up within the settle: nothing moved, nothing to put back.
      if (!movedRef.current) {
        done();
        return;
      }
      stopRef.current();
      // Zoomed by hand after the way in landed: that zoom holds, and the walking camera brings you back.
      if (eased?.landed && Math.abs(l.viewportZoom - eased.set) > SAME_ZOOM) {
        done();
        return;
      }
      const main = l.mainRef && 'current' in l.mainRef ? l.mainRef.current : null;
      const view = main ? { width: main.offsetWidth, height: main.offsetHeight } : null;
      const from = { zoom: l.viewportZoom, offset: l.readViewportOffset() };
      // Back to the zoom you sat with, centred on your feet as they are on each frame: the walk that stood you up
      // carries on under it, so the way out never fights the walking camera.
      const to = (): ViewPose => {
        const pos = latest.current.poseStore.get().pos;
        return {
          zoom: home,
          offset: pos && view ? centredOn(pos, view) : latest.current.readViewportOffset(),
        };
      };
      stopRef.current = easeSeatView(from, to, set, done);
      return;
    }
    // Sitting down again while a way out runs stops it where it is: the next way in starts from that view.
    if (movedRef.current && !inRef.current) stopRef.current();
    // Seat to seat keeps the zoom from before the first, and a way in already run.
    if (homeRef.current === null) homeRef.current = l.viewportZoom;
    if (inRef.current) return;
    const sat = l.viewportZoom;
    const timer = window.setTimeout(() => {
      const now = latest.current;
      const main = now.mainRef && 'current' in now.mainRef ? now.mainRef.current : null;
      const pose = now.poseStore.get();
      const home = homeRef.current;
      if (!pose.pos || !main || home === null) return;
      // Your own zoom since you sat: the view is yours, nothing to ease in or back.
      if (Math.abs(now.viewportZoom - sat) > SAME_ZOOM) {
        done();
        return;
      }
      // Someone you follow, or a game's camera: leave the view be.
      const seat = now.elements.find((el) => el.id === now.seatedOn);
      if (seatCameraSkips(seat?.type === 'shape' ? seat.shape : null, now.following)) return;
      const screen = screenAhead(pose.pos, pose.facing, screensInYourRoom(now.elements));
      // Measured from the zoom you sat down with, so a sit that stopped a way out partway lands where a fresh one does.
      const to = seatCameraView(
        pose.pos,
        screen,
        { width: main.offsetWidth, height: main.offsetHeight },
        home,
      );
      if (!to) return;
      const eased = { set: to.zoom, landed: false };
      inRef.current = eased;
      movedRef.current = true;
      stopRef.current();
      stopRef.current = easeSeatView(
        { zoom: now.viewportZoom, offset: now.readViewportOffset() },
        () => to,
        set,
        () => {
          eased.landed = true;
        },
      );
    }, SEAT_CAMERA.settleMs);
    return () => window.clearTimeout(timer);
  }, [active, seatedOn, latest]);
}
