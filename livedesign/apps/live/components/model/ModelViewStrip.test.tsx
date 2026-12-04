// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { modelUi } from '@/lib/model-editor/model-ui';
import { ModelViewStrip } from './ModelViewStrip';
import { ModelPlateButton } from './ModelPlateButton';
import { modelView } from './model-view-test-utils';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

afterEach(() => {
  cleanup();
  modelUi.reset();
});

// docs/specs/032-model/model-pages.md "The viewport", "The build plate".
describe('the camera views beside the zoom', () => {
  it('opens Home, Top, Front, Right and Frame Selection, and a pick moves the camera', () => {
    render(<ModelViewStrip />);
    fireEvent.click(screen.getByRole('button', { name: 'View' }));
    for (const name of ['Home', 'Top', 'Front', 'Right', 'Frame Selection'])
      expect(screen.getByRole('menuitem', { name })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: /Top/ }));
    expect(modelUi.get().view?.name).toBe('top');
  });
});

describe('Snap beside View', () => {
  it('stands left of View for an Editor, and a pick sets the step', () => {
    const { view } = modelView([]);
    render(<ModelViewStrip model={view} />);
    const snap = screen.getByRole('button', { name: 'Snap: 1 mm' });
    const viewButton = screen.getByRole('button', { name: 'View' });
    expect(
      snap.compareDocumentPosition(viewButton) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(snap);
    expect(screen.getByRole('menuitemradio', { name: /^1 mm/ }).getAttribute('aria-checked')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('menuitemradio', { name: /^5 mm/ }));
    expect(modelUi.get().snap).toBe(5);
    expect(screen.getByRole('button', { name: 'Snap: 5 mm' })).toBeTruthy();
  });

  it('is not there for a Participant or a Viewer, who move nothing', () => {
    const { view } = modelView([], false);
    render(<ModelViewStrip model={view} />);
    expect(screen.queryByRole('button', { name: /^Snap/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'View' })).toBeTruthy();
  });
});

describe('the plate’s menu', () => {
  const spot = () => ({ x: 40, y: 300, size: 14 });
  const drawn = () => () => {};

  it('opens from the printed button, and sets the printer and the surface its printer takes', () => {
    const { view, box } = modelView([]);
    render(<ModelPlateButton model={view} onDrawn={drawn} plateSpot={spot} />);
    act(() => modelUi.openMenu('plate'));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /Cool Plate$/ }));
    expect(box.model.surface).toBe('cool');
    act(() => modelUi.openMenu('plate'));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /Prusa MK4/ }));
    expect(box.model.plate).toBe('mk4');
    // A Bambu surface does not carry to a Prusa: its own sheets are offered instead.
    expect(box.model.surface).toBeUndefined();
    act(() => modelUi.openMenu('plate'));
    expect(screen.getByRole('menuitemradio', { name: /Satin Sheet/ })).toBeTruthy();
    expect(screen.queryByRole('menuitemradio', { name: /Cool Plate/ })).toBeNull();
  });

  it('is not there for someone who may not edit, or with the plate behind the camera', () => {
    const { view } = modelView([], false);
    const { container, rerender } = render(
      <ModelPlateButton model={view} onDrawn={drawn} plateSpot={spot} />,
    );
    expect(container.innerHTML).toBe('');
    const editor = modelView([]).view;
    rerender(<ModelPlateButton model={editor} onDrawn={drawn} plateSpot={() => null} />);
    expect(container.innerHTML).toBe('');
  });
});
