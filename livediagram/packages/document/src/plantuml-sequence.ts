// A PlantUML sequence diagram read into the sequence a Mermaid sequenceDiagram makes (docs/specs/020-import-export/
// plantuml-import.md "Sequence"), for sequence-layout.ts to draw. One pass over the statements; each line read left to
// right by the shared token readers. A statement it does not draw is skipped and said, never an error.

import {
  SEQUENCE_MAX_ITEMS,
  SEQUENCE_MAX_PARTICIPANTS,
  type SequenceDiagram,
  type SequenceItem,
  type SequenceMessageKind,
  type SequenceParticipant,
} from './mermaid-sequence';
import {
  afterKeyword,
  blockLines,
  firstWord,
  isEndOf,
  plainText,
  readAlias,
  readName,
  skipSpaces,
  withoutDecoration,
} from './plantuml-scan';

export type PlantUmlSequenceRead =
  { ok: true; diagram: SequenceDiagram; skipped: string[] } | { ok: false; error: string };

// A participant's text past this is cut, as a Mermaid sequence's is.
const TEXT_MAX = 200;
const clip = (t: string) => t.slice(0, TEXT_MAX);

const PARTICIPANT_WORDS = new Set([
  'participant',
  'actor',
  'boundary',
  'control',
  'entity',
  'database',
  'collections',
  'queue',
]);
const FRAGMENT_WORDS = new Set(['alt', 'opt', 'loop', 'par', 'par2', 'break', 'critical', 'group']);
const ARROW_CHARS = '-<>/\\';

type Arrow = { style: SequenceMessageKind; reversed: boolean; both: boolean };

// An arrow at `i`: a run of `-`, `<`, `>`, `/`, `\` with `[…]` styles inside, an `x` or `o` head at either end.
function readArrow(s: string, i: number): { arrow: Arrow; end: number } | null {
  let j = skipSpaces(s, i);
  let body = '';
  if ((s[j] === 'x' || s[j] === 'o') && (s[j + 1] === '<' || s[j + 1] === '-')) j += 1;
  while (j < s.length) {
    const c = s[j]!;
    if (ARROW_CHARS.includes(c)) {
      body += c;
      j += 1;
    } else if (c === '[' && body !== '') {
      const close = s.indexOf(']', j);
      if (close === -1) break;
      j = close + 1;
    } else break;
  }
  if (!body.includes('-')) return null;
  // A lost message (`->x`) or a circle head (`->o`), when a space or the end follows it.
  if ((s[j] === 'x' || s[j] === 'o') && (j + 1 >= s.length || s[j + 1] === ' ')) j += 1;
  const right = body.endsWith('>') || body.endsWith('\\') || body.endsWith('/');
  const left = body.startsWith('<') || body.startsWith('\\') || body.startsWith('/');
  const async =
    body.includes('>>') || body.includes('<<') || body.endsWith('\\') || body.endsWith('/');
  const style: SequenceMessageKind = body.includes('--') ? 'reply' : async ? 'async' : 'call';
  return { arrow: { style, reversed: left && !right, both: left && right }, end: j };
}

type Message = {
  from: string;
  to: string;
  label: string;
  arrow: Arrow;
  activate: boolean;
  deactivate: boolean;
};

// `A -> B ++ : text`, or null when the line is not a message between two named participants.
function readMessage(line: string): Message | null {
  const from = readName(line, 0);
  if (!from) return null;
  const arrow = readArrow(line, from.end);
  if (!arrow) return null;
  const to = readName(line, arrow.end);
  if (!to) return null;
  let i = skipSpaces(line, to.end);
  let marks = '';
  while (i < line.length && '+-*!'.includes(line[i]!)) marks += line[i++];
  i = skipSpaces(line, i);
  if (i < line.length && line[i] !== ':') return null;
  const label = i < line.length ? plainText(line.slice(i + 1)) : '';
  const [a, b] = arrow.arrow.reversed ? [to.name, from.name] : [from.name, to.name];
  return {
    from: a,
    to: b,
    label,
    arrow: arrow.arrow,
    activate: marks.includes('++'),
    deactivate: marks.includes('--'),
  };
}

