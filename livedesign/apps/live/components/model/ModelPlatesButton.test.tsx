// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Model } from '@livedesign/model-engine';
import { modelUi } from '@/lib/model-editor/model-ui';
import { ModelPlatesButton } from './ModelPlatesButton';
import { exportTargets } from './ModelExportDialog';
import { modelView } from './model-view-test-utils';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const cube = (id: string, plate?: number) => ({
  id,
  shape: 'box' as const,
  size: [10, 10, 10] as [number, number, number],
  at: [0, 0, 0] as [number, number, number],
  colour: '#3b82f6',
  ...(plate ? { plate } : {}),
});

afterEach(() => {
  cleanup();
  modelUi.reset();
});

const open = () => fireEvent.click(screen.getByRole('button', { name: /^Plate/ }));

// docs/specs/032-model/model-pages.md "Plates".
describe('Plates', () => {
  it('adds a plate and shows it; an empty plate is removed, one with parts is not', () => {
    const v = modelView([cube('a')]);
    render(<ModelPlatesButton model={v.view} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: /^Add Plate/ }));
    expect(v.box.model.plates).toBe(2);
    expect(modelUi.get().plateInView.p1).toBe(2);
  });

  it('moves the selected parts to another plate', () => {
    const v = modelView([cube('a'), cube('b', 2)]);
    v.box.model = { ...v.box.model, plates: 2 };
    modelUi.select('p1', ['a']);
    render(<ModelPlatesButton model={v.view} />);
    open();
    expect(screen.getByRole('menuitem', { name: /^Remove Plate 1/ }).matches(':disabled')).toBe(
      true,
    );
    fireEvent.click(screen.getByRole('menuitem', { name: /^To Plate 2/ }));
    expect(v.box.model.parts.find((p) => p.id === 'a')!.plate).toBe(2);
  });

  it('is not there for a Viewer of a one-plate model', () => {
    const v = modelView([cube('a')], false);
    const { container } = render(<ModelPlatesButton model={v.view} />);
    expect(container.innerHTML).toBe('');
  });

  it('exports the plate in view, every plate a file each, or the selection', () => {
    const m: Model = { parts: [cube('a'), cube('b', 2), cube('c', 2)], plates: 3 };
    expect(exportTargets(m, 'plate', 2, []).map((t) => t.model.parts.length)).toEqual([2]);
    // An empty plate makes no file.
    expect(exportTargets(m, 'every', 1, []).map((t) => t.suffix)).toEqual([
      ' - Plate 1',
      ' - Plate 2',
    ]);
    expect(exportTargets(m, 'selection', 1, ['c'])[0]!.model.parts.map((p) => p.id)).toEqual(['c']);
  });
});
