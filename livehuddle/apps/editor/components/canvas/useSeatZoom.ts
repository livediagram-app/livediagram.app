// Settling into a seat brings you a little closer (docs/specs/008-canvas/avatar-mode.md "The camera"): ten seconds
// after you sit down the view eases in a step, centred on you; standing up eases back out to the zoom you sat down
// with, unless you zoomed by hand meanwhile. A Screen ahead of the seat, a table game's seat and following someone
// keep their own cameras. Runs on sitting down, on its one timer and on standing up, never on a step or a frame of
// its own: the ease is the shared glideViewport, a zoom like any other.
import { useEffect, useRef, type Dispatch, type Ref, type SetStateAction } from 'react';
import type { Element } from '@livehuddle/document';
import type { AvatarPose } from '@livehuddle/avatar/pose';
import type { AvatarPoint } from '@livehuddle/avatar/walk';
import type { StateStore } from '@liveworkspace/workbench/lib/state-store';
import { glideViewport } from '@liveworkspace/workbench/lib/viewport-glide';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { screenAhead } from '@/lib/office/seated-screen-frame';
import { isGameSeat, SEAT_ZOOM, seatZoomView } from '@/lib/office/seat-zoom';
import { screensInYourRoom } from './useSeatedScreenFrame';

// A zoom within this of another is the same zoom (a float compare would be brittle).
const SAME_ZOOM = 0.001;

export function useSeatZoom(input: {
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
  // The zoom you sat down with, while seated (kept from seat to seat).
  const satRef = useRef<number | null>(null);
  // The ease in, once it ran: the zoom it set, and `landed` once it got there (a zoom read before then is its own).
  const zoomedRef = useRef<{ set: number; landed: boolean } | null>(null);
  const stopRef = useRef<() => void>(() => {});
  useEffect(() => () => stopRef.current(), []);

  const { active, seatedOn } = input;
  useEffect(() => {
    const l = latest.current;
    if (!active) {
      // Leaving the mode frames the tab; nothing to put back.
      satRef.current = null;
      zoomedRef.current = null;
      stopRef.current();
      return;
    }
    if (!seatedOn) {
      const before = satRef.current;
      const zoomed = zoomedRef.current;
      satRef.current = null;
      zoomedRef.current = null;
      if (before === null || !zoomed) return;
      stopRef.current();
      // Zoomed by hand after the ease in: that zoom holds. Up before it landed: its zoom is partway, put it back.
      if (zoomed.landed && Math.abs(l.viewportZoom - zoomed.set) > SAME_ZOOM) return;
      // The zoom alone: the walk that stood you up moves the view, and the canvas scales about its middle, where the
      // walk keeps you.
      stopRef.current = glideViewport(
        { zoom: l.viewportZoom, offset: l.readViewportOffset() },
        { zoom: before, offset: l.readViewportOffset() },
        { zoom: (z) => latest.current.setViewportZoom(z), offset: () => {} },
        SEAT_ZOOM.glideMs,
      );
      return;
    }
    // Seat to seat keeps the zoom from before the first, and an ease in already run.
    if (satRef.current === null) satRef.current = l.viewportZoom;
    if (zoomedRef.current) return;
    const sat = satRef.current;
    const timer = window.setTimeout(() => {
      const now = latest.current;
      const main = now.mainRef && 'current' in now.mainRef ? now.mainRef.current : null;
      const pose = now.poseStore.get();
      if (!pose.pos || !main) return;
      // Your own zoom since you sat, someone you follow, a game's camera or a Screen's frame: leave the view be.
      if (Math.abs(now.viewportZoom - sat) > SAME_ZOOM || now.following) return;
      const seat = now.elements.find((el) => el.id === now.seatedOn);
      if (seat?.type === 'shape' && isGameSeat(seat.shape)) return;
      if (screenAhead(pose.pos, pose.facing, screensInYourRoom(now.elements))) return;
      const to = seatZoomView(
        pose.pos,
        { width: main.offsetWidth, height: main.offsetHeight },
        now.viewportZoom,
      );
      if (!to) return;
      const zoomed = { set: to.zoom, landed: false };
      zoomedRef.current = zoomed;
      stopRef.current();
      stopRef.current = glideViewport(
        { zoom: now.viewportZoom, offset: now.readViewportOffset() },
        to,
        {
          zoom: (z) => latest.current.setViewportZoom(z),
          offset: (o) => latest.current.setViewportOffset(o),
          landed: () => {
            zoomed.landed = true;
          },
        },
        SEAT_ZOOM.glideMs,
      );
    }, SEAT_ZOOM.afterMs);
    return () => window.clearTimeout(timer);
  }, [active, seatedOn, latest]);
}
