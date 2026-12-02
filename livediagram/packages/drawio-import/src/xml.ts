// The draw.io importer's XML reader (docs/specs/020-import-export/blueprints/drawio-import.md step 2, "Security and
// trust"): a small, pure, well-formedness-checking parser, so the editor and a Worker (which has no DOMParser) read a
// file the same way. It reads what draw.io writes and what XML 1.0 allows around it: a declaration, comments,
// processing instructions, CDATA, the five predefined entities and character references. It never expands a
// declared entity: a DOCTYPE with an internal subset is refused, which is what makes an entity-expansion bomb
// impossible. Linear time: one left-to-right pass with indexOf, no regular expression over the content.

/** How deep elements may nest; draw.io's deepest is a handful (mxfile, diagram, model, root, cell, geometry, points). */
export const XML_MAX_DEPTH = 256;
/** Elements one parse may hold: a 100 000-cell page with its geometry fits, a flood of empty tags does not. */
export const XML_MAX_ELEMENTS = 1_000_000;

/** Why a text is not XML the importer reads; `too-large` and `too-deep` are the bounds, the rest malformed input. */
export type XmlErrorKind = 'malformed' | 'doctype' | 'too-deep' | 'too-large';

export class XmlError extends Error {
  readonly kind: XmlErrorKind;
  constructor(kind: XmlErrorKind, detail: string) {
    super(`XML ${kind}: ${detail}`);
    this.name = 'XmlError';
    this.kind = kind;
  }
}

export type XmlAttribute = { readonly name: string; readonly value: string };

/** The DOM subset the importer reads: an element's names, attributes, element children and text. */
export class XmlElement {
  readonly name: string;
  readonly localName: string;
  readonly attributes: XmlAttribute[] = [];
  readonly children: XmlElement[] = [];
  /** Element children and text pieces, in document order. */
  readonly content: (XmlElement | string)[] = [];

  constructor(name: string) {
    this.name = name;
    const colon = name.indexOf(':');
    this.localName = colon < 0 ? name : name.slice(colon + 1);
  }

  hasAttribute(name: string): boolean {
    return this.getAttribute(name) !== null;
  }

  getAttribute(name: string): string | null {
    for (const a of this.attributes) if (a.name === name) return a.value;
    return null;
  }

  /** Every descendant text, in order, as the DOM's `textContent`. */
  get textContent(): string {
    let out = '';
    const stack: (XmlElement | string)[] = [this];
    while (stack.length > 0) {
      const next = stack.pop()!;
      if (typeof next === 'string') out += next;
      else for (let i = next.content.length - 1; i >= 0; i--) stack.push(next.content[i]!);
    }
    return out;
  }
}

const PREDEFINED: Readonly<Record<string, string>> = {
  lt: '<',
  gt: '>',
  amp: '&',
  quot: '"',
  apos: "'",
};

const isSpace = (c: number) => c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d;
// A name character, loosely: anything that ends a name in a tag is excluded, the rest is accepted, as names are not
// what the importer checks.
const endsName = (c: number) =>
  isSpace(c) || c === 0x2f || c === 0x3e || c === 0x3d || c === 0x3c || Number.isNaN(c);

/** A character reference's code point is one XML allows in a document. */
function xmlChar(code: number): boolean {
  if (code === 0x9 || code === 0xa || code === 0xd) return true;
  if (code < 0x20) return false;
  if (code >= 0xd800 && code <= 0xdfff) return false;
  if (code === 0xfffe || code === 0xffff) return false;
  return code <= 0x10ffff;
}

/** `raw` with its references decoded; `inAttribute` also turns literal tab, line feed and return into spaces. */
function decode(raw: string, inAttribute: boolean): string {
  // XML normalises line ends before anything else: \r\n and a lone \r are \n.
  const text = raw.includes('\r') ? raw.replace(/\r\n?/g, '\n') : raw;
  if (!text.includes('&') && !(inAttribute && /[\t\n]/.test(text))) return text;
  let out = '';
  let i = 0;
  while (i < text.length) {
    const amp = text.indexOf('&', i);
    const chunk = amp < 0 ? text.slice(i) : text.slice(i, amp);
    out += inAttribute ? chunk.replace(/[\t\n]/g, ' ') : chunk;
    if (amp < 0) break;
    const semi = text.indexOf(';', amp + 1);
    // A reference is short; a missing or far `;` is a bare ampersand, which XML refuses.
    if (semi < 0 || semi - amp > 12) throw new XmlError('malformed', 'a bare "&"');
    const ref = text.slice(amp + 1, semi);
    if (ref.startsWith('#')) {
      const hex = ref[1] === 'x';
      const digits = ref.slice(hex ? 2 : 1);
      const valid = digits !== '' && (hex ? /^[0-9a-fA-F]+$/ : /^[0-9]+$/).test(digits);
      const code = valid ? parseInt(digits, hex ? 16 : 10) : NaN;
      if (!xmlChar(code)) throw new XmlError('malformed', `the character reference "&${ref};"`);
      out += String.fromCodePoint(code);
    } else {
      const ch = PREDEFINED[ref];
      // A named entity XML does not predefine could only come from a DTD, which is never read.
      if (ch === undefined) throw new XmlError('malformed', `the entity "&${ref};"`);
      out += ch;
    }
    i = semi + 1;
  }
  return out;
}

