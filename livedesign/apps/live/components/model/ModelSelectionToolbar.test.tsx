// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { modelUi } from '@/lib/model-editor/model-ui';
import { ModelSelectionToolbar } from './ModelSelectionToolbar';
import { modelView } from './model-view-test-utils';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const phone = vi.hoisted(() => ({ on: false }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => phone.on,
}));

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
  phone.on = false;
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

  it('starts with Part on a phone, opening the Part sheet; a desktop has the panel and no Part', () => {
    const { view } = modelView([cube('a', 0)]);
    modelUi.select('p1', ['a']);
    bar(view);
    expect(screen.queryByRole('button', { name: 'Part' })).toBeNull();
    cleanup();
    phone.on = true;
    bar(view);
    fireEvent.click(screen.getByRole('button', { name: 'Part' }));
    expect(modelUi.get().partSheet).toBe(1);
  });

  it('acts on the selected parts: a group, a delete; Solid and Hole live in Quick Style, not the bar', () => {
    const { view, box } = modelView([cube('a', 0), cube('b', 20)]);
    modelUi.select('p1', ['a', 'b']);
    bar(view);
    expect(screen.queryByRole('button', { name: /^(Hole|Solid)/ })).toBeNull();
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
    // The names on the buttons, not the hover cards' descriptions (their shortcuts) said beside them.
    expect(buttons.map((b) => b.textContent).join('')).toBe('MoveDropAlign');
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

  it('aligns one part to the plate, with no Z row (Drop does that)', () => {
    const { view, box } = modelView([cube('a', 30)]);
    modelUi.select('p1', ['a']);
    bar(view);
    // Align, after Drop, opens its grid; there is no ⋯ menu and no Mirror.
    expect(screen.queryByRole('button', { name: /^More Tools/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Mirror/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Align on the Plate/ }));
    expect(screen.getByText('Lines it up with the plate.')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Align on Z' })).toBeNull();
    // The 3x3 grid: back at the top, front at the foot; a cell lines it up on X and Y at once.
    const cells = screen
      .getByRole('group', { name: 'Align on the plate' })
      .querySelectorAll('[role="menuitem"]');
    expect([...cells].map((c) => c.getAttribute('aria-label'))).toEqual([
      'Align Back Left',
      'Align Back Centre',
      'Align Back Right',
      'Align Centre Left',
      'Align Centre',
      'Align Centre Right',
      'Align Front Left',
      'Align Front Centre',
      'Align Front Right',
    ]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Align Centre' }));
    expect(box.model.parts[0]!.at[0]).toBeCloseTo(0);
    expect(box.model.parts[0]!.at[1]).toBeCloseTo(0);
  });

  it('opens Align on L', () => {
    const { view } = modelView([cube('a', 30)]);
    modelUi.select('p1', ['a']);
    bar(view);
    act(() => modelUi.openMenu('align'));
    expect(screen.getByRole('group', { name: 'Align on the plate' })).toBeTruthy();
  });

  it('picks the handles from the dropdown on the bar: Move, Turn or Size, the one in use shown and ticked', () => {
    const { view } = modelView([cube('a', 0)]);
    modelUi.select('p1', ['a']);
    bar(view);
    const pick = (name: string) => {
      fireEvent.click(screen.getByRole('button', { name: /^Handles/ }));
      fireEvent.click(screen.getByRole('menuitemradio', { name: new RegExp(`^${name}`) }));
    };
    expect(screen.getByRole('button', { name: /^Handles/ }).getAttribute('aria-label')).toBe(
      'Handles: Move',
    );
    pick('Turn');
    expect(modelUi.get().mode).toBe('turn');
    expect(screen.getByRole('button', { name: /^Handles/ }).getAttribute('aria-label')).toBe(
      'Handles: Turn',
    );
    pick('Size');
    expect(modelUi.get().mode).toBe('size');
    fireEvent.click(screen.getByRole('button', { name: /^Handles/ }));
    expect(screen.getByRole('menuitemradio', { name: /^Size/ }).getAttribute('aria-checked')).toBe(
      'true',
    );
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
  it('locks the selection, leaving only Duplicate and Unlock on the bar', () => {
    const { view, box } = modelView([cube('a', 0)]);
    modelUi.select('p1', ['a']);
    const first = bar(view);
    fireEvent.click(screen.getByRole('button', { name: /^Lock/ }));
    expect(box.model.parts[0]!.locked).toBe(true);
    first.unmount();
    bar(view);
    const names = [...screen.getByRole('toolbar').querySelectorAll('button')].map((b) =>
      b.getAttribute('aria-label'),
    );
    expect(names.some((n) => /^Delete/.test(n ?? ''))).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /^Unlock/ }));
    expect(box.model.parts[0]!.locked).toBeUndefined();
  });
});
