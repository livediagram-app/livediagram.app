'use client';

import { Glyph } from './icons/Glyph';

// A full-width "go back to the overview" bar. Far more obvious than a small
// pill in the corner: the whole row is the target. The one way back (and the
// one breadcrumb) in every app, the shape the tab's Import and Export screens
// set: the label names where it goes back to, the chip where you are
// (docs/specs/004-interface-design/back-bar.md). Nothing hand-rolls another. When it mounts it eases into place
// (slide-row-in: fade, a short slide, and height from zero) rather than
// popping in and shoving the rows beneath it down.
//
// Without `onClick` there is nowhere to go back to, and the bar becomes a
// static heading in the same shape ("Choose a Space"): a browse that keeps
// the bar at every level never has it appear and disappear under the rows.
//
// It is sticky: however far the rows below scroll (a long list of colours on
// a phone), the way back stays pinned to the top of the scroll area. Its host
// must not clip with `overflow: hidden` between the bar and the scroller (that
// makes its own scroll box and pins the bar to it); `overflow-clip` does not.
// Sticky pins below the scroller's top padding, which would leave a strip the
// rows show through above the bar, so the bar lifts itself by that padding
// (stickToScrollerEdge) and sits flush with the scroller's edge in any host.

const SHELL =
  'sticky top-0 z-10 flex w-full animate-slide-row-in items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left text-sm font-semibold text-slate-700 shadow-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100';
const FLUSH = 'rounded-none border-x-0 border-t-0 shadow-none';
const GAP = { default: 'mb-3', tight: 'mb-1.5', none: '' } as const;
const WELL =
  'flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-200';

export function BackBar({
  label,
  current,
  onClick,
  gap = 'default',
  disabled = false,
  keepFocus = false,
  flush = false,
}: {
  label: string;
  // The category the user has drilled into, shown as a chip on the right
  // so it's clear which group they're in (and which their selection is).
  current?: string;
  // Absent = the static heading form.
  onClick?: () => void;
  // Space below the bar. `tight` for a list of rows directly under it (the
  // placement browser), where the default read as a gap in the list; `none`
  // where the host spaces it (a row of its own, a list's head).
  gap?: 'default' | 'tight' | 'none';
  // Greys the bar out and stops it firing, for a step that is mid-flight
  // (the import panel while an import runs). It stays the button form rather
  // than falling back to the static heading, so the row does not swap glyph
  // and shape for the second the work takes.
  disabled?: boolean;
  // Leaves focus where it is when pressed, for a bar inside a combobox's
  // list (the telemetry metric picker), whose input closes the list on blur.
  keepFocus?: boolean;
  // Edge to edge across its scroll box, flush with its top, left and right (Tab Style's breadcrumb): square, a
  // hairline under it alone. Its host must not clip sideways between the bar and the scroll box.
  flush?: boolean;
}) {
  const shell = `${GAP[gap]} ${SHELL}${flush ? ` ${FLUSH}` : ''}`;
  const pin = flush ? stickFlush : stickToScrollerEdge;
  // A long label (a card's title, a deep folder's name) cuts to fit with an ellipsis; the chip keeps its width.
  const chip = current ? (
    <span className="ml-auto shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
      {current}
    </span>
  ) : null;
  if (!onClick) {
    return (
      <div ref={pin} className={shell}>
        <span className={WELL}>
          <DotsGlyph />
        </span>
        <span className="min-w-0 truncate">{label}</span>
        {chip}
      </div>
    );
  }
  return (
    <button
      ref={pin}
      type="button"
      // Read as "All Formats, PNG": the label and the chip are separate words, not one run-on name.
      aria-label={current ? `${label}, ${current}` : undefined}
      onClick={onClick}
      onMouseDown={keepFocus ? (e) => e.preventDefault() : undefined}
      disabled={disabled}
      className={`group ${shell} transition disabled:cursor-not-allowed disabled:opacity-50 enabled:hover:border-brand-300 enabled:hover:bg-brand-50/50 enabled:hover:text-brand-700 dark:enabled:hover:border-brand-500/60 dark:enabled:hover:bg-slate-800/80 dark:enabled:hover:text-brand-200`}
    >
      <span
        className={`${WELL} transition group-enabled:group-hover:bg-brand-100 group-enabled:group-hover:text-brand-700 dark:group-enabled:group-hover:bg-brand-500/25 dark:group-enabled:group-hover:text-brand-200`}
      >
        <ChevronGlyph />
      </span>
      <span className="min-w-0 truncate">{label}</span>
      {chip}
    </button>
  );
}

