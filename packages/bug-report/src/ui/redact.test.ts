// @vitest-environment jsdom
// Redaction (liveworkspace/docs/specs/007-community/bug-reports.md "Redaction"; blueprint "Redaction"): where every
// piece of text and every picture is, relative to the captured part, and how each is blocked out.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BAR_DARK,
  BAR_LIGHT,
  REDACT_BOXES_MAX,
  mediaBoxes,
  paintBars,
  pixelate,
  textBoxes,
  type Paint,
  type Scratch,
} from './redact';

type R = { left: number; top: number; width: number; height: number };
const rect = (left: number, top: number, width: number, height: number): DOMRect =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
  }) as DOMRect;

// jsdom lays nothing out: each text node and element is given its boxes here.
function layout(textRects: Map<string, R[]>, elementRects: Map<Element, R>) {
  // jsdom has no Range.getClientRects at all: it is given one for the test.
  Range.prototype.getClientRects = function (this: Range) {
    const text = this.startContainer.nodeValue ?? '';
    return (textRects.get(text) ?? []).map((r) =>
      rect(r.left, r.top, r.width, r.height),
    ) as unknown as DOMRectList;
  };
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const r = elementRects.get(this) ?? { left: 0, top: 0, width: 0, height: 0 };
    return rect(r.left, r.top, r.width, r.height);
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  delete (Range.prototype as Partial<Range>).getClientRects;
  document.body.innerHTML = '';
});

const ORIGIN = { left: 100, top: 50, width: 400, height: 300 };

describe('textBoxes', () => {
  it('finds each line of text, relative to the captured part and cut to it', () => {
    document.body.innerHTML =
      '<div id="root"><p>Hello world</p><span>   </span><p>Wraps onto two lines</p><p>Outside</p></div>';
    layout(
      new Map([
        ['Hello world', [{ left: 110, top: 60, width: 80, height: 20 }]],
        [
          'Wraps onto two lines',
          [
            { left: 110, top: 90, width: 390, height: 20 },
            // Runs past the right edge: cut there.
            { left: 450, top: 110, width: 200, height: 20 },
          ],
        ],
        ['Outside', [{ left: 600, top: 60, width: 50, height: 20 }]],
      ]),
      new Map(),
    );
    const root = document.getElementById('root')!;
    expect(textBoxes(root, ORIGIN)).toEqual([
      { x: 10, y: 10, width: 80, height: 20 },
      { x: 10, y: 40, width: 390, height: 20 },
      { x: 350, y: 60, width: 50, height: 20 },
    ]);
  });

  it('blocks out form fields holding a value or a placeholder, never hidden ones or empty ones', () => {
    document.body.innerHTML = `<div id="root">
      <input id="a" value="secret" /><input id="b" placeholder="Search" /><textarea id="c"></textarea>
      <input id="d" type="hidden" value="token" /></div>`;
    const els = ['a', 'b', 'c', 'd'].map((id) => document.getElementById(id)!);
    layout(
      new Map(),
      new Map(els.map((el, i) => [el, { left: 100, top: 50 + i * 30, width: 100, height: 24 }])),
    );
    expect(textBoxes(document.getElementById('root')!, ORIGIN)).toEqual([
      { x: 0, y: 0, width: 100, height: 24 },
      { x: 0, y: 30, width: 100, height: 24 },
    ]);
  });

  it("blocks out SVG text by its element's box", () => {
    document.body.innerHTML =
      '<div id="root"><svg><text id="t">Label</text><text id="e"> </text></svg></div>';
    const t = document.getElementById('t')!;
    layout(new Map(), new Map([[t, { left: 120, top: 70, width: 40, height: 12 }]]));
    expect(textBoxes(document.getElementById('root')!, ORIGIN)).toEqual([
      { x: 20, y: 20, width: 40, height: 12 },
    ]);
  });

  it('drops hairlines, and stops at the most boxes it keeps', () => {
    document.body.innerHTML = '<div id="root"><p>a</p></div>';
    const many = Array.from({ length: REDACT_BOXES_MAX + 5 }, () => ({
      left: 110,
      top: 60,
      width: 10,
      height: 10,
    }));
    layout(new Map([['a', [{ left: 110, top: 60, width: 1, height: 10 }, ...many]]]), new Map());
    const boxes = textBoxes(document.getElementById('root')!, ORIGIN);
    expect(boxes.length).toBeGreaterThanOrEqual(REDACT_BOXES_MAX);
    expect(boxes.every((b) => b.width >= 2)).toBe(true);
  });
});

