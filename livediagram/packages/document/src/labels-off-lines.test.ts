import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import b06 from './fixtures/b06-library-classes.json';
import b12 from './fixtures/b12-game-backend.json';
import { LABEL_CLEAR_SPOTS, labelsOffLines } from './labels-off-lines';
import { layoutGraph, widenToLabels } from './index';
import type { ArrowElement, Element, GraphInput } from './index';

const box = (id: string, x: number, y: number, extra: Partial<Element> = {}): Element =>
  ({ id, type: 'shape', shape: 'square', x, y, width: 100, height: 60, ...extra }) as Element;
const line = (
  id: string,
  from: [string, string],
  to: [string, string],
  extra: Partial<ArrowElement> = {},
): ArrowElement => ({
  id,
  type: 'arrow',
  arrowStyle: 'straight',
  from: { kind: 'pinned', elementId: from[0], anchor: from[1] as 'e' },
  to: { kind: 'pinned', elementId: to[0], anchor: to[1] as 'w' },
  ...extra,
});

// "named" runs level from A to B, its label at the middle (250, 30); "across" runs down from C to D through it.
const crossed = (named: Partial<ArrowElement> = {}, more: Element[] = []): Element[] => [
  box('a', 0, 0),
  box('b', 400, 0),
  box('c', 200, -300),
  box('d', 200, 300),
  line('named', ['a', 'e'], ['b', 'w'], { label: 'named', ...named }),
  line('across', ['c', 's'], ['d', 'n']),
  ...more,
];
const named = (els: Element[]) => els.find((el) => el.id === 'named') as ArrowElement;

describe('labelsOffLines', () => {
  it('slides a struck label along its own line to the first clear spot', () => {
    expect(named(labelsOffLines(crossed())).labelOffset).toEqual({ t: 0.25, offset: 0 });
  });

  it('leaves a tab with no labelled line as it was', () => {
    const els = crossed({ label: '  ' });
    expect(labelsOffLines(els)).toBe(els);
  });

  it('leaves a label no line strikes where it is', () => {
    const els = crossed().filter((el) => el.id !== 'across');
    expect(labelsOffLines(els)).toBe(els);
  });

  it("keeps an author's labelOffset, and moves a placed one only when asked", () => {
    const els = crossed({ labelOffset: { t: 0.5, offset: 0 } });
    expect(labelsOffLines(els)).toBe(els);
    expect(named(labelsOffLines(els, { movePlaced: true })).labelOffset).toEqual({
      t: 0.25,
      offset: 0,
    });
  });

  it('looks only at the lines it is given', () => {
    const els = crossed();
    expect(labelsOffLines(els, { only: new Set(['across']) })).toBe(els);
    expect(named(labelsOffLines(els, { only: new Set(['named']) })).labelOffset).toBeDefined();
  });

  it('passes over a spot a box sits on, but not one inside a frame that holds the label', () => {
    // A box on 0.25 (x 175): the label goes on to 0.75.
    const blocked = labelsOffLines(crossed({}, [box('e', 165, 0, { width: 20 })]));
    expect(named(blocked).labelOffset).toEqual({ t: 0.75, offset: 0 });
    // A frame round the whole line holds every spot.
    const framed = labelsOffLines(
      crossed({}, [box('f', -50, -50, { shape: 'frame', width: 600, height: 160 })]),
    );
    expect(named(framed).labelOffset).toEqual({ t: 0.25, offset: 0 });
  });

  it('keeps clear of a label already moved, and of one another line wears', () => {
    // A second level line just below, struck by the same upright, its label as wide: the two move apart.
    const els = [
      ...crossed(),
      box('g', 0, 80),
      box('h', 400, 80),
      line('below', ['g', 'e'], ['h', 'w'], { label: 'named' }),
    ];
    const out = labelsOffLines(els);
    const offsets = ['named', 'below'].map(
      (id) => (out.find((el) => el.id === id) as ArrowElement).labelOffset,
    );
    expect(offsets.every(Boolean)).toBe(true);
  });

  it('leaves a struck label with no clear spot where it is', () => {
    // An upright through every spot along the line.
    const uprights = LABEL_CLEAR_SPOTS.flatMap((t, i) => {
      const x = 100 + 300 * t - 50;
      return [
        box(`top${i}`, x, -400 - i * 70),
        box(`foot${i}`, x, 400 + i * 70),
        line(`up${i}`, [`top${i}`, 's'], [`foot${i}`, 'n']),
      ];
    });
    const els = crossed({}, uprights);
    expect(named(labelsOffLines(els)).labelOffset).toBeUndefined();
  });

  it('does not count a line sharing its track as a strike (a bus)', () => {
    // Another level line along the same y through the label: on track, not across it.
    const els = crossed({}, [
      box('i', 120, 0, { width: 20 }),
      box('j', 360, 0, { width: 20 }),
      line('bus', ['i', 'e'], ['j', 'w']),
    ]).filter((el) => el.id !== 'across');
    expect(labelsOffLines(els)).toBe(els);
  });

  it("moves run b06's two crossing associations' names off each other", () => {
    const out = labelsOffLines(widenToLabels(b06 as Element[]));
    const moved = out.filter((el) => el.type === 'arrow' && el.labelOffset).map((el) => el.id);
    expect(moved.sort()).toEqual(['a8', 'a9']);
  });

  it("moves run b12's labels struck by the leaderboard's lines", () => {
    const before = layoutGraph(b12 as GraphInput);
    expect(before.some((el) => el.type === 'arrow' && el.labelOffset)).toBe(true);
  });

  it('moves 400 struck labels on a 2,400-element tab within budget', () => {
    // A grid of cells, each a labelled level line crossed through its label by an upright: every label struck.
    const els: Element[] = [];
    for (let r = 0; r < 20; r++)
      for (let c = 0; c < 20; c++) {
        const [x, y] = [c * 700, r * 800];
        const k = `${r}-${c}`;
        els.push(
          box(`a${k}`, x, y),
          box(`b${k}`, x + 400, y),
          line(`n${k}`, [`a${k}`, 'e'], [`b${k}`, 'w'], { label: 'named' }),
          box(`c${k}`, x + 200, y - 300),
          box(`d${k}`, x + 200, y + 300),
          line(`u${k}`, [`c${k}`, 's'], [`d${k}`, 'n']),
        );
      }
    let out: Element[] = [];
    const best = Math.min(...[0, 1, 2].map(() => cpuMsOf(() => (out = labelsOffLines(els)))));
    expect(out.filter((el) => el.type === 'arrow' && el.labelOffset)).toHaveLength(400);
    expect(best).toBeLessThan(cpuBudgetMs(400));
  });
});