/** The text parsed to its root element, or an `XmlError` saying why not. */
export function parseXml(text: string): XmlElement {
  const n = text.length;
  let i = 0;
  let elements = 0;
  let root: XmlElement | null = null;
  const stack: XmlElement[] = [];

  const expect = (token: string, at: number): number => {
    const end = text.indexOf(token, at);
    if (end < 0) throw new XmlError('malformed', `an unclosed "${token}"`);
    return end;
  };
  const skipSpace = () => {
    while (i < n && isSpace(text.charCodeAt(i))) i++;
  };
  const readName = (): string => {
    const start = i;
    while (i < n && !endsName(text.charCodeAt(i))) i++;
    if (i === start) throw new XmlError('malformed', 'a missing name');
    return text.slice(start, i);
  };

  const openTag = () => {
    i++; // <
    const el = new XmlElement(readName());
    if (++elements > XML_MAX_ELEMENTS)
      throw new XmlError('too-large', `over ${XML_MAX_ELEMENTS} elements`);
    for (;;) {
      const before = i;
      skipSpace();
      const c = text.charCodeAt(i);
      if (c === 0x3e || c === 0x2f) break; // > or /
      if (i >= n) throw new XmlError('malformed', `an unclosed <${el.name}>`);
      if (i === before)
        throw new XmlError('malformed', `no space between attributes in <${el.name}>`);
      const name = readName();
      skipSpace();
      if (text.charCodeAt(i) !== 0x3d)
        throw new XmlError('malformed', `the attribute "${name}" has no value`);
      i++;
      skipSpace();
      const quote = text[i];
      if (quote !== '"' && quote !== "'")
        throw new XmlError('malformed', `the attribute "${name}" is not quoted`);
      const end = expect(quote, i + 1);
      const raw = text.slice(i + 1, end);
      if (raw.includes('<')) throw new XmlError('malformed', `a "<" in the attribute "${name}"`);
      if (el.getAttribute(name) !== null)
        throw new XmlError('malformed', `the attribute "${name}" twice`);
      el.attributes.push({ name, value: decode(raw, true) });
      i = end + 1;
    }
    const selfClosing = text.charCodeAt(i) === 0x2f;
    if (selfClosing) {
      i++;
      if (text.charCodeAt(i) !== 0x3e)
        throw new XmlError('malformed', `a stray "/" in <${el.name}>`);
    }
    i++; // >
    const parent = stack[stack.length - 1];
    if (parent) {
      parent.children.push(el);
      parent.content.push(el);
    } else if (root) {
      throw new XmlError('malformed', 'a second root element');
    } else {
      root = el;
    }
    if (!selfClosing) {
      if (stack.length >= XML_MAX_DEPTH)
        throw new XmlError('too-deep', `nested over ${XML_MAX_DEPTH} deep`);
      stack.push(el);
    }
  };

  const closeTag = () => {
    i += 2; // </
    const name = readName();
    skipSpace();
    if (text.charCodeAt(i) !== 0x3e) throw new XmlError('malformed', `a malformed </${name}>`);
    i++;
    const open = stack.pop();
    if (!open || open.name !== name)
      throw new XmlError('malformed', `</${name}> closes nothing open`);
  };

  const addText = (raw: string) => {
    const parent = stack[stack.length - 1];
    if (!parent) {
      if (raw.trim() !== '') throw new XmlError('malformed', 'text outside the root element');
      return;
    }
    const decoded = decode(raw, false);
    if (decoded !== '') parent.content.push(decoded);
  };

  while (i < n) {
    const lt = text.indexOf('<', i);
    if (lt < 0) {
      addText(text.slice(i));
      break;
    }
    if (lt > i) addText(text.slice(i, lt));
    i = lt;
    if (text.startsWith('<!--', i)) {
      i = expect('-->', i + 4) + 3;
    } else if (text.startsWith('<![CDATA[', i)) {
      const end = expect(']]>', i + 9);
      if (stack.length === 0) throw new XmlError('malformed', 'CDATA outside the root element');
      const cdata = text.slice(i + 9, end);
      if (cdata !== '') stack[stack.length - 1]!.content.push(cdata.replace(/\r\n?/g, '\n'));
      i = end + 3;
    } else if (text.startsWith('<?', i)) {
      i = expect('?>', i + 2) + 2;
    } else if (text.startsWith('<!DOCTYPE', i)) {
      if (root || stack.length > 0) throw new XmlError('malformed', 'a DOCTYPE after the root');
      const close = expect('>', i);
      // An internal subset is where entities are declared: never read, so never expanded.
      if (text.slice(i, close).includes('['))
        throw new XmlError('doctype', 'declarations are not read');
      i = close + 1;
    } else if (text.charCodeAt(i + 1) === 0x21) {
      throw new XmlError('malformed', 'a declaration outside the DOCTYPE');
    } else if (text.charCodeAt(i + 1) === 0x2f) {
      closeTag();
    } else {
      openTag();
    }
  }
  if (stack.length > 0)
    throw new XmlError('malformed', `<${stack[stack.length - 1]!.name}> is never closed`);
  if (!root) throw new XmlError('malformed', 'no root element');
  return root;
}
