// The PlantUML reader's lexing (docs/specs/020-import-export/plantuml-import.md): the text cut to the first diagram's
// statements (comments, styling and the `@start` / `@end` lines gone), the diagram kind read from them, and the small
// left-to-right token readers every kind's reader shares. Pasted text is untrusted, so nothing here is a regular
// expression with repeats next to each other: every reader walks the line once (CodeQL "polynomial regular
// expression").

export type PlantUmlKind = 'sequence' | 'class' | 'component' | 'activity';

/** The statements of the first diagram, trimmed and non-empty, and what was taken out on the way. */
export type PlantUmlStatements = {
  lines: string[];
  title?: string;
  // Statements read and not drawn (an `!include`, a legend), quoted by their first line.
  skipped: string[];
  // Diagrams after the first in a file of several.
  laterDiagrams: number;
  // A `@start…` kind that is not a UML diagram (`mindmap`, `gantt`, …), refused by the caller.
  otherKind?: string;
};

const isSpace = (c: string | undefined) => c === ' ' || c === '\t' || c === '\r' || c === '\f';

/** The index of the first character at or after `i` that is not a space or tab. */
export function skipSpaces(s: string, i: number): number {
  while (i < s.length && isSpace(s[i])) i += 1;
  return i;
}

/** The first word of a line, lower-cased (letters only, up to a space or a non-letter). */
export function firstWord(line: string): string {
  let end = 0;
  while (end < line.length && isWordChar(line[end]!) && line[end] !== '.') end += 1;
  return line.slice(0, end).toLowerCase();
}

/** A word character of a PlantUML name: a letter or digit in any script, `_`, `$`, `@` or `.`. */
export function isWordChar(c: string): boolean {
  if (c === '_' || c === '$' || c === '@' || c === '.') return true;
  const code = c.charCodeAt(0);
  if (code < 128)
    return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
  return /[\p{L}\p{M}\p{N}]/u.test(c);
}

/** The text after `word` and a space (or the end), trimmed; null when the line does not start with that word. */
export function afterKeyword(line: string, word: string): string | null {
  if (line.length < word.length) return null;
  if (line.slice(0, word.length).toLowerCase() !== word) return null;
  if (line.length === word.length) return '';
  const next = line[word.length]!;
  return isSpace(next) ? line.slice(word.length).trim() : null;
}

/**
 * A name at `i`: a quoted string, or a run of word characters (a `.` only between word characters, so `A..>B` ends
 * the name at `A`). Null when there is none.
 */
export function readName(
  s: string,
  i: number,
): { name: string; end: number; quoted: boolean } | null {
  const at = skipSpaces(s, i);
  if (s[at] === '"') {
    const close = s.indexOf('"', at + 1);
    if (close === -1) return null;
    return { name: s.slice(at + 1, close), end: close + 1, quoted: true };
  }
  let end = at;
  while (end < s.length) {
    const c = s[end]!;
    if (c === '.') {
      const next = s[end + 1];
      if (end === at || next === undefined || next === '.' || !isWordChar(next)) break;
    } else if (!isWordChar(c)) break;
    end += 1;
  }
  return end > at ? { name: s.slice(at, end), end, quoted: false } : null;
}

/** The text between `open` at `i` and its matching `close` (nested pairs counted), or null when it never closes. */
export function readEnclosed(
  s: string,
  i: number,
  open: string,
  close: string,
): { text: string; end: number } | null {
  if (s[i] !== open) return null;
  let depth = 0;
  for (let j = i; j < s.length; j += 1) {
    const c = s[j];
    if (c === open && open !== close) depth += 1;
    else if (c === close) {
      if (open === close && j === i) continue;
      depth -= 1;
      if (depth <= 0) return { text: s.slice(i + 1, j), end: j + 1 };
    }
  }
  return null;
}

/** `as <name>` at `i` (after spaces), or null. */
export function readAlias(
  s: string,
  i: number,
): { name: string; quoted: boolean; end: number } | null {
  const at = skipSpaces(s, i);
  if (s.slice(at, at + 2).toLowerCase() !== 'as' || !isSpace(s[at + 2])) return null;
  const name = readName(s, at + 2);
  return name ? { name: name.name, quoted: name.quoted, end: name.end } : null;
}

/** The label after the first ` : ` (or `:`) from `i`, or null when there is no colon. */
export function labelAfterColon(s: string, i: number): string | null {
  const colon = s.indexOf(':', i);
  return colon === -1 ? null : plainText(s.slice(colon + 1));
}

/** PlantUML label text as livediagram keeps it: quotes off, `\n` and `<br>` as line breaks, trimmed. */
export function plainText(raw: string): string {
  let t = raw.trim();
  if (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) t = t.slice(1, -1);
  return t.split('\\n').join('\n').split('<br>').join('\n').split('<br/>').join('\n').trim();
}

