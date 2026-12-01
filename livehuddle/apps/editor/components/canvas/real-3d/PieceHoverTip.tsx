'use client';

// What a piece says on hover in Real 3D, beside the pointer: a Signpost's arm says where it walks to
// (docs/specs/009-elements/team-pieces.md "Pressing an arm in Real 3D"; signpost-hover.ts), and while walking a seat
// somebody sits on says who has it (docs/specs/009-elements/chair.md "A taken seat can't be chosen", Work Tracker 1562;
// seat-taken-hover.ts). The scene is WebGL, so the piece is found through the scene's picker. One pick per frame at
// most, and none at all on a tab with no signpost and, walking, no seat.

import { useEffect, useEffectEvent, useMemo, useState, type Ref } from 'react';
import type { Element } from '@livehuddle/document';
import { seatsACharacter } from '@livehuddle/avatar/office-geometry';
import { signpostHoverText } from '@/lib/real-3d/signpost-hover';
import { seatTakenHoverText } from '@/lib/real-3d/seat-taken-hover';
import { overSceneChrome } from '@/lib/real-3d/scene-chrome';
import { readPeerAvatarRows } from '@/hooks/collab/usePeerRows';
import type { PeerRowsSource } from '@/lib/peer-motion';

type Tip = { x: number; y: number; text: string };

export function PieceHoverTip({
  mainRef,
  elements,
  walking,
  peers,
}: {
  mainRef: Ref<HTMLElement>;
  elements: readonly Element[] | undefined;
  /** In the walk: seats say they are taken. */
  walking: boolean;
  peers: PeerRowsSource;
}) {
  const [tip, setTip] = useState<Tip | null>(null);
  // What the tab holds that can say anything, once per board change.
  const { signposts, seats } = useMemo(() => {
    let signposts = false;
    let seats = false;
    for (const el of elements ?? []) {
      if (el.type !== 'shape') continue;
      if (el.shape === 'signpost') signposts = true;
      else if (seatsACharacter(el.shape)) seats = true;
      if (signposts && seats) break;
    }
    return { signposts, seats };
  }, [elements]);
  const seatTips = walking && seats;
  const on = signposts || seatTips;
  const textAt = useEffectEvent(
    (x: number, y: number): string | null =>
      (signposts ? signpostHoverText(x, y) : null) ??
      (seatTips ? seatTakenHoverText(x, y, elements ?? [], readPeerAvatarRows(peers)) : null),
  );
  useEffect(() => {
    const main = mainRef && 'current' in mainRef ? mainRef.current : null;
    if (!on || !main) return undefined;
    let frame = 0;
    let last: PointerEvent | null = null;
    const run = () => {
      frame = 0;
      const e = last;
      // No hint while a button is held (a drag, a right-drag turning the camera), for a finger, or over the
      // editor's chrome (the Call dock, the corner cluster, a menu): the piece a pick finds there is hidden under it.
      const text =
        e && e.buttons === 0 && e.pointerType !== 'touch' && !overSceneChrome(e.target)
          ? textAt(e.clientX, e.clientY)
          : null;
      setTip((prev) =>
        !text
          ? null
          : prev && prev.text === text && prev.x === e!.clientX && prev.y === e!.clientY
            ? prev
            : { x: e!.clientX, y: e!.clientY, text },
      );
    };
    const move = (e: PointerEvent) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(run);
    };
    const leave = () => {
      last = null;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      setTip(null);
    };
    // Anything that moves the scene under a still pointer (a press that walks, a wheel, a walking key) takes the
    // hint away until the pointer moves again, so it never names a piece no longer under it.
    const clears = ['pointerleave', 'pointerdown', 'pointerup', 'wheel', 'keydown'] as const;
    main.addEventListener('pointermove', move, { passive: true });
    for (const type of clears) main.addEventListener(type, leave, { passive: true });
    return () => {
      main.removeEventListener('pointermove', move);
      for (const type of clears) main.removeEventListener(type, leave);
      if (frame) cancelAnimationFrame(frame);
      setTip(null);
    };
  }, [mainRef, on]);
  if (!tip) return null;
  return (
    <div
      role="tooltip"
      data-piece-hover=""
      className="pointer-events-none fixed z-50 max-w-xs rounded-md bg-slate-900 px-2 py-1 text-xs font-medium leading-snug text-white shadow-md shadow-slate-900/20 dark:border dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:shadow-slate-950/40"
      style={{ left: tip.x + 14, top: tip.y + 18 }}
    >
      {tip.text}
    </div>
  );
}
