import { describe, expect, it } from 'vitest';
import { createShape, createSticky, type Element } from '@livediagram/document';
import { resolveEditorCapabilities } from '@/lib/editor-capabilities';
import { canCombineShapes, canSplitShape } from './split-combine-gate';

// docs/specs/008-canvas/split-and-combine.md "One step, live, and who may": an Editor splits and combines; a
// Participant and a Viewer never do.
const can = (level: 'edit' | 'participate' | 'view') =>
  resolveEditorCapabilities({ level, adderKey: 'key' });
const none = { has: () => false };
const list = { ...createShape('square', 0, 0), id: 'a', label: 'a, b, c' } as Element;
const sticky = { ...createSticky(0, 200), id: 'b', label: 'd' } as Element;

describe('canSplitShape', () => {
  it('offers an Editor the items', () => {
    expect(canSplitShape(can('edit'), list, none)).toEqual(['a', 'b', 'c']);
  });

  it.each(['participate', 'view'] as const)('never offers it at the %s level', (level) => {
    expect(canSplitShape(can(level), list, none)).toBeNull();
  });
});

describe('canCombineShapes', () => {
  it('counts what an Editor would merge', () => {
    expect(canCombineShapes(can('edit'), [list, sticky], none)).toBe(2);
    expect(canCombineShapes(can('edit'), [list], none)).toBe(0);
  });

  it.each(['participate', 'view'] as const)('never offers it at the %s level', (level) => {
    expect(canCombineShapes(can(level), [list, sticky], none)).toBe(0);
  });
});
