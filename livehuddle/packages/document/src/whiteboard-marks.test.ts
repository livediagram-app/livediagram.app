import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  BOARD_H,
  BOARD_MARKS_MAX,
  BOARD_POINTS_MAX,
  BOARD_W,
  boardFull,
  boardTakes,
  decodeStroke,
  encodeStroke,
  fitBoardStroke,
  isWhiteboardMark,
  isWhiteboardMarks,
  MARK_POINTS_MAX,
  markFields,
  marksNear,
  type WhiteboardMark,
  type WhiteboardStroke,
} from './whiteboard-marks';
import { whiteboardAreaSvg, whiteboardMarksSvg } from './office-whiteboard';

const stroke = (id: string, p: number[], by = 'k1'): WhiteboardStroke => ({
  id,
  by,
  tool: 'pen',
  ink: 'black',
  size: 1,
  p,
});

// A hand-drawn wiggle: `n` samples a second's drawing makes, a loop with jitter.
function scribble(n: number, seed = 1): { x: number; y: number }[] {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 0.6;
  return Array.from({ length: n }, (_, i) => {
    const t = i / n;
    return {
      x: 100 + t * 400 + Math.sin(t * 12) * 40 + rand(),
      y: 200 + Math.cos(t * 9) * 80 + rand(),
    };
  });
}

describe('encodeStroke and decodeStroke', () => {
  it('round-trips whole units as steps after the first point', () => {
    const p = encodeStroke([
      { x: 10, y: 20 },
      { x: 12.4, y: 19.6 },
      { x: 15, y: 25 },
    ]);
    expect(p).toEqual([10, 20, 2, 0, 3, 5]);
    expect(decodeStroke(p)).toEqual([
      { x: 10, y: 20 },
      { x: 12, y: 20 },
      { x: 15, y: 25 },
    ]);
  });

  it('drops repeats and clamps points off the board to its edge', () => {
    const p = encodeStroke([
      { x: -5, y: 10 },
      { x: 0, y: 10 },
      { x: BOARD_W + 50, y: BOARD_H + 9 },
      { x: Number.NaN, y: 3 },
    ]);
    expect(decodeStroke(p)).toEqual([
      { x: 0, y: 10 },
      { x: BOARD_W, y: BOARD_H },
    ]);
  });
});

describe('fitBoardStroke', () => {
  it('keeps a long scribble under the per-stroke cap and its ends', () => {
    const raw = scribble(5000);
    const p = fitBoardStroke(raw);
    const pts = decodeStroke(p);
    expect(pts.length).toBeLessThanOrEqual(MARK_POINTS_MAX);
    expect(pts[0]).toEqual({ x: Math.round(raw[0]!.x), y: Math.round(raw[0]!.y) });
    expect(isWhiteboardMark(stroke('a', p))).toBe(true);
  });

  it('is a dot for one point and empty for none', () => {
    expect(fitBoardStroke([{ x: 3, y: 4 }])).toEqual([3, 4]);
    expect(fitBoardStroke([])).toEqual([]);
  });

  it('measures the payload: a second of drawing stays small', () => {
    // About 60 pointer samples a second; what one stroke sends as its board-mark delta.
    const p = fitBoardStroke(scribble(60));
    const delta = JSON.stringify({
      kind: 'board-mark',
      mark: stroke('m-12345678', p, 'k'.repeat(32)),
    });
    expect(decodeStroke(p).length).toBeLessThan(60);
    expect(delta.length).toBeLessThan(600);
    // The worst a stroke can be: MARK_POINTS_MAX points of full-length steps.
    const worst = JSON.stringify({
      kind: 'board-mark',
      mark: stroke(
        'm',
        Array.from({ length: MARK_POINTS_MAX * 2 }, () => -399),
      ),
    });
    expect(worst.length).toBeLessThan(2600);
  });

  it('simplifies a long stroke within a CPU budget', () => {
    const raw = scribble(5000);
    expect(cpuMsOf(() => fitBoardStroke(raw))).toBeLessThan(cpuBudgetMs(30));
  });
});

