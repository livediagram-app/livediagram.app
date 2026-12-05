// A PlantUML activity diagram (the current syntax) read into a flowchart graph (docs/specs/020-import-export/
// plantuml-import.md "Activity"): actions as boxes, decisions as diamonds, the branches joined where the block ends,
// loops drawn back to their decision, swimlanes as lanes and partitions as frames. One pass, the open blocks on a
// stack; where the next step joins is the "tails" (each step that flows into it, with that line's label).

import type { GraphCluster, GraphEdge, GraphNode } from './graph-authoring';
import { readElementNote } from './plantuml-class';
import {
  afterKeyword,
  firstWord,
  plainText,
  readEnclosed,
  skipSpaces,
  withoutDecoration,
} from './plantuml-scan';

export type PlantUmlActivityRead = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  groups: GraphCluster[];
  // Swimlanes present: the groups are lanes (graph input's `lanes` style), every step in one.
  lanes: boolean;
  skipped: string[];
};

type Tail = { id: string; label?: string };
type Block =
  | { kind: 'if'; decision: string; ends: Tail[]; elsed: boolean }
  | { kind: 'while'; decision: string; breaks: Tail[] }
  | { kind: 'repeat'; entry: string | null; breaks: Tail[] }
  | { kind: 'fork'; bar: string | null; origin: Tail[]; ends: Tail[] }
  | { kind: 'switch'; decision: string; ends: Tail[]; cased: boolean }
  | { kind: 'group' };

// Where an action's text ends: `;`, or one of the SDL endings.
const ACTION_ENDS = ';|<>/]}';

// The text of a parenthesised condition or label at `i`, `(text)`, and the index after it.
function paren(s: string, i: number): { text: string; end: number } | null {
  const at = skipSpaces(s, i);
  const read = readEnclosed(s, at, '(', ')');
  return read ? { text: plainText(read.text), end: read.end } : null;
}

// `if (c) then (yes)`, `if (c) is (v) then`, `while (c) is (yes)`: the condition, the `is` / `equals` value and the
// `then` label.
function readCondition(rest: string): { cond: string; value?: string; then?: string } | null {
  const cond = paren(rest, 0);
  if (!cond) return null;
  const lower = rest.toLowerCase();
  let i = skipSpaces(rest, cond.end);
  let value: string | undefined;
  for (const word of ['is', 'equals']) {
    const after = rest[i + word.length];
    if (lower.startsWith(word, i) && (after === ' ' || after === '(')) {
      const read = paren(rest, i + word.length);
      if (read) {
        value = read.text;
        i = skipSpaces(rest, read.end);
      }
      break;
    }
  }
  const then = lower.startsWith('then', i) ? paren(rest, i + 4)?.text : undefined;
  return { cond: cond.text, ...(value ? { value } : {}), ...(then ? { then } : {}) };
}

