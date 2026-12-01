// Whether a key or paste event's target is somewhere the person is typing: a text field, a
// textarea, a contentEditable label or note, or (by default) a <select>, whose letter presses are
// the browser's type-ahead. Canvas shortcuts and pastes stand aside for all of them.

export function isTypingTarget(
  target: EventTarget | null,
  { select = true }: { select?: boolean } = {},
): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    (select && target instanceof HTMLSelectElement) ||
    (target instanceof HTMLElement && target.isContentEditable === true)
  );
}

// An empty text box that hands Cmd/Ctrl+Z and redo to the editor (docs/specs/007-editor/start-diagramming.md "Undo and
// redo reach the editor through an empty search"): it opts in with `data-editor-history`, and only while empty, since a
// box holding text has typing of its own to undo.
export function passesHistoryChords(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement &&
    target.dataset.editorHistory !== undefined &&
    target.value === ''
  );
}

// Whether the target takes typed text of its own, and so its own text undo: a text-like <input> (any type but the
// controls below; an unknown type is text), a textarea or a contentEditable.
const CONTROL_INPUT = /^(checkbox|radio|range|color|file|button|submit|reset|image|hidden)$/;

export function isTextEntryTarget(target: EventTarget | null): boolean {
  return (
    (target instanceof HTMLInputElement && !CONTROL_INPUT.test(target.type)) ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLElement && target.isContentEditable === true)
  );
}

// Whether Cmd/Ctrl+Z and redo pass a typing target on to the editor (each product's canvas-and-palette spec, "Undo and
// redo pass a control"): the empty start search above, or a control that types no text, such as a checkbox, a slider, a
// colour well or a <select>. Those have no undo of their own, so after a click on one the chord used to do nothing.
export function handsHistoryChordsOn(target: EventTarget | null): boolean {
  return passesHistoryChords(target) || (isTypingTarget(target) && !isTextEntryTarget(target));
}

// The search chords (Cmd/Ctrl+K and Cmd/Ctrl+.) pass a start search on to the editor whatever it holds (each product's
// start spec, "The search chords reach the editor from the start's search"): the box has no chord of its own for them,
// and it takes focus as a new tab's start opens, where they once did nothing.
export function passesSearchChords(
  e: Pick<KeyboardEvent, 'key'>,
  target: EventTarget | null,
): boolean {
  return (
    (e.key === '.' || e.key.toLowerCase() === 'k') &&
    target instanceof HTMLInputElement &&
    target.dataset.editorHistory !== undefined
  );
}

// Controls Enter acts on itself: a button or link, a widget role, and anything inside a menu, a popover or the tour's
// card. A shortcut claiming Enter stands aside for these, or the control under the focus would never fire.
const ENTER_ACTIVATED = [
  'button',
  'a[href]',
  'summary',
  '[role="button"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="menuitemradio"]',
  '[role="menuitemcheckbox"]',
  '[role="option"]',
  '[role="tab"]',
  '[role="radio"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[data-menu-surface]',
  '[data-anchored-popover]',
  '[data-tour-popover]',
].join(',');

export function isEnterActivatedTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(ENTER_ACTIVATED) !== null;
}
