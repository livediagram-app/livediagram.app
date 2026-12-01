import { describe, expect, it } from 'vitest';
import type { Tab } from '@livedocuments/document';
import {
  HISTORY_LIMIT,
  type History,
  historyApplyRemote,
  historyApplyRemoteOp,
  historyCommit,
  historyMarkCheckpoint,
  historyRedo,
  historyReset,
  historyTick,
  historyCancel,
  historyUndo,
} from './useDocumentHistory';

const tab = (id: string, label = id): Tab => ({
  id,
  name: id,
  elements: [{ id: `el-${label}`, type: 'text', x: 0, y: 0, width: 50, height: 20, label }],
});

const start = (present: Tab[] = [tab('A', 'a')]): History => ({
  past: [],
  present,
  future: [],
});

describe('historyCommit', () => {
  it('pushes present to past, replaces present, clears future', () => {
    const h = { past: [], present: [tab('A', 'a')], future: [[tab('Z')]] };
    const next = historyCommit(h, (ts) => [...ts, tab('B', 'b')]);
    expect(next.past).toEqual([[tab('A', 'a')]]);
    expect(next.present).toEqual([tab('A', 'a'), tab('B', 'b')]);
    expect(next.future).toEqual([]);
  });

  it('leaves history alone when the commit changes nothing', () => {
    const h: History = { past: [[tab('P')]], present: [tab('A', 'a')], future: [[tab('F')]] };
    // A setter that rebuilds the tab, its elements array and the element with the same values (a size box
    // committed on Enter and again on blur) is not a step, and keeps the redo stack.
    const next = historyCommit(h, (ts) =>
      ts.map((t) => ({ ...t, elements: t.elements.map((el) => ({ ...el })) })),
    );
    expect(next).toBe(h);
  });

  it('records a commit that changes one field of one element', () => {
    const h = start([tab('A', 'a')]);
    const next = historyCommit(h, (ts) =>
      ts.map((t) => ({ ...t, elements: t.elements.map((el) => ({ ...el, width: 60 })) })),
    );
    expect(next.past).toEqual([[tab('A', 'a')]]);
    expect(next.present[0]!.elements[0]).toMatchObject({ width: 60 });
  });

  it('records a commit that adds a field, removes an element or renames a tab', () => {
    const h = start([tab('A', 'a')]);
    expect(
      historyCommit(h, (ts) =>
        ts.map((t) => ({ ...t, elements: t.elements.map((el) => ({ ...el, locked: true })) })),
      ).past,
    ).toHaveLength(1);
    expect(historyCommit(h, (ts) => ts.map((t) => ({ ...t, elements: [] }))).past).toHaveLength(1);
    expect(historyCommit(h, (ts) => ts.map((t) => ({ ...t, name: 'B' }))).past).toHaveLength(1);
  });

  it('keeps at least 500 steps of history', () => {
    expect(HISTORY_LIMIT).toBeGreaterThanOrEqual(500);
  });

  it('caps the past stack at HISTORY_LIMIT', () => {
    // Build a past that's already at the cap, then commit one more.
    const filled: History = {
      past: Array.from({ length: HISTORY_LIMIT }, (_, i) => [tab(`P${i}`)]),
      present: [tab('present')],
      future: [],
    };
    const next = historyCommit(filled, () => [tab('next')]);
    expect(next.past).toHaveLength(HISTORY_LIMIT);
    // Oldest entry should have been dropped (FIFO eviction).
    expect(next.past[0]).toEqual([tab('P1')]);
    // The previous present should be the newest past row.
    expect(next.past[HISTORY_LIMIT - 1]).toEqual([tab('present')]);
  });
});

describe('historyTick', () => {
  it('updates present without touching past or future', () => {
    const h: History = { past: [[tab('P')]], present: [tab('cur', 'c')], future: [[tab('F')]] };
    const next = historyTick(h, () => [tab('new', 'n')]);
    expect(next.past).toBe(h.past);
    expect(next.future).toBe(h.future);
    expect(next.present).toEqual([tab('new', 'n')]);
  });

  it('hands back the same history when the tick changes nothing (no re-render)', () => {
    const h: History = { past: [], present: [tab('cur', 'c')], future: [] };
    expect(historyTick(h, (ts) => ts)).toBe(h);
  });
});

describe('historyMarkCheckpoint', () => {
  it('pushes a copy of present to past without replacing it', () => {
    const h = start([tab('A', 'a')]);
    const next = historyMarkCheckpoint(h);
    expect(next.past).toEqual([[tab('A', 'a')]]);
    expect(next.present).toEqual([tab('A', 'a')]);
    expect(next.future).toEqual([]);
  });
});

