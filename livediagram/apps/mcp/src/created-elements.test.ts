import { describe, expect, it } from 'vitest';
import {
  fitC4CardBody,
  linesShortfall,
  wordShortfall,
  type BoxedElement,
} from '@livediagram/document';
import wardley from './fixtures/b09-wardley-elements.json';
import recipe from './fixtures/b08-recipe-elements.json';
import { createdElements } from './created-elements';

// docs/specs/015-api/mcp-server.md §4.7 "Labels are kept whole": a created tab's own elements, from test set B's runs.
const boxes = (els: readonly unknown[]) =>
  (els as BoxedElement[]).filter((e) => e.type === 'shape' || e.type === 'sticky');

describe('a created tab fits its boxes to their labels', () => {
  it('b09: a Wardley map keeps every word and line whole', () => {
    const raw = boxes(wardley);
    const before = boxes(createdElements([])).length;
    expect(before).toBe(0);
    const out = boxes(createdElements(wardley));
    const recs = out.find((b) => b.id === 'recs')!;
    expect(recs.width).toBeGreaterThan(raw.find((b) => b.id === 'recs')!.width);
    for (const b of out) {
      expect(wordShortfall(b, 1).by, b.id).toBe(0);
      expect(linesShortfall(b, 1), b.id).toBe(0);
    }
  });

  it('b08: a recipe card grows to its body line', () => {
    const out = boxes(createdElements(recipe));
    for (const id of ['r1', 'r2', 'r3', 'r4']) {
      const card = out.find((b) => b.id === id)!;
      expect(card.height, id).toBeGreaterThan(62);
      expect(fitC4CardBody(card as never, 1, 1.35)).toBe(card);
    }
    // The column of cards below moved down, keeping its gaps; the phone grew round it.
    const [r1, r2] = ['r1', 'r2'].map((id) => out.find((b) => b.id === id)!);
    expect(r2!.y - (r1!.y + r1!.height)).toBe(8);
  });
});
