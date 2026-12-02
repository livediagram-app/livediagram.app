// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LaidOutPage } from '@livedesign/design';
import { modelUi } from '@/lib/model-editor/model-ui';
import { ModelDialogs } from './ModelDialogs';
import { ModelIconsBrowser } from './ModelIconsBrowser';
import { modelView } from './model-view-test-utils';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

afterEach(() => {
  cleanup();
  modelUi.reset();
});

const cube = (id: string, plate?: number) => ({
  id,
  shape: 'box' as const,
  size: [10, 10, 10] as [number, number, number],
  at: [0, 0, 0] as [number, number, number],
  colour: '#3b82f6',
  ...(plate ? { plate } : {}),
});
const pages = [{ id: 'p1', kind: 'model', name: 'Keyring' }] as unknown as LaidOutPage[];

// docs/specs/032-model/model-pages.md "Exports", "Plates".
describe('the 3D Print export', () => {
  it('offers this plate, every plate and the selection on a model of several plates', () => {
    const v = modelView([cube('a'), cube('b', 2)]);
    v.box.model = { ...v.box.model, plates: 2 };
    modelUi.select('p1', ['a']);
    modelUi.openDialog('export');
    render(<ModelDialogs model={v.view} pages={pages} designName="Gifts" />);
    expect(screen.getByText('This Plate')).toBeTruthy();
    fireEvent.click(screen.getByText('Every Plate'));
    fireEvent.click(screen.getByText('Selected Parts'));
    fireEvent.click(screen.getByText('STL'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(modelUi.get().dialog).toBeNull();
  });

  it('offers no choice of what to export on one plate with nothing selected', () => {
    modelUi.openDialog('export');
    render(<ModelDialogs model={modelView([cube('a')]).view} pages={pages} designName="" />);
    expect(screen.queryByText('Export', { selector: 'legend' })).toBeNull();
  });

  it('browses the icons while the library loads', () => {
    render(<ModelIconsBrowser view={modelView([]).view} done={() => {}} />);
    expect(screen.getByLabelText('Search icons')).toBeTruthy();
  });
});
