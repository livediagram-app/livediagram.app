// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { bindWorkbench } from '@/lib/workbench-bindings';
import { FloorButton, floorButtonShown } from './FloorButton';

// The Floor button (docs/specs/011-theme/blueprints/floor-picker.md "Testing"): an Editor's, in Edit only.
beforeAll(() => bindWorkbench());
afterEach(cleanup);

describe('floorButtonShown', () => {
  const pick = () => {};
  it('shows for an Editor in Edit', () => {
    expect(floorButtonShown({ onSetFloor: pick, chromeAway: false, walking: false })).toBe(true);
  });
  it('hides for a Participant or a Viewer (no handler)', () => {
    expect(floorButtonShown({ onSetFloor: undefined, chromeAway: false, walking: false })).toBe(
      false,
    );
  });
  it('hides while walking and with the chrome away', () => {
    expect(floorButtonShown({ onSetFloor: pick, chromeAway: false, walking: true })).toBe(false);
    expect(floorButtonShown({ onSetFloor: pick, chromeAway: true, walking: false })).toBe(false);
  });
});

describe('FloorButton', () => {
  it('opens the Floor dialog and shows pressed while it is up', async () => {
    const onSetFloor = vi.fn();
    render(<FloorButton current="wood" canvasColour="#f8fafc" onSetFloor={onSetFloor} />);
    const button = screen.getByRole('button', { name: 'Floor' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(await screen.findByRole('button', { name: 'Grass' }));
    expect(onSetFloor).toHaveBeenCalledWith('grass');
  });
});
