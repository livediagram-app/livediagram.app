// A rebuild keeps the styling (docs/specs/015-api/mcp-server.md §4.4 "A rebuild keeps the styling"): a whole-tab
// replace is how an agent fixes one thing as often as how it starts again, and its new elements rarely repeat the
// icons and text styles a person set. Each new element takes, from the old element it matches (by id, else by the
// one old element of its type with the same label), every styling field it leaves unset. A graph node with no icon
// takes the matching old element's icon. The tab's own theme, finish and font stay as they are, in the api.
import type { GraphInput } from '@livediagram/document';

const ICON = ['iconId', 'iconPosition', 'iconSize', 'iconWeight'] as const;
const TEXT = [
  'textSize',
  'textBold',
  'textItalic',
  'textUnderline',
  'textAlignX',
  'textAlignY',
  'font',
  'fontWeight',
  'letterSpacing',
  'textCase',
] as const;
const LOOK = ['colorPreset', 'strokeStyle', 'strokeWidth', 'borderRadius', 'finish'] as const;
const CARD = ['cardMedia', 'cardHeader', 'accentEdge', 'chipLook', 'boundaryStyle'] as const;
const ARROW = ['arrowStyle', 'arrowEnds', 'arrowheadShape', 'arrowheadStartShape'] as const;

const BOX_FIELDS: readonly string[] = [...ICON, ...TEXT, ...LOOK, ...CARD];
const ARROW_FIELDS: readonly string[] = [...TEXT, ...LOOK, ...ARROW];

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

type OldIndex = { byId: Map<string, Rec>; byLabel: Map<string, Rec | null> };

// The old elements by id, and by type and label where only one has it (two of one label match neither). Arrows match
// by id only: two arrows often share a label ("yes", "calls").
function indexOld(old: readonly unknown[]): OldIndex {
  const byId = new Map<string, Rec>();
  const byLabel = new Map<string, Rec | null>();
  for (const el of old) {
    if (!isRec(el) || typeof el.id !== 'string') continue;
    byId.set(el.id, el);
    if (typeof el.label === 'string' && el.label.trim() && el.type !== 'arrow')
      // By its type, for an element; by label alone, for a graph node (drawn as a shape, a card or a note).
      for (const key of [`${String(el.type)}\u0000${el.label}`, `*\u0000${el.label}`])
        byLabel.set(key, byLabel.has(key) ? null : el);
  }
  return { byId, byLabel };
}

function matchOf(index: OldIndex, el: Rec): Rec | null {
  const byId = typeof el.id === 'string' ? index.byId.get(el.id) : undefined;
  if (byId && byId.type === el.type) return byId;
  if (typeof el.label !== 'string') return null;
  return index.byLabel.get(`${String(el.type)}\u0000${el.label}`) ?? null;
}

/** The new elements, each with the styling its old match had and it leaves unset; the count that took any. */
export function carryStyle(
  next: readonly unknown[],
  old: readonly unknown[],
): { elements: unknown[]; carried: number } {
  if (!old.length) return { elements: [...next], carried: 0 };
  const index = indexOld(old);
  let carried = 0;
  const elements = next.map((el) => {
    if (!isRec(el)) return el;
    const match = matchOf(index, el);
    if (!match) return el;
    const fields = el.type === 'arrow' ? ARROW_FIELDS : BOX_FIELDS;
    const kept: Rec = {};
    for (const field of fields)
      if (el[field] === undefined && match[field] !== undefined) kept[field] = match[field];
    if (!Object.keys(kept).length) return el;
    carried++;
    return { ...el, ...kept };
  });
  return { elements, carried };
}

/** The graph, each node with no icon given the icon of the old element it matches; the count that took one. */
export function carryGraphIcons(
  graph: GraphInput,
  old: readonly unknown[],
): { graph: GraphInput; carried: number } {
  if (!old.length) return { graph, carried: 0 };
  const index = indexOld(old);
  let carried = 0;
  const nodes = graph.nodes.map((node) => {
    if (node.icon) return node;
    const byId = index.byId.get(node.id);
    const match = byId ?? (node.label ? (index.byLabel.get(`*\u0000${node.label}`) ?? null) : null);
    if (!match || typeof match.iconId !== 'string') return node;
    carried++;
    return { ...node, icon: match.iconId };
  });
  return carried ? { graph: { ...graph, nodes }, carried } : { graph, carried };
}

/** `Kept the styling of 4 elements from the tab as it was.` */
export const carriedNote = (count: number): string =>
  `Kept the icons and text styles of ${count} element${count === 1 ? '' : 's'} from the tab as it was; set a field to change it.`;
