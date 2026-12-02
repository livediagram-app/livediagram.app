// A model page's keys (docs/specs/032-model/model-pages.md "The 3D tools"): what each key does while a model page is
// in focus and nothing is being typed. Pure, so the map is tested on its own; the overlay runs what it answers.
export type ModelKeyAction =
  | { do: 'mode'; mode: 'move' | 'turn' | 'size' }
  | { do: 'hole' }
  | { do: 'group' }
  | { do: 'ungroup' }
  | { do: 'lock' }
  | { do: 'duplicate' }
  | { do: 'mirror-menu' }
  | { do: 'mirror'; axis: 0 | 1 | 2 }
  | { do: 'align-menu' }
  | { do: 'drop' }
  // Enter: type the selected text part's words (the Part panel's Text field).
  | { do: 'edit-text' }
  | { do: 'delete' }
  | { do: 'nudge'; delta: [number, number, number] }
  | { do: 'select-all' }
  | { do: 'clear' }
  | { do: 'fit' };

export type KeyLike = {
  key: string;
  shiftKey: boolean;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
};

/** What `e` does, or null for a key the model page leaves alone. `mirroring`: M was just pressed, so X, Y or Z
 *  mirrors. `step` is the snap (Off nudges 1 mm). `canEdit`: a Participant's and a Viewer's keys only select and
 *  look. */
export function modelKeyAction(
  e: KeyLike,
  { mirroring, step, canEdit }: { mirroring: boolean; step: number; canEdit: boolean },
): ModelKeyAction | null {
  const mod = e.metaKey || e.ctrlKey;
  const k = e.key.toLowerCase();
  if (e.altKey) return null;
  if (mod && k === 'a') return { do: 'select-all' };
  if (!mod && k === 'escape') return { do: 'clear' };
  if (!mod && k === 'f') return { do: 'fit' };
  if (!canEdit) return null;
  if (mirroring && !mod && (k === 'x' || k === 'y' || k === 'z'))
    return { do: 'mirror', axis: k === 'x' ? 0 : k === 'y' ? 1 : 2 };
  if (mod && k === 'g') return e.shiftKey ? { do: 'ungroup' } : { do: 'group' };
  if (mod && e.shiftKey && k === 'l') return { do: 'lock' };
  if (mod && k === 'd') return { do: 'duplicate' };
  const by = (step > 0 ? step : 1) * (e.shiftKey ? 10 : 1);
  if (mod && k === 'arrowup') return { do: 'nudge', delta: [0, 0, by] };
  if (mod && k === 'arrowdown') return { do: 'nudge', delta: [0, 0, -by] };
  if (mod) return null;
  switch (k) {
    case 'w':
      return { do: 'mode', mode: 'move' };
    case 'e':
      return { do: 'mode', mode: 'turn' };
    case 'r':
      return { do: 'mode', mode: 'size' };
    case 'h':
      return { do: 'hole' };
    case 'm':
      return { do: 'mirror-menu' };
    case 'l':
      return { do: 'align-menu' };
    case 'd':
      return { do: 'drop' };
    case 'enter':
      return { do: 'edit-text' };
    case 'delete':
    case 'backspace':
      return { do: 'delete' };
    // The plate's front is toward the viewer: Up moves away (+Y).
    case 'arrowleft':
      return { do: 'nudge', delta: [-by, 0, 0] };
    case 'arrowright':
      return { do: 'nudge', delta: [by, 0, 0] };
    case 'arrowup':
      return { do: 'nudge', delta: [0, by, 0] };
    case 'arrowdown':
      return { do: 'nudge', delta: [0, -by, 0] };
    default:
      return null;
  }
}

// Open menus, popovers and modal dialogs take the keys while they are up.
const KEY_TAKERS = '[role="menu"], [data-anchored-popover], [role="dialog"][aria-modal="true"]';

/** Whether Escape is an open palette tray's to close (it closes first; a second Escape clears the selection). The
 *  tray takes no other key: Delete or W still reach the parts while a hover has a tray open. */
export function escapeTakenElsewhere(): boolean {
  return !!document.querySelector('[data-category-flyout]');
}

/** Whether keys now are someone else's: a field has the caret, or a menu, popover or dialog is open. */
export function keysTakenElsewhere(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return true;
  return [...document.querySelectorAll(KEY_TAKERS)].some(
    (m) => getComputedStyle(m).visibility !== 'hidden',
  );
}
