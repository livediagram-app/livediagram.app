// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { bindWorkbench } from '@/lib/workbench-bindings';
import { PATTERNS } from '@/components/palette/palette-patterns';
import { FloorGrid } from './FloorGrid';

// Space Settings' floor grid (docs/specs/011-theme/blueprints/floor-picker.md "Testing"): every floor as a tile, the
// worn one picked, a pick applied at once, the worn floor committing nothing.
beforeAll(() => bindWorkbench());
afterEach(cleanup);

function open(current: Parameters<typeof FloorGrid>[0]['current'], canvasColour = '#f8fafc') {
  const onPick = vi.fn();
  render(<FloorGrid current={current} canvasColour={canvasColour} onPick={onPick} />);
  return { onPick };
}

const choices = () =>
  [...document.querySelectorAll('[data-floor-choice]')].map((b) =>
    b.getAttribute('data-floor-choice'),
  );

describe('FloorGrid', () => {
  it('lists None then every floor, in order', () => {
    open('wood');
    expect(choices()).toEqual(PATTERNS.map((p) => p.id));
    expect(choices()).toHaveLength(15);
  });

  it('shows the worn floor picked, and only it', () => {
    open('grass');
    const pressed = screen.getAllByRole('button', { pressed: true });
    expect(pressed.map((b) => b.getAttribute('data-floor-choice'))).toEqual(['grass']);
  });

  it('applies a pick at once and stays up', () => {
    const { onPick } = open('wood');
    fireEvent.click(screen.getByRole('button', { name: 'Concrete' }));
    expect(onPick).toHaveBeenCalledWith('concrete');
    expect(screen.getByRole('button', { name: 'Concrete' })).toBeTruthy();
  });

  it('commits nothing for the floor already worn', () => {
    const { onPick } = open('tiles');
    fireEvent.click(screen.getByRole('button', { name: 'Tiles' }));
    expect(onPick).not.toHaveBeenCalled();
  });

  it('reads a seasonal motif as no floor picked', () => {
    open(null);
    expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0);
  });

  it('draws every tile tilted, None as the canvas colour alone', () => {
    open('wood', '#1e293b');
    const none = document.querySelector('[data-floor-preview="blank"]') as HTMLElement;
    expect(none.style.backgroundColor).toBe('rgb(30, 41, 59)');
    expect(none.querySelector('[style*="rotateX"]')).toBeNull();
    const grass = document.querySelector('[data-floor-preview="grass"] span') as HTMLElement;
    expect(grass.style.transform).toContain('rotateX');
  });
});
