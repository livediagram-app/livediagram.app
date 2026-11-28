// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShapeElement, WhiteboardMark } from '@livehuddle/document';

// docs/specs/009-elements/whiteboard.md "The drawing view", "Share roles": Editors and Participants draw, an Editor
// alone clears, a Viewer watches; every mark is one delta signed with your key, never a whole-element commit.

const { state, sent } = vi.hoisted(() => ({
  state: { ctx: null as Record<string, unknown> | null, confirm: true },
  sent: [] as unknown[],
}));
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => state.ctx,
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@liveworkspace/workbench/hooks/ui/useConfirm', () => ({
  useConfirm: () => async () => state.confirm,
}));
vi.mock('@/lib/table-games/table-game-scene', () => ({
  sendGameOp: (op: unknown) => {
    sent.push(op);
    return true;
  },
  tableGameScene: () => ({ tabId: 't1', selfId: 'me', sources: [], send: null }),
}));

import { track } from '@/lib/telemetry';
import WhiteboardDialog, { drawingLine, FULL_LINE, VIEWER_LINE } from './WhiteboardDialog';
import { receiveBoardInk } from '@/lib/whiteboard/board-ink';

const ADDER = 'a'.repeat(32);
const OTHER = 'b'.repeat(32);
const pen = (id: string, by: string): WhiteboardMark => ({
  id,
  by,
  tool: 'pen',
  ink: 'black',
  size: 1,
  p: [100, 100, 20, 0, 20, 0],
});
const board = (marks: WhiteboardMark[] = []): ShapeElement => ({
  id: 'wb',
  type: 'shape',
  shape: 'whiteboard',
  x: 0,
  y: 0,
  width: 200,
  height: 132,
  whiteboardMarks: marks,
});

function editor(level: 'edit' | 'participate' | 'view') {
  return {
    can: { level },
    participating: level === 'participate',
    adderKey: level === 'view' ? null : ADDER,
    selfParticipant: { id: 'p1', name: 'Me', color: '#f00' },
    activeTab: { id: 't1' },
    applyElementDelta: vi.fn(),
    commitElements: vi.fn(),
  };
}

const deltas = (): unknown[] =>
  (
    state.ctx!.applyElementDelta as ReturnType<typeof vi.fn<(id: string, d: unknown) => void>>
  ).mock.calls.map((c) => c[1]);

function drawStroke() {
  const svg = document.querySelector('[data-whiteboard-board]')!;
  const at = (x: number, y: number) => ({ clientX: x, clientY: y, pointerId: 1, button: 0 });
  fireEvent.pointerDown(svg, at(10, 10));
  for (let i = 1; i <= 20; i++) fireEvent.pointerMove(svg, at(10 + i * 10, 10 + i * 4));
  fireEvent.pointerUp(svg, at(210, 90));
}

const RECT: DOMRect = {
  left: 0,
  top: 0,
  width: 640,
  height: 400,
  right: 640,
  bottom: 400,
  x: 0,
  y: 0,
  toJSON: () => ({}),
};

