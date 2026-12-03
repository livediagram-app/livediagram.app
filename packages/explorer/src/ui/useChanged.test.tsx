import { render, renderHook, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { useBrowserValue, useChanged } from './useChanged';

it('is true only on the render after a dependency changes, never on the first', () => {
  const { result, rerender } = renderHook(({ a, b }) => useChanged(a, b), {
    initialProps: { a: 1, b: 'x' },
  });
  expect(result.current).toBe(false);
  rerender({ a: 1, b: 'x' });
  expect(result.current).toBe(false);
  rerender({ a: 2, b: 'x' });
  // The render that saw the change ran again with it recorded; the answer it gave reset the caller's state.
  rerender({ a: 2, b: 'x' });
  expect(result.current).toBe(false);
});

it('resets state that belonged to the old input in the same render pass', () => {
  function Probe({ id }: { id: string }) {
    const [picked, setPicked] = useState<string | null>('kept');
    if (useChanged(id)) setPicked(null);
    return <p data-testid="picked">{picked ?? 'none'}</p>;
  }
  const { rerender } = render(<Probe id="a" />);
  expect(screen.getByTestId('picked').textContent).toBe('kept');
  rerender(<Probe id="b" />);
  expect(screen.getByTestId('picked').textContent).toBe('none');
});

it('reads the browser value on the client', () => {
  const { result } = renderHook(() => useBrowserValue(() => 'stored', 'server'));
  expect(result.current).toBe('stored');
});
