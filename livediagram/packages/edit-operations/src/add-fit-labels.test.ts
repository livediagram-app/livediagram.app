import { describe, expect, it } from 'vitest';
import { linesShortfall, type BoxedElement, type Element } from '@livediagram/document';
import { buildTemplateTab } from '@livediagram/templates';
import { applied } from './fixtures/outcomes';
import { applyEditOperations } from './apply';

// docs/specs/024-agents/blueprints/edit-operations.md EO58: run 16 added a Touchpoints row to the journey template,
// a band and five notes at the other rows' size, with longer texts; the notes came in at the larger default text size
// and "support chat", "confirmation email" and "refund support" were cut at their foot.
const TOUCHPOINTS = [
  'Friend referral, Instagram and TikTok ads, App Store listing, search results, promo flyer',
  'Mobile app home and search, category pages, basket, recipe bundles, support chat',
  'Checkout screen, slot picker, payment wallet, promo field, confirmation email',
  'Push notifications, live tracking, driver at the door, bags and packaging, SMS',
  'Order history, rating prompt, weekly email, loyalty dashboard, refund support',
];

const boxed = (els: readonly Element[], id: string) =>
  els.find((e) => e.id === id) as BoxedElement & Element;

describe('a row of notes added to the journey template', () => {
  const tab = buildTemplateTab('t', 'Journey', 'journey');
  const notes = tab.elements.filter((e): e is BoxedElement & Element => e.type === 'sticky');
  const bottom = Math.max(...notes.map((n) => n.y + n.height));
  const left = Math.min(...notes.map((n) => n.x));
  const band = {
    id: 'tp-band',
    type: 'shape',
    shape: 'square',
    x: left - 218,
    y: bottom + 24,
    width: 1530,
    height: 124,
    label: '',
  };
  const below = {
    id: 'below',
    type: 'shape',
    shape: 'square',
    x: left,
    y: bottom + 200,
    width: 120,
    height: 60,
    label: 'Next',
  };
  const added = TOUCHPOINTS.map((label, i) => ({
    id: `tp${i + 1}`,
    type: 'sticky',
    x: left + i * 268,
    y: bottom + 34,
    width: 230,
    height: 104,
    label,
    fillColor: 'sky',
  }));
  const ops = [band, below, ...added].map((element) => ({ op: 'add', element }));
  const out = applied(applyEditOperations(tab, ops as never)).tab.elements;

  it('the notes wear their neighbours’ text size', () => {
    const sizes = new Set(notes.map((n) => (n as { textSize?: string }).textSize));
    for (let i = 1; i <= 5; i++)
      expect(sizes.has((boxed(out, `tp${i}`) as { textSize?: string }).textSize)).toBe(true);
  });

  it('every note holds all its lines', () => {
    for (let i = 1; i <= 5; i++) expect(linesShortfall(boxed(out, `tp${i}`), 1), `tp${i}`).toBe(0);
  });

  it('a longer note grows the band behind it and moves what is below on', () => {
    const tall = boxed(out, 'tp1');
    const b = boxed(out, 'tp-band');
    expect(b.y + b.height).toBeGreaterThanOrEqual(tall.y + tall.height + 10);
    expect(boxed(out, 'below').y).toBeGreaterThanOrEqual(b.y + b.height + 40);
  });
});

describe('a note given a size its text overflows', () => {
  const tab = buildTemplateTab('t2', 'Blank', 'blank');
  const long = {
    id: 'n',
    type: 'sticky',
    x: 0,
    y: 0,
    width: 160,
    height: 60,
    textSize: 'md',
    label: TOUCHPOINTS[0],
  };
  const out = applied(applyEditOperations(tab, [{ op: 'add', element: long }] as never)).tab
    .elements;
  it('grows down to its lines, keeping its width', () => {
    const n = boxed(out, 'n');
    expect(n.width).toBe(160);
    expect(n.height).toBeGreaterThan(60);
    expect(linesShortfall(n, 1)).toBe(0);
  });
});

describe('a box added with no text size among mixed sizes', () => {
  const tab = buildTemplateTab('t3', 'Blank', 'blank');
  const box = (id: string, x: number, textSize?: string) => ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y: 0,
    width: 120,
    height: 60,
    label: id,
    ...(textSize ? { textSize } : {}),
  });
  const seeded = applied(
    applyEditOperations(tab, [
      { op: 'add', element: box('a', 0, 'sm') },
      { op: 'add', element: box('b', 200, 'sm') },
      { op: 'add', element: box('c', 400, 'lg') },
    ] as never),
  ).tab;
  const out = applied(applyEditOperations(seeded, [{ op: 'add', element: box('d', 600) }] as never))
    .tab.elements;
  it('takes the size most boxes of its shape wear', () => {
    expect((boxed(out, 'd') as { textSize?: string }).textSize).toBe('sm');
  });
});

describe('a box added beside an untouched one, its word wider than itself', () => {
  const tab = buildTemplateTab('t4', 'Blank', 'blank');
  const shape = (id: string, x: number, label: string) => ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y: 0,
    width: 60,
    height: 60,
    label,
    textSize: 'sm',
  });
  const seeded = applied(
    applyEditOperations(tab, [{ op: 'add', element: shape('b', 80, 'B') }] as never),
  ).tab;
  const out = applied(
    applyEditOperations(seeded, [
      { op: 'add', element: shape('a', 0, 'Internationalisation') },
    ] as never),
  ).tab.elements;
  it('widens the new box to its word and moves the old one aside', () => {
    expect(boxed(out, 'a').width).toBeGreaterThan(60);
    expect(boxed(out, 'b').x).toBeGreaterThan(80);
  });
});