/**
 * The back bar's chevron alone: a header's way back where a full-width row has no room (a view's title row,
 * liveknowledge's Ask and Insights). The bar's well, grown to a 32 px target, on the same hover: the chevron nudges
 * left and the well takes the brand. `label` names where it goes back to ("Back to Pages"); the host gives it a hover
 * card. The same rules as the bar: one step back, to the host's own target.
 */
export function BackChevron({
  label,
  onClick,
  className = '',
  'aria-describedby': describedBy,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  // A hover card's description, which it hands its control.
  'aria-describedby'?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-describedby={describedBy}
      data-back-chevron=""
      onClick={onClick}
      className={`group relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition hover:bg-brand-100 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-brand-500/25 dark:hover:text-brand-200 ${className}`}
    >
      {/* A 44 px press area around the 32 px well, for a finger (the well's own size is the look). */}
      <span aria-hidden="true" data-back-chevron-hit="" className="absolute -inset-1.5" />
      <ChevronGlyph />
    </button>
  );
}

// Sets the bar's sticky `top` to minus its scroll box's top padding, read once as it mounts (a walk up a few
// ancestors; the padding is fixed per host). The scroll box is the first ancestor that does not let overflow through:
// a `hidden` one (a capped AnimatedHeightBox before it overflows) keeps `top: 0`, as does having none.
// The flush bar: pinned as stickToScrollerEdge pins it, and drawn out over the scroll box's padding on three sides.
function stickFlush(el: HTMLElement | null) {
  if (!el) return;
  const box = scrollBoxOf(el);
  if (!box) return;
  const { paddingTop, paddingLeft, paddingRight } = getComputedStyle(box);
  const [t, l, r] = [paddingTop, paddingLeft, paddingRight].map((v) => parseFloat(v) || 0) as [
    number,
    number,
    number,
  ];
  el.style.top = `${-t}px`;
  el.style.marginTop = `${-t}px`;
  el.style.marginLeft = `${-l}px`;
  el.style.marginRight = `${-r}px`;
  el.style.width = `calc(100% + ${l + r}px)`;
}

function scrollBoxOf(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p);
    if (overflowY === 'visible' || overflowY === 'clip') continue;
    return overflowY === 'auto' || overflowY === 'scroll' ? p : null;
  }
  return null;
}

function stickToScrollerEdge(el: HTMLElement | null) {
  if (!el) return;
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY, paddingTop } = getComputedStyle(p);
    if (overflowY === 'visible' || overflowY === 'clip') continue;
    if (overflowY === 'auto' || overflowY === 'scroll')
      el.style.top = `${-(parseFloat(paddingTop) || 0)}px`;
    return;
  }
}

function ChevronGlyph() {
  return (
    <Glyph
      size={13}
      units={12}
      className="transition-transform duration-micro group-enabled:group-hover:-translate-x-0.5"
    >
      {/* Spans x 4.25 to 7.75, so its ink, stroke included, centres on the box (optical-alignment.md). */}
      <path d="M7.75 2.5 4.25 6l3.5 3.5" />
    </Glyph>
  );
}

// Four dots: the choices below, rather than a way back.
function DotsGlyph() {
  return (
    <Glyph size={13} units={12} filled>
      <circle cx="3.5" cy="3.5" r="1.4" />
      <circle cx="8.5" cy="3.5" r="1.4" />
      <circle cx="3.5" cy="8.5" r="1.4" />
      <circle cx="8.5" cy="8.5" r="1.4" />
    </Glyph>
  );
}
