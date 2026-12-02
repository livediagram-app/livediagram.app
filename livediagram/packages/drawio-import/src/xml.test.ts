// The importer's own XML reader (docs/specs/020-import-export/blueprints/drawio-import.md step 2 and "Security and
// trust"): what draw.io writes reads as a DOM would read it, malformed XML is refused, and a hostile file meets a
// bound (no declared entities, a depth, an element count) in linear time.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { parseXml, XML_MAX_DEPTH, XML_MAX_ELEMENTS, XmlError, type XmlErrorKind } from './xml';

const refusal = (text: string): XmlErrorKind | null => {
  try {
    parseXml(text);
    return null;
  } catch (error) {
    if (error instanceof XmlError) return error.kind;
    throw error;
  }
};

describe('parseXml', () => {
  it('reads elements, attributes and text as the DOM does', () => {
    const root = parseXml(
      '<?xml version="1.0" encoding="UTF-8"?>\n<!-- made by hand -->\n' +
        '<mxfile host="x" name=\'Plan\'><diagram id="d1">  body  </diagram><diagram id="d2"/></mxfile>',
    );
    expect(root.localName).toBe('mxfile');
    expect(root.getAttribute('name')).toBe('Plan');
    expect(root.hasAttribute('host')).toBe(true);
    expect(root.hasAttribute('missing')).toBe(false);
    expect(root.getAttribute('missing')).toBeNull();
    expect(root.children.map((c) => c.getAttribute('id'))).toEqual(['d1', 'd2']);
    expect(root.children[0]!.textContent).toBe('  body  ');
    expect(root.attributes).toEqual([
      { name: 'host', value: 'x' },
      { name: 'name', value: 'Plan' },
    ]);
  });

  it('keeps a prefixed name whole and its local name apart', () => {
    const root = parseXml(
      '<svg:svg xmlns:svg="http://www.w3.org/2000/svg" content="&lt;mxfile/&gt;"/>',
    );
    expect(root.name).toBe('svg:svg');
    expect(root.localName).toBe('svg');
    expect(root.getAttribute('content')).toBe('<mxfile/>');
  });

  it('decodes the predefined entities and character references', () => {
    const root = parseXml(
      '<a v="&lt;b&gt; &amp; &quot;q&quot; &apos;s&apos; &#65;&#x42;&#10;end">x &amp;&#x1F600; y</a>',
    );
    expect(root.getAttribute('v')).toBe('<b> & "q" \'s\' AB\nend');
    expect(root.textContent).toBe('x &\u{1F600} y');
  });

  it('normalises line ends, and literal white space in an attribute to spaces, as XML does', () => {
    const root = parseXml('<a v="one\r\ntwo\tthree\rfour">l1\r\nl2\rl3</a>');
    expect(root.getAttribute('v')).toBe('one two three four');
    expect(root.textContent).toBe('l1\nl2\nl3');
  });

  it('reads CDATA as text, in order with the text and elements around it', () => {
    const root = parseXml(
      '<a>one<![CDATA[<two> & \r\nthree]]><b>four</b><![CDATA[]]>five<?pi x?></a>',
    );
    expect(root.textContent).toBe('one<two> & \nthreefourfive');
    expect(root.content).toHaveLength(4);
  });

  it('skips a DOCTYPE without an internal subset', () => {
    expect(parseXml('<!DOCTYPE mxfile SYSTEM "x.dtd"><mxfile/>').localName).toBe('mxfile');
  });

  it.each([
    ['text with no root', 'just text'],
    ['no root at all', '<!-- only a comment -->'],
    ['a second root', '<a/><b/>'],
    ['text after the root', '<a/>tail'],
    ['an unclosed element', '<a><b></b>'],
    ['a mismatched end tag', '<a></b>'],
    ['an end tag with nothing open', '</a>'],
    ['an unclosed start tag', '<a x="1"'],
    ['an unquoted attribute', '<a x=1/>'],
    ['an attribute with no value', '<a x/>'],
    ['attributes run together', '<a x="1"y="2"/>'],
    ['a repeated attribute', '<a x="1" x="2"/>'],
    ['a "<" in an attribute', '<a x="<"/>'],
    ['a stray slash', '<a / >'],
    ['a missing name', '< a/>'],
    ['a malformed end tag', '<a></a x>'],
    ['a bare ampersand', '<a>fish & chips</a>'],
    ['an unknown entity', '<a>&nbsp;</a>'],
    ['an empty character reference', '<a>&#;</a>'],
    ['a character reference XML refuses', '<a>&#0;</a>'],
    ['a surrogate reference', '<a>&#xD800;</a>'],
    ['a reference past Unicode', '<a>&#x110000;</a>'],
    ['a non-character reference', '<a>&#xFFFE;</a>'],
    ['an unclosed comment', '<a><!-- never</a>'],
    ['an unclosed CDATA', '<a><![CDATA[ never</a>'],
    ['CDATA outside the root', '<![CDATA[x]]><a/>'],
    ['a DOCTYPE after the root', '<a><!DOCTYPE a></a>'],
    ['a declaration outside the DOCTYPE', '<!ELEMENT a ANY><a/>'],
  ])('refuses %s', (_, text) => {
    expect(refusal(text)).toBe('malformed');
  });

  it('accepts the character references XML allows at the edges', () => {
    expect(parseXml('<a>&#9;&#xD;&#x10FFFF;</a>').textContent).toBe('\t\r\u{10FFFF}');
  });

  it('refuses a DOCTYPE that declares entities, so an expansion bomb never expands', () => {
    const laughs =
      '<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY lol "lol">' +
      Array.from(
        { length: 9 },
        (_, i) => `<!ENTITY lol${i + 1} "${`&lol${i || ''};`.repeat(10)}">`,
      ).join('') +
      ']><mxfile>&lol9;</mxfile>';
    expect(refusal(laughs)).toBe('doctype');
    // An external entity is never fetched: it cannot be declared, and an undeclared one is refused.
    expect(refusal('<!DOCTYPE a [<!ENTITY x SYSTEM "file:///etc/passwd">]><a>&x;</a>')).toBe(
      'doctype',
    );
    expect(refusal('<a>&x;</a>')).toBe('malformed');
  });

  it(`refuses nesting past ${XML_MAX_DEPTH}, in linear time`, () => {
    const ok = '<a>'.repeat(XML_MAX_DEPTH) + '</a>'.repeat(XML_MAX_DEPTH);
    expect(refusal(ok)).toBeNull();
    const deep = 200_000;
    const text = '<a>'.repeat(deep) + '</a>'.repeat(deep);
    expect(refusal(text)).toBe('too-deep');
    expect(cpuMsOf(() => refusal(text))).toBeLessThan(cpuBudgetMs(50));
  });

  it(`refuses more than ${XML_MAX_ELEMENTS} elements`, () => {
    const text = `<r>${'<c/>'.repeat(XML_MAX_ELEMENTS)}</r>`;
    expect(refusal(text)).toBe('too-large');
  });

  it('reads hostile but well-formed input in linear time', () => {
    const many = `<r>${'<c a="1" b="&amp;&#65;">t</c>'.repeat(100_000)}</r>`;
    const longAttribute = `<r v="${'&lt;'.repeat(200_000)}"/>`;
    const longText = `<r>${'x&amp;'.repeat(200_000)}</r>`;
    expect(parseXml(many).children).toHaveLength(100_000);
    expect(parseXml(longAttribute).getAttribute('v')).toHaveLength(200_000);
    for (const text of [many, longAttribute, longText]) {
      expect(cpuMsOf(() => parseXml(text))).toBeLessThan(cpuBudgetMs(400));
    }
  });
});
