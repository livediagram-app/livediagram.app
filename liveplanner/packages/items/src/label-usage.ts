// The plan's labels as the card panel offers them (docs/specs/026-plan/plan-board.md "Working on a board"): each
// label the plan's cards carry in a Labels field, with how many carry it, most used first. Each Labels field keeps its
// own pool (docs/specs/026-plan/item-types.md "Custom field kinds"): the built-in Labels', and each custom Labels
// field's. A label lives only while a card carries it, so removing its last use forgets it. Counted once per change of
// the plan's cards (the host memoises it), never per keystroke: matching a typed label is a pass over this list alone.
import type { Item } from './item';
import { labelsIn } from './item';
import { isTrashed } from './board';
import type { ItemTypeDef } from './item-types';

export interface LabelUse {
  label: string;
  // The plan's cards outside the Trash that carry it.
  count: number;
}

// Each Labels field's uses, by field id.
export type LabelUsesByField = ReadonlyMap<string, readonly LabelUse[]>;

const byName = (a: string, b: string) => {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  // Labels are distinct, so two never compare equal.
  return x < y ? -1 : x > y ? 1 : a < b ? -1 : 1;
};

const ranked = (counts: Map<string, number>): LabelUse[] =>
  [...counts]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || byName(a.label, b.label));

// Every label in use in each of `fields`, each field's most used first, then A to Z (case aside), in one pass over
// the cards. Cards in the Trash do not count; archived ones do. Every field asked for is in the map, empty when no
// card holds it.
export function labelUsageByField(
  items: Iterable<Item>,
  fields: Iterable<string>,
): Map<string, LabelUse[]> {
  const counts = new Map<string, Map<string, number>>();
  for (const f of fields) counts.set(f, new Map());
  if (counts.size) {
    for (const item of items) {
      if (isTrashed(item)) continue;
      for (const [f, c] of counts) {
        // A card holds a label once; a duplicate in its list (older data) counts once.
        for (const l of new Set(labelsIn(f, item))) c.set(l, (c.get(l) ?? 0) + 1);
      }
    }
  }
  const out = new Map<string, LabelUse[]>();
  for (const [f, c] of counts) out.set(f, ranked(c));
  return out;
}

// One Labels field's labels in use (the built-in's unless named), most used first, then A to Z (case aside).
export function labelUsage(items: Iterable<Item>, field = 'labels'): LabelUse[] {
  return labelUsageByField(items, [field]).get(field) ?? [];
}

// The plan's Labels fields: the built-in, then each custom field of the Labels kind, once each (types that share a
// field share its id, so they share its pool).
export function labelFieldsOf(types: readonly ItemTypeDef[]): string[] {
  const out = new Set(['labels']);
  for (const t of types) for (const c of t.custom ?? []) if (c.kind === 'labels') out.add(c.id);
  return [...out];
}

// The plan's spelling of a typed label ("bug" for "Bug"), so a label differing only by case is never made; the
// text as typed when the plan has no such label. The most used spelling wins when the plan has several.
export function planSpellingOf(text: string, uses: readonly LabelUse[]): string {
  const key = text.toLowerCase();
  return uses.find((u) => u.label.toLowerCase() === key)?.label ?? text;
}

export interface LabelMatches {
  // The labels to offer, in order: those starting with the query, then those containing it, each most used first.
  matches: LabelUse[];
  // Whether the query names no plan label (case aside), so it may be created.
  creatable: boolean;
}

// The plan's labels a card may still take, narrowed by what is typed (case aside). An empty query offers them all.
export function matchLabels(
  uses: readonly LabelUse[],
  query: string,
  taken: readonly string[],
): LabelMatches {
  const q = query.trim().replace(/^#/, '').toLowerCase();
  const had = new Set(taken.map((t) => t.toLowerCase()));
  const open = uses.filter((u) => !had.has(u.label.toLowerCase()));
  if (!q) return { matches: open, creatable: false };
  const starts: LabelUse[] = [];
  const within: LabelUse[] = [];
  let exact = had.has(q);
  for (const u of open) {
    const l = u.label.toLowerCase();
    if (l === q) exact = true;
    if (l.startsWith(q)) starts.push(u);
    else if (l.includes(q)) within.push(u);
  }
  return { matches: [...starts, ...within], creatable: !exact };
}