/** A PlantUML activity diagram's statements read into a flowchart. */
export function readPlantUmlActivity(lines: readonly string[]): PlantUmlActivityRead {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const skipped: string[] = [];
  const frames: GraphCluster[] = [];
  const openFrames: GraphCluster[] = [];
  const lanes = new Map<string, GraphCluster>();
  let lane: GraphCluster | null = null;
  // Steps written before the first swimlane, put in it once it is known.
  const beforeLanes: string[] = [];
  const blocks: Block[] = [];
  let tails: Tail[] = [];
  let nextLabel: string | undefined;
  let last: string | null = null;
  // `repeat` blocks still waiting for their first step.
  const awaiting: Extract<Block, { kind: 'repeat' }>[] = [];

  const step = (label: string, shape: string): string => {
    const id = `s${nodes.length + 1}`;
    nodes.push({ id, label, shape });
    for (const t of tails) {
      const text = t.label ?? nextLabel;
      edges.push({ from: t.id, to: id, ...(text ? { label: text } : {}) });
    }
    nextLabel = undefined;
    tails = [{ id }];
    if (lane) lane.members.push(id);
    else beforeLanes.push(id);
    openFrames.at(-1)?.members.push(id);
    for (const r of awaiting.splice(0)) r.entry = id;
    last = id;
    return id;
  };
  const link = (from: Tail[], to: string) => {
    for (const t of from) edges.push({ from: t.id, to, ...(t.label ? { label: t.label } : {}) });
  };
  // The innermost open block of the kinds asked (a backward loop: findLast is past some consumers' lib target).
  const innermostOf = <K extends Block['kind']>(
    ...kinds: K[]
  ): Extract<Block, { kind: K }> | undefined => {
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i]!;
      if ((kinds as Block['kind'][]).includes(b.kind)) return b as Extract<Block, { kind: K }>;
    }
    return undefined;
  };
  const innermost = <K extends Block['kind']>(kind: K) => innermostOf(kind);
  const closes = <K extends Block['kind']>(kind: K): Extract<Block, { kind: K }> | null => {
    const top = blocks.at(-1);
    if (top?.kind !== kind) return null;
    blocks.pop();
    return top as Extract<Block, { kind: K }>;
  };

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i]!;
    const line = raw.startsWith('#')
      ? raw.slice(raw.indexOf(':') === -1 ? 0 : raw.indexOf(':'))
      : raw;
    const word = firstWord(line);
    const lower = line.toLowerCase();

    // `:text;`, over as many lines as it takes.
    if (line.startsWith(':')) {
      let text = line.slice(1);
      while (!ACTION_ENDS.includes(text.at(-1) ?? '') && i + 1 < lines.length)
        text += `\n${lines[++i]!}`;
      if (ACTION_ENDS.includes(text.at(-1) ?? '')) text = text.slice(0, -1);
      step(plainText(text), 'square');
      continue;
    }
    if (lower === 'start') {
      step('', 'circle');
      continue;
    }
    if (lower === 'stop' || lower === 'end') {
      step('', 'final-state');
      tails = [];
      continue;
    }
    if (lower === 'kill' || lower === 'detach') {
      tails = [];
      continue;
    }
    // `-> label;` labels the next line; `-[#red]->` alone is styling.
    if (line.startsWith('-')) {
      let j = 0;
      while (j < line.length && '-[]>#.'.includes(line[j]!)) {
        if (line[j] === '[') {
          const close = line.indexOf(']', j);
          j = close === -1 ? line.length : close + 1;
        } else j += 1;
      }
      const text = plainText(line.slice(j).replace(/;$/, ''));
      if (text) nextLabel = text;
      continue;
    }
    if (word === 'if' || word === 'elseif' || lower.startsWith('else if')) {
      const rest = word === 'else' ? line.slice(4).trim().slice(2) : line.slice(word.length);
      const cond = readCondition(rest);
      if (!cond) {
        skipped.push(raw);
        continue;
      }
      // `if (colour) is (red) then`: the diamond asks the condition, its branch reads the value.
      const label = cond.value ?? cond.then;
      if (word === 'if') {
        const d = step(cond.cond, 'diamond');
        blocks.push({ kind: 'if', decision: d, ends: [], elsed: false });
        tails = [{ id: d, ...(label ? { label } : {}) }];
        continue;
      }
      const block = innermost('if');
      if (!block) {
        skipped.push(raw);
        continue;
      }
      block.ends.push(...tails);
      tails = [{ id: block.decision }];
      const d = step(cond.cond, 'diamond');
      block.decision = d;
      tails = [{ id: d, ...(label ? { label } : {}) }];
      continue;
    }
    if (word === 'else') {
      const block = innermost('if');
      if (!block) {
        skipped.push(raw);
        continue;
      }
      block.ends.push(...tails);
      block.elsed = true;
      const label = paren(line, 4)?.text;
      tails = [{ id: block.decision, ...(label ? { label } : {}) }];
      continue;
    }
    if (word === 'endif' || lower === 'end if') {
      const block = closes('if');
      if (!block) {
        skipped.push(raw);
        continue;
      }
      tails = [...block.ends, ...tails, ...(block.elsed ? [] : [{ id: block.decision }])];
      continue;
    }
    if (word === 'while') {
      const cond = readCondition(line.slice(5));
      if (!cond) {
        skipped.push(raw);
        continue;
      }
      const d = step(cond.cond, 'diamond');
      blocks.push({ kind: 'while', decision: d, breaks: [] });
      tails = [{ id: d, ...(cond.value ? { label: cond.value } : {}) }];
      continue;
    }
    if (word === 'endwhile' || lower.startsWith('end while')) {
      const block = closes('while');
      if (!block) {
        skipped.push(raw);
        continue;
      }
      link(tails, block.decision);
      const label = paren(line, word === 'endwhile' ? 8 : 9)?.text;
      tails = [{ id: block.decision, ...(label ? { label } : {}) }, ...block.breaks];
      continue;
    }
    if (
      word === 'repeat' &&
      !lower.startsWith('repeat while') &&
      !lower.startsWith('repeatwhile')
    ) {
      const block: Extract<Block, { kind: 'repeat' }> = { kind: 'repeat', entry: null, breaks: [] };
      blocks.push(block);
      awaiting.push(block);
      const inline = line.slice(6).trim();
      if (inline.startsWith(':')) step(plainText(inline.slice(1).replace(/;$/, '')), 'square');
      continue;
    }
    if (lower.startsWith('repeat while') || lower.startsWith('repeatwhile')) {
      const block = closes('repeat');
      if (!block) {
        skipped.push(raw);
        continue;
      }
      const at = lower.indexOf('while') + 5;
      const cond = paren(line, at);
      const rest = cond ? line.slice(cond.end) : '';
      const isLabel = afterKeyword(rest.trim(), 'is');
      const yes = isLabel !== null ? paren(isLabel, 0)?.text : undefined;
      const notAt = rest.toLowerCase().indexOf('not');
      const no = notAt !== -1 ? paren(rest, notAt + 3)?.text : undefined;
      const d = step(cond?.text ?? '', 'diamond');
      if (block.entry) edges.push({ from: d, to: block.entry, ...(yes ? { label: yes } : {}) });
      tails = [{ id: d, ...(no ? { label: no } : {}) }, ...block.breaks];
      continue;
    }
    if (word === 'break') {
      const loop = innermostOf('while', 'repeat');
      if (!loop) {
        skipped.push(raw);
        continue;
      }
      loop.breaks.push(...tails);
      tails = [];
      continue;
    }
    if (word === 'fork' || word === 'split') {
      if (lower === word) {
        const bar = word === 'fork' ? step('', 'bar') : null;
        blocks.push({ kind: 'fork', bar, origin: tails, ends: [] });
        continue;
      }
      if (lower === `${word} again`) {
        const block = innermost('fork');
        if (!block) {
          skipped.push(raw);
          continue;
        }
        block.ends.push(...tails);
        tails = block.bar ? [{ id: block.bar }] : block.origin;
        continue;
      }
    }
    if (
      lower === 'end fork' ||
      lower === 'endfork' ||
      lower === 'end merge' ||
      lower === 'end split' ||
      lower.startsWith('end fork ')
    ) {
      const block = closes('fork');
      if (!block) {
        skipped.push(raw);
        continue;
      }
      tails = [...block.ends, ...tails];
      if (block.bar && lower !== 'end merge') step('', 'bar');
      continue;
    }
    if (word === 'switch') {
      const cond = paren(line, 6);
      const d = step(cond?.text ?? '', 'diamond');
      blocks.push({ kind: 'switch', decision: d, ends: [], cased: false });
      tails = [];
      continue;
    }
    if (word === 'case') {
      const block = innermost('switch');
      if (!block) {
        skipped.push(raw);
        continue;
      }
      if (block.cased) block.ends.push(...tails);
      block.cased = true;
      const label = paren(line, 4)?.text;
      tails = [{ id: block.decision, ...(label ? { label } : {}) }];
      continue;
    }
    if (word === 'endswitch' || lower === 'end switch') {
      const block = closes('switch');
      if (!block) {
        skipped.push(raw);
        continue;
      }
      tails = [...block.ends, ...tails];
      continue;
    }
    // `|Lane|` or `|#colour|Lane|`: the steps after it run in that lane.
    if (line.startsWith('|') && !line.startsWith('||') && line.endsWith('|') && line.length > 2) {
      const parts = line.slice(1, -1).split('|');
      const name = plainText(parts.at(-1)!);
      let found = lanes.get(name);
      if (!found) {
        found = { id: `lane${lanes.size + 1}`, label: name, members: [] };
        lanes.set(name, found);
      }
      if (lane === null) found.members.unshift(...beforeLanes.splice(0));
      lane = found;
      continue;
    }
    if (['partition', 'group', 'package', 'rectangle', 'card'].includes(word)) {
      const rest = withoutDecoration(line.slice(word.length).replace(/\{$/, ''));
      const frame: GraphCluster = {
        id: `group${frames.length + 1}`,
        label: plainText(rest),
        members: [],
      };
      const parent = openFrames.at(-1);
      frames.push(frame);
      if (parent) parent.members.push(frame.id);
      openFrames.push(frame);
      blocks.push({ kind: 'group' });
      continue;
    }
    if (line === '}' || lower === 'end partition' || lower === 'end group') {
      if (closes('group')) openFrames.pop();
      else skipped.push(raw);
      continue;
    }
    const note = readElementNote(lines, i);
    if (note) {
      i = note.next - 1;
      const target = last ? nodes.find((n) => n.id === last) : undefined;
      if (target && note.text)
        target.note = target.note ? `${target.note}\n${note.text}` : note.text;
      else skipped.push(raw);
      continue;
    }
    skipped.push(raw);
  }

  const swimlanes = lanes.size > 0;
  // Lanes run the flow across the page, so a fork's bar stands upright there.
  if (swimlanes) for (const n of nodes) if (n.shape === 'bar') n.shape = 'bar-upright';
  if (swimlanes && frames.length > 0)
    skipped.push(...frames.map((f) => `partition ${f.label ?? ''}`.trim()));
  const groups = swimlanes ? [...lanes.values()] : frames.filter((f) => f.members.length > 0);
  return { nodes, edges, groups, lanes: swimlanes, skipped };
}
