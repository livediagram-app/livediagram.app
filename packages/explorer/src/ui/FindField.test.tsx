// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FindField } from './FindField';

// A find field: Escape clears the words, and goes no further while there are any.

afterEach(cleanup);

function find(value: string) {
  const onChange = vi.fn();
  const outside = vi.fn();
  render(
    <div onKeyDown={outside}>
      <FindField label="Find a person" value={value} onChange={onChange} />
    </div>,
  );
  return { onChange, outside, field: screen.getByRole('searchbox') };
}

describe('FindField', () => {
  it('clears on Escape without closing what holds it', () => {
    const { onChange, outside, field } = find('Priya');
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(onChange).toHaveBeenCalledWith('');
    expect(outside).not.toHaveBeenCalled();
  });

  // docs/specs/004-interface-design/design-principles.md "A key that confirms a word is the input method's".
  it('leaves Escape to an input method that is composing a word', () => {
    const { onChange, field } = find('ぷりや');
    fireEvent.keyDown(field, { key: 'Escape', isComposing: true });
    fireEvent.keyDown(field, { key: 'Escape', keyCode: 229 });
    expect(onChange).not.toHaveBeenCalled();
  });
});