describe('mediaBoxes', () => {
  it('finds pictures, videos, canvases, frames and inline background pictures, the root too', () => {
    document.body.innerHTML = `<div id="root" style="background-image:url(a.png)">
      <img id="i" /><canvas id="c"></canvas><span id="s">no</span></div>`;
    const root = document.getElementById('root')!;
    const i = document.getElementById('i')!;
    const c = document.getElementById('c')!;
    layout(
      new Map(),
      new Map([
        [root, ORIGIN],
        [i, { left: 120, top: 60, width: 32, height: 32 }],
        [c, { left: 0, top: 0, width: 50, height: 50 }],
      ]),
    );
    expect(mediaBoxes(root, ORIGIN)).toEqual([
      { x: 0, y: 0, width: 400, height: 300 },
      { x: 20, y: 10, width: 32, height: 32 },
    ]);
  });

  it('leaves out a gradient, and a style that only mentions background-image, so a canvas is not pixelated whole', () => {
    document.body.innerHTML = `<main id="root" style="--peel: url(a.png); --x-background-image: none">
      <span id="g" style="background-image: linear-gradient(red, blue)">shine</span><img id="i" /></main>`;
    const root = document.getElementById('root')!;
    const g = document.getElementById('g')!;
    const i = document.getElementById('i')!;
    layout(
      new Map(),
      new Map([
        [root, ORIGIN],
        [g, { left: 100, top: 50, width: 96, height: 28 }],
        [i, { left: 120, top: 60, width: 32, height: 32 }],
      ]),
    );
    expect(mediaBoxes(root, ORIGIN)).toEqual([{ x: 20, y: 10, width: 32, height: 32 }]);
  });
});

function fakePaint(withRoundRect = true) {
  const calls: unknown[][] = [];
  const ctx = {
    fillStyle: '' as string | CanvasGradient | CanvasPattern,
    imageSmoothingEnabled: true,
    canvas: { width: 800, height: 600 },
    fillRect: (...a: unknown[]) => calls.push(['fillRect', ...a]),
    beginPath: () => calls.push(['beginPath']),
    fill: () => calls.push(['fill']),
    drawImage: (...a: unknown[]) => calls.push(['drawImage', ...a.slice(1)]),
    ...(withRoundRect ? { roundRect: (...a: unknown[]) => calls.push(['roundRect', ...a]) } : {}),
  };
  return { ctx: ctx as unknown as Paint, calls, state: ctx };
}

describe('paintBars', () => {
  it('fills the middle of each line with a rounded bar, scaled, in the light colour', () => {
    const { ctx, calls, state } = fakePaint();
    paintBars(ctx, [{ x: 10, y: 20, width: 100, height: 20 }], 2, false);
    expect(state.fillStyle).toBe(BAR_LIGHT);
    expect(calls).toEqual([['beginPath'], ['roundRect', 20, 46, 200, 28, 6], ['fill']]);
  });

  it('uses the dark colour on a dark page, and square bars where a browser has no roundRect', () => {
    const { ctx, calls, state } = fakePaint(false);
    paintBars(ctx, [{ x: 0, y: 0, width: 10, height: 10 }], 1, true);
    expect(state.fillStyle).toBe(BAR_DARK);
    expect(calls).toEqual([['fillRect', 0, 1.5, 10, 7]]);
  });
});

describe('pixelate', () => {
  it('draws each box down to a pixel per 16 px block, then back up without smoothing', () => {
    const { ctx, calls } = fakePaint();
    const small = fakePaint();
    const scratch: Scratch = { width: 0, height: 0, getContext: () => small.ctx };
    pixelate(ctx, [{ x: 10, y: 10, width: 64, height: 40 }], 1, scratch);
    expect(scratch.width).toBe(4);
    expect(scratch.height).toBe(3);
    expect(small.calls).toEqual([['drawImage', 10, 10, 64, 40, 0, 0, 4, 3]]);
    expect(calls).toEqual([['drawImage', 0, 0, 4, 3, 10, 10, 64, 40]]);
  });

  it('does nothing without a scratch canvas to draw on', () => {
    const { ctx, calls } = fakePaint();
    pixelate(ctx, [{ x: 0, y: 0, width: 10, height: 10 }], 1, {
      width: 0,
      height: 0,
      getContext: () => null,
    });
    expect(calls).toEqual([]);
  });
});
