// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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

  it('adds finishes, each set in its own popover, moved and removed', () => {
    const v = modelView([box, { ...box, id: 'b', shape: 'sphere' as const }]);
    modelUi.select('p1', ['a', 'b']);
    const { rerender } = render(<ModelPartPanel model={v.view} />);
    // The test's view never redraws on an edit: drawn again after each.
    const again = () => rerender(<ModelPartPanel model={{ ...v.view }} />);
    const finishes = () => v.box.model.parts[0]!.finishes;
    // Finish starts folded every time.
    const heading = screen.getByRole('button', { name: /^Finish/ });
    expect(heading.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(heading);
    expect(heading.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText(/Smooth all over/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add Finish' }));
    // The sphere takes none: the box alone gets it.
    expect(v.box.model.parts.map((p) => p.finishes)).toEqual([
      [{ kind: 'ribbed', on: 'sides' }],
      undefined,
    ]);
    again();
    // Its popover opens on it: a box's sides take no Knurled.
    const pop = screen.getByRole('dialog', { name: 'Ribbed finish' });
    expect(within(pop).queryByRole('radio', { name: 'Knurled' })).toBeNull();
    fireEvent.click(within(pop).getByRole('radio', { name: 'Level' }));
    again();
    type('Groove', '1.5');
    expect(finishes()).toEqual([{ kind: 'ribbed', on: 'sides', direction: 'level', depth: 1.5 }]);
    // A second goes on the top, where any texture goes.
    fireEvent.click(screen.getByRole('button', { name: 'Add Finish' }));
    expect(finishes()?.[1]).toEqual({ kind: 'ribbed', on: 'top' });
    again();
    const top = screen.getByRole('dialog', { name: 'Ribbed finish' });
    expect(within(top).getByText('Finish 2 of 2')).toBeTruthy();
    fireEvent.click(within(top).getByRole('radio', { name: 'Knurled' }));
    again();
    fireEvent.click(screen.getByRole('button', { name: 'Move Up' }));
    expect(finishes()!.map((f) => f.kind)).toEqual(['knurled', 'ribbed']);
    again();
    // Done hands the keyboard back to the row it opened from.
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(document.activeElement?.textContent).toMatch(/^Knurled/);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Knurled' }));
    expect(finishes()!.map((f) => f.kind)).toEqual(['ribbed']);
  });

  it('shows a Viewer the finishes without Add Finish', () => {
    const v = modelView([{ ...box, finishes: [{ kind: 'waffle', on: 'top' }] }], false);
    modelUi.select('p1', ['a']);
    render(<ModelPartPanel model={v.view} />);
    fireEvent.click(screen.getByRole('button', { name: /^Finish/ }));
    expect(screen.getByText('Waffle')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add Finish' })).toBeNull();
  });

  it('names a text part by its words, with no Name field', () => {
    const v = modelView([{ ...box, shape: 'text' as const, text: 'Hello' }]);
    modelUi.select('p1', ['a']);
    render(<ModelPartPanel model={v.view} />);
    expect(screen.queryByRole('textbox', { name: 'Name' })).toBeNull();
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

  it('shows neither Solid nor Hole chosen for a mix of both', () => {
    const v = modelView([box, { ...box, id: 'b', hole: true }]);
    modelUi.select('p1', ['a', 'b']);
    render(<ModelPartPanel model={v.view} />);
    for (const name of ['Solid', 'Hole'])
      expect(screen.getByRole('radio', { name }).getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('Some are solid, some are holes.')).toBeTruthy();
  });

  it("draws a text part's words as they are typed, one run to undo, closed on leaving the field", async () => {
    vi.useFakeTimers();
    try {
      const v = modelView([{ ...box, shape: 'text' as const, text: 'Hi' }]);
      modelUi.select('p1', ['a']);
      render(<ModelPartPanel model={v.view} />);
      const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Text' });
      fireEvent.change(field, { target: { value: 'Sam' } });
      expect(v.box.model.parts[0]!.text).toBe('Hi');
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });
      expect(v.box.model.parts[0]!.text).toBe('Sam');
      expect(v.edit).toHaveBeenLastCalledWith(expect.any(Function), undefined, true);
      expect(v.view.settle).not.toHaveBeenCalled();
      await act(async () => {
        fireEvent.blur(field);
        await vi.runAllTimersAsync();
      });
      expect(v.view.settle).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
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
