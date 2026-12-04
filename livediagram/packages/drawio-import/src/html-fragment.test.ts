// The DOM-free reader of HTML labels (docs/specs/020-import-export/blueprints/drawio-import.md step 8): the tree a
// browser's HTML parser builds, for what the label walk reads, and linear on hostile input.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  decodeHtml,
  HTML_MAX_DEPTH,
  HtmlElement,
  parseHtmlFragment,
  styleOf,
  type HtmlNode,
} from './html-fragment';

// The tree as compact markup: elements as <tag>…</tag>, text as written.
const shape = (node: HtmlNode): string =>
  node instanceof HtmlElement
    ? `<${node.localName}>${node.childNodes.map(shape).join('')}</${node.localName}>`
    : node.textContent;
const tree = (html: string) => parseHtmlFragment(html).childNodes.map(shape).join('');

describe('parseHtmlFragment', () => {
  it('nests elements and keeps text in order', () => {
    expect(tree('a<b>b<i>c</i></b>d')).toBe('a<b>b<i>c</i></b>d');
  });

  it('lower-cases tag and attribute names and reads every attribute form', () => {
    const body = parseHtmlFragment(
      `<FONT COLOR="#f00" size='3' face=Arial data-x disabled = "y" x=a&amp;b>t</FONT>`,
    );
    const font = body.children[0]!;
    expect(font.localName).toBe('font');
    expect(font.getAttribute('color')).toBe('#f00');
    expect(font.getAttribute('size')).toBe('3');
    expect(font.getAttribute('face')).toBe('Arial');
    expect(font.getAttribute('data-x')).toBe('');
    expect(font.getAttribute('disabled')).toBe('y');
    expect(font.getAttribute('x')).toBe('a&b');
    expect(font.getAttribute('missing')).toBeNull();
  });

  it('keeps the first of a repeated attribute', () => {
    expect(parseHtmlFragment('<a href="1" href="2">x</a>').children[0]!.getAttribute('href')).toBe(
      '1',
    );
  });

  it('reads void elements and an ignored self-closing slash as a browser does', () => {
    expect(tree('a<br>b<br/>c<img src=x>d<b/>bold')).toBe(
      'a<br></br>b<br></br>c<img></img>d<b>bold</b>',
    );
    expect(tree('<span a="1"/>x</span>')).toBe('<span>x</span>');
  });

  it('turns </br> into a line break and a lone </p> into an empty paragraph', () => {
    expect(tree('a</br>b</p>c')).toBe('a<br></br>b<p></p>c');
  });

  it('ignores an end tag with nothing open, and closes everything inside a matched one', () => {
    expect(tree('a</i>b<b><i>c</b>d')).toBe('ab<b><i>c</i></b>d');
  });

  it('closes an open paragraph at a block, a heading at a heading, an item at an item, a cell at a cell', () => {
    expect(tree('<p>one<div>two</div>')).toBe('<p>one</p><div>two</div>');
    expect(tree('<h1>one<h2>two')).toBe('<h1>one</h1><h2>two</h2>');
    expect(tree('<ul><li>a<li>b<ul><li>c<li>d</ul><li>e</ul>')).toBe(
      '<ul><li>a</li><li>b<ul><li>c</li><li>d</li></ul></li><li>e</li></ul>',
    );
    expect(tree('<dl><dt>a<dd>b<dt>c</dl>')).toBe('<dl><dt>a</dt><dd>b</dd><dt>c</dt></dl>');
    expect(tree('<table><tr><td>a<td>b<tr><th>c</table>')).toBe(
      '<table><tr><td>a</td><td>b</td></tr><tr><th>c</th></tr></table>',
    );
  });

  it('skips comments, doctypes, processing instructions and nameless end tags', () => {
    expect(tree('a<!-- x -->b<!DOCTYPE html>c<?php x ?>d</>e</ 1>f<!-- open')).toBe('abcdef');
    expect(tree('a<!x')).toBe('a');
  });

  it('reads a "<" that starts no tag as text', () => {
    expect(tree('1 < 2 <3 <')).toBe('1 < 2 <3 <');
    expect(tree('a</')).toBe('a</');
  });

  it('reads an attribute whose quote never closes to the end', () => {
    expect(parseHtmlFragment('<a title="never closed>x').children[0]!.getAttribute('title')).toBe(
      'never closed>x',
    );
  });

  it('reads an empty raw text element as empty', () => {
    expect(tree('<script></script>x')).toBe('<script></script>x');
  });

  it('reads raw text elements as text up to their own end tag, in any case', () => {
    expect(tree('<script>if (a<b) x("</div>")</SCRIPT >after')).toBe(
      '<script>if (a<b) x("</div>")</script>after',
    );
    expect(tree('<style>p{}</styles></style>z')).toBe('<style>p{}</styles></style>z');
    expect(tree('<title>a &amp; b</title><textarea>never closed &lt;')).toBe(
      '<title>a & b</title><textarea>never closed <</textarea>',
    );
    expect(tree('<xmp>&amp;</xmp>')).toBe('<xmp>&amp;</xmp>');
  });

  it(`flattens nesting past ${HTML_MAX_DEPTH} into the deepest kept element, keeping the text`, () => {
    const deep = 1000;
    const body = parseHtmlFragment('<b>'.repeat(deep) + 'x' + '</b>'.repeat(deep));
    expect(body.textContent).toBe('x');
    let depth = 0;
    for (let el: HtmlElement | undefined = body; el; el = el.children[0]) depth++;
    expect(depth).toBeLessThanOrEqual(HTML_MAX_DEPTH + 2);
  });

  it('reads hostile input in linear time', () => {
    const cases = [
      '<td>x'.repeat(50_000),
      '<li>x'.repeat(50_000),
      '<b>'.repeat(100_000),
      '<script>' + '</'.repeat(100_000),
      '&amp'.repeat(100_000),
      '<a x="'.repeat(50_000),
      '<!--'.repeat(50_000),
    ];
    for (const html of cases) {
      expect(cpuMsOf(() => parseHtmlFragment(html))).toBeLessThan(cpuBudgetMs(400));
    }
  });
});

