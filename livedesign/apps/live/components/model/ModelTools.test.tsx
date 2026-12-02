// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { modelUi } from '@/lib/model-editor/model-ui';
import { ModelTools } from './ModelTools';
import { modelView } from './model-view-test-utils';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const parts = [
  {
    id: 'a',
    shape: 'box' as const,
    size: [10, 10, 10] as [number, number, number],
    at: [0, 0, 0] as [number, number, number],
    colour: '#3b82f6',
  },
];

afterEach(() => {
  cleanup();
  modelUi.reset();
});

// docs/specs/032-model/model-pages.md "The 3D tools", "Roles".
describe('ModelTools', () => {
  // The 3D tools sit in the palette's strip: the category flyout hangs from its root.
  const inPalette = (ui: React.ReactElement) => render(<div data-toolbar-palette="">{ui}</div>);

  it('gives an Editor the part categories and the tools that place and export, none that act on a selection', () => {
    const { view } = modelView(parts);
    modelUi.select('p1', ['a']);
    inPalette(<ModelTools model={view} />);
    for (const name of [
      'Basic',
      'Text',
      'Symbols',
      'Holes',
      'Fixings',
      'Snap',
      'Export for 3D Printing',
    ])
      expect(screen.getByRole('button', { name })).toBeTruthy();
    // The camera views are beside the zoom (ModelViewStrip); the selected parts' actions in the bar over them.
    expect(screen.queryByRole('button', { name: 'View' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Make Hole/ })).toBeNull();
  });

  it('adds a box from the Basic flyout', () => {
    const { view, box } = modelView([]);
    inPalette(<ModelTools model={view} />);
    fireEvent.click(screen.getByRole('button', { name: 'Basic' }));
    fireEvent.click(screen.getByRole('button', { name: /^Box/ }));
    expect(box.model.parts.map((p) => p.shape)).toEqual(['box']);
  });

  it('gives a phone row one Add menu of every category', () => {
    const { view, box } = modelView([]);
    render(<ModelTools model={view} placement="row" />);
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Round Hole/ }));
    expect(box.model.parts[0]).toMatchObject({ shape: 'cylinder', hole: true });
  });

  it('leaves a Participant and a Viewer Export alone', () => {
    const { view } = modelView(parts, false);
    inPalette(<ModelTools model={view} inspect />);
    expect(screen.getByRole('button', { name: 'Export for 3D Printing' })).toBeTruthy();
    for (const name of ['Basic', 'Holes', 'Snap'])
      expect(screen.queryByRole('button', { name })).toBeNull();
  });

  it('opens Export for 3D Printing', () => {
    const { view } = modelView(parts, false);
    render(<ModelTools model={view} inspect />);
    fireEvent.click(screen.getByRole('button', { name: 'Export for 3D Printing' }));
    expect(modelUi.get().dialog).toBe('export');
  });
});
