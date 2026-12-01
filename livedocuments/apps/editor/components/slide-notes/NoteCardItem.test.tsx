// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NoteCardItem } from './NoteCardItem';

// An open note card: Escape closes it, Cmd/Ctrl+Enter adds the next.

afterEach(cleanup);

function openCard() {
  const props = {
    card: { id: 'c1', text: 'はなす' },
    index: 0,
    count: 1,
    open: true,
    touch: false,
    dragging: false,
    onOpen: vi.fn(),
    onClose: vi.fn(),
    onText: vi.fn(),
    onAddAfter: vi.fn(),
    onMove: vi.fn(),
    onRemove: vi.fn(),
    onFocusSibling: vi.fn(),
    onGripDown: vi.fn(),
    onGripMove: vi.fn(),
    onGripUp: vi.fn(),
  };
  render(<NoteCardItem {...props} />);
  return { ...props, box: screen.getByRole('textbox', { name: 'Card 1' }) };
}

describe('NoteCardItem', () => {
  it('closes on Escape and adds the next card on Cmd+Enter', () => {
    const p = openCard();
    fireEvent.keyDown(p.box, { key: 'Enter', metaKey: true });
    expect(p.onAddAfter).toHaveBeenCalledOnce();
    fireEvent.keyDown(p.box, { key: 'Escape' });
    expect(p.onClose).toHaveBeenCalledOnce();
  });

  // docs/specs/004-interface-design/design-principles.md "A key that confirms a word is the input method's".
  it('leaves Enter and Escape to an input method that is composing a word', () => {
    const p = openCard();
    const outside = vi.fn();
    document.addEventListener('keydown', outside);
    fireEvent.keyDown(p.box, { key: 'Enter', metaKey: true, isComposing: true });
    fireEvent.keyDown(p.box, { key: 'Escape', isComposing: true });
    fireEvent.keyDown(p.box, { key: 'Escape', keyCode: 229 });
    document.removeEventListener('keydown', outside);
    expect(p.onAddAfter).not.toHaveBeenCalled();
    expect(p.onClose).not.toHaveBeenCalled();
    // Nor does it reach the popover the card sits in.
    expect(outside).not.toHaveBeenCalled();
  });
});