beforeEach(() => {
  state.ctx = editor('participate');
  state.confirm = true;
  sent.length = 0;
  // The board fills 640 x 400 px, one px a board unit.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(RECT);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('WhiteboardDialog', () => {
  it('opens as a centred dialog with its own illustrated header', () => {
    render(<WhiteboardDialog element={board()} onClose={() => {}} />);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(document.querySelector('[data-dialog-hero-art="whiteboard"]')).toBeTruthy();
    expect(screen.getByText('Draw Together')).toBeTruthy();
  });

  it("sends a Participant's stroke as one board-mark signed with its adder key, simplified", () => {
    render(<WhiteboardDialog element={board()} onClose={() => {}} />);
    drawStroke();
    const ds = deltas();
    expect(ds).toHaveLength(1);
    const d = ds[0] as { kind: string; mark: WhiteboardMark & { p: number[] } };
    expect(d.kind).toBe('board-mark');
    expect(d.mark.by).toBe(ADDER);
    expect(d.mark.tool).toBe('pen');
    // 22 samples on a straight line keep far fewer points.
    expect(d.mark.p.length / 2).toBeLessThan(6);
    expect(state.ctx!.commitElements).not.toHaveBeenCalled();
    // The pen went out as live ink while drawing, and its lift at once.
    expect(sent.length).toBeGreaterThan(0);
    expect((sent.at(-1) as { down: boolean }).down).toBe(false);
  });

  it('draws with the highlighter and places a text label', () => {
    render(<WhiteboardDialog element={board()} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Highlighter' }));
    drawStroke();
    expect((deltas()[0] as { mark: WhiteboardMark }).mark.tool).toBe('highlighter');
    fireEvent.click(screen.getByRole('button', { name: 'Text' }));
    fireEvent.click(screen.getByRole('button', { name: 'Red' }));
    const svg = document.querySelector('[data-whiteboard-board]')!;
    fireEvent.pointerDown(svg, { clientX: 300, clientY: 200, pointerId: 2, button: 0 });
    const field = screen.getByLabelText('Label');
    fireEvent.change(field, { target: { value: '  Plan  ' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    const label = (deltas()[1] as { mark: WhiteboardMark }).mark;
    expect(label).toMatchObject({ tool: 'text', ink: 'red', text: 'Plan', x: 300, y: 200 });
  });

  it('undoes only your own last mark, as a board-erase of it', () => {
    const { rerender } = render(<WhiteboardDialog element={board()} onClose={() => {}} />);
    drawStroke();
    const mine = (deltas()[0] as { mark: WhiteboardMark }).mark;
    rerender(<WhiteboardDialog element={board([pen('x', OTHER), mine])} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(deltas()[1]).toEqual({ kind: 'board-erase', marks: [{ id: mine.id, by: ADDER }] });
    // Nothing of yours left: Undo is off, never someone else's mark.
    rerender(<WhiteboardDialog element={board([pen('x', OTHER)])} onClose={() => {}} />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Undo' }).disabled).toBe(true);
  });

  it("erases a Participant's own marks only; an Editor's eraser takes anyone's", () => {
    const marks = [pen('mine', ADDER), pen('theirs', OTHER)];
    const { unmount } = render(<WhiteboardDialog element={board(marks)} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Eraser' }));
    const svg = () => document.querySelector('[data-whiteboard-board]')!;
    fireEvent.pointerDown(svg(), { clientX: 120, clientY: 100, pointerId: 1, button: 0 });
    fireEvent.pointerUp(svg(), { clientX: 120, clientY: 100, pointerId: 1, button: 0 });
    expect(deltas()).toEqual([{ kind: 'board-erase', marks: [{ id: 'mine', by: ADDER }] }]);
    unmount();
    state.ctx = editor('edit');
    render(<WhiteboardDialog element={board(marks)} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Eraser' }));
    fireEvent.pointerDown(svg(), { clientX: 120, clientY: 100, pointerId: 1, button: 0 });
    expect(deltas()).toEqual([
      {
        kind: 'board-erase',
        marks: [
          { id: 'mine', by: ADDER },
          { id: 'theirs', by: OTHER },
        ],
      },
    ]);
  });

  it('gives Clear to an Editor only, asked first', async () => {
    render(<WhiteboardDialog element={board([pen('x', OTHER)])} onClose={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
    state.ctx = editor('edit');
    const { unmount } = render(
      <WhiteboardDialog element={board([pen('x', OTHER)])} onClose={() => {}} />,
    );
    state.confirm = false;
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Clear' })));
    expect(deltas()).toEqual([]);
    state.confirm = true;
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Clear' })));
    expect(deltas()).toEqual([{ kind: 'board-clear' }]);
    expect(track).toHaveBeenCalledWith('Element', 'Changed', 'Whiteboard');
    unmount();
  });

  it('lets a Viewer watch and download, never draw', () => {
    state.ctx = editor('view');
    render(<WhiteboardDialog element={board([pen('x', OTHER)])} onClose={() => {}} />);
    expect(screen.getByText(VIEWER_LINE)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pen' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Download PNG' })).toBeTruthy();
    drawStroke();
    expect(deltas()).toEqual([]);
    expect(sent).toEqual([]);
  });

  it('says a full board is full and draws nothing more, the eraser still working', () => {
    const many = Array.from({ length: 400 }, (_, i) => pen(`m${i}`, ADDER));
    render(<WhiteboardDialog element={board(many)} onClose={() => {}} />);
    expect(screen.getByText(FULL_LINE)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Pen' }).disabled).toBe(true);
    drawStroke();
    expect(deltas()).toEqual([]);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Eraser' }).disabled).toBe(false);
  });

  it("shows another person's pen with its stroke in progress", async () => {
    render(<WhiteboardDialog element={board()} onClose={() => {}} />);
    await act(async () => {
      receiveBoardInk('peer', {
        kind: 'board-ink',
        tabId: 't1',
        boardId: 'wb',
        x: 50,
        y: 60,
        down: true,
        tool: 'pen',
        ink: 'blue',
        size: 1,
        pts: [40, 50, 50, 60],
      });
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    });
    const layer = document.querySelector('[data-peer-ink]')!;
    expect(layer.querySelector('path')).toBeTruthy();
    expect(layer.textContent).toContain('Someone');
    expect(screen.getByText(drawingLine(1))).toBeTruthy();
  });

  it('counts the drawing on close, once, and only after drawing', () => {
    const { unmount } = render(<WhiteboardDialog element={board()} onClose={() => {}} />);
    unmount();
    expect(track).not.toHaveBeenCalledWith('Canvas', 'Used', 'Whiteboard');
    const second = render(<WhiteboardDialog element={board()} onClose={() => {}} />);
    drawStroke();
    second.unmount();
    expect(track).toHaveBeenCalledWith('Canvas', 'Used', 'Whiteboard');
  });
});
