// Whole elements checked before they are written (docs/specs/015-api/mcp-server.md §4.4 "Values checked"): the
// fields an edit operation's `set` refuses, refused the same way when the model sends a whole element
// (create_document, add_tab, update_document's replace and its ops `add`). A field the element type does not have,
// a text size off the scale and an icon id that names no icon all used to be stored and drawn wrong in silence
// (a question mark for the icon, tiny text for the size).

import {
  ELEMENT_FIELD_NAMES,
  chipLabelIssue,
  elementValidationIssue,
  retiredCreateRefusal,
  fieldValueIssue,
  withArticle,
  type Element,
} from '@livediagram/document';
import { iconsLike, isIconId } from '@liveworkspace/icons/search';

// The fields shown beside an unknown one: those sharing its words, else none.
const NEAREST_FIELDS_MAX = 4;

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

const isElementType = (type: unknown): type is Element['type'] =>
  typeof type === 'string' && Object.hasOwn(ELEMENT_FIELD_NAMES, type);

// The stored fields nearest an unknown one: those holding it, held by it, or sharing its first word.
function fieldsLike(key: string, fields: readonly string[]): string[] {
  const k = key.toLowerCase();
  // The first word is read from the key as written: lowercased first, a camelCase key had no words to split.
  const head = (key.split(/(?=[A-Z])|[-_]/)[0] ?? key).toLowerCase();
  return fields
    .filter((f) => {
      const g = f.toLowerCase();
      return g.includes(k) || k.includes(g) || (head.length >= 3 && g.startsWith(head));
    })
    .slice(0, NEAREST_FIELDS_MAX);
}

// Fields a graph node takes that an element does not: run b08 sent `"tone": "strong"` on a shape and was told only
// that it was no field. Each says where the word belongs and what an element uses instead.
const GRAPH_NODE_ONLY: Readonly<Record<string, string>> = {
  tone: "tone is a graph node's colour role (graph input); an element takes fillColor, strokeColor and textColor",
  role: "role is a graph node's person card (graph input); an element names a person in its label",
};

// Why one element cannot be written as given, or null. `where` names it in the sentence.
function elementIssue(el: Rec, where: string): string | null {
  if (!isElementType(el.type)) return null; // the validator names a missing or unknown type
  const fields: readonly string[] = ELEMENT_FIELD_NAMES[el.type];
  for (const key of Object.keys(el)) {
    if (fields.includes(key)) continue;
    const graphOnly = Object.hasOwn(GRAPH_NODE_ONLY, key) ? GRAPH_NODE_ONLY[key]! : null;
    if (graphOnly)
      return `${where}: "${key}" is not a field of ${withArticle(el.type)}; ${graphOnly}.`;
    const like = fieldsLike(key, fields);
    return (
      `${where}: "${key}" is not a field of ${withArticle(el.type)}` +
      (like.length ? `; fields like it: ${like.join(', ')}.` : '.')
    );
  }
  for (const [key, value] of Object.entries(el)) {
    const issue = fieldValueIssue(key, value);
    if (issue) return `${where}: ${issue}.`;
  }
  if (typeof el.iconId === 'string' && !isIconId(el.iconId)) {
    const like = iconsLike(el.iconId).map((i) => i.id);
    return (
      `${where}: iconId ${JSON.stringify(el.iconId)} is not an icon` +
      (like.length
        ? `; icons like it: ${like.join(', ')}. search_icons finds others.`
        : '; search_icons finds one by what it shows.')
    );
  }
  return null;
}

// The first element in `elements` that cannot be written as given, as a sentence; null when all can. `name` names an
// element without an id when its place in `elements` says nothing (an op's own one-element list).
export function elementsIssue(elements: readonly unknown[], name?: string): string | null {
  for (const [i, el] of elements.entries()) {
    if (!isRec(el)) continue;
    const where = typeof el.id === 'string' ? `element "${el.id}"` : (name ?? `element ${i + 1}`);
    const issue = elementIssue(el, where);
    if (issue) return issue;
  }
  return null;
}

// A graph with each icon that names none taken off its node, and a note saying which and the icons like it
// (docs/specs/015-api/mcp-server.md §4.7 "What a graph leaves out"). An icon is decoration: a guessed id ("envelope"
// for mail) used to refuse the whole diagram, a second call of the same graph for one missing glyph.
export function withKnownIcons<N extends { id: string; icon?: string | undefined }>(
  nodes: readonly N[],
): { nodes: N[]; note: string | null } {
  const unknown = nodes.filter((n) => n.icon !== undefined && !isIconId(n.icon));
  if (unknown.length === 0) return { nodes: [...nodes], note: null };
  const said = unknown.slice(0, UNKNOWN_ICONS_NAMED).map((n) => {
    const like = iconsLike(n.icon!).map((i) => i.id);
    return `${n.id} ${JSON.stringify(n.icon)}${like.length ? ` (like it: ${like.join(', ')})` : ''}`;
  });
  const more = unknown.length - said.length;
  return {
    nodes: nodes.map((n) => {
      if (!unknown.includes(n)) return n;
      const { icon: _icon, ...rest } = n;
      return rest as N;
    }),
    note:
      `${unknown.length} ${unknown.length === 1 ? 'icon' : 'icons'} left off, naming no icon: ${said.join('; ')}` +
      `${more > 0 ? ` and ${more} more` : ''}. search_icons finds an id; set it with update_document ` +
      '(edits: set <node> iconId=<id>)',
  };
}

// The most unknown icons a note names before it counts the rest.
const UNKNOWN_ICONS_NAMED = 5;

// Why a tab's finished elements are not a valid tab, as a sentence naming the element and the field; null when they
// are. create_document said only that "every element needs id/type/x/y/width/height" whatever was wrong (a card's
// seventh tag, an id given twice), where add_tab and update_document name the field.
export function tabElementsIssue(elements: readonly unknown[]): string | null {
  const seen = new Set<string>();
  for (const [i, el] of elements.entries()) {
    const id = isRec(el) && typeof el.id === 'string' && el.id !== '' ? el.id : null;
    const where = id !== null ? `element "${id}"` : `element ${i + 1}`;
    const issue = elementValidationIssue(el);
    if (issue) return `${where}: "${issue.field}" must be ${issue.rule}.`;
    // A piece that moved to livehuddle is never made new (docs/specs/009-elements/retired-elements.md).
    const retired = retiredCreateRefusal(el as { type: string });
    if (retired) return `${where}: ${retired}`;
    // A chip's label cap holds for agent writes (docs/specs/009-elements/badge.md "The cap holds for agents").
    const chip = chipLabelIssue(el);
    if (chip) return `${where}: ${chip.rule}.`;
    if (id !== null && seen.has(id))
      return `${where}: the id is used twice; give each element its own.`;
    if (id !== null) seen.add(id);
  }
  return null;
}
