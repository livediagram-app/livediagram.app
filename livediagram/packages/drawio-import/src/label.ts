// A draw.io label to livediagram text (docs/specs/020-import-export/blueprints/drawio-import.md
// step 8). HTML labels are PARSED, never rendered: the package's own html-fragment.ts reads the
// markup into a small tree (no DOM, so the editor and a Worker read a label alike), and only text
// plus a closed set of formats is read out of it. label-parity.test.ts holds it to the browser's
// inert DOMParser('text/html') over the test corpus.

import { ELEMENT_NODE, parseHtmlFragment, TEXT_NODE, type LabelStyle } from './html-fragment';
import { normalizeRuns, type RunHeading, type RunSize, type TextRun } from '@livediagram/document';
import { htmlFontSizePx } from './text-size';
import { hexInk } from './colour';

type DrawioLabel = { plain: string; runs?: TextRun[] };

// A run's format while walking; `px` is the span's font size, mapped to a run size at the end.
type Format = Omit<TextRun, 'text' | 'size'> & { px?: number };

/** A span's px as a run size, or undefined to inherit the label's. */
type RunSizeOf = (px: number) => RunSize | undefined;

const BLOCKS = new Set([
  'div',
  'p',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'tr',
  'blockquote',
  'pre',
  'ul',
  'ol',
  'table',
]);
const SKIPPED = new Set(['script', 'style', 'noscript', 'template', 'head', 'title']);
const SAFE_LINK = /^(https?:|mailto:)/i;

// The part of a DOM node (html-fragment's, or a browser's in the parity test) the walk reads.
export type LabelNode = {
  readonly nodeType: number;
  readonly textContent: string | null;
  readonly childNodes: ArrayLike<LabelNode>;
  readonly localName?: string;
  getAttribute?(name: string): string | null;
  readonly style?: Partial<LabelStyle>;
};
type LabelElement = LabelNode & {
  readonly localName: string;
  getAttribute(name: string): string | null;
};

/** Reads a label's markup to its body. */
export type LabelParser = (source: string) => LabelNode;

function formatOf(el: LabelElement, inherited: Format): Format {
  const f: Format = { ...inherited };
  const tag = el.localName;
  if (tag === 'b' || tag === 'strong') f.bold = true;
  if (tag === 'i' || tag === 'em') f.italic = true;
  if (tag === 'u') f.underline = true;
  if (tag === 's' || tag === 'strike' || tag === 'del') f.strikethrough = true;
  if (/^h[1-3]$/.test(tag)) f.heading = Number(tag[1]) as RunHeading;
  if (/^h[4-6]$/.test(tag)) f.bold = true;
  if (tag === 'font') {
    const color = hexInk(el.getAttribute('color') ?? undefined);
    if (color) f.color = color;
    const px = htmlFontSizePx(Number(el.getAttribute('size')));
    if (px !== undefined) f.px = px;
  }
  if (tag === 'a') {
    const href = el.getAttribute('href')?.trim() ?? '';
    if (SAFE_LINK.test(href)) f.link = href;
  }
  const style = el.style;
  if (style) {
    const weight = style.fontWeight;
    if (weight === 'bold' || weight === 'bolder' || Number(weight) >= 600) f.bold = true;
    if (style.fontStyle === 'italic') f.italic = true;
    const decoration = `${style.textDecoration} ${style.textDecorationLine}`;
    if (decoration.includes('underline')) f.underline = true;
    if (decoration.includes('line-through')) f.strikethrough = true;
    const color = hexInk(style.color || undefined);
    if (color) f.color = color;
    const px = /^([\d.]+)px$/.exec(style.fontSize ?? '')?.[1];
    if (px !== undefined && Number(px) > 0) f.px = Number(px);
  }
  return f;
}

// One character per entry, with the format it carries, so line trimming and
// empty-line collapsing can work on text without losing the formatting.
type Glyph = { ch: string; f: Format };

/**
 * A cell value as text and runs. `nl2Br` is draw.io's own switch (on unless the style says `nl2Br=0`):
 * a line feed in an HTML label draws as a line break.
 */
