import { act, fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';

/**
 * The words of the hint (a Tooltip or a HoverCard, @liveworkspace/ui) on `el`: rests the pointer on it as a mouse
 * does, reads the hint that opens, and moves away. A tooltip waits its open delay first: run on under fake timers,
 * waited for under real ones.
 */
export async function hintOf(el: Element): Promise<string | null> {
  fireEvent.pointerEnter(el, { pointerType: 'mouse' });
  if (vi.isFakeTimers()) {
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
  }
  const tips = vi.isFakeTimers()
    ? screen.queryAllByRole('tooltip')
    : await screen.findAllByRole('tooltip', {}, { timeout: 2_000 });
  const text = tips.at(-1)?.textContent ?? null;
  fireEvent.pointerLeave(el, { pointerType: 'mouse' });
  return text;
}