// `participant "Long" as L`, `participant L as "Long"`, `actor Bob #pink`: its id, label and whether an actor.
function readDeclaration(line: string): { id: string; label: string; actor: boolean } | null {
  const word = firstWord(line);
  let rest = line;
  if (word === 'create') {
    rest = line.slice(6).trim();
    const inner = firstWord(rest);
    if (!PARTICIPANT_WORDS.has(inner)) {
      const name = readName(rest, 0);
      return name ? { id: name.name, label: name.name, actor: false } : null;
    }
  }
  const kind = firstWord(rest);
  if (!PARTICIPANT_WORDS.has(kind)) return null;
  const body = withoutDecoration(rest.slice(kind.length));
  const name = readName(body, 0);
  if (!name) return null;
  const alias = readAlias(body, name.end);
  // The quoted side is the label, the other the id; with neither quoted, `A as B` names B shown as A.
  let id = name.name;
  let label = name.name;
  if (alias) {
    if (alias.quoted && !name.quoted) label = alias.name;
    else {
      id = alias.name;
      label = name.name;
    }
  }
  return { id, label: plainText(label), actor: kind === 'actor' };
}

const NOTE_WORDS = new Set(['note', 'hnote', 'rnote']);

type NoteHead = {
  placement: 'left' | 'right' | 'over' | 'across';
  who: string[];
  text: string | null;
};

// `note left of A : text`, `note over A, B`, `note right: text`: where, over whom, and the one-line text if any.
function readNoteHead(line: string): NoteHead | null {
  const word = firstWord(line);
  if (!NOTE_WORDS.has(word)) return null;
  const colon = line.indexOf(':');
  const head = withoutDecoration(
    colon === -1 ? line.slice(word.length) : line.slice(word.length, colon),
  );
  const text = colon === -1 ? null : plainText(line.slice(colon + 1));
  const placement = firstWord(head);
  if (
    placement !== 'left' &&
    placement !== 'right' &&
    placement !== 'over' &&
    placement !== 'across'
  )
    return null;
  let rest = head.slice(placement.length).trim();
  const of = afterKeyword(rest, 'of');
  if (of !== null) rest = of;
  const who = rest
    .split(',')
    .map((w) => plainText(w))
    .filter((w) => w !== '');
  return { placement, who, text };
}

