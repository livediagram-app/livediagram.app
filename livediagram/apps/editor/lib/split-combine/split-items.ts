// The items a box's text holds, for Split into Shapes (docs/specs/008-canvas/split-and-combine.md "The items"):
// new lines first, else semicolons, else bullets, else commas; bullets and list numbers stripped, a closing "and"
// folded in, blanks dropped. Read left to right with plain loops, never a regular expression with repeats, so a
// pasted wall of text costs linear time.

/** The most items a split offers: past it the row is not drawn. */
export const MAX_SPLIT_ITEMS = 200;

// The marks a list item may start with, stripped when a space follows.
const BULLETS = new Set(['-', '*', '+', '•', '·', '◦', '▪', '‣']);
const INLINE_BULLET = '•';

const isSpace = (ch: string | undefined) =>
  ch === ' ' || ch === '\t' || ch === '\u00a0' || ch === '\r';
const isDigit = (ch: string | undefined) => ch !== undefined && ch >= '0' && ch <= '9';
const isLetter = (ch: string | undefined) =>
  ch !== undefined && ch.length === 1 && ch.toLowerCase() !== ch.toUpperCase();

// `text` cut at every `sep`, in one pass.
function cut(text: string, sep: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === sep) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

function trim(text: string): string {
  let a = 0;
  let b = text.length;
  while (a < b && isSpace(text[a])) a++;
  while (b > a && isSpace(text[b - 1])) b--;
  return text.slice(a, b);
}

/** An item without its leading bullet (`- `, `• `) or list number (`1. `, `2) `, `a. `). */
export function stripListMark(item: string): string {
  const text = trim(item);
  if (BULLETS.has(text[0] ?? '') && isSpace(text[1])) return trim(text.slice(2));
  let i = 0;
  while (i < text.length && i < 6 && isDigit(text[i])) i++;
  // A single letter numbers a list too ("a. first"), but only one: "etc. next" is words.
  if (i === 0 && isLetter(text[0])) i = 1;
  if (i > 0 && (text[i] === '.' || text[i] === ')') && isSpace(text[i + 1])) {
    return trim(text.slice(i + 2));
  }
  return text;
}

// "and c" / "& c" loses its joiner; "b and c" (one " and ") is two items.
function foldLastAnd(items: string[]): string[] {
  if (items.length < 2) return items;
  const last = items[items.length - 1]!;
  const head = items.slice(0, -1);
  const lower = last.toLowerCase();
  if (lower === 'and' || lower === '&') return head;
  if (lower.startsWith('and ')) return [...head, trim(last.slice(4))];
  if (lower.startsWith('& ')) return [...head, trim(last.slice(2))];
  const at = lower.indexOf(' and ');
  if (at > 0 && lower.indexOf(' and ', at + 1) === -1) {
    return [...head, trim(last.slice(0, at)), trim(last.slice(at + 5))];
  }
  return items;
}

const clean = (items: string[]) => items.map(stripListMark).filter((item) => item.length > 0);

/**
 * The items `text` lists, in order. One item (or none) means there is nothing to split. Linear in the text's length.
 */
export function splitItems(text: string): string[] {
  const lines = clean(cut(text, '\n'));
  if (lines.length >= 2) return lines;
  const line = lines[0] ?? '';
  if (line.includes(';')) return clean(cut(line, ';'));
  const bulleted = clean(cut(line, INLINE_BULLET));
  if (bulleted.length >= 2) return bulleted;
  return foldLastAnd(clean(cut(line, ','))).filter((item) => item.length > 0);
}

/** The items a split would make of `text`, or null when it makes fewer than two or more than MAX_SPLIT_ITEMS. */
export function splitItemsOffered(text: string | undefined): string[] | null {
  if (!text) return null;
  const items = splitItems(text);
  return items.length >= 2 && items.length <= MAX_SPLIT_ITEMS ? items : null;
}
