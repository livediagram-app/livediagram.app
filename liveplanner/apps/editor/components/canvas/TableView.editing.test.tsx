// @vitest-environment jsdom
import { act, fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TableElement } from '@liveplanner/project';
import { TableView } from './TableView';

const table = (): TableElement =>
  ({
    id: 't',
    type: 'table',
    x: 0,
    y: 0,
    width: 200,
    height: 80,
    cells: [
      ['a', 'b'],
      ['c', 'd'],
    ],
  }) as TableElement;

// docs/specs/004-interface-design/design-principles.md "A key that confirms a word is the input method's": Enter and
// Escape pressed while an input method composes pick or drop the word, and the cell stays open.
describe('TableView cell editor while an input method composes', () => {
  const open = () => {
    const onCommitTable = vi.fn();
    const { container } = render(
      <TableView
        element={table()}
        isSelected
        readOnly={false}
        tabSummaries={[]}
        onCommitTable={onCommitTable}
      />,
    );
    act(() => {
      fireEvent.doubleClick(container.querySelector('[role="cell"]')!);
    });
    return { container, onCommitTable };
  };

  it.each([
    ['Enter', { isComposing: true }],
    ['Escape', { isComposing: true }],
    // Safari ends the composition first, then sends the confirming Enter as keyCode 229.
    ['Enter', { keyCode: 229 }],
  ])('leaves %s to the input method (%o)', (key, init) => {
    const { container, onCommitTable } = open();
    const editor = container.querySelector('[contenteditable]')!;
    const pressed = fireEvent.keyDown(editor, { key, ...init });
    expect(pressed).toBe(true);
    expect(container.querySelector('[contenteditable]')).toBe(editor);
    expect(onCommitTable).not.toHaveBeenCalled();
  });

  it('still takes a plain Enter', () => {
    const { container } = open();
    const editor = container.querySelector('[contenteditable]')!;
    expect(fireEvent.keyDown(editor, { key: 'Enter' })).toBe(false);
  });
});
