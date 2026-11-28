'use client';

// The Signpost's hover in Real 3D (docs/specs/009-elements/team-pieces.md "Pressing an arm in Real 3D"): the pointer
// over an arm shows "Walk to Kitchen" beside it, over a signpost with no places the No Places Yet line. The scene is
// WebGL, so the arm is found by the height the pointer meets the post at (signpost-arms.ts), and its words are the
// flat face's own board button's (SignpostFace), so both views say the same. One pick per frame at most, and none
// at all on a tab with no signpost.

import { useEffect, useState, type Ref } from 'react';
import { signpostHoverText } from '@/lib/real-3d/signpost-hover';

type Tip = { x: number; y: number; text: string };

export function SignpostHover({
  mainRef,
  on,
}: {
  mainRef: Ref<HTMLElement>;
  /** The tab holds a signpost and Real 3D may be drawing. */
  on: boolean;
}) {
  const [tip, setTip] = useState<Tip | null>(null);
  useEffect(() => {
    const main = mainRef && 'current' in mainRef ? mainRef.current : null;
    if (!on || !main) return undefined;
    let frame = 0;
    let last: PointerEvent | null = null;
    const run = () => {
      frame = 0;
      const e = last;
      // No hint while a button is held (a drag, a right-drag turning the camera) or for a finger.
      const text =
        e && e.buttons === 0 && e.pointerType !== 'touch'
          ? signpostHoverText(e.clientX, e.clientY)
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
    // hint away until the pointer moves again, so it never names an arm no longer under it.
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
      data-signpost-hover=""
      className="pointer-events-none fixed z-50 max-w-xs rounded-md bg-slate-900 px-2 py-1 text-xs font-medium leading-snug text-white shadow-md shadow-slate-900/20 dark:border dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:shadow-slate-950/40"
      style={{ left: tip.x + 14, top: tip.y + 18 }}
    >
      {tip.text}
    </div>
  );
}
