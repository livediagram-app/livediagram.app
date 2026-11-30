import { describe, expect, it } from 'vitest';
import { skyHour, tabWeatherAt } from './sky-settings';
import { DAY_HOUR } from './time-of-day';
import { SPELL_MS, spellKind, weatherAt } from './weather';

// A tab's Space Settings in the sky (docs/specs/011-theme/blueprints/space-settings.md "Testing").
const at = (h: number, m = 0) => new Date(2026, 10, 30, h, m);

describe('skyHour', () => {
  it('follows the clock when the tab has no fixed hour (the cycle)', () => {
    expect(skyHour({ alwaysDaylight: false, fixed: null, now: at(22, 30) })).toBe(22.5);
  });

  it("holds the tab's fixed hour whatever the clock says", () => {
    expect(skyHour({ alwaysDaylight: false, fixed: 19, now: at(8) })).toBe(19);
    expect(skyHour({ alwaysDaylight: false, fixed: 0, now: at(12) })).toBe(0);
  });

  it("lets a viewer's Always Daylight and a review pin win", () => {
    expect(skyHour({ alwaysDaylight: true, fixed: 22, now: at(23) })).toBe(DAY_HOUR);
    expect(skyHour({ pinned: 6, alwaysDaylight: true, fixed: 22, now: at(23) })).toBe(6);
  });
});

describe('tabWeatherAt', () => {
  const spaceId = 'tab-1';
  it('is the shared spell when Automatic', () => {
    const utcMs = Date.UTC(2026, 5, 1, 10);
    expect(tabWeatherAt({ setting: null, spaceId, utcMs, reduced: false })).toEqual(
      weatherAt(spaceId, utcMs, false),
    );
  });

  it('holds a fixed weather at full strength, snow in any month', () => {
    // A June spell that the spell table makes clear still rains or snows when the tab says so.
    let spell = Math.floor(Date.UTC(2026, 5, 1) / SPELL_MS);
    while (spellKind(spaceId, spell) !== 'clear') spell++;
    const utcMs = spell * SPELL_MS + 60_000;
    expect(tabWeatherAt({ setting: 'rain', spaceId, utcMs, reduced: false })).toEqual({
      kind: 'rain',
      amount: 1,
    });
    expect(tabWeatherAt({ setting: 'snow', spaceId, utcMs, reduced: false })).toEqual({
      kind: 'snow',
      amount: 1,
    });
    expect(tabWeatherAt({ setting: 'clouds', spaceId, utcMs, reduced: false }).kind).toBe('clouds');
  });

  it('keeps Clear clear when the spell would rain', () => {
    let spell = 0;
    while (spellKind(spaceId, spell) !== 'rain') spell++;
    const utcMs = spell * SPELL_MS + SPELL_MS / 2;
    expect(weatherAt(spaceId, utcMs, false).kind).toBe('rain');
    expect(tabWeatherAt({ setting: 'clear', spaceId, utcMs, reduced: false })).toEqual({
      kind: 'clear',
      amount: 0,
    });
  });

  it('shows nothing under reduced motion, and a review pin beats the setting', () => {
    const utcMs = Date.UTC(2026, 5, 1);
    expect(tabWeatherAt({ setting: 'rain', spaceId, utcMs, reduced: true }).kind).toBe('clear');
    expect(
      tabWeatherAt({ setting: 'rain', pinned: 'snow', spaceId, utcMs, reduced: false }).kind,
    ).toBe('snow');
  });
});
