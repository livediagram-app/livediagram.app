// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { modelUi } from '@/lib/model-editor/model-ui';
import { ModelPartPanel } from './ModelPartPanel';
import { modelView } from './model-view-test-utils';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/lib/model-editor/text-outline', () => ({
  MODEL_TEXT_FONTS: ['archivo-black'],
  fontOf: () => ({ id: 'archivo-black', label: 'Archivo Black' }),
  textPartOutline: vi.fn(async () => ({
    outline: {
      contours: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
        ],
      ],
      fill: 'nonzero',
    },
    aspect: 4,
  })),
}));

const box = {
  id: 'a',
  shape: 'box' as const,
  size: [20, 10, 5] as [number, number, number],
  at: [0, 0, 0] as [number, number, number],
  colour: '#3b82f6',
};

afterEach(() => {
  cleanup();
  modelUi.reset();
});

const type = (name: string, value: string) => {
  const input = screen.getByRole('textbox', { name });
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: 'Enter' });
};

// docs/specs/032-model/model-pages.md "The Part panel".
describe('ModelPartPanel', () => {
  it('shows nothing without a selection, and the part once one is selected', () => {
    const { view } = modelView([box]);
    const { container } = render(<ModelPartPanel model={view} />);
    expect(container.innerHTML).toBe('');
    modelUi.select('p1', ['a']);
    cleanup();
    render(<ModelPartPanel model={view} />);
    expect(screen.getByRole('heading', { name: 'Box', level: 2 })).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Width' }).value).toBe('20');
  });

  it('sets size, position and turn by number, arithmetic allowed', () => {
    const v = modelView([box]);
    modelUi.select('p1', ['a']);
    render(<ModelPartPanel model={v.view} />);
    // Keep Aspect Ratio is on by default: the other sides follow.
    type('Width', '20+20');
    expect(v.box.model.parts[0]!.size).toEqual([40, 20, 10]);
    type('Position X', '15');
    expect(v.box.model.parts[0]!.at[0]).toBe(15);
    type('Turn Z', '45');
    expect(v.box.model.parts[0]!.turn).toEqual([0, 0, 45]);
  });

  it('changes each side alone once Keep Aspect Ratio is off', () => {
    const v = modelView([box]);
    modelUi.select('p1', ['a']);
    render(<ModelPartPanel model={v.view} />);
    const lock = screen.getByRole('button', { name: /Keep Aspect Ratio/ });
    expect(lock.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(lock);
    expect(lock.getAttribute('aria-pressed')).toBe('false');
    type('Height', '10');
    expect(v.box.model.parts[0]!.size).toEqual([20, 10, 10]);
  });

  it('refuses a value that is not a number, and turns a part into a hole', () => {
    const v = modelView([box]);
    modelUi.select('p1', ['a']);
    render(<ModelPartPanel model={v.view} />);
    type('Width', 'wide');
    expect(screen.getByRole('textbox', { name: 'Width' }).getAttribute('aria-invalid')).toBe(
      'true',
    );
    expect(v.box.model.parts[0]!.size[0]).toBe(20);
    fireEvent.click(screen.getByRole('radio', { name: 'Hole' }));
    expect(v.box.model.parts[0]!.hole).toBe(true);
  });

  it('is read-only for a Participant and a Viewer', () => {
    const v = modelView([box], false);
    modelUi.select('p1', ['a']);
    render(<ModelPartPanel model={v.view} />);
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Width' }).disabled).toBe(true);
    expect(screen.getByRole('radio', { name: 'Hole' }).matches(':disabled')).toBe(true);
    // The colour is read, with no picker.
    expect(screen.queryByRole('group', { name: 'Colour' })).toBeNull();
    expect(screen.getByText('Blue')).toBeTruthy();
  });

  it('shuts with its ×, and opens again for the next selection', () => {
    const v = modelView([box, { ...box, id: 'b' }]);
    modelUi.select('p1', ['a']);
    const { rerender, container } = render(<ModelPartPanel model={v.view} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close the Part panel' }));
    rerender(<ModelPartPanel model={v.view} />);
    expect(container.innerHTML).toBe('');
    modelUi.select('p1', ['b']);
    rerender(<ModelPartPanel model={v.view} />);
    expect(screen.getByRole('region', { name: 'Part' })).toBeTruthy();
  });
});
