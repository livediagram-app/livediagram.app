import { describe, expect, it } from 'vitest';
import {
  SKY_TRACK_GRADIENT,
  TIME_CHOICES,
  WEATHER_CHOICES,
  clockTime,
  skySlice,
  spaceSettingsCopyMessage,
  timeOfDayReadout,
} from './space-settings';
import { canChangeSpaceSettings } from './space-settings-access';

// Space Settings' rules and words (docs/specs/011-theme/blueprints/space-settings.md "Testing").
describe('canChangeSpaceSettings (share roles)', () => {
  it('is an Editor’s alone', () => {
    expect(canChangeSpaceSettings({ level: 'edit', readOnly: false })).toBe(true);
  });
  it('is never a Participant’s or a Viewer’s, nor a read-only Editor session’s', () => {
    expect(canChangeSpaceSettings({ level: 'participate', readOnly: true })).toBe(false);
    expect(canChangeSpaceSettings({ level: 'participate', readOnly: false })).toBe(false);
    expect(canChangeSpaceSettings({ level: 'view', readOnly: true })).toBe(false);
    expect(canChangeSpaceSettings({ level: 'edit', readOnly: true })).toBe(false);
  });
});

describe('the weather choices', () => {
  it('lists Automatic first, then the four fixed weathers', () => {
    expect(WEATHER_CHOICES.map((c) => c.id)).toEqual([null, 'clear', 'clouds', 'rain', 'snow']);
  });
});

describe('the Time of Day readout', () => {
  it('reads the time on the 24 hour clock and the look it falls in', () => {
    expect(clockTime(0)).toBe('00:00');
    expect(clockTime(6.75)).toBe('06:45');
    expect(timeOfDayReadout(13)).toBe('13:00, Day');
    expect(timeOfDayReadout(18.5)).toBe('18:30, Golden Evening');
    expect(timeOfDayReadout(23)).toBe('23:00, Night');
    expect(timeOfDayReadout(6.5)).toBe('06:30, Morning');
    expect(timeOfDayReadout(20)).toBe('20:00, Dusk');
  });

  it('paints the track with a colour for every hour round the clock', () => {
    expect(SKY_TRACK_GRADIENT.startsWith('linear-gradient(to right, #')).toBe(true);
    expect(SKY_TRACK_GRADIENT.match(/#[0-9a-f]{6} /g)).toHaveLength(25);
  });
});

describe('spaceSettingsCopyMessage', () => {
  it('says how many tabs took the settings and which kept their own', () => {
    expect(spaceSettingsCopyMessage({ styled: 3, locked: 0, unloaded: 0 })).toBe(
      'Copied this tab’s Space Settings to 3 other tabs.',
    );
    expect(spaceSettingsCopyMessage({ styled: 1, locked: 0, unloaded: 1 })).toBe(
      'Copied this tab’s Space Settings to 1 other tab. 1 tab couldn’t load and kept its own.',
    );
    expect(spaceSettingsCopyMessage({ styled: 0, locked: 2, unloaded: 0 })).toBe(
      'No other tab took these Space Settings. 2 locked tabs kept their own.',
    );
  });
});

describe('the Night & Day moments', () => {
  it('follow the clock first, then hold Sunrise, Day, Sunset, Dusk and Night on their looks', () => {
    expect(TIME_CHOICES.map((c) => c.label)).toEqual([
      'Follow the Clock',
      'Sunrise',
      'Day',
      'Sunset',
      'Dusk',
      'Night',
    ]);
    expect(TIME_CHOICES[0]!.hour).toBeNull();
    expect(TIME_CHOICES.slice(1).map((c) => timeOfDayReadout(c.hour!))).toEqual([
      '06:30, Morning',
      '12:00, Day',
      '18:30, Golden Evening',
      '20:00, Dusk',
      '23:00, Night',
    ]);
    // Night's slice runs past midnight without a gap.
    expect(skySlice(23)).toMatch(/^linear-gradient\(to right(, #[0-9a-f]{6}){3}\)$/);
  });
});
