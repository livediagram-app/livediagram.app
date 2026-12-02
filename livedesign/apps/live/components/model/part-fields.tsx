'use client';

// The Part panel's number fields (docs/specs/032-model/model-pages.md "The Part panel"): one filled field each, its tag
// inside on the left (an axis letter in the compass's colour, a side's initial, or a setting's name), the value, then
// its unit. Scroll the wheel over a field, or drag its tag left or right, to change the value (Shift ten times faster,
// Alt a tenth): the model follows at once, and the whole run is one step to undo. A field takes arithmetic (`20+5`); Enter sets it, Escape puts
// it back, anything else turns it red and changes nothing.
import { isComposingKey, lucideGlyph } from '@liveworkspace/ui';
import { lucideLink, lucideUnlink } from '@liveworkspace/icons/lucide';
import { HoverCard, Tooltip } from '@livedesign/ui';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { evalArith, showMm } from '@/lib/model-editor/arith';

export const AXES = ['X', 'Y', 'Z'] as const;
// The compass's colours (X red, Y green, Z blue), as the view's axis gizmo draws them.
const AXIS_TINT = [
  'text-red-500 dark:text-red-400',
  'text-green-600 dark:text-green-400',
  'text-blue-500 dark:text-blue-400',
] as const;
// Screen px of drag a step of the value takes.
const SCRUB_PX = 2;
// A wheel run ends this long after its last turn: the next is a step of its own to undo.
const WHEEL_SETTLE_MS = 450;
const rateOf = (e: { shiftKey: boolean; altKey: boolean }) =>
  e.shiftKey ? 10 : e.altKey ? 0.1 : 1;

const clamp = (v: number, min = -Infinity, max = Infinity) => Math.min(max, Math.max(min, v));

