// A PlantUML component diagram, and the diagrams written the same way (use case, deployment, state, object and the
// legacy activity syntax), read into a graph laid out as a Mermaid flowchart is (docs/specs/020-import-export/
// plantuml-import.md "Component"). Elements by keyword or short form (`[Web]`, `(Login)`, `:User:`, `() API`),
// containers with `{ }` as frames, links with their labels.

import type { DiagramGraph, GraphNode } from './graph-authoring';
import type { EntityField } from './data-shapes';
import { readElementNote } from './plantuml-class';
import { edgeOf, linkLabel, PlantUmlGraph, readLink } from './plantuml-links';
import {
  blockLines,
  firstWord,
  plainText,
  readAlias,
  readEnclosed,
  readName,
  skipSpaces,
  stereotypeOf,
  withoutDecoration,
} from './plantuml-scan';

export type PlantUmlComponentRead = {
  graph: DiagramGraph;
  direction: 'down' | 'right';
  folded: number;
  skipped: string[];
};

// Each element keyword's shape (plantuml-import.md "Component"); a keyword not listed draws a box.
const SHAPES: Record<string, string> = {
  component: 'square',
  interface: 'circle',
  circle: 'circle',
  port: 'circle',
  portin: 'circle',
  portout: 'circle',
  database: 'cylinder',
  actor: 'actor',
  person: 'actor',
  usecase: 'stadium',
  cloud: 'cloud',
  artifact: 'document',
  file: 'document',
  hexagon: 'hexagon',
  state: 'stadium',
};
const ELEMENT_WORDS = new Set([
  ...Object.keys(SHAPES),
  'node',
  'folder',
  'frame',
  'package',
  'rectangle',
  'storage',
  'queue',
  'card',
  'agent',
  'boundary',
  'control',
  'entity',
  'collections',
  'stack',
  'label',
  'object',
  'map',
  'together',
  'namespace',
]);
const STATE_STEREOTYPES: Record<string, Omit<GraphNode, 'id'>> = {
  choice: { label: '', shape: 'diamond' },
  fork: { label: '', shape: 'square' },
  join: { label: '', shape: 'square' },
  start: { label: '', shape: 'circle' },
  end: { label: '', shape: 'final-state' },
};

type End = {
  id: string;
  make: () => Omit<GraphNode, 'id'>;
  declared: boolean;
  star?: 'state' | 'activity';
};

const box =
  (label: string, shape = 'square') =>
  () => ({ label, shape });

// One end of a link at `i`: `[*]`, `(*)`, `[Comp]`, `() Name`, `(Use)`, `:Actor:`, `===Bar===`, a quoted or bare
// name, each with an optional `as` alias.
function readEnd(s: string, i: number): { end: End; next: number } | null {
  const at = skipSpaces(s, i);
  let end: End;
  let next: number;
  const c = s[at];
  if (s.startsWith('[*]', at))
    return { end: { id: '[*]', make: box(''), declared: false, star: 'state' }, next: at + 3 };
  if (s.startsWith('(*', at)) {
    const close = s.indexOf(')', at);
    if (close !== -1)
      return {
        end: { id: '(*)', make: box(''), declared: false, star: 'activity' },
        next: close + 1,
      };
  }
  if (s.startsWith('===', at)) {
    let j = at;
    while (s[j] === '=') j += 1;
    const close = s.indexOf('===', j);
    if (close === -1) return null;
    const id = s.slice(j, close).trim();
    let k = close;
    while (s[k] === '=') k += 1;
    return { end: { id: `bar:${id}`, make: box(''), declared: true }, next: k };
  }
  if (c === '[') {
    const inner = readEnclosed(s, at, '[', ']');
    if (!inner) return null;
    const label = plainText(inner.text);
    end = { id: label, make: box(label), declared: true };
    next = inner.end;
  } else if (s.startsWith('()', at)) {
    const name = readName(s, at + 2);
    if (!name) return null;
    end = { id: name.name, make: box(plainText(name.name), 'circle'), declared: true };
    next = name.end;
  } else if (c === '(') {
    const inner = readEnclosed(s, at, '(', ')');
    if (!inner) return null;
    const label = plainText(inner.text);
    end = { id: label, make: box(label, 'stadium'), declared: true };
    next = inner.end;
  } else if (c === ':') {
    const close = s.indexOf(':', at + 1);
    if (close === -1) return null;
    const label = plainText(s.slice(at + 1, close));
    end = { id: label, make: box(label, 'actor'), declared: true };
    next = close + 1;
  } else {
    const name = readName(s, at);
    if (!name) return null;
    const label = plainText(name.name);
    end = { id: name.name, make: box(label), declared: name.quoted };
    next = name.end;
    // `C as "Long name"`: the quoted side is the label, the bare one the id.
    const alias = readAlias(s, next);
    if (alias?.quoted && !name.quoted)
      return {
        end: { id: name.name, make: box(plainText(alias.name)), declared: true },
        next: alias.end,
      };
  }
  const alias = readAlias(s, next);
  if (alias) {
    end = { id: alias.name, make: end.make, declared: true };
    next = alias.end;
  }
  return { end, next };
}

