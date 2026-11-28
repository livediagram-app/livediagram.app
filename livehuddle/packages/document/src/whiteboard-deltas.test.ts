import { describe, expect, it } from 'vitest';
import {
  applyElementDelta,
  elementChangeIsDeltaOnly,
  mergeIncomingElement,
  type ElementDelta,
} from './element-deltas';
import {
  mergeLedgerAnswersIntoTab,
  mergeLedgerIntoTab,
  recordInLedger,
  type ElementLedger,
} from './collab-ledger';
import { freshCopyFields } from './duplicate';
import { BOARD_EVENTS_MAX } from './whiteboard-ledger';
import { BOARD_MARKS_MAX, type WhiteboardMark } from './whiteboard-marks';
import { createShape } from './shape-factory';
import { isValidElement } from './validate';
import type { ShapeElement, Tab } from './index';

const board = (): ShapeElement => ({ ...createShape('whiteboard', 0, 0), id: 'wb' });
const mark = (id: string, by = 'k1'): WhiteboardMark => ({
  id,
  by,
  tool: 'pen',
  ink: 'blue',
  size: 1,
  p: [10, 10, 4, 2],
});
const put = (el: ShapeElement, m: WhiteboardMark) =>
  applyElementDelta(el, { kind: 'board-mark', mark: m }) as ShapeElement;

describe('board deltas', () => {
  it('a new board is blank, valid and wordless', () => {
    const b = board();
    expect(b.whiteboardMarks).toBeUndefined();
    expect(b.label).toBe('');
    expect(b.aspectLocked).toBe(true);
    expect([b.width, b.height]).toEqual([200, 132]);
    expect(isValidElement(put(b, mark('a')))).toBe(true);
  });

  it('adds a mark once and only on a board', () => {
    const b = put(board(), mark('a'));
    expect(b.whiteboardMarks).toEqual([mark('a')]);
    expect(put(b, mark('a'))).toBe(b);
    const desk = createShape('desk', 0, 0);
    expect(applyElementDelta(desk, { kind: 'board-mark', mark: mark('a') })).toBe(desk);
    expect(applyElementDelta(b, { kind: 'board-mark', mark: { id: 'x' } as never })).toBe(b);
  });

  it('refuses a mark on a full board', () => {
    let b = board();
    for (let i = 0; i < BOARD_MARKS_MAX; i++) b = put(b, mark(`m${i}`));
    expect(put(b, mark('one-more'))).toBe(b);
  });

  it('erases only marks whose signer the erase names, and clears all', () => {
    let b = put(put(board(), mark('mine', 'me')), mark('theirs', 'them'));
    const erase = (id: string, by: string): ElementDelta => ({
      kind: 'board-erase',
      marks: [{ id, by }],
    });
    expect(applyElementDelta(b, erase('theirs', 'me'))).toBe(b);
    b = applyElementDelta(b, erase('mine', 'me')) as ShapeElement;
    expect(b.whiteboardMarks?.map((m) => m.id)).toEqual(['theirs']);
    b = applyElementDelta(b, erase('theirs', 'them')) as ShapeElement;
    expect(b.whiteboardMarks).toBeUndefined();
    const full = put(board(), mark('a'));
    expect((applyElementDelta(full, { kind: 'board-clear' }) as ShapeElement).whiteboardMarks).toBe(
      undefined,
    );
    expect(applyElementDelta(board(), { kind: 'board-clear' })).toEqual(board());
  });

  it("keeps the receiver's own marks over a peer's whole update, and a copy starts blank", () => {
    const local = put(board(), mark('new'));
    const incoming = { ...board(), x: 300 };
    const merged = mergeIncomingElement(local, incoming) as ShapeElement;
    expect(merged.x).toBe(300);
    expect(merged.whiteboardMarks).toEqual([mark('new')]);
    expect(elementChangeIsDeltaOnly(board(), local)).toBe(true);
    expect(freshCopyFields(local)).toHaveProperty('whiteboardMarks', undefined);
  });
});

describe('the ledger', () => {
  const op = (delta: ElementDelta) => ({ kind: 'el-delta', tabId: 't', elementId: 'wb', delta });
  const tab = (el: ShapeElement): Tab => ({ id: 't', name: 'T', elements: [el] });

  it('replays marks, erases and a clear in the room order onto a stale save', () => {
    let entry: ElementLedger | undefined;
    let seq = 0;
    const rec = (d: ElementDelta) => (entry = recordInLedger(entry, op(d), ++seq) ?? entry);
    rec({ kind: 'board-mark', mark: mark('a') });
    rec({ kind: 'board-clear' });
    rec({ kind: 'board-mark', mark: mark('b') });
    rec({ kind: 'board-mark', mark: mark('c', 'p') });
    rec({ kind: 'board-erase', marks: [{ id: 'c', by: 'p' }] });
    const saved = mergeLedgerIntoTab(tab(put(board(), mark('a'))), { elements: { wb: entry! } }, 0);
    expect((saved.elements[0] as ShapeElement).whiteboardMarks?.map((m) => m.id)).toEqual(['b']);
    // What the saver had seen (seq 3 and before) is not re-applied.
    const late = mergeLedgerIntoTab(tab(board()), { elements: { wb: entry! } }, 3);
    expect((late.elements[0] as ShapeElement).whiteboardMarks).toBeUndefined();
    // A Participant's strokes reach the stored board through the answers merge.
    const answers = mergeLedgerAnswersIntoTab(tab(board()), { elements: { wb: entry! } });
    expect((answers.elements[0] as ShapeElement).whiteboardMarks?.map((m) => m.id)).toEqual(['b']);
  });

  it('drops malformed board deltas and bounds its events', () => {
    expect(recordInLedger(undefined, op({ kind: 'board-mark', mark: {} as never }), 1)).toBeNull();
    expect(recordInLedger(undefined, op({ kind: 'board-erase', marks: [] }), 1)).toBeNull();
    let entry: ElementLedger | undefined;
    for (let i = 0; i < BOARD_EVENTS_MAX + 20; i++)
      entry = recordInLedger(entry, op({ kind: 'board-mark', mark: mark(`m${i}`) }), i + 1)!;
    expect(Object.keys(entry!.board!.marks)).toHaveLength(BOARD_EVENTS_MAX);
    expect(entry!.board!.marks.m0).toBeUndefined();
  });
});
