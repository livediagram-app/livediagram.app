// Human-readable element naming for the canvas accessibility layer
// (docs/specs/004-interface-design/canvas-accessibility.md) and the other surfaces that name an element:
// aria-labels and live announcements read the same names everywhere, so
// they can't drift.

import {
  isRetiredElement,
  retiredElementName,
  type BoxedElement,
  type Element,
  type ShapeKind,
} from '@livehuddle/document';

// Display kind for an element — capitalised, no article. Shapes
// surface their concrete sub-kind ('Square', 'Diamond'…) so a name
// reads as "Square" rather than the abstract "Shape".
export function kindLabel(el: Element): string {
  if (el.type === 'text') return 'Text';
  if (el.type === 'sticky') return 'Sticky note';
  if (el.type === 'image') return 'Image';
  if (el.type === 'link-card') return 'Link card';
  // A retired element (docs/specs/002-project-scope/not-in-livehuddle.md "Retired elements") reads by the name its
  // placeholder shows ('Q&A Board', a session button's 'Timer', a stored arrow's 'Arrow' or 'Line', a pen stroke's
  // 'Drawing'), not its stored kind word.
  if (isRetiredElement(el)) return retiredElementName(el);
  if (el.type === 'shape') return shapeKindLabel(el.shape);
  return 'Element';
}

// Kinds whose stored word is not the piece's name (the palette's), so a selection, a reader and a screen reader
// never call a Team Garden a "Garden bed".
const KIND_NAMES: Readonly<Record<string, string>> = {
  'garden-bed': 'Team garden',
  'photo-wall': 'Team photo wall',
  'ping-pong-table': 'Ping-pong table',
  // Its palette name: the one Selection Mode button left is the Avatar one (mode-button.md "Only Avatar").
  'mode-button': 'Avatar button',
};

/** A shape kind as prose: hyphenated kinds read as words ('pie-chart' → 'Pie chart'). */
export function shapeKindLabel(kind: string): string {
  const named = KIND_NAMES[kind];
  if (named) return named;
  const s = kind.split('-').join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** A name in Title Case, for a dialog's title ('Plan board' → 'Plan Board'); hyphenated words keep their hyphen. */
export function titleCase(name: string): string {
  return name.replace(/(^|[\s-])(\p{Ll})/gu, (_m, gap: string, c: string) => gap + c.toUpperCase());
}

export function article(label: string): 'a' | 'an' {
  return /^[aeiou]/i.test(label) ? 'an' : 'a';
}

// Kinds named by a plural noun (a flight of Stairs, a bank of Lockers): one is named without an article ("Selected
// Stairs", never "a Stairs"), and several by a count of the same word (QA 2026-11-29).
const PLURAL_NAMES: ReadonlySet<string> = new Set([
  'Balloons',
  'Festoon lights',
  'Lockers',
  'Stage curtains',
  'Stairs',
]);

/** One element of a kind, as a sentence names it: "a Square", "an Arrow", plain "Stairs". */
export function oneOf(label: string): string {
  return PLURAL_NAMES.has(label) ? label : `${article(label)} ${label}`;
}

function pluralise(label: string): string {
  if (PLURAL_NAMES.has(label)) return label;
  // 'Text' as a count noun ("2 texts") is awkward — promote to
  // "Text elements". Everything else: append 's'. Good enough for
  // V1; refine if a shape kind ends up needing irregular plural.
  if (label === 'Text') return 'Text elements';
  return `${label}s`;
}

// One-element description for verbs that act on a single target:
// "Added 'API'", "Added a Square", "Moved an Arrow". Quoted labels
// win when the element has one; otherwise we fall back to the
// articled kind.
export function describeOne(el: Element): string {
  // Images don't carry a meaningful single label, so they are named by kind ("an Image") instead. Arrows already
  // opt out.
  if (el.type !== 'arrow' && el.type !== 'image') {
    const trimmed = ((el as BoxedElement).label ?? '').trim();
    if (trimmed) return `'${trimmed}'`;
  }
  return oneOf(kindLabel(el));
}

// What a selection announcement names one element by (docs/specs/004-interface-design/canvas-accessibility.md
// "Live announcements"): describeOne, and for an arrow pinned to labelled elements what it joins, "an Arrow from
// 'Travel' to 'Hotel'", so walking a mind map's or a flowchart's connectors says where each one runs. An end
// left free, or on an element with no label, is left out.
export function describeSelected(el: Element, elements: readonly Element[]): string {
  const one = describeOne(el);
  if (el.type !== 'arrow') return one;
  const endName = (end: (typeof el)['from']): string | null => {
    if (end.kind !== 'pinned') return null;
    const target = elements.find((x) => x.id === end.elementId);
    return target && target.type !== 'arrow' && target.type !== 'image'
      ? ((target as BoxedElement).label ?? '').replace(/\s+/g, ' ').trim() || null
      : null;
  };
  const label = (el.label ?? '').trim();
  const from = endName(el.from);
  const to = endName(el.to);
  return [one, label ? `'${label}'` : '', from ? `from '${from}'` : '', to ? `to '${to}'` : '']
    .filter(Boolean)
    .join(' ');
}

// Multi-element description grouping by kind: "a Square & an Arrow",
// "3 Squares, 2 Arrows & a Circle". Order follows first-seen so the
// summary stays stable across renders.
export function describeMany(elements: Element[]): string {
  const counts = new Map<string, number>();
  for (const el of elements) {
    const k = kindLabel(el);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const parts: string[] = [];
  for (const [k, n] of counts) {
    parts.push(n === 1 ? oneOf(k) : `${n} ${pluralise(k)}`);
  }
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0]!;
  if (parts.length === 2) return `${parts[0]} & ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')} & ${parts[parts.length - 1]}`;
}

// The aria-label an element view carries (docs/specs/004-interface-design/canvas-accessibility.md): the kind plus the
// quoted label when one exists — 'Square "Login"', 'Sticky note',
// 'Arrow "yes"'. Unlike describeOne this always leads with the kind,
// so a screen-reader user hears WHAT the thing is before its text.
export function elementAriaLabel(el: Element): string {
  const kind = kindLabel(el);
  const label = ('label' in el && typeof el.label === 'string' ? el.label : '').trim();
  return label ? `${kind} "${label}"` : kind;
}

// The kinds whose face carries controls of its own: a mode button, a Bring Focus button and a portal's settings. A retired element's placeholder
// holds none, so it is a picture.
const CONTROL_FACE_SHAPES: ReadonlySet<string> = new Set<ShapeKind>([
  'mode-button',
  'focus-button',
  'portal',
  // Wayfinding (docs/specs/009-elements/directory.md, elevator.md): a button over the drawing.
  'directory',
  'elevator',
  'stairs',
]);

/** The wrapper's role (docs/specs/004-interface-design/canvas-accessibility.md "Names on elements"): a picture
 *  (`img`, one concise name) for an element that is only drawn, and a named `group` for one whose face holds
 *  controls, since an img's children are presentational and a screen reader could not reach the controls. */
export function elementRole(el: Element): 'img' | 'group' {
  // A retired element's placeholder holds an Editor's Delete button (docs/specs/002-project-scope/not-in-livehuddle.md
  // "Retired elements"), a control on its face.
  if (isRetiredElement(el)) return 'group';
  if (el.type === 'link-card') return 'group';
  if (el.type === 'image') return el.imageId ? 'img' : 'group';
  if (el.type === 'shape' && CONTROL_FACE_SHAPES.has(el.shape)) return 'group';
  return 'img';
}
