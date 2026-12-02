// A draw.io HTML label read without a DOM (docs/specs/020-import-export/blueprints/drawio-import.md step 8): where
// there is no DOMParser (a Worker), label.ts walks this tree instead of the browser's inert document. It is a small,
// forgiving HTML reader for what label markup holds (inline formats, block breaks, lists, tables, entities), shaped
// like the DOM subset the walk reads, so one walk serves both; a test holds the two to the same answers over the test
// corpus. Nothing here is ever rendered: it only yields text and a closed set of formats. Linear time: one
// left-to-right pass with indexOf, and the open-element stack is bounded by HTML_MAX_DEPTH.

/** Elements a label may nest before deeper ones are flattened into their parent (the text is kept). */
export const HTML_MAX_DEPTH = 128;

export const TEXT_NODE = 3;
export const ELEMENT_NODE = 1;

/** The inline styles the label walk reads, as a browser's `style` serialises them. */
export type LabelStyle = {
  fontWeight: string;
  fontStyle: string;
  textDecoration: string;
  textDecorationLine: string;
  color: string;
  fontSize: string;
};

export class HtmlText {
  readonly nodeType = TEXT_NODE;
  readonly textContent: string;
  readonly childNodes: readonly HtmlNode[] = [];
  constructor(text: string) {
    this.textContent = text;
  }
}

export class HtmlElement {
  readonly nodeType = ELEMENT_NODE;
  readonly localName: string;
  readonly childNodes: HtmlNode[] = [];
  readonly children: HtmlElement[] = [];
  readonly #attributes = new Map<string, string>();
  #style: LabelStyle | undefined;

  constructor(localName: string) {
    this.localName = localName;
  }

  getAttribute(name: string): string | null {
    return this.#attributes.get(name) ?? null;
  }

  /** @internal The reader's own setter: the first of a repeated attribute wins, as in HTML. */
  setAttribute(name: string, value: string): void {
    if (!this.#attributes.has(name)) this.#attributes.set(name, value);
  }

  get textContent(): string {
    return this.childNodes.map((c) => c.textContent).join('');
  }

  get style(): LabelStyle {
    return (this.#style ??= styleOf(this.getAttribute('style') ?? ''));
  }

  append(node: HtmlNode): void {
    this.childNodes.push(node);
    if (node instanceof HtmlElement) this.children.push(node);
  }
}

export type HtmlNode = HtmlText | HtmlElement;

const VOID = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);
// Content read as text up to the element's own end tag, never as markup.
const RAW_TEXT = new Set([
  'script',
  'style',
  'xmp',
  'iframe',
  'noembed',
  'noframes',
  'textarea',
  'title',
]);
// Raw text whose entities still decode (RCDATA).
const DECODED_RAW = new Set(['textarea', 'title']);
// A start tag of one of these closes an open <p>, as the HTML parser does.
const CLOSES_P = new Set([
  'address',
  'article',
  'aside',
  'blockquote',
  'details',
  'div',
  'dl',
  'fieldset',
  'figcaption',
  'figure',
  'footer',
  'form',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hr',
  'main',
  'menu',
  'nav',
  'ol',
  'p',
  'pre',
  'section',
  'table',
  'ul',
]);
const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
// Table parts, which the HTML parser drops (start and end tags alike) outside an open table.
const TABLE_PARTS = new Set([
  'caption',
  'col',
  'colgroup',
  'tbody',
  'td',
  'tfoot',
  'th',
  'thead',
  'tr',
]);
// What an implied end tag stops at when it looks for its element: a list item does not close one in an outer list.
const LIST_SCOPE = new Set(['ul', 'ol', 'table', 'td', 'th']);
const CELL_SCOPE = new Set(['table']);

// HTML's legacy references, which a browser also reads without the `;`: Latin-1's 160 to 255 in code point order,
// then the markup characters (and their upper-case spellings).
const LATIN1_NAMES =
  'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute ' +
  'micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring ' +
  'AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml ' +
  'times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil ' +
  'egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ' +
  'ugrave uacute ucirc uuml yacute thorn yuml';
const LEGACY_NAMED: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    LATIN1_NAMES.split(' ').map((name, i) => [name, String.fromCharCode(160 + i)]),
  ),
  amp: '&',
  AMP: '&',
  lt: '<',
  LT: '<',
  gt: '>',
  GT: '>',
  quot: '"',
  QUOT: '"',
  COPY: '\u00a9',
  REG: '\u00ae',
};
const LEGACY = new Set(Object.keys(LEGACY_NAMED));
// Every name read with its `;`: the legacy ones, and the others labels use.
const NAMED: Readonly<Record<string, string>> = {
  ...LEGACY_NAMED,
  apos: "'",
  trade: '\u2122',
  hellip: '\u2026',
  mdash: '\u2014',
  ndash: '\u2013',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
  sbquo: '\u201a',
  bdquo: '\u201e',
  bull: '\u2022',
  euro: '\u20ac',
  larr: '\u2190',
  uarr: '\u2191',
  rarr: '\u2192',
  darr: '\u2193',
  harr: '\u2194',
  rArr: '\u21d2',
  lArr: '\u21d0',
  hArr: '\u21d4',
  le: '\u2264',
  ge: '\u2265',
  ne: '\u2260',
  asymp: '\u2248',
  infin: '\u221e',
  minus: '\u2212',
  alpha: '\u03b1',
  beta: '\u03b2',
  gamma: '\u03b3',
  delta: '\u03b4',
  lambda: '\u03bb',
  mu: '\u03bc',
  pi: '\u03c0',
  sigma: '\u03c3',
  omega: '\u03c9',
  Delta: '\u0394',
  Sigma: '\u03a3',
  Omega: '\u03a9',
  check: '\u2713',
  cross: '\u2717',
  zwj: '\u200d',
  zwnj: '\u200c',
  ensp: '\u2002',
  emsp: '\u2003',
  thinsp: '\u2009',
  dagger: '\u2020',
  Dagger: '\u2021',
  permil: '\u2030',
  prime: '\u2032',
  Prime: '\u2033',
};
const LEGACY_MAX = Math.max(...[...LEGACY].map((name) => name.length));
// Windows-1252's 0x80 to 0x9F, which HTML maps a numeric reference in that range to.
const C1 =
  '\u20ac\u0081\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u008d\u017d\u008f' +
  '\u0090\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u009d\u017e\u0178';