/** The line with `#colour`, `<<stereotype>>` and `$tag` words taken out (decoration the canvas does not keep). */
export function withoutDecoration(s: string): string {
  let out = '';
  let i = 0;
  // Once no `>>` is left, a later `<<` cannot close either: not searching again keeps the walk linear.
  let closes = true;
  while (i < s.length) {
    const c = s[i]!;
    if (c === '"') {
      const close = s.indexOf('"', i + 1);
      const end = close === -1 ? s.length : close + 1;
      out += s.slice(i, end);
      i = end;
      continue;
    }
    if (closes && c === '<' && s[i + 1] === '<') {
      const close = s.indexOf('>>', i + 2);
      if (close !== -1) {
        i = close + 2;
        continue;
      }
      closes = false;
    }
    if ((c === '#' || c === '$') && (i === 0 || isSpace(s[i - 1]))) {
      let j = i + 1;
      while (j < s.length && !isSpace(s[j]) && s[j] !== '{' && s[j] !== ':') j += 1;
      i = j;
      continue;
    }
    out += c;
    i += 1;
  }
  return out.trim();
}

/** The `<<stereotype>>` on a line, without its brackets, or null. */
export function stereotypeOf(s: string): string | null {
  const open = s.indexOf('<<');
  if (open === -1) return null;
  const close = s.indexOf('>>', open + 2);
  return close === -1 ? null : s.slice(open + 2, close).trim();
}

// Styling and preprocessor lines, read and dropped without a word (plantuml-import.md "Which diagram").
const STYLING_WORDS = new Set([
  'skinparam',
  'hide',
  'show',
  'scale',
  'autoactivate',
  'allowmixing',
  'allow_mixing',
  'remove',
  'restore',
  'set',
  'sprite',
  'mainframe',
  'skin',
  'page',
  'newpage',
]);
const TEXT_BLOCKS: Record<string, string> = {
  legend: 'endlegend',
  header: 'endheader',
  footer: 'endfooter',
  caption: 'endcaption',
};

// The end line of a text block (`endlegend`, or `end legend`).
const isBlockEnd = (line: string, end: string) => line.toLowerCase().split(' ').join('') === end;

/** `@startuml` and its kin: the word after `@start`, lower-cased, or null for any other line. */
function startKind(line: string): string | null {
  if (!line.toLowerCase().startsWith('@start')) return null;
  let end = 6;
  while (end < line.length && /[a-z]/i.test(line[end]!)) end += 1;
  return line.slice(6, end).toLowerCase();
}

// The text with `/' … '/` block comments removed (a block may span lines; its lines go with it).
function withoutBlockComments(text: string): string {
  if (!text.includes("/'")) return text;
  let out = '';
  let i = 0;
  for (;;) {
    const open = text.indexOf("/'", i);
    if (open === -1) return out + text.slice(i);
    out += text.slice(i, open);
    const close = text.indexOf("'/", open + 2);
    if (close === -1) return out;
    // A comment over several lines keeps its line breaks, so a statement on either side stays on its own line.
    let breaks = '';
    for (let j = open; j < close; j += 1) if (text[j] === '\n') breaks += '\n';
    out += breaks;
    i = close + 2;
  }
}

/** The first diagram's statements: comments, styling, `@start` / `@end` and the title taken out. */
export function plantUmlStatements(text: string): PlantUmlStatements {
  const lines: string[] = [];
  const skipped: string[] = [];
  let title: string | undefined;
  let laterDiagrams = 0;
  let started = false;
  let ended = false;
  let otherKind: string | undefined;
  // A block being skipped to its end line: a multi-line skinparam or style, a legend, a multi-line title.
  let block: { end: (line: string) => boolean; title?: string[] } | null = null;

  for (const raw of withoutBlockComments(text).split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const kind = startKind(line);
    if (kind !== null) {
      if (ended || started) {
        if (ended) laterDiagrams += 1;
        continue;
      }
      started = true;
      if (kind !== 'uml') otherKind = kind;
      continue;
    }
    if (line.toLowerCase().startsWith('@end')) {
      ended = true;
      continue;
    }
    if (ended) continue;
    if (block) {
      if (block.end(line)) {
        if (block.title) title = block.title.join('\n').trim() || title;
        block = null;
      } else block.title?.push(plainText(line));
      continue;
    }
    if (line.startsWith("'")) continue;
    const word = firstWord(line);
    if (line.startsWith('!')) {
      if (line.toLowerCase().startsWith('!include')) skipped.push(line);
      continue;
    }
    if (line.toLowerCase().startsWith('<style')) {
      if (!line.toLowerCase().includes('</style>'))
        block = { end: (l) => l.toLowerCase().startsWith('</style') };
      continue;
    }
    if (STYLING_WORDS.has(word)) {
      // `skinparam x {` opens a block to its `}`; `newpage` is reported (its pages run on as one).
      if (word === 'newpage') skipped.push(line);
      else if (line.endsWith('{')) block = { end: (l) => l === '}' };
      continue;
    }
    if (word === 'title') {
      const rest = line.slice(5).trim();
      if (rest) title = plainText(rest.startsWith(':') ? rest.slice(1) : rest);
      else block = { end: (l) => isBlockEnd(l, 'endtitle'), title: [] };
      continue;
    }
    const blockEnd = TEXT_BLOCKS[word];
    if (blockEnd !== undefined) {
      skipped.push(line);
      // `header text` on one line; `legend` (with or without a position) runs to `endlegend`.
      const oneLine = word !== 'legend' && line.slice(word.length).trim() !== '';
      if (!oneLine) block = { end: (l) => isBlockEnd(l, blockEnd) };
      continue;
    }
    lines.push(line);
  }
  return {
    lines,
    ...(title ? { title } : {}),
    skipped,
    laterDiagrams,
    ...(otherKind ? { otherKind } : {}),
  };
}

