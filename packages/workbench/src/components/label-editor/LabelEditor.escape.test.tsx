// @vitest-environment jsdom

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape } from '@liveworkspace/element-model/testing/elements';
import { createLabelEditor } from './LabelEditor';

// A binding with no toolbar or telemetry of its own.
const RichTextEditor = createLabelEditor({ Toolbar: () => null, trackFormat: () => {} });

// docs/specs/008-canvas/canvas-and-palette.md "Labels": Escape keeps what you typed. It commits and leaves, as a
// click away does, and never cancels: it is how people finish typing on a canvas.

afterEach(cleanup);

describe('LabelEditor Escape', () => {
  it('commits the typed label instead of cancelling it', () => {
    const onCommit = vi.fn();
    const onCancel = vi.fn();
    const { container } = render(
      <RichTextEditor
        element={createShape('square', 0, 0)}
        initialLabel=""
        placeholder="Label"
        textSize="md"
        alignX="center"
        alignY="middle"
        padding="normal"
        multiline
        cursorAtEnd
        onCommit={onCommit}
        onCancel={onCancel}
      />,
    );
    const editor = container.querySelector<HTMLElement>('[contenteditable]')!;
    act(() => {
      editor.textContent = 'Start';
      editor.dispatchEvent(new Event('input', { bubbles: true }));
    });
    fireEvent.keyDown(editor, { key: 'Escape' });
    expect(onCommit).toHaveBeenCalledWith('Start', expect.any(Array));
    expect(onCancel).not.toHaveBeenCalled();
  });
});

// docs/specs/004-interface-design/design-principles.md "A key that confirms a word is the input method's".
describe('LabelEditor and an input method', () => {
  it('leaves Enter and Escape to an input method that is composing a word', () => {
    const onCommit = vi.fn();
    const onCancel = vi.fn();
    const { container } = render(
      <RichTextEditor
        element={createShape('square', 0, 0)}
        initialLabel=""
        placeholder="Label"
        textSize="md"
        alignX="center"
        alignY="middle"
        padding="normal"
        multiline
        cursorAtEnd
        onCommit={onCommit}
        onCancel={onCancel}
      />,
    );
    const editor = container.querySelector<HTMLElement>('[contenteditable]')!;
    act(() => {
      editor.textContent = 'かいし';
      editor.dispatchEvent(new Event('input', { bubbles: true }));
    });
    fireEvent.keyDown(editor, { key: 'Escape', isComposing: true });
    fireEvent.keyDown(editor, { key: 'Escape', keyCode: 229 });
    fireEvent.keyDown(editor, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(editor, { key: 'Enter', keyCode: 229 });
    expect(onCommit).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    // No line break typed into the label either.
    expect(editor.textContent).toBe('かいし');
  });
});
