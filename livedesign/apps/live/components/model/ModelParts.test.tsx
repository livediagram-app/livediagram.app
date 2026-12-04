// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { modelUi } from '@/lib/model-editor/model-ui';
import { ModelPartsButton, partsRows } from './ModelParts';
import { modelView } from './model-view-test-utils';

const part = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  shape: 'box' as const,
  size: [10, 10, 10] as [number, number, number],
  at: [0, 0, 0] as [number, number, number],
  colour: '#3b82f6',
  ...extra,
});

afterEach(() => {
  cleanup();
  modelUi.reset();
});

// docs/specs/032-model/model-pages.md "The Parts panel".
describe('partsRows', () => {
  it('lists each part, a group once where its first part stands, and names holes and groups', () => {
    const rows = partsRows([
      part('a', { name: 'Base' }),
      part('b', { group: 'g' }),
      part('c', { shape: 'cylinder', hole: true, group: 'g' }),
      part('d', { shape: 'cylinder', hole: true }),
    ]);
    expect(rows.map((r) => [r.key, r.name, r.line, r.ids])).toEqual([
      ['a', 'Base', 'Box', ['a']],
      ['g', 'Group', 'Group of 2', ['b', 'c']],
      ['d', 'Cylinder', '10 x 10 x 10 mm hole', ['d']],
    ]);
    expect(rows[2]!.hole).toBe(true);
    expect(rows[2]!.colour).toBeNull();
  });
});

describe('ModelPartsButton', () => {
  it('opens the list under its header, selects a row (Shift adds), and stays open', () => {
    const { view } = modelView([part('a'), part('b')]);
    render(<ModelPartsButton model={view} />);
    const button = screen.getByRole('button', { name: 'Parts: 2' });
    fireEvent.click(button);
    expect(screen.getByRole('dialog', { name: 'Parts' })).toBeTruthy();
    const rows = () => screen.getAllByRole('option');
    fireEvent.click(rows()[0]!);
    expect(modelUi.get().selection).toEqual(['a']);
    fireEvent.click(rows()[1]!, { shiftKey: true });
    expect(modelUi.get().selection).toEqual(['a', 'b']);
    expect(rows().map((r) => r.getAttribute('aria-selected'))).toEqual(['true', 'true']);
    fireEvent.click(rows()[1]!);
    expect(modelUi.get().selection).toEqual(['b']);
    expect(screen.getByRole('dialog', { name: 'Parts' })).toBeTruthy();
    fireEvent.click(button);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says so when the model has no parts', () => {
    const { view } = modelView([]);
    render(<ModelPartsButton model={view} />);
    fireEvent.click(screen.getByRole('button', { name: 'Parts: 0' }));
    expect(screen.getByText(/No parts yet/)).toBeTruthy();
  });
});
