// The Search panel's focus, handed over from the tap that opens it (liveworkspace/docs/specs/010-site/site.md "The
// Explorer", Search; Work Tracker 1574). iOS raises its keyboard only for a field focused inside the tap itself, and the
// panel mounts later (its code loads on first open). So the tap focuses a field at once (the search box tapped, or a
// hidden stand-in), the person may type into it while the panel loads, and the panel takes the focus and those words
// from it as it mounts: focus moving from one field to another keeps the keyboard up.
//
// One hold at a time, for the page's life: a module, not React state, so the launcher (in the Explorer's first load)
// and the panel (its own chunk) share it without a context.

let held: HTMLInputElement | null = null;
let stand: HTMLInputElement | null = null;

const STAND_STYLE =
  // Off to the side but on screen (iOS scrolls to an off-screen field), invisible, and 16px so iOS never zooms to it.
  'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;border:0;padding:0;margin:0;font-size:16px;pointer-events:none;';

/**
 * Called in the tap (or key) that opens the panel. `field` is the search box that took the tap, already focused by
 * it; without one a hidden stand-in field is focused now, inside the tap.
 */
export function holdSearchFocus(field?: HTMLInputElement | null): void {
  if (typeof document === 'undefined') return;
  dropStand();
  if (field) {
    held = field;
    if (document.activeElement !== field) field.focus({ preventScroll: true });
    return;
  }
  const input = document.createElement('input');
  input.type = 'text';
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('data-search-stand-in', '');
  input.style.cssText = STAND_STYLE;
  document.body.appendChild(input);
  input.focus({ preventScroll: true });
  stand = input;
  held = input;
}

/** What was typed into the held field while the panel loaded ('' with no hold). Reads only. */
export function takeSearchSeed(): string {
  return held?.value ?? '';
}

/** The panel's field has the focus: the hold ends, the box tapped is emptied and the stand-in removed. */
export function releaseSearchHold(): void {
  if (held && held !== stand) held.value = '';
  held = null;
  dropStand();
}

function dropStand(): void {
  stand?.remove();
  stand = null;
}

const coarse = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

/**
 * After the panel closes. On a touch screen the dialog hands focus back to the box that opened it, which would keep
 * the on-screen keyboard up over nothing: the box lets it go once that has happened. With a keyboard and pointer, focus
 * stays where it was handed back.
 */
export function searchClosed(): void {
  releaseSearchHold();
  if (!coarse()) return;
  setTimeout(() => {
    const active = document.activeElement;
    if (active instanceof HTMLInputElement && active.dataset.searchLauncher !== undefined)
      active.blur();
  }, 0);
}
