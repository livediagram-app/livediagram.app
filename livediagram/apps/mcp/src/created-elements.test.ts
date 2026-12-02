import { describe, expect, it } from 'vitest';
import {
  fitC4CardBody,
  fittedEntityHeight,
  OVERLAP_OPACITY,
  linesShortfall,
  wordShortfall,
  type BoxedElement,
} from '@livediagram/document';
import wardley from './fixtures/b09-wardley-elements.json';
import recipe from './fixtures/b08-recipe-elements.json';
import claims from './fixtures/b07-bpmn-elements.json';
import classes from './fixtures/b06-class-elements.json';
import venn from '../../../packages/edit-operations/src/fixtures/set-b/b02-venn.json';
import classesR6a from './fixtures/b06-class-elements-r6a.json';
import pipeline from './fixtures/b14-pipeline-elements.json';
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

  // docs/specs/009-elements/bpmn.md "Events on a task's edge": the timer the model set on "Request damage assessment"'s
  // foot rode up over its name once the task grew for its label.
  it('b07: a timer on a task stays on its foot, clear of the name', () => {
    const out = boxes(createdElements(claims));
    const req = out.find((b) => b.id === 'req')!;
    const timer = out.find((b) => b.id === 'timer')!;
    expect(timer.y + timer.height / 2).toBe(req.y + req.height);
    expect(timer.x + timer.width).toBeLessThanOrEqual(req.x + req.width);
    expect(linesShortfall({ ...req, height: req.height - timer.height }, 1)).toBe(0);
  });

  // docs/specs/015-api/mcp-server.md §4.7 "An entity holds its rows": the classes were written 280 and 320 tall.
  it('b06: each UML class is as tall as its rows', () => {
    const raw = boxes(classes);
    const out = boxes(createdElements(classes));
    for (const b of out) {
      const fields = (b as { entityFields?: unknown[] }).entityFields;
      if (!fields) continue;
      expect(b.height, b.id).toBe(fittedEntityHeight(fields.length, b));
      expect(b.height, b.id).toBeLessThan(raw.find((r) => r.id === b.id)!.height);
    }
    expect(out.find((b) => b.id === 'member')!.y).toBe(raw.find((b) => b.id === 'member')!.y);
  });

  // docs/specs/015-api/mcp-server.md §4.7 "Overlapping circles are see-through": run b02's Venn hid its overlaps.
  it('b02: the circles of a Venn are see-through', () => {
    const out = createdElements(venn.elements) as { id: string; opacity?: number }[];
    for (const id of ['c1', 'c2', 'c3'])
      expect(out.find((e) => e.id === id)!.opacity, id).toBe(OVERLAP_OPACITY);
  });
});

// §4.7 "A label keeps off other lines", "A line keeps out from behind boxes".
describe('a created tab keeps its lines clear', () => {
  type Line = { id: string; type: string; labelOffset?: unknown; from: { anchor?: string } };
  it("b06 (round 6a): the crossing associations' names slide off each other", () => {
    const out = createdElements(classesR6a) as Line[];
    expect(out.filter((e) => e.type === 'arrow' && e.labelOffset).map((e) => e.id)).toEqual([
      'a8',
      'a9',
    ]);
  });

  it("b14: S3 to dbt leaves S3's side, not its foot down through Snowflake", () => {
    const out = createdElements(pipeline) as Line[];
    expect(out.find((e) => e.id === 'a5')!.from.anchor).toBe('w');
  });
});