/** A PlantUML sequence diagram's statements read into a sequence. */
export function readPlantUmlSequence(lines: readonly string[]): PlantUmlSequenceRead {
  const participants: SequenceParticipant[] = [];
  const known = new Map<string, SequenceParticipant>();
  const meet = (id: string, label?: string, actor?: boolean): string => {
    const key = id.trim();
    const had = known.get(key);
    if (had) {
      if (label) had.label = clip(label);
      if (actor) had.actor = true;
      return key;
    }
    const p: SequenceParticipant = {
      id: key,
      label: clip(label ?? key),
      ...(actor ? { actor } : {}),
    };
    known.set(key, p);
    participants.push(p);
    return key;
  };
  const items: SequenceItem[] = [];
  const skipped: string[] = [];
  let autonumber = false;
  // The blocks open, innermost last: a fragment, whose `end` closes it, or a `box` the drawing skips.
  const blocks: ('fragment' | 'box')[] = [];
  // The calls whose bars are open, innermost last, for `return`.
  const calls: { caller: string; callee: string }[] = [];
  let last: { from: string; to: string } | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    const word = firstWord(line);

    if (word === 'autonumber') {
      autonumber = true;
      continue;
    }
    if (line.startsWith('|||') || (line.startsWith('||') && line.endsWith('||'))) continue;
    const declared = readDeclaration(line);
    if (declared) {
      meet(declared.id, declared.label, declared.actor);
      continue;
    }
    if (word === 'activate' || word === 'deactivate' || word === 'destroy') {
      const name = readName(withoutDecoration(line.slice(word.length)), 0);
      if (!name) {
        skipped.push(line);
        continue;
      }
      const who = meet(name.name);
      items.push({ kind: word === 'activate' ? 'activate' : 'deactivate', who });
      if (word === 'activate' && last && last.to === who)
        calls.push({ caller: last.from, callee: who });
      if (word !== 'activate') {
        const at = calls.map((c) => c.callee).lastIndexOf(who);
        if (at !== -1) calls.splice(at, 1);
      }
      continue;
    }
    if (word === 'return') {
      const call = calls.pop();
      if (!call) {
        skipped.push(line);
        continue;
      }
      items.push({
        kind: 'message',
        from: call.callee,
        to: call.caller,
        label: plainText(line.slice(6)),
        style: 'reply',
        deactivate: true,
      });
      last = { from: call.callee, to: call.caller };
      continue;
    }
    const note = readNoteHead(line);
    if (note) {
      let text = note.text;
      if (text === null) {
        const block = blockLines(lines, i, (l) => isEndOf(l, 'note'));
        text = block.body.map(plainText).join('\n');
        i = block.next - 1;
      }
      let who = note.who;
      const placement = note.placement === 'across' ? 'over' : note.placement;
      if (note.placement === 'across')
        who = participants.length ? [participants[0]!.id, participants.at(-1)!.id] : [];
      // A note with no participant sits by the last message: left by its sender, right by its target.
      else if (who.length === 0 && last) who = [placement === 'right' ? last.to : last.from];
      if (who.length === 0) {
        skipped.push(line);
        continue;
      }
      items.push({ kind: 'note', placement, who: who.map((w) => meet(w)), text: clip(text) });
      continue;
    }
    if (word === 'ref') {
      const head = readNoteHead(`note ${line.slice(3).trim()}`);
      if (!head || head.who.length === 0) {
        skipped.push(line);
        continue;
      }
      let text = head.text;
      if (text === null) {
        const block = blockLines(lines, i, (l) => isEndOf(l, 'ref'));
        text = block.body.map(plainText).join('\n');
        i = block.next - 1;
      }
      items.push({
        kind: 'note',
        placement: 'over',
        who: head.who.map((w) => meet(w)),
        text: clip(`ref: ${text}`),
      });
      continue;
    }
    if (word === 'box') {
      blocks.push('box');
      skipped.push(line);
      continue;
    }
    if (word === 'end') {
      const what = line.slice(3).trim().toLowerCase();
      if (what === 'box') {
        const at = blocks.lastIndexOf('box');
        if (at !== -1) blocks.splice(at, 1);
        continue;
      }
      if (blocks.at(-1) === 'box') {
        blocks.pop();
        continue;
      }
      if (blocks.pop() === 'fragment') items.push({ kind: 'end' });
      continue;
    }
    if (FRAGMENT_WORDS.has(word)) {
      blocks.push('fragment');
      items.push({
        kind: 'fragment',
        op: word === 'par2' ? 'par' : word,
        label: clip(plainText(line.slice(word.length))),
      });
      continue;
    }
    if (word === 'else' || word === 'also') {
      items.push({ kind: 'else', label: clip(plainText(line.slice(word.length))) });
      continue;
    }
    const message = readMessage(line);
    if (message) {
      const from = meet(message.from);
      const to = meet(message.to);
      items.push({
        kind: 'message',
        from,
        to,
        label: clip(message.label),
        style: message.arrow.style,
        ...(message.activate ? { activate: true } : {}),
        ...(message.deactivate ? { deactivate: true } : {}),
        ...(message.arrow.both ? { both: true } : {}),
      });
      if (message.activate) calls.push({ caller: from, callee: to });
      if (message.deactivate) {
        const at = calls.map((c) => c.callee).lastIndexOf(from);
        if (at !== -1) calls.splice(at, 1);
      }
      last = { from, to };
      continue;
    }
    // Dividers, delays, incoming and outgoing messages, anything else: skipped and said.
    skipped.push(line);
  }
  // Fragments left open close at the end, so the drawing's frames balance.
  for (const b of blocks) if (b === 'fragment') items.push({ kind: 'end' });

  if (participants.length === 0)
    return { ok: false, error: 'The PlantUML sequence diagram names no participants.' };
  if (participants.length > SEQUENCE_MAX_PARTICIPANTS || items.length > SEQUENCE_MAX_ITEMS)
    return {
      ok: false,
      error: `The PlantUML sequence diagram is too large: up to ${SEQUENCE_MAX_PARTICIPANTS} participants and ${SEQUENCE_MAX_ITEMS} messages, notes and fragment lines. Split it into several diagrams.`,
    };
  return {
    ok: true,
    diagram: { ...(autonumber ? { autonumber } : {}), participants, items },
    skipped,
  };
}
