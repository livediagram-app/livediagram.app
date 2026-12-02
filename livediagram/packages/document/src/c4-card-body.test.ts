import { describe, expect, it } from 'vitest';
import { cardLayout, cardSlotsOf } from '@liveworkspace/element-model/card';
import {
  estimatedLabelMeasure,
  wrapLabel,
} from '@liveworkspace/element-model/svg-render-primitives';
import { labelFontPx } from '@liveworkspace/model-core/label-font';
import containers from './fixtures/c4-containers-run18.json';
import context from './fixtures/c4-context-run18.json';
import { fitC4Card, fitC4CardBody } from './c4-look';
import { layoutGraph, type GraphInput } from './graph-input';
import type { Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Labels are kept whole": run 18's Container diagram cut the API Application's
// description ("... via a JSON/HTTPS API") at the card's foot. Every card's body holds its wrapped lines.
type Card = Extract<Element, { type: 'shape' }>;
const holds = (card: Card) => {
  const l = cardLayout(card.width, card.height, cardSlotsOf(card));
  const px = labelFontPx(card.textSize);
  const lines = wrapLabel(String(card.label), l.body.width, estimatedLabelMeasure(px)).length;
  // At the canvas's 1.5 line height.
  return lines * px * 1.5 <= l.body.height + 0.5;
};

describe('a C4 card sized to its wrapped description', () => {
  it("holds every description of the real container diagram, the API Application's included", () => {
    const els = layoutGraph(containers as GraphInput);
    const cards = els.filter(
      (e): e is Card => e.type === 'shape' && e.shape === 'card' && !!e.label,
    );
    expect(cards.map((c) => c.id)).toContain('api');
    for (const c of cards) expect(holds(c), c.id).toBe(true);
  });

  it('leaves a card that already holds its text as it was, and grows one that does not', () => {
    const els = layoutGraph(containers as GraphInput);
    const api = els.find((e) => e.id === 'api') as Card;
    expect(fitC4CardBody(api)).toBe(api);
    const short = { ...api, height: 90 };
    expect(fitC4CardBody(short).height).toBeGreaterThan(90);
    expect(holds(fitC4CardBody(short))).toBe(true);
  });
});

// Run 18's System Context: "Mainframe Banking System" drawn as "Mainframe Banking Syst…", its badge grown with the
// card's description taking the name's room.
describe('a C4 card wide enough for its name', () => {
  it('holds every name of the real context diagram on one line', () => {
    const els = layoutGraph(context as GraphInput);
    const cards = els.filter((e): e is Card => e.type === 'shape' && e.shape === 'card');
    expect(cards.map((c) => c.id)).toContain('mainframe');
    for (const c of cards) {
      const l = cardLayout(c.width, c.height, cardSlotsOf(c));
      const need = estimatedLabelMeasure(l.titlePx)(String(c.pageTitle)) * 1.1;
      expect(need, c.id).toBeLessThanOrEqual(l.title!.width);
      expect(holds(c), c.id).toBe(true);
    }
  });
});

describe('fitting a C4 card leaves what it cannot measure', () => {
  const card = {
    id: 'k',
    type: 'shape',
    shape: 'card',
    x: 0,
    y: 0,
    width: 280,
    height: 100,
    textSize: 'sm',
  } as unknown as Card;
  it('a card with no description or no name, and a box that is not a card', () => {
    expect(fitC4CardBody(card)).toBe(card);
    expect(fitC4CardBody({ ...card, shape: 'square', label: 'x' } as unknown as Card).height).toBe(
      100,
    );
    const unnamed = { ...card, label: 'Short.' } as Card;
    expect(fitC4Card(unnamed).width).toBe(280);
  });
});
