// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createShape, type ArrowElement, type Element } from '@livediagram/document';
import { useSplitCombine } from './useSplitCombine';

const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));

// docs/specs/008-canvas/split-and-combine.md "One step, live, and who may": each verb is ONE commit of the active
// tab, its new boxes and arrows together, then the selection moves to what it made.
const box = (id: string, label: string, x = 0, y = 0) =>
  ({ ...createShape('square', x, y), id, label, width: 120, height: 60 }) as Element;
const into = {
  id: 'in',
  type: 'arrow',
  from: { kind: 'pinned', elementId: 'www', anchor: 's' },
  to: { kind: 'pinned', elementId: 'list', anchor: 'n' },
} as ArrowElement;

function setup(
  start: Element[],
  opts: { blocked?: boolean; multi?: string[]; held?: string[]; peer?: string } = {},
) {
  let tab = start;
  const commit = vi.fn((map: (els: Element[]) => Element[]) => {
    // The editor may run the update twice (React's strict mode); both runs must agree.
    const once = map(tab);
    const twice = map(tab);
    expect(twice.map((e) => e.id)).toEqual(once.map((e) => e.id));
    tab = once;
  });
  const setSelectedId = vi.fn();
  const setMultiSelectedIds = vi.fn();
  let n = 0;
  const { result } = renderHook(() =>
    useSplitCombine({
      elements: () => tab,
      readSelection: () => ({ selectedId: null, multiSelectedIds: new Set(opts.multi ?? []) }),
      commit,
      structureBlocked: opts.blocked ?? false,
      layerLockedIds: new Set(opts.held ?? []),
      lockedByOther: (id) => id === opts.peer,
      setSelectedId,
      setMultiSelectedIds,
      newId: () => `n${++n}`,
    }),
  );
  return { result, commit, setSelectedId, setMultiSelectedIds, tab: () => tab };
}

beforeEach(() => track.mockClear());

describe('useSplitCombine', () => {
  it('splits in one commit, arrows included, and selects the new shapes', () => {
    const s = setup([box('www', 'www'), box('list', 'site, help, accounts'), into]);
    s.result.current.splitShapeOf('list');
    expect(s.commit).toHaveBeenCalledTimes(1);
    expect(s.tab().filter((e) => e.type === 'arrow')).toHaveLength(3);
    expect(s.setSelectedId).toHaveBeenCalledWith(null);
    expect(s.setMultiSelectedIds).toHaveBeenCalledWith(new Set(['list', 'n1', 'n2']));
    expect(track).toHaveBeenCalledWith('Element', 'Changed', 'SplitShapes');
  });

  it('combines the selection in one commit and selects the result', () => {
    const s = setup([box('a', 'x'), box('b', 'y', 200)], { multi: ['a', 'b'] });
    s.result.current.combineSelected();
    expect(s.commit).toHaveBeenCalledTimes(1);
    expect(s.tab().map((e) => e.id)).toEqual(['a']);
    expect(s.setSelectedId).toHaveBeenCalledWith('a');
    expect(track).toHaveBeenCalledWith('Element', 'Changed', 'CombineShapes');
  });

  it('does nothing when the session may not reshape the board', () => {
    const s = setup([box('list', 'a, b'), box('b', 'y')], { blocked: true, multi: ['list', 'b'] });
    s.result.current.splitShapeOf('list');
    s.result.current.combineSelected();
    expect(s.commit).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });

  it('leaves a box on a locked layer or held by a collaborator alone', () => {
    const s = setup([box('list', 'a, b'), box('b', 'y')], { held: ['list'], multi: ['list', 'b'] });
    expect(s.result.current.held.has('list')).toBe(true);
    s.result.current.splitShapeOf('list');
    s.result.current.combineSelected();
    expect(s.commit).not.toHaveBeenCalled();
    const p = setup([box('list', 'a, b')], { peer: 'list' });
    p.result.current.splitShapeOf('list');
    expect(p.commit).not.toHaveBeenCalled();
  });
});