describe('decodeHtml', () => {
  it('decodes named, decimal and hex references', () => {
    expect(decodeHtml('&lt;b&gt; &amp;&nbsp;&hellip; &#65;&#x42;&#X43;')).toBe(
      '<b> &\u00a0\u2026 ABC',
    );
  });

  it('decodes a legacy name without its semicolon, as the longest one the run starts with', () => {
    expect(decodeHtml('&copy 2026 &amp then &copy2026 &ampx &notit &AMP &bogus')).toBe(
      '\u00a9 2026 & then \u00a92026 &x \u00acit & &bogus',
    );
  });

  it('keeps a legacy name as written in an attribute before = or a letter or digit', () => {
    expect(decodeHtml('?a=1&copy=2&ampx&amp1', true)).toBe('?a=1&copy=2&ampx&amp1');
    expect(decodeHtml('&copy;&amp &lt', true)).toBe('\u00a9& <');
  });

  it('leaves unknown references, a bare ampersand and an empty numeric one as written', () => {
    expect(decodeHtml('&bogus; & &#; &#x;')).toBe('&bogus; & &#; &#x;');
    expect(decodeHtml('&hellip')).toBe('&hellip');
  });

  it('maps numeric references as the HTML parser does', () => {
    expect(decodeHtml('&#0;&#x110000;&#xD800;')).toBe('\ufffd\ufffd\ufffd');
    expect(decodeHtml('&#128;&#x99;&#150;')).toBe('\u20ac\u2122\u2013');
    expect(decodeHtml('&#65')).toBe('A');
  });
});

describe('styleOf', () => {
  it('reads the declarations the walk uses, lower-cased', () => {
    expect(
      styleOf(
        'Font-Weight: BOLD; font-style:italic ; text-decoration: underline; color: Red; font-size: 14PX !important; x; margin: 0',
      ),
    ).toEqual({
      fontWeight: 'bold',
      fontStyle: 'italic',
      textDecoration: 'underline',
      textDecorationLine: 'underline',
      color: 'red',
      fontSize: '14px',
    });
  });

  it('keeps a text-decoration-line apart from the shorthand and skips empty values', () => {
    expect(styleOf('text-decoration-line: line-through; color: ;')).toMatchObject({
      textDecoration: '',
      textDecorationLine: 'line-through',
      color: '',
    });
  });

  it('serialises hex colours as a browser does, rgb() and rgba()', () => {
    expect(styleOf('color: #F00').color).toBe('rgb(255, 0, 0)');
    expect(styleOf('color: #00ff80').color).toBe('rgb(0, 255, 128)');
    expect(styleOf('color: #f008').color).toBe('rgba(255, 0, 0, 0.533)');
    expect(styleOf('color: #00ff8080').color).toBe('rgba(0, 255, 128, 0.502)');
    expect(styleOf('color: #12345').color).toBe('#12345');
    expect(styleOf('color: rgb(1, 2, 3)').color).toBe('rgb(1, 2, 3)');
  });

  it('is read once per element, from its style attribute', () => {
    const el = parseHtmlFragment('<span style="font-weight:700">x</span><i>y</i>');
    expect(el.children[0]!.style.fontWeight).toBe('700');
    expect(el.children[0]!.style).toBe(el.children[0]!.style);
    expect(el.children[1]!.style.fontWeight).toBe('');
  });
});
