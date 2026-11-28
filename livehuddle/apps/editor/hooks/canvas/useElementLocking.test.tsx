// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import { useElementLocking } from './useElementLocking';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/008-canvas/element-locking.md "Locking", "Finding and unlocking it" and "Share roles".
const el = (id: string, extra: object = {}) =>
  ({ ...createShape('grass', 0, 0), id, ...extra }) as Element;

function setup(start: Element[], selection: string[], canLock = true) {
  let elements = start;
  const commit = vi.fn((map: (els: Element[]) => Element[]) => {
    elements = map(elements);
  });
  const deselect = vi.fn();
  const { result } = renderHook(() =>
    useElementLocking({
      canLock,
      currentSelectionIds: () => new Set(selection),
      elements: () => elements,
      commit,
      deselect,
    }),
  );
  return { actions: result.current, commit, deselect, all: () => elements };
}

const lockedIds = (els: Element[]) =>
  els.filter((e) => (e as { locked?: boolean }).locked === true).map((e) => e.id);

describe('useElementLocking', () => {
  it('locks the selection in one commit and deselects it', () => {
    const s = setup([el('a'), el('b'), el('c')], ['a', 'b']);
    s.actions.lockSelected();
    expect(s.commit).toHaveBeenCalledTimes(1);
    expect(lockedIds(s.all())).toEqual(['a', 'b']);
    expect(s.deselect).toHaveBeenCalledTimes(1);
  });

  it('does nothing with nothing selected', () => {
    const s = setup([el('a')], []);
    s.actions.lockSelected();
    expect(s.commit).not.toHaveBeenCalled();
    expect(s.deselect).not.toHaveBeenCalled();
  });

  it('unlocks one element by removing the field', () => {
    const s = setup([el('a', { locked: true }), el('b', { locked: true })], []);
    s.actions.unlockElement('a');
    expect(lockedIds(s.all())).toEqual(['b']);
    expect('locked' in s.all()[0]!).toBe(false);
  });

  it('unlocks every locked element in one commit, and skips the commit when none is', () => {
    const s = setup([el('a', { locked: true }), el('b'), el('c', { locked: true })], []);
    s.actions.unlockAll();
    expect(s.commit).toHaveBeenCalledTimes(1);
    expect(lockedIds(s.all())).toEqual([]);
    s.actions.unlockAll();
    s.actions.unlockElement('b');
    expect(s.commit).toHaveBeenCalledTimes(1);
  });

  it('does nothing for a session that may not lock (a Participant, a Viewer)', () => {
    const s = setup([el('a'), el('b', { locked: true })], ['a'], false);
    s.actions.lockSelected();
    s.actions.unlockElement('b');
    s.actions.unlockAll();
    expect(s.commit).not.toHaveBeenCalled();
  });
});
