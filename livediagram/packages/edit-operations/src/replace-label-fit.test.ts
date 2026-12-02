import { describe, expect, it } from 'vitest';
import { headingShortfall, wordShortfall, type BoxedElement } from '@livediagram/document';
import aws from './fixtures/aws-hand-placed.json';
import { applied } from './fixtures/outcomes';
import { fixedIds } from './fixtures/checkout-flow';
import { buildTemplateTab } from '@livediagram/templates';
import { applyEditOperations } from './apply';
import { applyReplace } from './replace';

// docs/specs/015-api/mcp-server.md §4.7 "Labels are kept whole": the hand-placed AWS tab a model wrote (run 13), where
// "CloudFront" broke as "CloudFron" / "t" beside its icon and "Private app subnets (AZ a, b)" wrapped out of its tab.
const options = { tabId: 't', name: 'Architecture', makeId: fixedIds() };
const box = (els: readonly unknown[], id: string) =>
  els.find((e) => (e as { id: string }).id === id) as BoxedElement;

describe('a hand-placed replace keeps words and headings whole', () => {
  const before = aws as unknown[];
  const { tab } = applied(applyReplace(null, { elements: before, layout: 'preserve' }, options));
  const els = tab.elements;

  it('the real input fell short, before', () => {
    expect(wordShortfall(box(before, 'cf')).by).toBeGreaterThan(0);
    expect(headingShortfall(box(before, 'app'))).toBeGreaterThan(0);
  });

  it('widens a box to its longest word, beside its icon', () => {
    expect(wordShortfall(box(els, 'cf')).by).toBe(0);
    expect(box(els, 'cf').width).toBeGreaterThan(box(before, 'cf').width);
    for (const e of els) if ('width' in e) expect(wordShortfall(e).by, e.id).toBe(0);
  });

  it('widens a boundary to its heading, its parent with it, making room beside it', () => {
    for (const e of els) if ('width' in e) expect(headingShortfall(e), e.id).toBe(0);
    const [app, data, vpc] = ['app', 'data', 'vpc'].map((id) => box(els, id));
    // The boundary to its right moved aside, the VPC still holds both, and the gap between them is kept.
    expect(data!.x - (app!.x + app!.width)).toBe(
      box(before, 'data').x - (box(before, 'app').x + box(before, 'app').width),
    );
    expect(vpc!.x + vpc!.width).toBeGreaterThanOrEqual(data!.x + data!.width);
    // What the data subnet held moved with it.
    const redis = box(els, 'redis');
    expect(redis.x).toBeGreaterThanOrEqual(data!.x);
    expect(redis.x + redis.width).toBeLessThanOrEqual(data!.x + data!.width);
  });

  it('leaves a box that already fits as it was', () => {
    const users = box(els, 'users');
    expect([users.x, users.width]).toEqual([box(before, 'users').x, box(before, 'users').width]);
  });
});

// Run 11: a fishbone's category pill relabelled "Dependencies" by an update op kept its width and broke the word.
describe('a relabelled box keeps its longest word whole', () => {
  it('widens a fishbone category pill to "Dependencies" around its centre', () => {
    const tab = buildTemplateTab('t', 'Fishbone', 'fishbone');
    const pill = tab.elements.find(
      (e) => e.type === 'shape' && e.label === 'Materials',
    ) as BoxedElement;
    const outcome = applied(
      applyEditOperations(
        tab,
        [{ op: 'set', target: pill.id, fields: { label: 'Dependencies' } } as never],
        { makeId: fixedIds() },
      ),
    );
    const after = box(outcome.tab.elements, pill.id);
    expect(wordShortfall(after).by).toBe(0);
    expect(after.width).toBeGreaterThan(pill.width);
    expect(after.x + after.width / 2).toBeCloseTo(pill.x + pill.width / 2, 0);
  });
});