export function readLabel(
  value: string,
  html: boolean,
  sizeOf?: RunSizeOf,
  nl2Br = true,
  parse: LabelParser = parseHtmlFragment,
): DrawioLabel {
  if (!html) return { plain: value.replace(/\r\n?/g, '\n') };
  if (value.trim() === '') return { plain: '' };

  const source = nl2Br ? value.replace(/\r\n?|\n/g, '<br>') : value;
  const body = parse(source);
  const out: Glyph[] = [];
  const endsWithBreak = () => out.length === 0 || out[out.length - 1]!.ch === '\n';
  const push = (text: string, f: Format) => {
    for (const ch of text) out.push({ ch, f });
  };
  const blockBreak = () => {
    if (!endsWithBreak()) push('\n', {});
  };

  // `parent` is the node's parent's tag and `index` its place among that parent's elements: what a list item's
  // number and a table cell's tab come from, without searching its siblings (linear in the label).
  const walk = (node: LabelNode, f: Format, pre: boolean, parent: string, index: number) => {
    if (node.nodeType === TEXT_NODE) {
      const raw = node.textContent ?? '';
      push((pre ? raw : raw.replace(/[ \t\n\r\f]+/g, ' ')).replace(/\u00a0/g, ' '), f);
      return;
    }
    if (node.nodeType !== ELEMENT_NODE) return;
    const el = node as LabelElement;
    const tag = el.localName;
    if (SKIPPED.has(tag)) return;
    if (tag === 'br') {
      push('\n', {});
      return;
    }
    const block = BLOCKS.has(tag);
    if (block) blockBreak();
    const format = formatOf(el, f);
    if (tag === 'li') push(parent === 'ol' ? `${index + 1}. ` : '• ', f);
    if ((tag === 'td' || tag === 'th') && index > 0) push('\t', f);
    walkChildren(el, format, pre || tag === 'pre', tag);
    if (block) blockBreak();
  };
  const walkChildren = (el: LabelNode, f: Format, pre: boolean, tag: string) => {
    let elements = 0;
    for (const child of Array.from(el.childNodes)) {
      const isElement = child.nodeType === ELEMENT_NODE;
      walk(child, f, pre, tag, isElement ? elements : 0);
      if (isElement) elements++;
    }
  };
  walkChildren(body, {}, false, 'body');

  // Lines trimmed at both ends, outer empty lines dropped, inner runs of
  // empty lines collapsed to one.
  const lines: Glyph[][] = [[]];
  for (const g of out) {
    if (g.ch === '\n') lines.push([]);
    else lines[lines.length - 1]!.push(g);
  }
  const trimmed = lines.map((line) => {
    let a = 0;
    let b = line.length;
    while (a < b && line[a]!.ch === ' ') a++;
    while (b > a && (line[b - 1]!.ch === ' ' || line[b - 1]!.ch === '\t')) b--;
    return line.slice(a, b);
  });
  while (trimmed.length > 0 && trimmed[0]!.length === 0) trimmed.shift();
  while (trimmed.length > 0 && trimmed[trimmed.length - 1]!.length === 0) trimmed.pop();
  const kept = trimmed.filter((line, i) => line.length > 0 || trimmed[i - 1]?.length !== 0);

  const runs: TextRun[] = [];
  kept.forEach((line, i) => {
    if (i > 0) runs.push({ text: '\n' });
    for (const g of line) {
      const { px, ...format } = g.f;
      const size = px !== undefined ? sizeOf?.(px) : undefined;
      runs.push({ text: g.ch, ...format, ...(size ? { size } : {}) });
    }
  });
  const normalised = normalizeRuns(runs);
  const plain = normalised.map((r) => r.text).join('');
  const formatted = normalised.some((r) => Object.keys(r).length > 1);
  return formatted ? { plain, runs: normalised } : { plain };
}

/** A cell's label as draw.io draws it: its value, HTML or not, line feeds per its `nl2Br`. */
export const cellLabel = (
  cell: { value: string; html: boolean; style: { str(key: string): string | undefined } },
  sizeOf?: RunSizeOf,
): DrawioLabel => readLabel(cell.value, cell.html, sizeOf, cell.style.str('nl2Br') !== '0');
