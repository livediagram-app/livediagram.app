// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { BOARD_INK_MS, BOARD_INK_POINTS_MAX } from '@livehuddle/api-schema';
import {
  BOARD_H,
  BOARD_MARKS_MAX,
  BOARD_W,
  encodeStroke,
  type WhiteboardMark,
} from '@livehuddle/document';
import { createInkSender, onBoardInk, receiveBoardInk } from './board-ink';
import {
  useNearWhiteboard,
  useWhiteboardsNear,
  whiteboardAt,
  WHITEBOARD_REACH,
} from './near-whiteboard';
import { paintBoard, type BoardContext } from './paint-board';

// docs/specs/009-elements/whiteboard.md "How a change travels", "The face", "In 3D".

const PEN = { x: 10, y: 10, down: true, tool: 'pen', ink: 'black', size: 1 } as const;

describe('the ink sender', () => {
  it('sends at most every BOARD_INK_MS, the points since the last send', () => {
    let t = 0;
    const later: (() => void)[] = [];
    const sent: { pts?: number[]; down: boolean }[] = [];
    const ink = createInkSender(
      'wb',
      (op) => sent.push(op),
      () => t,
      (fn) => later.push(fn),
    );
    ink.move(PEN, { x: 1, y: 2 });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.pts).toEqual([1, 2]);
    t = 10;
    ink.move(PEN, { x: 3, y: 4 });
    ink.move(PEN, { x: 5, y: 6 });
    expect(sent).toHaveLength(1);
    expect(later).toHaveLength(1);
    t = BOARD_INK_MS;
    later[0]!();
    expect(sent).toHaveLength(2);
    expect(sent[1]!.pts).toEqual([3, 4, 5, 6]);
  });

  it('sends a lift and a leave at once, a lift with no points', () => {
    let t = 0;
    const sent: { pts?: number[]; down: boolean; x: number }[] = [];
    const ink = createInkSender(
      'wb',
      (op) => sent.push(op),
      () => t,
      () => null,
    );
    ink.move(PEN, { x: 1, y: 1 });
    t = 5;
    ink.move({ ...PEN, down: false });
    expect(sent.at(-1)).toMatchObject({ down: false });
    expect(sent.at(-1)!.pts).toBeUndefined();
    t = 6;
    ink.move({ ...PEN, down: false, x: -1, y: -1 });
    expect(sent.at(-1)!.x).toBe(-1);
  });

  it('keeps a backlog to the newest BOARD_INK_POINTS_MAX numbers', () => {
    let t = 0;
    const later: (() => void)[] = [];
    const sent: { pts?: number[] }[] = [];
    const ink = createInkSender(
      'wb',
      (op) => sent.push(op),
      () => t,
      (fn) => later.push(fn),
    );
    ink.move(PEN);
    t = 1;
    for (let i = 0; i < 200; i++) ink.move(PEN, { x: i, y: i });
    t = BOARD_INK_MS;
    later[0]!();
    expect(sent.at(-1)!.pts).toHaveLength(BOARD_INK_POINTS_MAX);
    expect(sent.at(-1)!.pts!.at(-1)).toBe(199);
  });
});

describe('the ink inbox', () => {
  it('hands a parsed op to every listener, a malformed one to none', () => {
    const got = vi.fn();
    const stop = onBoardInk(got);
    receiveBoardInk('p', { kind: 'board-ink', tabId: 't', boardId: 'wb', ...PEN });
    receiveBoardInk('p', { kind: 'board-ink', tabId: 't', boardId: 'wb', x: 'no' });
    expect(got).toHaveBeenCalledTimes(1);
    stop();
    receiveBoardInk('p', { kind: 'board-ink', tabId: 't', boardId: 'wb', ...PEN });
    expect(got).toHaveBeenCalledTimes(1);
  });
});

describe('standing at a Whiteboard', () => {
  const b = { id: 'wb', x: 100, y: 100, width: 200, height: 132 };
  it('finds the board whose front band holds your feet, none behind or off its sides', () => {
    expect(whiteboardAt({ x: 200, y: 240 }, [b])).toBe('wb');
    expect(whiteboardAt({ x: 100 - WHITEBOARD_REACH, y: 232 }, [b])).toBe('wb');
    expect(whiteboardAt({ x: 200, y: 120 }, [b])).toBeNull();
    expect(whiteboardAt({ x: 200, y: 232 + WHITEBOARD_REACH + 1 }, [b])).toBeNull();
    expect(whiteboardAt({ x: 50, y: 240 }, [b])).toBeNull();
  });

  it('tells only that board, and lets go when walking stops', () => {
    const el = { ...b, type: 'shape', shape: 'whiteboard' } as never;
    const near = renderHook(() => useNearWhiteboard('wb'));
    const other = renderHook(() => useNearWhiteboard('other'));
    const walk = renderHook(
      ({ active, feet }) => useWhiteboardsNear({ active, feet, elements: [el] }),
      {
        initialProps: { active: true, feet: { x: 200, y: 240 } },
      },
    );
    expect(near.result.current).toBe(true);
    expect(other.result.current).toBe(false);
    act(() => walk.rerender({ active: false, feet: { x: 200, y: 240 } }));
    expect(near.result.current).toBe(false);
  });
});

// A recording stand-in for a canvas's 2D context: what was drawn, in order.
function recorder() {
  const ops: string[] = [];
  const ctx = {
    save: () => {},
    restore: () => {},
    setTransform: () => {},
    fillRect: () => ops.push('surface'),
    stroke: () => ops.push(`stroke:${ctx.globalAlpha}`),
    fillText: (t: string) => ops.push(`text:${t}`),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    font: '',
  };
  return { ctx: ctx as unknown as BoardContext, ops };
}

const stroke = (id: string, tool: 'pen' | 'highlighter', n = 30): WhiteboardMark => ({
  id,
  by: 'k',
  tool,
  ink: 'blue',
  size: 1,
  p: encodeStroke(
    Array.from({ length: n }, (_, i) => ({ x: (i * 37) % BOARD_W, y: (i * 53) % BOARD_H })),
  ),
});

describe('painting a board', () => {
  it('lays the surface, then highlighters under pens and labels whatever their order', () => {
    const { ctx, ops } = recorder();
    paintBoard(
      ctx,
      [
        stroke('a', 'pen'),
        { id: 't', by: 'k', tool: 'text', ink: 'red', x: 4, y: 30, text: 'Hi' },
        stroke('h', 'highlighter'),
      ],
      1024,
      640,
      () => ({}) as Path2D,
    );
    expect(ops).toEqual(['surface', 'stroke:0.35', 'stroke:1', 'text:Hi']);
  });

  it('paints a full board inside its budget (measured: the 3D texture redraw)', () => {
    const full = Array.from({ length: BOARD_MARKS_MAX }, (_, i) =>
      stroke(`m${i}`, i % 5 ? 'pen' : 'highlighter', 20),
    );
    const { ctx } = recorder();
    const ms = cpuLeastMsOf(() => paintBoard(ctx, full, 1024, 640, () => ({}) as Path2D));
    // Building the 400 paths' strings is the work here; the browser's own raster is measured in the page.
    expect(ms).toBeLessThan(cpuBudgetMs(25));
  });
});
