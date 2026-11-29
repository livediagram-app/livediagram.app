import { describe, expect, it } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import { STEP_SELECTION_LIMIT, stepSelection } from './step-selection';

const chair = (id: string, x = 0): Element => ({ ...createShape('chair', x, 0), id });

describe('stepSelection', () => {
  it('selects the pieces an undone delete brings back', () => {
    const a = chair('a');
    const b = chair('b');
    expect(stepSelection([a], [a, b])).toEqual(['b']);
  });

  it('selects a piece the step moved, by content, not by object', () => {
    const a = chair('a');
    expect(stepSelection([a, chair('b')], [{ ...a }, chair('b', 40)])).toEqual(['b']);
  });

  it('selects nothing when the step only took pieces away', () => {
    expect(stepSelection([chair('a'), chair('b')], [chair('a')])).toEqual([]);
  });

  it('selects nothing when the step changed more than the limit', () => {
    const many = Array.from({ length: STEP_SELECTION_LIMIT + 1 }, (_, i) => chair(`c${i}`));
    expect(stepSelection([], many)).toEqual([]);
  });
});
