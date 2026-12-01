// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EntityFieldEditor } from './EntityFieldEditor';

// docs/specs/009-elements/entity.md "Editing on the canvas": Enter saves and moves on, Escape leaves.

afterEach(cleanup);

function edit() {
  const onSave = vi.fn();
  const onCancel = vi.fn();
  render(<EntityFieldEditor field={{ name: 'id' }} top={0} onSave={onSave} onCancel={onCancel} />);
  return { onSave, onCancel, name: screen.getByLabelText<HTMLInputElement>('Field name') };
}

describe('EntityFieldEditor', () => {
  it('saves and moves on with Enter', () => {
    const { onSave, name } = edit();
    fireEvent.change(name, { target: { value: 'email' } });
    fireEvent.keyDown(name, { key: 'Enter' });
    expect(onSave).toHaveBeenCalledWith({ name: 'email' }, 'next');
  });

  // docs/specs/004-interface-design/design-principles.md "A key that confirms a word is the input method's".
  it('leaves Enter and Escape to an input method that is composing a word', () => {
    const { onSave, onCancel, name } = edit();
    fireEvent.change(name, { target: { value: 'めーる' } });
    fireEvent.keyDown(name, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(name, { key: 'Enter', keyCode: 229 });
    fireEvent.keyDown(name, { key: 'Escape', isComposing: true });
    fireEvent.keyDown(screen.getByLabelText('Field type'), { key: 'Escape', keyCode: 229 });
    expect(onSave).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    expect(name.value).toBe('めーる');
  });
});
