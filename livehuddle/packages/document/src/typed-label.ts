import { SHAPE_KINDS } from './shape-kinds';
import { isRetiredElementType } from './retired-kinds';

// Does this element take a TYPED label, that is, is dropping one an invitation
// to start writing? True for the paper-and-text kinds (sticky, shape, text,
// icon), false for the ones whose face is a picture or a control the user
// configures instead of writes: a sticker is artwork, a mode
// button renders its own caption from its setting, so opening a text caret on
// them would offer to edit something that isn't theirs to edit. A retired
// element (docs/specs/002-project-scope/not-in-livehuddle.md "Retired
// elements", a kind livehuddle does not have) takes no typed label either.
const UNTYPED_SHAPES = new Set<string>([
  'sticker',
  // A fence (docs/specs/009-elements/fence.md) carries no label.
  'fence',
  // An Avatar Pad (docs/specs/009-elements/avatar-pad.md) carries no label.
  'avatar-pad',
  'mode-button',
  // The Directory (docs/specs/009-elements/directory.md) carries no label; an Elevator's label is its name.
  'directory',
  // Stairs (docs/specs/009-elements/stairs.md) carry no name.
  'stairs',
  // The Screen and the Room Sign (docs/specs/009-elements/screen-and-room-sign.md) carry no label.
  'screen',
  'room-sign',
  // The Timer and Stopwatch (docs/specs/009-elements/timer-and-stopwatch.md).
  'timer',
  'stopwatch',
]);

export function takesTypedLabel(el: { type: string; shape?: string }): boolean {
  if (el.type === 'arrow' || isRetiredElementType(el.type)) return false;
  if (el.type !== 'shape') return true;
  return !UNTYPED_SHAPES.has(el.shape ?? '') && SHAPE_KINDS.has(el.shape ?? '');
}