describe('historyUndo', () => {
  it('returns the same history when past is empty', () => {
    const h = start();
    expect(historyUndo(h)).toBe(h);
  });

  it('pops past → present, moves the old present into future', () => {
    const h: History = {
      past: [[tab('A', 'a')], [tab('B', 'b')]],
      present: [tab('C', 'c')],
      future: [],
    };
    const next = historyUndo(h);
    expect(next.past).toEqual([[tab('A', 'a')]]);
    expect(next.present).toEqual([tab('B', 'b')]);
    expect(next.future).toEqual([[tab('C', 'c')]]);
  });

  it('caps the future stack at HISTORY_LIMIT on consecutive undos', () => {
    // Future already capped at HISTORY_LIMIT.
    const h: History = {
      past: [[tab('P0')]],
      present: [tab('cur')],
      future: Array.from({ length: HISTORY_LIMIT }, (_, i) => [tab(`F${i}`)]),
    };
    const next = historyUndo(h);
    expect(next.future).toHaveLength(HISTORY_LIMIT);
    // The new "current" (was present) lands at the front of future.
    expect(next.future[0]).toEqual([tab('cur')]);
  });
});

describe('historyRedo', () => {
  it('returns the same history when future is empty', () => {
    const h = start();
    expect(historyRedo(h)).toBe(h);
  });

  it('shifts future → present, pushes the old present onto past', () => {
    const h: History = {
      past: [[tab('A', 'a')]],
      present: [tab('B', 'b')],
      future: [[tab('C', 'c')], [tab('D', 'd')]],
    };
    const next = historyRedo(h);
    expect(next.past).toEqual([[tab('A', 'a')], [tab('B', 'b')]]);
    expect(next.present).toEqual([tab('C', 'c')]);
    expect(next.future).toEqual([[tab('D', 'd')]]);
  });
});

describe('historyReset', () => {
  it('replaces present with the given tabs and clears past + future', () => {
    const h: History = {
      past: [[tab('p')]],
      present: [tab('cur')],
      future: [[tab('f')]],
    };
    const next = historyReset(h, [tab('new')]);
    expect(next.past).toEqual([]);
    expect(next.present).toEqual([tab('new')]);
    expect(next.future).toEqual([]);
  });

  it('accepts a callback that receives the current present', () => {
    const h = start([tab('cur', 'c')]);
    const next = historyReset(h, (prev) => [...prev, tab('extra', 'e')]);
    expect(next.present).toEqual([tab('cur', 'c'), tab('extra', 'e')]);
  });
});

describe('historyApplyRemote', () => {
  it('replaces present but PRESERVES past and future (unlike reset)', () => {
    const h: History = {
      past: [[tab('P0')]],
      present: [tab('cur', 'c')],
      future: [[tab('F0')]],
    };
    const next = historyApplyRemote(h, [tab('peer', 'p')]);
    expect(next.present).toEqual([tab('peer', 'p')]);
    // The whole point: a collaborator's op must not wipe undo / redo.
    expect(next.past).toEqual([[tab('P0')]]);
    expect(next.future).toEqual([[tab('F0')]]);
  });

  it('accepts a callback merger that receives the current present', () => {
    const h = start([tab('cur', 'c')]);
    const next = historyApplyRemote(h, (prev) => [...prev, tab('extra', 'e')]);
    expect(next.present).toEqual([tab('cur', 'c'), tab('extra', 'e')]);
    expect(next.past).toEqual([]);
  });

  it('still allows an undo back to the pre-remote local state', () => {
    // Local commit (A -> AB), then a remote op lands. Undo should return
    // to A (the retained past), not be lost.
    const committed = historyCommit(start([tab('A', 'a')]), (ts) => [...ts, tab('B', 'b')]);
    const afterRemote = historyApplyRemote(committed, (prev) => [...prev, tab('R', 'r')]);
    const undone = historyUndo(afterRemote);
    expect(undone.present).toEqual([tab('A', 'a')]);
  });
});

describe('historyCancel (Escape aborts an in-flight gesture)', () => {
  it('restores the checkpoint into the present and discards the step', () => {
    const t = (name: string) => [{ id: 't1', name, elements: [] }];
    const start = { past: [t('before')], present: t('dragged'), future: [t('redoable')] };
    const out = historyCancel(start);
    expect(out.present[0]!.name).toBe('before');
    expect(out.past).toEqual([]);
    // Unlike undo, nothing lands on the redo side — and the existing
    // redo stack survives (the checkpoint never cleared it... it did,
    // but cancel itself must not invent entries).
    expect(out.future).toEqual([t('redoable')]);
  });

  it('is a no-op with no checkpoint to restore', () => {
    const h = { past: [], present: [{ id: 't1', name: 'x', elements: [] }], future: [] };
    expect(historyCancel(h)).toBe(h);
  });
});

