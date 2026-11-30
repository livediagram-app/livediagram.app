// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livehuddle/document';
import { bindWorkbench } from '@/lib/workbench-bindings';
import { SpaceSettingsDialog, type SpaceSettingsDialogProps } from './SpaceSettingsDialog';

// Space Settings (docs/specs/011-theme/blueprints/space-settings.md "Testing"): three sections in one steady body, each
// change applied at once to this tab only, and Copy to All Tabs.
beforeAll(() => bindWorkbench());
afterEach(cleanup);

const baseTab: Tab = { id: 't1', name: 'Lobby', elements: [], backgroundPattern: 'wood' };

function open(over: Partial<SpaceSettingsDialogProps> = {}) {
  const props: SpaceSettingsDialogProps = {
    tab: baseTab,
    floor: 'wood',
    tabCount: 3,
    canvasColour: '#f8fafc',
    alwaysDaylight: false,
    copying: false,
    onSetFloor: vi.fn(),
    onSetWeather: vi.fn(),
    onSetDayNightCycle: vi.fn(),
    onSetTimeOfDay: vi.fn(),
    onCopyToAllTabs: vi.fn(),
    onClose: vi.fn(),
    ...over,
  };
  const view = render(<SpaceSettingsDialog {...props} />);
  return { props, view };
}

const section = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));

describe('SpaceSettingsDialog', () => {
  it('is titled Space Settings for this tab, with Floor, Weather and Night & Day, Floor first', () => {
    open();
    expect(screen.getByRole('heading', { name: 'Space Settings' })).toBeTruthy();
    expect(screen.getByText(/For Lobby only/)).toBeTruthy();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['Floor', 'Weather', 'Night & Day']);
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('list', { name: 'Floors' })).toBeTruthy();
  });

  it('keeps one steady body height whichever section shows', () => {
    open();
    const panel = screen.getByRole('tabpanel');
    const height = panel.className.match(/h-\[[^\]]+\]/)?.[0];
    expect(height).toBeTruthy();
    section('Weather');
    expect(screen.getByRole('tabpanel').className).toContain(height!);
  });

  it('moves between sections with the arrow keys', () => {
    open();
    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Weather' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'ArrowLeft' });
    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'Night & Day' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('picks a floor at once and stays open', () => {
    const { props } = open();
    fireEvent.click(screen.getByRole('button', { name: 'Grass' }));
    expect(props.onSetFloor).toHaveBeenCalledWith('grass');
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('shows Automatic picked for a tab with no weather, and picks a fixed one', () => {
    const { props } = open();
    section('Weather');
    const pressed = screen.getAllByRole('button', { pressed: true });
    expect(pressed.map((b) => b.getAttribute('data-weather-choice'))).toEqual(['auto']);
    fireEvent.click(screen.getByRole('button', { name: /^Snow/ }));
    expect(props.onSetWeather).toHaveBeenCalledWith('snow');
  });

  it('sets the weather back to Automatic, and picking the weather already set does nothing', () => {
    const { props } = open({ tab: { ...baseTab, weather: 'rain' } });
    section('Weather');
    fireEvent.click(screen.getByRole('button', { name: /^Rain/ }));
    expect(props.onSetWeather).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /^Automatic/ }));
    expect(props.onSetWeather).toHaveBeenCalledWith(null);
  });

  it('follows the clock by default, with no slider, and holds a moment when one is picked', () => {
    const { props } = open();
    section('Night & Day');
    const clock = screen.getByRole('button', { name: /^Follow the Clock/ });
    expect(clock.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('slider')).toBeNull();
    fireEvent.click(clock);
    expect(props.onSetDayNightCycle).not.toHaveBeenCalled();
    // The owner, 2026-11-30: "let me also lock in either day OR night ... and maybe others like sunset".
    for (const [name, hour] of [
      ['Sunrise', 6.5],
      ['Day', 12],
      ['Sunset', 18.5],
      ['Dusk', 20],
      ['Night', 23],
    ] as const) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
      expect(props.onSetTimeOfDay).toHaveBeenLastCalledWith(hour);
    }
  });

  it('marks a held moment, fine-tunes it on the slider, and goes back to the clock', () => {
    const { props } = open({ tab: { ...baseTab, timeOfDay: 18.5 } });
    section('Night & Day');
    expect(screen.getByRole('button', { name: /^Sunset/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    const slider = screen.getByRole('slider', { name: 'Exact Time' });
    expect(slider.getAttribute('aria-valuetext')).toBe('18:30, Golden Evening');
    fireEvent.change(slider, { target: { value: '22' } });
    expect(props.onSetTimeOfDay).toHaveBeenCalledWith(22);
    fireEvent.click(screen.getByRole('button', { name: /^Follow the Clock/ }));
    expect(props.onSetDayNightCycle).toHaveBeenCalledWith(true);
  });

  it('tells an editor with Always Daylight on that they see Day', () => {
    open({ alwaysDaylight: true, initialSection: 'nightDay' });
    expect(document.querySelector('[data-always-daylight-note]')).toBeTruthy();
    cleanup();
    open({ initialSection: 'nightDay' });
    expect(document.querySelector('[data-always-daylight-note]')).toBeNull();
  });

  it('copies to all tabs, greyed on a Space of one tab or while it loads', () => {
    const { props } = open();
    expect(screen.getByText('Changes apply to this tab only.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Copy to All Tabs' }));
    expect(props.onCopyToAllTabs).toHaveBeenCalledTimes(1);
    cleanup();
    open({ tabCount: 1 });
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Copy to All Tabs' }).disabled,
    ).toBe(true);
    cleanup();
    open({ copying: true });
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Copy to All Tabs' }).disabled,
    ).toBe(true);
  });
});

// The owner, 2026-11-30: a popover on a desktop, a drawer on a phone, hanging from the cluster's button.
describe('SpaceSettingsDialog from its button', () => {
  function media(matches: boolean) {
    vi.stubGlobal(
      'matchMedia',
      (query: string) =>
        ({
          matches,
          media: query,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          addListener: () => undefined,
          removeListener: () => undefined,
        }) as unknown as MediaQueryList,
    );
  }
  function button() {
    const el = document.createElement('button');
    document.body.append(el);
    return el;
  }
  afterEach(() => vi.unstubAllGlobals());

  it('is a popover with no modal on a desktop, its sections and Copy to All Tabs inside', () => {
    media(false);
    open({ anchor: button() });
    expect(document.querySelector('[role="dialog"][aria-modal="true"]')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Space Settings' })).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('button', { name: /Copy to All Tabs/ })).toBeTruthy();
  });

  it('is a drawer on a phone', () => {
    media(true);
    open({ anchor: button() });
    expect(document.querySelector('[data-popover-sheet]')).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
  });
});
