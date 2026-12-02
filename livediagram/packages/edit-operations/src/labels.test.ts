import { describe, expect, it } from 'vitest';
import {
  GRAPH_LABEL_MAX,
  labelBoxSize,
  textWordsWidth,
  wordShortfall,
  type BoxedElement,
  type Element,
} from '@livediagram/document';
import { applyLabel, fitToLabel } from './labels';

const square = {
  id: 's',
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 140,
  height: 60,
  label: 'Login',
} as Element;
const arrow = {
  id: 'a',
  type: 'arrow',
  from: { kind: 'free', x: 0, y: 0 },
  to: { kind: 'free', x: 9, y: 9 },
} as Element;
const sticky = { id: 'k', type: 'sticky', x: 0, y: 0, width: 100, height: 100 } as Element;

// A label is kept whole up to GRAPH_LABEL_MAX; past it, shortened as graph input shortens one.
const tail = (s: string) => `${s} ${'and so on, '.repeat(18).trim()}`;

describe("applyLabel (EO18): the MCP spec's three examples, past the cap", () => {
  it('keeps a label under the cap whole, however long', () => {
    const mid = 'Orders service which creates orders and tracks them';
    expect(applyLabel(square, mid, undefined)).toEqual({ label: mid, capped: false });
  });

  it('drops a bracketed aside into the note', () => {
    const text = `Web client (${tail('React SPA served from the CDN')})`;
    expect(text.length).toBeGreaterThan(GRAPH_LABEL_MAX);
    expect(applyLabel(square, text, undefined)).toEqual({
      label: 'Web client',
      note: text,
      capped: true,
    });
  });

  it('keeps the noun phrase before a clause word, ahead of the note it had', () => {
    const text = tail('Orders service which creates orders  and   tracks them');
    expect(applyLabel(square, text, 'Owned by the orders team.')).toEqual({
      label: 'Orders service',
      note: `${text.replace(/\s+/g, ' ')}\n\nOwned by the orders team.`,
      capped: true,
    });
    expect(applyLabel(square, tail('Message queue for async events'), undefined).label).toBe(
      'Message queue',
    );
  });

  it("keeps a short label, cuts an arrow's past the cap, and keeps any other element's whole", () => {
    expect(applyLabel(square, 'Sign in', 'n')).toEqual({ label: 'Sign in', capped: false });
    const long = tail('Payment card validation and settlement reconciliation pipeline stage');
    expect(applyLabel(arrow, long, undefined)).toMatchObject({ capped: true });
    expect(applyLabel(arrow, long, undefined)).not.toHaveProperty('note');
    expect(applyLabel(sticky, long, undefined)).toEqual({ label: long, capped: false });
  });
});

describe('fitToLabel (EO22)', () => {
  const need = (label: string) => labelBoxSize(label, 'square');
  const longer = 'Sign in with a passkey or a magic link';

  it('grows a box with room to spare only to what the new label needs', () => {
    // "Login" needs less than the 140 the box has, so the box takes the new label's need.
    expect(need('Login').width).toBeLessThan(140);
    const width = need(longer).width;
    const { el, fit } = fitToLabel(square, { ...square, label: longer });
    expect(fit.widened).toEqual([140, width]);
    expect(el).toMatchObject({ x: Math.round(-(width - 140) / 2), width });
  });

  it('grows a box smaller than its old label needed by the difference of the needs', () => {
    const narrow = { ...square, width: 60, label: 'Login' } as Element;
    const dw = need(longer).width - need('Login').width;
    expect(fitToLabel(narrow, { ...narrow, label: longer }).fit.widened).toEqual([60, 60 + dw]);
    const roomy = { ...square, width: 110, label: 'Login' } as Element;
    expect(fitToLabel(roomy, { ...roomy, label: 'Logout' }).fit).toEqual({});
  });

  it('widens a box narrower than its new longest word, so the word never breaks', () => {
    const narrow = { ...square, width: 60, label: 'Login' } as Element;
    const { el, fit } = fitToLabel(narrow, { ...narrow, label: 'Logout' });
    expect(fit.widened![1]).toBeGreaterThan(60);
    expect(wordShortfall(el as BoxedElement).by).toBe(0);
    // The same label again leaves the box as it is.
    expect(fitToLabel(narrow, narrow).fit).toEqual({});
  });

  it('grows taller for a label that wraps onto more lines', () => {
    const wraps = 'A label long enough to wrap onto many lines inside its box '.repeat(3).trim();
    const dh = need(wraps).height - need('Login').height;
    expect(dh).toBeGreaterThan(0);
    const { el, fit } = fitToLabel(square, { ...square, label: wraps });
    expect(fit.taller).toEqual([60, 60 + dh]);
    expect(el).toMatchObject({ y: Math.round(-dh / 2), height: 60 + dh });
  });

  it('never shrinks, and leaves fixed-size, scaled and non-shape elements alone', () => {
    expect(fitToLabel(square, { ...square, label: 'L' }).fit).toEqual({});
    expect(
      fitToLabel(square, { ...square, label: longer, fixedSize: true } as Element).fit,
    ).toEqual({});
    expect(fitToLabel(square, { ...square, label: longer, textSize: 'scale' }).fit).toEqual({});
    expect(fitToLabel(sticky, { ...sticky, label: longer }).fit).toEqual({});
    expect(fitToLabel(arrow, square).fit).toEqual({});
  });
});

describe('fitToLabel (EO22a): a text sized to its words', () => {
  const title = {
    id: 't',
    type: 'text',
    x: 0,
    y: 0,
    width: 320,
    height: 44,
    label: 'Sprint 14 retro',
    textSize: 'lg',
    textBold: true,
    textAlignX: 'left',
  } as Element;

  it('widens to hold longer words on one line, and says so', () => {
    const longer = { ...title, label: 'Sprint 14 retro, the platform team' } as Element;
    const { el, fit } = fitToLabel(title, longer);
    expect(el.type === 'text' && el.width).toBe(textWordsWidth(longer as never));
    expect(fit.widened?.[0]).toBe(320);
  });

  it('leaves a text whose new words still fit', () => {
    const shorter = { ...title, label: 'Retro' } as Element;
    expect(fitToLabel(title, shorter)).toEqual({ el: shorter, fit: {} });
  });
});
