// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { modelUi } from '@/lib/model-editor/model-ui';
import { ModelSelectionToolbar } from './ModelSelectionToolbar';
import { modelView } from './model-view-test-utils';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const cube = (id: string, x: number) => ({
  id,
  shape: 'box' as const,
  size: [10, 10, 10] as [number, number, number],
  at: [x, 0, 0] as [number, number, number],
  colour: '#3b82f6',
});
const BOX = { left: 100, top: 200, right: 160, bottom: 260 };
const bar = (view: Parameters<typeof ModelSelectionToolbar>[0]['model'], box = BOX) =>
  render(
    <div style={{ position: 'relative' }}>
      <ModelSelectionToolbar model={view} onDrawn={() => () => {}} selectionBox={() => box} />
    </div>,
  );

afterEach(() => {
  cleanup();
  modelUi.reset();
});

// docs/specs/032-model/model-pages.md "The selection bar".
describe('ModelSelectionToolbar', () => {
  it('shows nothing with nothing selected, or while the selection has no box (a drag)', () => {
    const { view } = modelView([cube('a', 0)]);
    bar(view);
    expect(screen.queryByRole('toolbar', { name: 'Selected parts' })).toBeNull();
    cleanup();
    modelUi.select('p1', ['a']);
    render(
      <ModelSelectionToolbar model={view} onDrawn={() => () => {}} selectionBox={() => null} />,
    );
    expect(screen.queryByRole('toolbar', { name: 'Selected parts' })).toBeNull();
  });

  it('acts on the selected parts: a hole, a group, a delete', () => {
    const { view, box } = modelView([cube('a', 0), cube('b', 20)]);
    modelUi.select('p1', ['a', 'b']);
    bar(view);
    fireEvent.click(screen.getByRole('button', { name: /^Hole/ }));
    expect(box.model.parts.every((p) => p.hole)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /^Group/ }));
    expect(new Set(box.model.parts.map((p) => p.group)).size).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: /Delete/ }));
    expect(box.model.parts).toHaveLength(0);
  });

  it('puts Duplicate and Group first and Delete last as glyphs, then the handles, names the rest, and drops the names on a narrow stage', () => {
    const { view } = modelView([cube('a', 0)]);
    modelUi.select('p1', ['a']);
    bar(view);
    const bar1 = screen.getByRole('toolbar', { name: 'Selected parts' });
    const buttons = [...bar1.querySelectorAll('button')];
    expect(buttons[0]!.getAttribute('aria-label')).toMatch(/^Duplicate/);
    expect(buttons[1]!.getAttribute('aria-label')).toMatch(/^Group/);
    expect(buttons.at(-1)!.getAttribute('aria-label')).toMatch(/^Delete/);
    expect(bar1.textContent).toBe('MoveTurnSizeHoleMirrorAlignDrop');
    expect(bar1.hasAttribute('data-strip-glyphs')).toBe(false);
    cleanup();
    const parent = vi
      .spyOn(HTMLElement.prototype, 'offsetParent', 'get')
      .mockReturnValue(Object.assign(document.createElement('div'), {}) as never);
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
    bar(view);
    expect(
      screen.getByRole('toolbar', { name: 'Selected parts' }).hasAttribute('data-strip-glyphs'),
    ).toBe(true);
    parent.mockRestore();
    width.mockRestore();
  });

  it('aligns one part to the plate, and offers on Z only Bottom', () => {
    const { view, box } = modelView([cube('a', 30)]);
    modelUi.select('p1', ['a']);
    bar(view);
    fireEvent.click(screen.getByRole('button', { name: /^Align/ }));
    expect(screen.getByText('Lines it up with the plate.')).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Top' })).toBeNull();
    fireEvent.click(screen.getAllByRole('menuitem', { name: 'Centre' })[0]!);
    expect(box.model.parts[0]!.at[0]).toBeCloseTo(0);
  });

  it('picks the handles from the bar: Move, Turn or Size', () => {
    const { view } = modelView([cube('a', 0)]);
    modelUi.select('p1', ['a']);
    bar(view);
    fireEvent.click(screen.getByRole('button', { name: /^Turn/ }));
    expect(modelUi.get().mode).toBe('turn');
    fireEvent.click(screen.getByRole('button', { name: /^Size/ }));
    expect(modelUi.get().mode).toBe('size');
  });

  it('offers Group only for two or more parts, and Ungroup for a group', () => {
    const { view } = modelView([cube('a', 0), { ...cube('b', 20), group: 'g' }]);
    modelUi.select('p1', ['a']);
    bar(view);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /^Group/ }).disabled).toBe(true);
    cleanup();
    modelUi.select('p1', ['b']);
    bar(view);
    expect(screen.getByRole('button', { name: /Ungroup/ })).toBeTruthy();
  });

  it('is not there for someone who may not edit', () => {
    const { view } = modelView([cube('a', 0)], false);
    modelUi.select('p1', ['a']);
    bar(view);
    expect(screen.queryByRole('toolbar', { name: 'Selected parts' })).toBeNull();
  });
});