const ACTIVITY_WORDS = new Set([
  'start',
  'stop',
  'repeat',
  'fork',
  'split',
  'endif',
  'endwhile',
  'endswitch',
  'detach',
  'kill',
]);
const ACTIVITY_OPENERS = ['if', 'while', 'switch', 'elseif'];
const CLASS_WORDS = new Set([
  'class',
  'abstract',
  'enum',
  'annotation',
  'struct',
  'exception',
  'record',
  'protocol',
  'dataclass',
  'metaclass',
  'stereotype',
  'namespace',
]);
const COMPONENT_WORDS = new Set([
  'component',
  'node',
  'folder',
  'frame',
  'cloud',
  'rectangle',
  'usecase',
  'artifact',
  'storage',
  'card',
  'agent',
  'file',
  'person',
  'hexagon',
  'port',
  'portin',
  'portout',
  'state',
  'object',
  'together',
  'stack',
  'circle',
  'map',
]);
const SEQUENCE_WORDS = new Set([
  'participant',
  'collections',
  'activate',
  'deactivate',
  'autonumber',
  'alt',
  'loop',
  'opt',
  'par',
  'break',
  'critical',
  'return',
  'ref',
  'destroy',
  'create',
  'box',
]);

// An activity action, `:text;` (or its first line), as against a use-case actor, `:Name:`.
function isAction(line: string): boolean {
  if (!line.startsWith(':')) return false;
  return line.endsWith(';') || line.indexOf(':', 1) === -1;
}

// The kind one statement settles, or null when it settles none.
function kindOf(line: string): PlantUmlKind | 'weak-class' | null {
  const word = firstWord(line);
  if (ACTIVITY_WORDS.has(word) && line.length === word.length) return 'activity';
  if (isAction(line)) return 'activity';
  if (ACTIVITY_OPENERS.includes(word) && line.slice(word.length).trimStart().startsWith('('))
    return 'activity';
  if (word === 'partition') return 'activity';
  if (line.startsWith('==') || line.startsWith('...') || line.startsWith('||')) return 'sequence';
  if (line.startsWith('|') && line.endsWith('|') && line.length > 2) return 'activity';
  if (CLASS_WORDS.has(word) && line.length > word.length) return 'class';
  if (line.includes('<|') || line.includes('|>')) return 'class';
  if (COMPONENT_WORDS.has(word) && line.length > word.length) return 'component';
  if (line.startsWith('[') || line.startsWith('(') || (line.startsWith(':') && !isAction(line)))
    return 'component';
  if (SEQUENCE_WORDS.has(word)) return 'sequence';
  if (word === 'note' && line.toLowerCase().startsWith('note over')) return 'sequence';
  if (word === 'interface') return 'weak-class';
  return null;
}

/** The diagram kind its statements settle, as PlantUML guesses it (plantuml-import.md "Which diagram"). */
export function plantUmlKind(lines: readonly string[]): PlantUmlKind {
  let first: PlantUmlKind | null = null;
  let weakClass = false;
  for (const line of lines) {
    const kind = kindOf(line);
    if (kind === 'activity' || kind === 'class') return kind;
    if (kind === 'weak-class') weakClass = true;
    else if (kind !== null && first === null) first = kind;
  }
  if (first === 'component') return 'component';
  if (weakClass && first === null) return 'class';
  return first ?? 'sequence';
}

/** Whether a text opens as PlantUML: its first line that is not blank or a comment is a `@start…` line. */
export function startsWithPlantUml(text: string): boolean {
  let i = 0;
  while (i < text.length) {
    const end = text.indexOf('\n', i);
    const line = text.slice(i, end === -1 ? text.length : end).trim();
    if (line && !line.startsWith("'")) return line.toLowerCase().startsWith('@start');
    if (end === -1) return false;
    i = end + 1;
  }
  return false;
}

/** The multi-line block from `start` (exclusive) to the line `isEnd` takes: its lines and the index after it. */
export function blockLines(
  lines: readonly string[],
  start: number,
  isEnd: (line: string) => boolean,
): { body: string[]; next: number } {
  const body: string[] = [];
  let i = start + 1;
  for (; i < lines.length; i += 1) {
    if (isEnd(lines[i]!)) return { body, next: i + 1 };
    body.push(lines[i]!);
  }
  return { body, next: i };
}

/** `end note`, `endnote`, `end hnote`, `end rnote` and their kin (`end ref`). */
export function isEndOf(line: string, word: string): boolean {
  const l = line.toLowerCase();
  if (l === `end${word}` || l === `end ${word}`) return true;
  if (word === 'note') return isEndOf(line, 'hnote') || isEndOf(line, 'rnote');
  return false;
}
