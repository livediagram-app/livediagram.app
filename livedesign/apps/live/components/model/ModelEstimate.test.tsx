// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadKernel, ModelBuilder } from '@livedesign/model-engine/build';
import { modelUi } from '@/lib/model-editor/model-ui';
import { resetEstimatePrefs, setEstimatePrefs } from '@/lib/model-editor/estimate-settings';
import { formatDuration, ModelEstimate } from './ModelEstimate';
import { modelView } from './model-view-test-utils';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const phone = vi.hoisted(() => ({ on: false }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => phone.on,
}));

let builder: ModelBuilder;
beforeAll(async () => {
  builder = new ModelBuilder(await loadKernel());
});
afterEach(() => {
  phone.on = false;
  cleanup();
  modelUi.reset();
  localStorage.clear();
  resetEstimatePrefs();
});

const part = (id: string, colour: string, z = 0) => ({
  id,
  shape: 'box' as const,
  size: [20, 20, 10] as [number, number, number],
  at: [0, 0, z] as [number, number, number],
  colour,
});

// docs/specs/032-model/model-pages.md "The print estimate".
describe('the print estimate', () => {
  it('reads the time and grams, and opens each colour with its cost and the colour changes', async () => {
    const view = {
      ...modelView([part('a', '#3b82f6'), part('b', '#e5484d', 10)], false).view,
      builder,
    };
    act(() => setEstimatePrefs({ currency: 'GBP', pricePerKg: 25, infill: 0.15 }));
    render(<ModelEstimate model={view} />);
    const button = screen.getByRole('button', { name: /Print estimate: .*, .* g/ });
    fireEvent.click(button);
    const dialog = screen.getByRole('dialog', { name: 'Print Estimate' });
    const rows = screen.getByRole('list', { name: 'Filament by colour' });
    expect(rows.textContent).toContain('Blue');
    expect(rows.textContent).toContain('Red');
    expect(rows.textContent).toContain('£');
    expect(rows.textContent).toMatch(/1 colour change/);
    fireEvent.change(screen.getByLabelText('Infill percent'), { target: { value: '100' } });
    expect(localStorage.getItem('livedesign:model-estimate')).toContain('"infill":1');
    expect(dialog).toBeTruthy();
  });

  it('is the stopwatch alone on a phone, the time in its label, so the cluster stays one row', () => {
    phone.on = true;
    const view = { ...modelView([part('a', '#3b82f6')], false).view, builder };
    render(<ModelEstimate model={view} />);
    const button = screen.getByRole('button', { name: /Print estimate: .*, .* g/ });
    expect(button.textContent).toBe('');
    expect(button.querySelector('svg')).not.toBeNull();
    expect(button.className).toContain('w-11');
  });

  it('asks for a solid when only holes are there, and is absent before the kernel loads', () => {
    render(
      <ModelEstimate
        model={{ ...modelView([{ ...part('h', '#000'), hole: true }]).view, builder }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Print estimate/ }));
    expect(screen.getByText(/Add a solid shape/)).toBeTruthy();
    cleanup();
    const { container } = render(<ModelEstimate model={modelView([part('a', '#3b82f6')]).view} />);
    expect(container.innerHTML).toBe('');
  });

  it('Optimise Model lays a tall part flat in one edit and says what it saved; Viewers have no button', () => {
    const tall = { ...part('a', '#3b82f6'), size: [10, 10, 60] as [number, number, number] };
    const { view, box } = modelView([tall]);
    const toast = vi.fn();
    render(<ModelEstimate model={{ ...view, builder, toast }} />);
    fireEvent.click(screen.getByRole('button', { name: /Print estimate/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Optimise Model' }));
    expect(box.model.parts[0]!.turn).toBeTruthy();
    expect(toast).toHaveBeenCalledWith(
      expect.stringMatching(/^Optimised: laid 1 part flatter\./),
      'done',
    );
    cleanup();
    render(<ModelEstimate model={{ ...modelView([tall], false).view, builder }} />);
    fireEvent.click(screen.getByRole('button', { name: /Print estimate/ }));
    expect(screen.queryByRole('button', { name: 'Optimise Model' })).toBeNull();
  });

  it('starts on PLA Basic at its list price in pounds, and a material picked takes its own', () => {
    act(() => setEstimatePrefs({ currency: 'GBP' }));
    render(<ModelEstimate model={{ ...modelView([part('a', '#3b82f6')]).view, builder }} />);
    fireEvent.click(screen.getByRole('button', { name: /Print estimate/ }));
    const select = screen.getByLabelText<HTMLSelectElement>('Material');
    expect(select.value).toBe('pla-basic');
    expect(screen.getByLabelText<HTMLInputElement>('Filament price per kilogram').value).toBe(
      '13.99',
    );
    expect(screen.getByText(/list price, £13.99 a kg, not a sale price/)).toBeTruthy();
    const plaGrams = screen.getByRole('list', { name: 'Filament by colour' }).textContent;
    fireEvent.change(select, { target: { value: 'pc' } });
    expect(screen.getByLabelText<HTMLInputElement>('Filament price per kilogram').value).toBe(
      '36.99',
    );
    // PC is lighter than PLA: the same model weighs less.
    expect(screen.getByRole('list', { name: 'Filament by colour' }).textContent).not.toBe(plaGrams);
    fireEvent.change(screen.getByLabelText('Filament price per kilogram'), {
      target: { value: '30' },
    });
    expect(screen.getByText(/Your own price\. Bambu Lab lists PC at £36\.99/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'USD' } });
    expect(screen.getByText(/Enter what you pay in USD/)).toBeTruthy();
  });

  it('writes durations in minutes, then hours and minutes', () => {
    expect([0.2, 14.6, 60, 69.4, 605, 1440, 1570].map(formatDuration)).toEqual([
      '1 min',
      '15 min',
      '1h',
      '1h 9m',
      '10h 5m',
      '1d',
      '1d 2h',
    ]);
  });
});
