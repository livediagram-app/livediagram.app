// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ModelReviewPill } from './ModelReviewPill';

afterEach(cleanup);

// docs/specs/032-model/model-pages.md "The viewport": Review.
describe('the Reviewing pill', () => {
  it('stops on Stop, or on Esc without it reaching the editor', () => {
    const stop = vi.fn();
    const below = vi.fn();
    window.addEventListener('keydown', below);
    render(<ModelReviewPill onStop={stop} />);
    expect(screen.getByRole('status').textContent).toContain('Reviewing');
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(stop).toHaveBeenCalledTimes(2);
    expect(below).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'a' });
    expect(stop).toHaveBeenCalledTimes(2);
    window.removeEventListener('keydown', below);
  });
});
