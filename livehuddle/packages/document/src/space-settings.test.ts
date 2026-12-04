import { describe, expect, it } from 'vitest';
import type { Tab } from './index';
import {
  normaliseTimeOfDay,
  tabTimeOfDayOf,
  tabWeatherOf,
  withSpaceSettingsOf,
  withTabTimeOfDay,
  withTabWeather,
} from './space-settings';

// A tab's Space Settings (docs/specs/011-theme/blueprints/space-settings.md "Testing").
const tab = (extra: Partial<Tab> = {}): Tab => ({ id: 't', name: 'Lobby', elements: [], ...extra });

describe('reading a tab', () => {
  it('reads a stored Space with neither field as Automatic and the cycle (its look before the settings)', () => {
    expect(tabWeatherOf(tab())).toBeNull();
    expect(tabTimeOfDayOf(tab())).toBeNull();
  });

  it('reads the stored settings', () => {
    expect(tabWeatherOf(tab({ weather: 'snow' }))).toBe('snow');
    expect(tabTimeOfDayOf(tab({ timeOfDay: 18.5 }))).toBe(18.5);
    expect(tabTimeOfDayOf(tab({ timeOfDay: 0 }))).toBe(0);
  });

  it('reads an unknown weather or an hour out of the day as the defaults', () => {
    expect(tabWeatherOf({ weather: 'hail' })).toBeNull();
    expect(tabWeatherOf({ weather: 3 })).toBeNull();
    for (const h of [24, -1, Number.NaN, Infinity, '12', null])
      expect(tabTimeOfDayOf({ timeOfDay: h })).toBeNull();
  });
});

describe('normaliseTimeOfDay', () => {
  it('rounds to quarter hours and wraps round midnight', () => {
    expect(normaliseTimeOfDay(18.6)).toBe(18.5);
    expect(normaliseTimeOfDay(13.13)).toBe(13.25);
    expect(normaliseTimeOfDay(24)).toBe(0);
    expect(normaliseTimeOfDay(23.9)).toBe(0);
    expect(normaliseTimeOfDay(-1)).toBe(23);
    expect(normaliseTimeOfDay(Number.NaN)).toBe(0);
  });
});

describe('writing a tab', () => {
  it('stores a weather, and removes the field for Automatic', () => {
    const rainy = withTabWeather(tab(), 'rain');
    expect(rainy.weather).toBe('rain');
    const auto = withTabWeather(rainy, null);
    expect('weather' in auto).toBe(false);
  });

  it('stores an hour in quarter hours, and removes the field for the cycle', () => {
    const held = withTabTimeOfDay(tab(), 20.1);
    expect(held.timeOfDay).toBe(20);
    const cycle = withTabTimeOfDay(held, null);
    expect('timeOfDay' in cycle).toBe(false);
  });

  it('hands back the same tab when nothing changes', () => {
    const t = tab({ weather: 'clouds', timeOfDay: 9 });
    expect(withTabWeather(t, 'clouds')).toBe(t);
    expect(withTabTimeOfDay(t, 9)).toBe(t);
    const plain = tab();
    expect(withTabWeather(plain, null)).toBe(plain);
    expect(withTabTimeOfDay(plain, null)).toBe(plain);
  });
});

describe('withSpaceSettingsOf (Copy to All Tabs)', () => {
  it('copies the floor, the weather and the time of day, and nothing else', () => {
    const source = tab({
      backgroundPattern: 'grass',
      weather: 'snow',
      timeOfDay: 21,
      font: 'serif',
    });
    const target = tab({ id: 'u', name: 'Garden', backgroundPattern: 'wood', font: 'mono' });
    const next = withSpaceSettingsOf(target, source);
    expect(next).toMatchObject({
      id: 'u',
      name: 'Garden',
      backgroundPattern: 'grass',
      weather: 'snow',
      timeOfDay: 21,
      font: 'mono',
    });
  });

  it('clears what the source leaves at its default', () => {
    const next = withSpaceSettingsOf(
      tab({ backgroundPattern: 'wood', weather: 'rain', timeOfDay: 3 }),
      tab(),
    );
    expect('backgroundPattern' in next).toBe(false);
    expect('weather' in next).toBe(false);
    expect('timeOfDay' in next).toBe(false);
  });

  it('hands back the same tab when it already matches', () => {
    const target = tab({ id: 'u', backgroundPattern: 'tiles', weather: 'clear' });
    expect(withSpaceSettingsOf(target, tab({ backgroundPattern: 'tiles', weather: 'clear' }))).toBe(
      target,
    );
  });
});