const isAlnum = (ch: string | undefined) => ch !== undefined && /[0-9A-Za-z]/.test(ch);

function numeric(digits: string, hex: boolean): string {
  const code = parseInt(digits, hex ? 16 : 10);
  if (code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return '\ufffd';
  if (code >= 0x80 && code <= 0x9f) return C1[code - 0x80]!;
  return String.fromCodePoint(code);
}

/** HTML character references decoded as a browser does for the names above; an unknown one stays as written. */
export function decodeHtml(text: string, inAttribute = false): string {
  if (!text.includes('&')) return text;
  let out = '';
  let i = 0;
  for (;;) {
    const amp = text.indexOf('&', i);
    if (amp < 0) return out + text.slice(i);
    out += text.slice(i, amp);
    i = amp + 1;
    if (text[i] === '#') {
      const hex = text[i + 1] === 'x' || text[i + 1] === 'X';
      let j = i + (hex ? 2 : 1);
      const start = j;
      while (j < text.length && j - start < 8 && (hex ? /[0-9a-fA-F]/ : /[0-9]/).test(text[j]!))
        j++;
      if (j === start) {
        out += '&';
        continue;
      }
      out += numeric(text.slice(start, j), hex);
      i = text[j] === ';' ? j + 1 : j;
      continue;
    }
    let j = i;
    while (j < text.length && j - i < 32 && isAlnum(text[j])) j++;
    const name = text.slice(i, j);
    if (text[j] === ';' && NAMED[name] !== undefined) {
      out += NAMED[name];
      i = j + 1;
      continue;
    }
    // A legacy name reads without its `;`, as the longest one the run starts with (`&copy2026` reads as the copyright sign, then 2026); in an
    // attribute it stays as written before `=` or a letter or digit (a URL's query), as in a browser.
    const legacy = longestLegacy(name);
    const after = text[i + legacy.length];
    if (legacy !== '' && !(inAttribute && (after === '=' || isAlnum(after)))) {
      out += NAMED[legacy];
      i += legacy.length;
    } else {
      out += '&';
    }
  }
}

// The longest legacy name `run` starts with, or ''.
function longestLegacy(run: string): string {
  for (let k = Math.min(run.length, LEGACY_MAX); k > 1; k--) {
    const prefix = run.slice(0, k);
    if (LEGACY.has(prefix)) return prefix;
  }
  return '';
}

// The hex colours a browser serialises as rgb() and rgba(): readColour then reads both forms the same way.
function serialisedColour(value: string): string {
  const hex = /^#([0-9a-f]{3,8})$/i.exec(value)?.[1];
  if (!hex || hex.length === 5 || hex.length === 7) return value;
  const short = hex.length <= 4;
  const part = (k: number) => parseInt(short ? hex[k]! + hex[k]! : hex.slice(k * 2, k * 2 + 2), 16);
  const [r, g, b] = [part(0), part(1), part(2)];
  if (hex.length === 3 || hex.length === 6) return `rgb(${r}, ${g}, ${b})`;
  const alpha = Math.round((part(3) / 255) * 1000) / 1000;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** The style attribute's declarations the walk reads, by their DOM property names. */
export function styleOf(attribute: string): LabelStyle {
  const style: LabelStyle = {
    fontWeight: '',
    fontStyle: '',
    textDecoration: '',
    textDecorationLine: '',
    color: '',
    fontSize: '',
  };
  for (const declaration of attribute.split(';')) {
    const colon = declaration.indexOf(':');
    if (colon < 0) continue;
    const name = declaration.slice(0, colon).trim().toLowerCase();
    const value = declaration
      .slice(colon + 1)
      .replace(/!\s*important\s*$/i, '')
      .trim();
    if (value === '') continue;
    const lower = value.toLowerCase();
    if (name === 'font-weight') style.fontWeight = lower;
    else if (name === 'font-style') style.fontStyle = lower;
    else if (name === 'text-decoration') {
      style.textDecoration = lower;
      style.textDecorationLine = lower;
    } else if (name === 'text-decoration-line') style.textDecorationLine = lower;
    else if (name === 'color') style.color = serialisedColour(lower);
    else if (name === 'font-size') style.fontSize = lower;
  }
  return style;
}

const isSpace = (ch: string | undefined) =>
  ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';
const endsTagName = (ch: string | undefined) =>
  ch === undefined || ch === '>' || ch === '/' || isSpace(ch);

/** A label's markup as a body element, read as a browser's HTML parser reads it for the formats the walk keeps. */
export function parseHtmlFragment(source: string): HtmlElement {
  const text = source.replace(/\r\n?/g, '\n');
  const body = new HtmlElement('body');
  const stack: HtmlElement[] = [body];
  const current = () => stack[stack.length - 1]!;
  const n = text.length;
  let i = 0;

  const addText = (value: string) => {
    if (value !== '') current().append(new HtmlText(value));
  };
  // The nearest open element named `name`, looking no further out than `scope`; -1 when none.
  const openIndex = (name: string, scope?: ReadonlySet<string>) => {
    for (let k = stack.length - 1; k > 0; k--) {
      const tag = stack[k]!.localName;
      if (tag === name) return k;
      if (scope?.has(tag)) return -1;
    }
    return -1;
  };
  const closeTo = (k: number) => {
    if (k > 0) stack.length = k;
  };

  // A start tag; its `/>` means nothing on an HTML element that is not void, so it is not read.
  const startTag = (name: string, attributes: [string, string][]) => {
    if (TABLE_PARTS.has(name) && openIndex('table') < 0) return;
    if (CLOSES_P.has(name)) closeTo(openIndex('p'));
    if (HEADINGS.has(name) && HEADINGS.has(current().localName)) stack.pop();
    if (name === 'li') closeTo(openIndex('li', LIST_SCOPE));
    if (name === 'dt' || name === 'dd') {
      closeTo(Math.max(openIndex('dt', LIST_SCOPE), openIndex('dd', LIST_SCOPE)));
    }
    if (name === 'td' || name === 'th') {
      closeTo(Math.max(openIndex('td', CELL_SCOPE), openIndex('th', CELL_SCOPE)));
    }
    if (name === 'tr') closeTo(openIndex('tr', CELL_SCOPE));
    const el = new HtmlElement(name);
    for (const [key, value] of attributes) el.setAttribute(key, value);
    current().append(el);
    if (VOID.has(name)) return;
    if (stack.length > HTML_MAX_DEPTH) return; // deeper nesting flattens: its text still reads, into this element
    stack.push(el);
  };

  const endTag = (name: string) => {
    // `</br>` is a line break and `</p>` with no open p an empty paragraph, as the HTML parser makes them.
    if (name === 'br') return startTag('br', []);
    if (TABLE_PARTS.has(name) && openIndex('table') < 0) return;
    const k = openIndex(name);
    if (k > 0) closeTo(k);
    else if (name === 'p') {
      startTag('p', []);
      stack.pop();
    }
  };

  const readTag = () => {
    const closing = text[i + 1] === '/';
    let j = i + (closing ? 2 : 1);
    const start = j;
    while (!endsTagName(text[j])) j++;
    const name = text.slice(start, j).toLowerCase();
    const attributes: [string, string][] = [];
    for (;;) {
      while (isSpace(text[j]) || (text[j] === '/' && text[j + 1] !== '>')) j++;
      if (j >= n) break;
      if (text[j] === '>') {
        j++;
        break;
      }
      if (text[j] === '/') {
        j += 2; // `/>`
        break;
      }
      const keyStart = j;
      j++; // an attribute name is at least one character, even `=`
      while (j < n && !isSpace(text[j]) && text[j] !== '>' && text[j] !== '/' && text[j] !== '=')
        j++;
      const key = text.slice(keyStart, j).toLowerCase();
      while (isSpace(text[j])) j++;
      let value = '';
      if (text[j] === '=') {
        j++;
        while (isSpace(text[j])) j++;
        const quote = text[j];
        if (quote === '"' || quote === "'") {
          const close = text.indexOf(quote, j + 1);
          const stop = close < 0 ? n : close;
          value = text.slice(j + 1, stop);
          j = stop + 1;
        } else {
          const valueStart = j;
          while (j < n && !isSpace(text[j]) && text[j] !== '>') j++;
          value = text.slice(valueStart, j);
        }
      }
      attributes.push([key, decodeHtml(value, true)]);
    }
    i = j;
    if (closing) return endTag(name);
    startTag(name, attributes);
    if (RAW_TEXT.has(name)) i = rawText(name);
  };

  // A raw text element's content, up to its own end tag (any case) or the end: text, never markup. Each `</` is
  // looked at once, so this stays linear.
  const rawText = (name: string): number => {
    let end = text.indexOf('</', i);
    while (
      end >= 0 &&
      !(
        text.slice(end + 2, end + 2 + name.length).toLowerCase() === name &&
        endsTagName(text[end + 2 + name.length])
      )
    ) {
      end = text.indexOf('</', end + 2);
    }
    const stop = end < 0 ? n : end;
    const raw = text.slice(i, stop);
    addText(DECODED_RAW.has(name) ? decodeHtml(raw) : raw);
    return stop;
  };

  while (i < n) {
    const lt = text.indexOf('<', i);
    if (lt < 0) {
      addText(decodeHtml(text.slice(i)));
      break;
    }
    if (lt > i) addText(decodeHtml(text.slice(i, lt)));
    i = lt;
    const next = text[i + 1];
    if (text.startsWith('<!--', i)) {
      const end = text.indexOf('-->', i + 4);
      i = end < 0 ? n : end + 3;
    } else if (
      next === '!' ||
      next === '?' ||
      (next === '/' && i + 2 < n && !/[A-Za-z]/.test(text[i + 2]!))
    ) {
      // A doctype, a processing instruction or `</` without a name: a bogus comment up to the next `>`.
      const end = text.indexOf('>', i + 2);
      i = end < 0 ? n : end + 1;
    } else if ((next === '/' && i + 2 < n) || /[A-Za-z]/.test(next ?? '')) {
      readTag();
    } else {
      addText('<');
      i++;
    }
  }
  return body;
}
