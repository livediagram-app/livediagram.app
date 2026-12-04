// @vitest-environment jsdom
// The package's own HTML label reader against the browser's (docs/specs/020-import-export/drawio-import.md "Where it
// lives"): html-fragment.ts, which the importer reads every label with, gives the same text and formats as the inert
// DOMParser('text/html') the editor read labels with before, over every label in the test corpus and the markup
// draw.io and people write by hand.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseInert } from '@liveworkspace/trusted-types';
import { readLabel } from './label';
import { parseXml, type XmlElement } from './xml';

const FIXTURES = join(__dirname, '__fixtures__');

// Every cell value and UserObject label in the uncompressed XML fixtures, and every label label.test.ts reads as HTML
// (its first argument when the call says `true`).
function corpusLabels(): string[] {
  const labels = new Set<string>();
  const visit = (el: XmlElement) => {
    for (const name of ['value', 'label']) {
      const value = el.getAttribute(name);
      if (value?.trim()) labels.add(value);
    }
    for (const child of el.children) visit(child);
  };
  for (const name of readdirSync(FIXTURES)) {
    if (!/\.(drawio|xml)$/.test(name) || name.includes('compressed')) continue;
    visit(parseXml(readFileSync(join(FIXTURES, name), 'utf8')));
  }
  const tests = readFileSync(join(__dirname, 'label.test.ts'), 'utf8');
  for (const m of tests.matchAll(/readLabel\(\s*'((?:[^'\\]|\\.)*)',\s*true/g)) {
    labels.add(m[1]!.replace(/\\n/g, '\n').replace(/\\'/g, "'"));
  }
  return [...labels];
}

const HAND_WRITTEN = [
  '<b>Bold</b> and <i>italic</i> and <u>under</u> and <s>struck</s>',
  '<div>one</div><div>two<br></div><div><br></div><div>four</div>',
  '<span style="font-weight: bold; color: #F00;">red</span> <span style="color: rgb(0, 128, 0)">green</span>',
  '<font color="#0000ff" size="5">big blue</font><font style="font-size: 18px">eighteen</font>',
  '<span style="text-decoration: underline line-through">both</span><span style="font-style: italic">it</span>',
  '<ul><li>one</li><li>two<ol><li>a</li><li>b</li></ol></li></ul>',
  '<ol><li>x<li>y<li>z</ol>',
  '<table><tr><th>Name</th><th>Type</th></tr><tr><td>id</td><td>int</td></tr></table>',
  '<h1>Title</h1><h2>Sub</h2><h4>Bold heading</h4><p>Body&nbsp;text&hellip;</p>',
  '<pre>  keep   spaces\n  here</pre>after   collapsed',
  '<a href="https://example.com">link</a> <a href="javascript:alert(1)">no link</a>',
  '<script>alert(1)</script>safe<style>p { color: red }</style>',
  '&lt;not a tag&gt; &amp; &quot;quoted&quot; &#169; &#x2713; &copy 2026',
  'a < b and c > d',
  '<p>one<p>two</p>',
  '<div><b>bold <i>both</i></b> plain</div>',
  '<span style="font-weight:700">seven hundred</span><span style="font-weight:400">four</span>',
  '<blockquote>quoted</blockquote><strike>gone</strike><del>gone too</del><strong>strong</strong><em>em</em>',
  'line one\nline two',
  '<!-- a comment -->text<br/>more',
  '&copy2026 &ampx &notalegacy &#128; &#0; a</',
  '<a title="x&copy=1">t</a><span style="color:#0f0">short hex</span><span style="color:#00ff0080">alpha</span>',
  '<b>unclosed <i>formats',
  '<li>stray item</li><td>stray cell</td>',
];

// The label read once through the browser's inert parser, once through the package's own (the importer's path).
function bothWays(value: string, nl2Br: boolean) {
  const sizeOf = (px: number) => (px >= 18 ? ('lg' as const) : undefined);
  const browser = readLabel(
    value,
    true,
    sizeOf,
    nl2Br,
    (source) => parseInert(source, 'text/html').body,
  );
  const own = readLabel(value, true, sizeOf, nl2Br);
  return { browser, own };
}

describe('HTML labels read the same as the browser reads them', () => {
  const corpus = corpusLabels();

  it('has a corpus worth comparing', () => {
    expect(corpus.length).toBeGreaterThan(100);
  });

  it.each([...corpus, ...HAND_WRITTEN].map((value) => [value.slice(0, 60), value]))(
    '%s',
    (_, value) => {
      for (const nl2Br of [true, false]) {
        const { browser, own } = bothWays(value, nl2Br);
        expect(own).toEqual(browser);
      }
    },
  );
});
