// What a 3D replay's Example presses (docs/specs/032-model/model-pages.md "Watch It Built"): the real chrome on
// screen, found by the name a person reads on it, never by test ids.

const PRESSABLE =
  'button, [role="menuitem"], [role="menuitemradio"], [role="option"], a[href], label:has(input[type="radio"]), input';

const shown = (el: HTMLElement) =>
  el.getClientRects().length > 0 && !el.closest('[aria-hidden="true"]');

/** The first control on screen whose name (its aria-label, else its words) matches `name`, inside `within`. */
export function findControl(name: RegExp, within = 'body'): HTMLElement | null {
  const root = document.querySelector(within);
  if (!root) return null;
  for (const el of root.querySelectorAll<HTMLElement>(PRESSABLE)) {
    if (!shown(el)) continue;
    const said = el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '';
    if (name.test(said)) return el;
  }
  return null;
}

/** An element's middle on screen. */
export function middleOf(el: Element): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Types `text` into a text field as a person would, so the page's own handlers see every change. */
export function typeInto(input: HTMLInputElement, text: string): void {
  const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  input.focus({ preventScroll: true });
  // The prototype's setter, so React's own value tracker sees the change.
  proto?.set?.call(input, text);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
