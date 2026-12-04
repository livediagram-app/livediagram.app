'use client';

// The walk stick (docs/specs/008-canvas/avatar-mode.md "Walking", blueprints/walk-stick.md): a round pad in the
// bottom-right cluster with a knob that follows the thumb or the mouse, like a game controller's. Its drag tells the
// walk which way and how far through the page's stick channel (@livehuddle/avatar/walk-stick); the knob and the run rim
// are written straight onto the DOM, so a drag renders nothing. The cluster's row places it (CanvasChrome).

import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { HoverCard, lucideGlyph } from '@liveworkspace/ui';
import {
  lucideChevronDown,
  lucideChevronLeft,
  lucideChevronRight,
  lucideChevronUp,
} from '@liveworkspace/icons/lucide';
import {
  moveStick,
  pressStick,
  releaseStick,
  stickPush,
  stickRuns,
  STICK_KNOB_PX,
  STICK_SIZE_PX,
  STICK_TRAVEL_PX,
} from '@livehuddle/avatar/walk-stick';
import { useReducedMotion } from '@/lib/reduced-motion';

const UpIcon = lucideGlyph(lucideChevronUp, 14);
const DownIcon = lucideGlyph(lucideChevronDown, 14);
const LeftIcon = lucideGlyph(lucideChevronLeft, 14);
const RightIcon = lucideGlyph(lucideChevronRight, 14);

/** The knob's spring back to the middle on release (none under reduced motion). */
export const STICK_SPRING = 'transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1)';

/** Its hover card's words: what it is and how it steers, beside the arrow keys. */
export const WALK_STICK_HINT = {
  title: 'Walk Stick',
  description: 'Drag to walk that way, further to run. The arrow keys steer too.',
} as const;

export function WalkStick() {
  const padRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  // The pointer that holds the stick and the pad's middle, measured once as it is pressed.
  const holdRef = useRef<{ id: number; cx: number; cy: number } | null>(null);
  const reduced = useReducedMotion();

  const setKnob = (x: number, y: number, spring: boolean) => {
    const knob = knobRef.current;
    if (!knob) return;
    knob.style.transition = spring && !reduced ? STICK_SPRING : 'none';
    knob.style.transform = x === 0 && y === 0 ? '' : `translate3d(${x}px, ${y}px, 0)`;
  };
  const setFlag = (name: 'held' | 'running', on: boolean) => {
    const pad = padRef.current;
    if (!pad) return;
    if (on) pad.setAttribute(`data-${name}`, '');
    else pad.removeAttribute(`data-${name}`);
  };

  const follow = (e: ReactPointerEvent) => {
    const hold = holdRef.current;
    if (!hold || e.pointerId !== hold.id) return;
    const push = stickPush(e.clientX - hold.cx, e.clientY - hold.cy, STICK_TRAVEL_PX);
    setKnob(push.knobX, push.knobY, false);
    setFlag('running', stickRuns(Math.hypot(push.x, push.y)));
    moveStick({ x: push.x, y: push.y });
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // The canvas never sees the stick's press: no walk, pan or pinch starts on it.
    e.preventDefault();
    e.stopPropagation();
    if (holdRef.current || e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    holdRef.current = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setFlag('held', true);
    pressStick();
    follow(e);
  };

  const onLetGo = (e: ReactPointerEvent<HTMLDivElement>) => {
    const hold = holdRef.current;
    if (!hold || e.pointerId !== hold.id) return;
    holdRef.current = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
    setFlag('held', false);
    setFlag('running', false);
    setKnob(0, 0, true);
    releaseStick();
  };

  return (
    <HoverCard title={WALK_STICK_HINT.title} description={WALK_STICK_HINT.description}>
      <div
        ref={padRef}
        aria-hidden
        data-walk-stick=""
        // Chrome over the canvas: the surface's own press handlers leave it alone (useCanvasSurfaceGestures).
        data-floating-panel=""
        onPointerDown={onPointerDown}
        onPointerMove={follow}
        onPointerUp={onLetGo}
        onPointerCancel={onLetGo}
        onLostPointerCapture={onLetGo}
        onContextMenu={(e) => e.preventDefault()}
        style={{ width: STICK_SIZE_PX, height: STICK_SIZE_PX }}
        className="group pointer-events-auto relative shrink-0 cursor-grab touch-none data-[held]:cursor-grabbing select-none rounded-full border border-slate-200 bg-white/90 shadow-lg shadow-slate-900/10 ring-0 ring-brand-400/70 backdrop-blur-sm transition-[box-shadow] duration-150 [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] data-[running]:ring-4 dark:border-slate-700 dark:bg-slate-900/85 dark:shadow-slate-950/40"
      >
        {/* The compass points, so the pad reads as a stick before it is touched. */}
        <span className="pointer-events-none absolute left-1/2 top-1.5 -translate-x-1/2 text-slate-500 dark:text-slate-400">
          <UpIcon />
        </span>
        <span className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 text-slate-500 dark:text-slate-400">
          <DownIcon />
        </span>
        <span className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400">
          <LeftIcon />
        </span>
        <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400">
          <RightIcon />
        </span>
        {/* The knob, centred, moved by its transform while held. */}
        <div
          className="pointer-events-none absolute"
          style={{
            width: STICK_KNOB_PX,
            height: STICK_KNOB_PX,
            left: (STICK_SIZE_PX - STICK_KNOB_PX) / 2 - 1,
            top: (STICK_SIZE_PX - STICK_KNOB_PX) / 2 - 1,
          }}
        >
          <div
            ref={knobRef}
            data-walk-stick-knob=""
            className="flex h-full w-full items-center justify-center rounded-full border-2 border-brand-500 bg-white shadow-md shadow-slate-900/20 group-data-[held]:shadow-xl group-data-[held]:shadow-slate-900/30 dark:border-brand-400 dark:bg-slate-700"
          >
            <span className="h-3 w-3 rounded-full bg-brand-500 transition-transform duration-150 group-data-[held]:scale-125 group-data-[running]:scale-150 dark:bg-brand-400" />
          </div>
        </div>
      </div>
    </HoverCard>
  );
}
