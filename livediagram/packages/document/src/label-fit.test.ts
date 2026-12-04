import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  frameHeadingWidth,
  headingShortfall,
  headingsWhole,
  linesShortfall,
  widenToLabels,
  wordShortfall,
} from './label-fit';
import { layoutGraph } from './graph-input';
import aws from '../../edit-operations/src/fixtures/aws-hand-placed.json';
import type { BoxedElement, Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Labels are kept whole": words and headings never cut.
const sq = (id: string, x: number, label: string, width = 120): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width,
  height: 60,
  label,
  textSize: 'md',
});
const at = (els: Element[], id: string) => els.find((e) => e.id === id) as BoxedElement;

describe('label fit', () => {
  it('widens a box to its longest word and moves its right-hand neighbour by as much', () => {
    const els = [sq('a', 0, 'Supercalifragilistic', 80), sq('b', 120, 'B')];
    const out = widenToLabels(els);
    const d = at(out, 'a').width - 80;
    expect(d).toBeGreaterThan(0);
    expect(wordShortfall(at(out, 'a')).by).toBe(0);
    expect(at(out, 'b').x).toBe(120 + d);
  });

  it('never resizes an element the tab already held', () => {
    const els = [sq('a', 0, 'Supercalifragilistic', 80)];
    expect(widenToLabels(els, new Set(['a']))).toEqual(els);
  });

  it('sizes a group frame to its heading, nested or not', () => {
    const els = layoutGraph({
      nodes: [{ id: 'x', label: 'X', group: 'inner' }],
      groups: [
        { id: 'outer', label: 'Private data subnets across both zones', members: ['inner'] },
        { id: 'inner', label: 'Private app subnets (AZ a, AZ b)' },
      ],
      edges: [],
    });
    for (const id of ['outer', 'inner']) expect(headingShortfall(at(els, id)), id).toBe(0);
    expect(frameHeadingWidth('Data tier', 'md')).toBeGreaterThan(100);
  });

  const LONG = 'Order history, rating prompt, weekly email, loyalty dashboard, refund support';
  const note = (id: string, x: number, y: number) =>
    ({ id, type: 'sticky', x, y, width: 230, height: 60, textSize: 'md', label: LONG }) as Element;

  it('grows a short box down to its lines, the box below keeping its gap, its band growing round it', () => {
    const band = { ...sq('band', -20, '', 600), y: -10, height: 80 } as Element;
    const els = [
      band,
      note('a', 0, 0),
      note('b', 250, 0),
      { ...sq('c', 0, 'Next', 120), y: 110 } as Element,
    ];
    const out = widenToLabels(els);
    const a = at(out, 'a');
    expect(linesShortfall(a, 1)).toBe(0);
    expect(a.width).toBe(230);
    // Both notes grew alike; what is below moved once, keeping its 40 px gap to the band.
    const b = at(out, 'band');
    expect(b.y + b.height).toBe(a.y + a.height + 10);
    expect(at(out, 'c').y).toBe(b.y + b.height + 40);
  });

  it('grows a 30 by 30 grid of notes within budget', () => {
    const els = Array.from({ length: 900 }, (_, i) =>
      note(`n${i}`, (i % 30) * 250, Math.floor(i / 30) * 130),
    );
    let out: Element[] = [];
    const ms = cpuMsOf(() => (out = widenToLabels(els)));
    expect(out.every((e) => linesShortfall(e as BoxedElement, 1) === 0)).toBe(true);
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });

  // Run 13: the canvas sets a boundary's title at its own text size; read at a fixed 14 px, an `md` heading cut to
  // "Public subnets (2" read as fitting.
  const pub = (textSize: 'sm' | 'md') =>
    ({
      id: 'pub',
      type: 'shape',
      shape: 'boundary',
      x: 0,
      y: 0,
      width: 260,
      height: 400,
      textSize,
      label: 'Public subnets (2 AZs)',
    }) as BoxedElement;
  it('measures a boundary heading at its own text size', () => {
    expect(headingShortfall(pub('sm'), 1)).toBe(0);
    expect(headingShortfall(pub('md'), 1)).toBeGreaterThan(0);
    expect(headingShortfall({ ...pub('md'), textBold: false }, 1)).toBeLessThan(
      headingShortfall(pub('md'), 1),
    );
  });

  it('widens only the headings, moving what is beside them', () => {
    const frame = {
      id: 'f',
      type: 'shape',
      shape: 'frame',
      x: 0,
      y: 0,
      width: 120,
      height: 100,
      textSize: 'md',
      label: 'Public subnets (AZ A + AZ B)',
    } as Element;
    const narrow = sq('n', 10, 'Infrastructure', 60);
    const right = sq('r', 160, 'R');
    const out = headingsWhole([frame, narrow, right]);
    expect(headingShortfall(at(out, 'f'))).toBe(0);
    expect(at(out, 'n').width).toBe(60);
    expect(at(out, 'r').x).toBeGreaterThan(160);
    const plain = [narrow, right];
    expect(headingsWhole(plain)).toEqual(plain);
  });

  it('widens 60 narrow boxes within budget', () => {
    const els = Array.from({ length: 60 }, (_, i) => sq(`n${i}`, i * 140, 'Infrastructure', 60));
    const ms = cpuMsOf(() => widenToLabels(els));
    expect(ms).toBeLessThan(cpuBudgetMs(300));
  });

  // Each kind of box the measures pass over, read the way it draws.
  it('reads every kind of label the way it draws', () => {
    const shape = (extra: Record<string, unknown>) =>
      ({ ...sq('x', 0, 'Infrastructure', 60), ...extra }) as BoxedElement;
    // No label, a scaled one and a rich one are left to their own drawers.
    expect(wordShortfall(shape({ label: 7 })).by).toBe(0);
    expect(linesShortfall(shape({ richText: [{ text: 'Infrastructure' }] }))).toBe(0);
    // An icon above the label takes no width from it; one beside it does.
    const above = wordShortfall(shape({ iconId: 'globe', iconPosition: 'above' })).by;
    expect(wordShortfall(shape({ iconId: 'globe', iconPosition: 'left' })).by).toBeGreaterThan(
      above,
    );
    // A frame's heading at a px size, blank or scaled; a boundary drawn inset has no tab.
    expect(frameHeadingWidth('Data tier', 20)).toBeGreaterThan(
      frameHeadingWidth('Data tier', 'sm'),
    );
    const frame = {
      ...shape({}),
      shape: 'frame',
      label: 'Private app subnets (AZ a, AZ b)',
    } as BoxedElement;
    expect(headingShortfall({ ...frame, label: ' ' })).toBe(0);
    expect(headingShortfall({ ...frame, textSize: 'scale' })).toBe(0);
    const inset = { ...frame, shape: 'boundary', boundaryStyle: 'inset' } as BoxedElement;
    expect(headingShortfall(inset)).toBe(0);
  });

  it('grows a card to its body, a box in a band, and settles a second pass', () => {
    const card = {
      id: 'c',
      type: 'shape',
      shape: 'card',
      x: 0,
      y: 0,
      width: 350,
      height: 62,
      textSize: 'sm',
      pageTitle: 'Creamy Mushroom Pasta',
      label: '25 min · 4.6 ★',
    } as Element;
    expect(at(widenToLabels([card]), 'c').height).toBeGreaterThan(62);
    // A narrow box in a band, its word and its lines both short: the band grows across and down, and the box beside
    // the band moves both ways.
    const band = { ...sq('band', 0, '', 200), y: 0, height: 100 } as Element;
    const inner = { ...note('n', 10, 10), width: 90 } as Element;
    const beside = sq('r', 220, 'R');
    const out = widenToLabels([band, inner, beside]);
    expect(at(out, 'band').width).toBeGreaterThan(200);
    expect(at(out, 'r').x).toBeGreaterThan(220);
  });

  // Run 13's hand-placed AWS tab: "Application Load Balancer" grows down for its lines, its taller icon takes word
  // room, and a second pass widens it again.
  it('settles a box whose growing down took its word room', () => {
    const out = widenToLabels(aws as Element[]);
    for (const e of out) if ('width' in e) expect(wordShortfall(e).by, e.id).toBe(0);
    const icon = {
      ...sq('i', 0, 'Infrastructure', 60),
      iconId: 'globe',
      textSize: undefined,
    } as BoxedElement;
    expect(wordShortfall(icon).by).toBeGreaterThan(0);
  });
});

// docs/specs/015-api/mcp-server.md §4.7 "An entity holds its rows" (run b06).
describe('widenToLabels with an entity', () => {
  const entity = (id: string, height: number, n: number) =>
    ({
      id,
      type: 'shape',
      shape: 'entity',
      x: 0,
      y: 0,
      width: 280,
      height,
      label: id,
      entityFields: Array.from({ length: n }, (_, i) => ({ name: `f${i}`, type: 'int' })),
    }) as BoxedElement & Element;

  it('brings a tall one down to its rows, grows a short one, and leaves one without rows', () => {
    const rows = at(widenToLabels([entity('e', 1000, 3)]), 'e').height;
    expect(rows).toBeLessThan(1000);
    expect(at(widenToLabels([entity('e', 10, 3)]), 'e').height).toBe(rows);
    const bare = entity('b', 300, 0);
    expect(widenToLabels([bare])).toEqual([bare]);
    expect(widenToLabels([entity('k', 1000, 3)], new Set(['k']))[0]).toMatchObject({
      height: 1000,
    });
  });
});