/** A PlantUML component (use case, deployment, state, object, legacy activity) diagram's statements as a graph. */
export function readPlantUmlComponent(lines: readonly string[]): PlantUmlComponentRead {
  const g = new PlantUmlGraph();
  const skipped: string[] = [];
  // What each `}` closes, innermost last: a frame, a `together` (no frame) or an object's body.
  const open: ('frame' | 'together')[] = [];
  let direction: 'down' | 'right' = 'down';

  // A pseudo state's node: `[*]` and `(*)` start where a link leaves them and end where one arrives, a pair per frame.
  const star = (kind: 'start' | 'end') => {
    const frame = g.nest.current;
    const id = frame ? `${frame.id}.__${kind}__` : `__${kind}__`;
    g.node(
      id,
      () =>
        kind === 'start' ? { label: '', shape: 'circle' } : { label: '', shape: 'final-state' },
      true,
    );
    return id;
  };
  const place = (end: End, side: 'start' | 'end') =>
    end.star ? star(side) : g.node(end.id, end.make, end.declared).id;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    const lower = line.toLowerCase();
    if (line === '}') {
      if (open.pop() === 'frame') g.nest.close();
      continue;
    }
    // A state's concurrent regions: drawn as one.
    if (line === '--' || line === '||') continue;
    if (lower === 'left to right direction') {
      direction = 'right';
      continue;
    }
    if (lower === 'top to bottom direction') continue;

    const note = readElementNote(lines, i);
    if (note) {
      i = note.next - 1;
      const id = note.target;
      if (id !== null && g.nodes.has(id)) g.note(id, note.text);
      else skipped.push(line);
      continue;
    }

    // A link: end, link, end, then `: label`.
    const from = readEnd(line, 0);
    const link = from ? readLink(line, from.next) : null;
    const to = link ? readEnd(line, link.end) : null;
    if (from && link && to) {
      const at = skipSpaces(line, to.next);
      if (at >= line.length || line[at] === ':') {
        if (!link.hidden) {
          const a = place(from.end, 'start');
          const b = place(to.end, 'end');
          const text =
            at < line.length ? linkLabel(plainText(line.slice(at + 1))) : (link.label ?? '');
          g.edges.push(edgeOf(a, b, link, text || undefined));
        }
        continue;
      }
    }

    // An element alone on its line, `[Web App] as Web`, `(Browse)`, `:User:`.
    if (
      from &&
      from.end.declared &&
      !from.end.star &&
      withoutDecoration(line.slice(from.next)) === ''
    ) {
      g.node(from.end.id, from.end.make, true);
      continue;
    }
    const word = firstWord(line);
    if (ELEMENT_WORDS.has(word)) {
      const read = readElement(line, word);
      if (!read) {
        skipped.push(line);
        continue;
      }
      if (read.opens) {
        if (word === 'together') {
          open.push('together');
          continue;
        }
        // An object's or map's `{ … }` is its rows, not a frame round other elements.
        if (word === 'object' || word === 'map') {
          const rows = blockLines(lines, i, (l) => l === '}');
          i = rows.next - 1;
          const fields: EntityField[] = rows.body.map((r) => ({ name: plainText(r) }));
          const n = g.node(read.id, () => ({ label: read.label, fields }), true);
          n.fields = fields;
          continue;
        }
        g.nest.open(read.id, read.label);
        open.push('frame');
        continue;
      }
      let label = read.label;
      // `component C [` … `]`: a description over several lines.
      if (read.description) {
        const desc = blockLines(lines, i, (l) => l.startsWith(']'));
        i = desc.next - 1;
        label = desc.body.map(plainText).join('\n') || label;
      }
      const n = g.node(read.id, () => ({ label, shape: read.shape }), true);
      n.label = label;
      n.shape = read.shape;
      if (read.stereotype) Object.assign(n, read.stereotype);
      if (read.text) n.label = n.label ? `${n.label}\n${read.text}` : read.text;
      continue;
    }

    // `S : description`: a state's (or any element's) second line.
    const owner = readName(line, 0);
    if (owner) {
      const at = skipSpaces(line, owner.end);
      if (line[at] === ':') {
        const n = g.node(owner.name, box(owner.name, 'stadium'), true);
        const text = plainText(line.slice(at + 1));
        if (text) n.label = n.label ? `${n.label}\n${text}` : text;
        continue;
      }
    }
    skipped.push(line);
  }
  const done = g.finish();
  return {
    graph: {
      nodes: done.nodes,
      edges: done.edges,
      ...(done.clusters.length ? { clusters: done.clusters } : {}),
    },
    direction,
    folded: done.folded,
    skipped,
  };
}

type Element = {
  id: string;
  label: string;
  shape: string;
  opens: boolean;
  description: boolean;
  stereotype?: Omit<GraphNode, 'id'>;
  // `state S : text`, the text after the colon.
  text?: string;
};

// `component "Long name" as C <<stereo>> #color {`, `state S : text`, `usecase (Login) as L`, `node N [`.
function readElement(line: string, word: string): Element | null {
  let rest = line.slice(word.length).trim();
  const opens = rest.endsWith('{');
  if (opens) rest = rest.slice(0, -1).trim();
  if (word === 'together')
    return opens ? { id: '', label: '', shape: 'square', opens, description: false } : null;
  const description = !opens && rest.endsWith('[') && !rest.includes(']');
  if (description) rest = rest.slice(0, -1).trim();
  const stereo = stereotypeOf(rest)?.toLowerCase();
  let text: string | undefined;
  const colon = rest.indexOf(':');
  // A colon outside a short form (`:Actor:`) starts the element's text.
  if (colon > 0 && !rest.startsWith(':')) {
    text = plainText(rest.slice(colon + 1));
    rest = rest.slice(0, colon).trim();
  }
  const body = withoutDecoration(rest);
  const end = readEnd(body, 0);
  if (!end) return null;
  // A short form inside a declaration (`usecase (Login)`) takes the keyword's shape; its id and label stay its own.
  const element: Element = {
    id: end.end.id,
    label: end.end.make().label ?? end.end.id,
    shape: SHAPES[word] ?? 'square',
    opens,
    description,
    ...(text ? { text } : {}),
  };
  if (word === 'state' && stereo && STATE_STEREOTYPES[stereo])
    element.stereotype = STATE_STEREOTYPES[stereo];
  return element;
}