export function NumberField({
  label,
  name = label,
  tag = label,
  axis,
  value,
  unit,
  step = 1,
  disabled,
  min,
  max,
  onSet,
  onLive,
  onSettle,
}: {
  // Its full name: the tag's tooltip.
  label: string;
  // The field's accessible name where its label alone repeats (Position X, Turn X).
  name?: string;
  // What sits inside on the left: a letter (X, W) or the label itself.
  tag?: string;
  // An axis field wears the compass's colour on its tag.
  axis?: 0 | 1 | 2;
  value: number | null;
  unit?: string;
  // What one scrub step adds.
  step?: number;
  disabled?: boolean;
  min?: number;
  max?: number;
  onSet: (v: number) => void;
  // A scrub's or a wheel's steps, shown at once; `onSettle` closes the run. Without them a field only types.
  onLive?: (v: number) => void;
  onSettle?: () => void;
}) {
  const shown = value === null ? '' : showMm(value);
  const [text, setText] = useState(shown);
  const [bad, setBad] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  // The value moved under the field (a drag, an undo, a peer): it shows the new one.
  const [was, setWas] = useState(shown);
  if (was !== shown) {
    setWas(shown);
    setText(shown);
    setBad(false);
  }
  const commit = () => {
    if (text === shown) return;
    const v = evalArith(text);
    if (v === null) {
      setBad(true);
      return;
    }
    setBad(false);
    onSet(clamp(v, min, max));
  };

  // A scrub: the field shows the value as it goes; it is set once, on release.
  const scrub = useRef<{ x: number; from: number; to: number } | null>(null);
  const onScrubDown = (e: ReactPointerEvent<HTMLSpanElement>) => {
    if (disabled || value === null || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    scrub.current = { x: e.clientX, from: value, to: value };
    setScrubbing(true);
  };
  const onScrubMove = (e: ReactPointerEvent<HTMLSpanElement>) => {
    const s = scrub.current;
    if (!s) return;
    const rate = rateOf(e);
    const steps = Math.round((e.clientX - s.x) / SCRUB_PX);
    const to = clamp(Math.round((s.from + steps * step * rate) * 100) / 100, min, max);
    if (to === s.to) return;
    s.to = to;
    setText(showMm(to));
    onLive?.(to);
  };
  const onScrubEnd = () => {
    const s = scrub.current;
    scrub.current = null;
    setScrubbing(false);
    if (!s) return;
    if (onLive) onSettle?.();
    else if (s.to !== s.from) onSet(s.to);
    else setText(shown);
  };

  // The wheel over the field: up adds a step, down takes one away, the model following at once. Its listener is not
  // passive, so the turn never scrolls the panel under it.
  const field = useRef<HTMLSpanElement>(null);
  const latest = useRef({ value, step, min, max, disabled, onLive, onSettle });
  useEffect(() => {
    latest.current = { value, step, min, max, disabled, onLive, onSettle };
  });
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    let at: number | null = null;
    let timer = 0;
    const wheel = (e: WheelEvent) => {
      const l = latest.current;
      if (l.disabled || !l.onLive || (l.value === null && at === null) || e.deltaY === 0) return;
      e.preventDefault();
      const from = at ?? l.value ?? 0;
      at = clamp(
        Math.round((from + Math.sign(-e.deltaY) * l.step * rateOf(e)) * 100) / 100,
        l.min,
        l.max,
      );
      setText(showMm(at));
      l.onLive(at);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        at = null;
        latest.current.onSettle?.();
      }, WHEEL_SETTLE_MS);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', wheel);
      window.clearTimeout(timer);
      if (at !== null) latest.current.onSettle?.();
    };
  }, []);

  const letter = tag.length === 1;
  return (
    <span
      ref={field}
      data-part-field=""
      className={`group/field flex h-9 min-w-0 items-center rounded-lg bg-slate-100/80 ring-1 ring-inset transition-[box-shadow,background-color] duration-100 dark:bg-slate-800/70 ${
        bad
          ? 'ring-red-400 dark:ring-red-500'
          : scrubbing
            ? 'bg-white ring-2 ring-brand-500 dark:bg-slate-950'
            : 'ring-transparent hover:ring-slate-300 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-500 dark:hover:ring-slate-600 dark:focus-within:bg-slate-950'
      } ${disabled ? 'opacity-70' : ''}`}
    >
      <Tooltip label={disabled || !onLive ? label : `${label}: scroll or drag to change`}>
        <span
          aria-hidden
          onPointerDown={onScrubDown}
          onPointerMove={onScrubMove}
          onPointerUp={onScrubEnd}
          onPointerCancel={onScrubEnd}
          className={`flex h-full shrink-0 select-none items-center text-xs font-semibold ${
            letter ? 'w-7 justify-center' : 'pl-2.5 pr-1'
          } ${axis === undefined ? 'text-slate-500 dark:text-slate-400' : AXIS_TINT[axis]} ${
            disabled || value === null ? '' : 'cursor-ew-resize'
          }`}
        >
          {tag}
        </span>
      </Tooltip>
      <input
        type="text"
        inputMode="decimal"
        aria-label={name}
        aria-invalid={bad}
        value={text}
        placeholder={value === null ? 'Mixed' : undefined}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={commit}
        onKeyDown={(e) => {
          // A key that confirms an input method's word is the method's.
          if (isComposingKey(e)) return;
          if (e.key === 'Enter') {
            commit();
            (e.target as HTMLInputElement).select();
          } else if (e.key === 'Escape') {
            setText(shown);
            setBad(false);
            (e.target as HTMLInputElement).blur();
          }
          e.stopPropagation();
        }}
        className={`h-full w-full min-w-0 bg-transparent text-sm font-medium tabular-nums text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400 disabled:text-slate-500 dark:text-slate-100 ${
          letter ? 'pr-1' : 'pl-1 text-right'
        }`}
      />
      {unit ? (
        <span className="shrink-0 select-none pl-1 pr-2.5 text-xs text-slate-400 dark:text-slate-500">
          {unit}
        </span>
      ) : (
        <span className="w-2 shrink-0" />
      )}
    </span>
  );
}

/** Keep Aspect Ratio as a chain link in the Size heading: linked, a side typed scales the others with it. */
const LinkGlyph = lucideGlyph(lucideLink, 16);
const UnlinkGlyph = lucideGlyph(lucideUnlink, 16);

export function AspectLock({
  on,
  disabled,
  onToggle,
}: {
  on: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <HoverCard
      title={on ? 'Keep Aspect Ratio: On' : 'Keep Aspect Ratio: Off'}
      description={on ? 'Change one side and the others follow.' : 'Each side changes alone.'}
    >
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Keep Aspect Ratio"
        disabled={disabled}
        onClick={onToggle}
        className={`flex h-7 cursor-pointer items-center gap-1 rounded-md px-1.5 text-[11px] font-medium transition-colors disabled:cursor-default disabled:opacity-50 ${
          on
            ? 'bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-200'
            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
        }`}
      >
        {on ? <LinkGlyph /> : <UnlinkGlyph />}
        Aspect
      </button>
    </HoverCard>
  );
}