describe('isWhiteboardMark', () => {
  it('takes a stroke and a label', () => {
    expect(isWhiteboardMark(stroke('a', [1, 2, 3, 4]))).toBe(true);
    expect(
      isWhiteboardMark({ id: 'l', by: 'k', tool: 'text', ink: 'red', x: 10, y: 30, text: 'Hi' }),
    ).toBe(true);
  });

  it.each([
    ['an unknown ink', { ...stroke('a', [1, 2]), ink: 'gold' }],
    ['an odd path', stroke('a', [1, 2, 3])],
    ['a first point off the board', stroke('a', [BOARD_W + 1, 2])],
    ['a fractional step', stroke('a', [1, 2, 0.5, 1])],
    ['a size of three', { ...stroke('a', [1, 2]), size: 3 }],
    ['no signer', { ...stroke('a', [1, 2]), by: '' }],
    [
      'too many points',
      stroke(
        'a',
        Array.from({ length: MARK_POINTS_MAX * 2 + 2 }, () => 1),
      ),
    ],
    ['a blank label', { id: 'l', by: 'k', tool: 'text', ink: 'red', x: 1, y: 1, text: '  ' }],
    [
      'a long label',
      { id: 'l', by: 'k', tool: 'text', ink: 'red', x: 1, y: 1, text: 'x'.repeat(61) },
    ],
    ['an eraser mark', { ...stroke('a', [1, 2]), tool: 'eraser' }],
  ])('refuses %s', (_, v) => {
    expect(isWhiteboardMark(v)).toBe(false);
  });

  it('keeps only its own fields', () => {
    const padded = { ...stroke('a', [1, 2]), junk: 'x'.repeat(1000) } as WhiteboardMark;
    expect(markFields(padded)).toEqual(stroke('a', [1, 2]));
  });
});

describe('the board caps', () => {
  it('refuses a duplicate id, a full count and a full point budget', () => {
    const one = stroke('a', [1, 2]);
    expect(boardTakes([one], one)).toBe(false);
    const many = Array.from({ length: BOARD_MARKS_MAX }, (_, i) => stroke(`m${i}`, [1, 2]));
    expect(boardTakes(many, stroke('z', [1, 2]))).toBe(false);
    expect(boardFull(many)).toBe(true);
    // 40 strokes of 200 points: the board's whole point budget.
    const heavy = Array.from({ length: BOARD_POINTS_MAX / 200 }, (_, i) =>
      stroke(
        `h${i}`,
        Array.from({ length: 400 }, () => 0),
      ),
    );
    expect(boardTakes(heavy.slice(0, -1), heavy.at(-1)!)).toBe(true);
    expect(boardTakes(heavy, stroke('z', [1, 2, 1, 1]))).toBe(false);
    expect(isWhiteboardMarks(heavy)).toBe(true);
    expect(isWhiteboardMarks([...heavy, stroke('z', [1, 2, 1, 1])])).toBe(false);
    expect(boardFull(undefined)).toBe(false);
  });
});

describe('marksNear', () => {
  it('finds strokes along their segments and labels by their box', () => {
    const marks: WhiteboardMark[] = [
      stroke('line', [100, 100, 200, 0]),
      { id: 'lab', by: 'k', tool: 'text', ink: 'blue', x: 400, y: 300, text: 'Plan' },
    ];
    expect(marksNear(marks, { x: 200, y: 104 }, 4)).toEqual(['line']);
    expect(marksNear(marks, { x: 200, y: 130 }, 4)).toEqual([]);
    expect(marksNear(marks, { x: 410, y: 292 }, 2)).toEqual(['lab']);
    expect(marksNear(undefined, { x: 0, y: 0 }, 10)).toEqual([]);
  });
});

describe('the SVG', () => {
  it('draws highlighters under the pens and escapes labels', () => {
    const svg = whiteboardMarksSvg([
      stroke('p', [10, 10, 5, 5]),
      { ...stroke('h', [10, 10, 5, 5]), tool: 'highlighter' },
      { id: 't', by: 'k', tool: 'text', ink: 'red', x: 5, y: 30, text: '<b>&' },
    ]);
    expect(svg.indexOf('stroke-opacity')).toBeLessThan(svg.indexOf('stroke-width="4"'));
    expect(svg).toContain('&lt;b&gt;&amp;');
    expect(whiteboardAreaSvg('whiteboard', [])).toBe('');
    expect(whiteboardAreaSvg('whiteboard-easel', [stroke('d', [3, 4])])).toContain(
      'viewBox="0 0 640 400"',
    );
  });
});
