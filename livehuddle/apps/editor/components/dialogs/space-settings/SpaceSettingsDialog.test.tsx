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

  it('runs the cycle by default, with no slider, and turns it off', () => {
    const { props } = open();
    section('Night & Day');
    const cycle = screen.getByRole('switch', { name: 'Night & Day Cycle' });
    expect(cycle.getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByRole('slider')).toBeNull();
    fireEvent.click(cycle);
    expect(props.onSetDayNightCycle).toHaveBeenCalledWith(false);
  });

  it('holds a fixed hour on the slider, reads it out, and moves it', () => {
    const { props } = open({ tab: { ...baseTab, timeOfDay: 18.5 } });
    section('Night & Day');
    expect(
      screen.getByRole('switch', { name: 'Night & Day Cycle' }).getAttribute('aria-checked'),
    ).toBe('false');
    const slider = screen.getByRole('slider', { name: 'Time of Day' });
    expect(slider.getAttribute('aria-valuetext')).toBe('18:30, Golden Evening');
    fireEvent.change(slider, { target: { value: '22' } });
    expect(props.onSetTimeOfDay).toHaveBeenCalledWith(22);
    fireEvent.click(screen.getByRole('switch', { name: 'Night & Day Cycle' }));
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
