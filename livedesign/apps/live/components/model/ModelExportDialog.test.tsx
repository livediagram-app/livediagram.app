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

// docs/specs/032-model/model-pages.md "Exports".
describe('the 3D Print export', () => {
  it('offers the model or the selection when parts are selected', () => {
    const v = modelView([cube('a'), cube('b')]);
    modelUi.select('p1', ['a']);
    modelUi.openDialog('export');
    render(<ModelDialogs model={v.view} pages={pages} designName="Gifts" />);
    expect(screen.getByText('The Model')).toBeTruthy();
    fireEvent.click(screen.getByText('Selected Parts'));
    fireEvent.click(screen.getByText('STL'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(modelUi.get().dialog).toBeNull();
  });

  it('offers no choice of what to export with nothing selected', () => {
    modelUi.openDialog('export');
    render(<ModelDialogs model={modelView([cube('a')]).view} pages={pages} designName="" />);
    expect(screen.queryByText('Export', { selector: 'legend' })).toBeNull();
  });

  it('warns of a hole that will not cut, and groups it to cut', () => {
    const hole = {
      ...cube('h'),
      shape: 'cylinder' as const,
      size: [4, 4, 12] as [number, number, number],
      hole: true as const,
    };
    const v = modelView([cube('a'), hole]);
    modelUi.openDialog('export');
    render(<ModelDialogs model={v.view} pages={pages} designName="Gifts" />);
    expect(screen.getByText('A hole will not cut')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Group and Cut' }));
    const [a, h] = v.box.model.parts;
    expect(a!.group).toBeTruthy();
    expect(h!.group).toBe(a!.group);
  });

  it('browses the icons while the library loads', () => {
    render(<ModelIconsBrowser view={modelView([]).view} done={() => {}} />);
    expect(screen.getByLabelText('Search icons')).toBeTruthy();
  });
});