// docs/specs/012-collaboration/realtime-conflict-resolution.md "Undo": undo takes back only the person's own
// edits. A peer's op lands in every snapshot, so restoring one never rolls the peer's change back.
describe('historyApplyRemoteOp', () => {
  const at = (h: History, tabId: string, elId: string) =>
    h.present.find((t) => t.id === tabId)?.elements.find((e) => e.id === elId) as
      { x: number; label?: string } | undefined;
  const peerEdit = (tabs: Tab[]) =>
    tabs.map((t) =>
      t.id === 'a'
        ? { ...t, elements: t.elements.map((e) => (e.id === 'el-b' ? { ...e, label: 'peer' } : e)) }
        : t,
    );
  const peerAddTab = (tabs: Tab[]) =>
    tabs.some((t) => t.id === 'p') ? tabs : [...tabs, tab('p', 'peer-tab')];

  it("undoes my move while keeping the peer's edit and the tab they added", () => {
    const two: Tab = { ...tab('a'), elements: [...tab('a').elements, ...tab('x', 'b').elements] };
    let h: History = { past: [], present: [two], future: [] };
    // I move my element.
    h = historyCommit(h, (ts) =>
      ts.map((t) => ({
        ...t,
        elements: t.elements.map((e) => (e.id === 'el-a' ? { ...e, x: 40 } : e)),
      })),
    );
    // A peer edits another element and adds a tab.
    h = historyApplyRemoteOp(h, peerEdit);
    h = historyApplyRemoteOp(h, peerAddTab);
    h = historyUndo(h);
    expect(at(h, 'a', 'el-a')!.x).toBe(0);
    expect(at(h, 'a', 'el-b')!.label).toBe('peer');
    expect(h.present.map((t) => t.id)).toEqual(['a', 'p']);
    // Redo keeps them too.
    h = historyRedo(h);
    expect(at(h, 'a', 'el-a')!.x).toBe(40);
    expect(h.present.map((t) => t.id)).toEqual(['a', 'p']);
  });

  // docs/specs/012-collaboration/realtime-conflict-resolution.md "Undo is local": undoing my add takes my box back
  // and never the peer's arrow to it, whose end is freed where it was drawn rather than naming a box that is gone.
  it("frees the end of a peer's arrow on a box my undo takes back, and redo leaves it free", () => {
    let h: History = { past: [], present: [{ id: 'a', name: 'a', elements: [] }], future: [] };
    const box = {
      id: 'box',
      type: 'shape',
      shape: 'square',
      x: 100,
      y: 0,
      width: 100,
      height: 100,
    };
    h = historyCommit(h, (ts) => ts.map((t) => ({ ...t, elements: [box as Tab['elements'][0]] })));
    const peerArrow = {
      id: 'peer',
      type: 'arrow',
      from: { kind: 'free', x: 0, y: 300 },
      to: { kind: 'pinned', elementId: 'box', anchor: 'e' },
    } as Tab['elements'][0];
    h = historyApplyRemoteOp(h, (ts) =>
      ts.map((t) => ({ ...t, elements: [...t.elements, peerArrow] })),
    );
    h = historyUndo(h);
    expect(h.present[0]!.elements).toEqual([{ ...peerArrow, to: { kind: 'free', x: 200, y: 50 } }]);
    h = historyRedo(h);
    expect(h.present[0]!.elements.map((e) => e.id)).toEqual(['box', 'peer']);
    // An undo whose tabs hold no such end hands the restored tabs back as they are.
    const plain = historyUndo(historyCommit(start(), (ts) => [...ts, tab('B', 'b')]));
    expect(plain.present).toEqual([tab('A', 'a')]);
  });

  it('keeps the history itself when the op changes nothing and no snapshot is held', () => {
    const h: History = { past: [], present: [tab('a')], future: [] };
    expect(historyApplyRemoteOp(h, (ts) => ts)).toBe(h);
  });
});

// A peer op costs one pass over the present, however deep the history (applied to every snapshot on arrival it
// cost 12 ms per op for 500 steps on a 2,000-element tab). Counted, not timed: the snapshots take it when restored,
// each only the ops it lacks. The CPU-time guards on realistic sizes are in the history's perf test.
describe('historyApplyRemoteOp cost', () => {
  it('runs the op on the present alone, and on a snapshot only when it is restored', () => {
    const board = (n: number): Tab[] => [{ id: 'a', name: `${n}`, elements: [] }];
    const h: History = {
      past: Array.from({ length: 300 }, (_, i) => board(i)),
      present: board(300),
      future: Array.from({ length: 100 }, (_, i) => board(301 + i)),
    };
    const seen: Tab[][] = [];
    const next = historyApplyRemoteOp(h, (ts) => {
      seen.push(ts);
      return ts.map((t) => ({ ...t, name: `${t.name}!` }));
    });
    expect(seen).toHaveLength(1);
    expect(next.past).toBe(h.past);
    expect(next.future).toBe(h.future);
    expect(next.present[0]!.name).toBe('300!');
    const undone = historyUndo(next);
    expect(seen).toHaveLength(2);
    expect(undone.present[0]!.name).toBe('299!');
  });
});
