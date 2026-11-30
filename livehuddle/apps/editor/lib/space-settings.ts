// Space Settings' words (docs/specs/011-theme/space-settings.md): the weather choices, how the Time of Day slider
// reads, its sky-coloured track, and the Copy to All Tabs toast. Pure: no DOM. Who may open it is
// ./space-settings-access, kept apart so the editor's first load carries no sky tables.
import type { TabWeather } from '@livehuddle/document';
import type { StyleAllOutcome } from '@liveworkspace/workbench/lib/tab-style-to-all';
import { mixColour, skyLookAt, type SkyKeyName } from '@/lib/real-3d/time-of-day';

export type WeatherChoice = { id: TabWeather | null; label: string; description: string };

/** The Weather section's tiles, in order: Automatic first (no setting), then the four fixed weathers. */
export const WEATHER_CHOICES: readonly WeatherChoice[] = [
  {
    id: null,
    label: 'Automatic',
    description: 'Comes and goes: mostly clear, now and then cloud or rain, snow in December.',
  },
  { id: 'clear', label: 'Clear', description: 'Always a clear sky.' },
  { id: 'clouds', label: 'Cloudy', description: 'Cloud shadows always drift over the ground.' },
  { id: 'rain', label: 'Rain', description: 'Always raining outdoors, never inside a room.' },
  { id: 'snow', label: 'Snow', description: 'Always snowing outdoors, in any month.' },
];

const LOOK_NAMES: Record<SkyKeyName, string> = {
  night: 'Night',
  morning: 'Morning',
  day: 'Day',
  evening: 'Golden Evening',
  dusk: 'Dusk',
};

/** An hour on the 24 hour clock: 18.5 is `18:30`. */
export function clockTime(hour: number): string {
  const minutes = Math.round((((hour % 24) + 24) % 24) * 60);
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** The slider's readout: the time and the look it falls in (`18:30, Golden Evening`). */
export function timeOfDayReadout(hour: number): string {
  return `${clockTime(hour)}, ${LOOK_NAMES[skyLookAt(hour).name]}`;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** The Time of Day track: the sky's colour through the day, deepened toward navy as night falls. Built once. */
export const SKY_TRACK_GRADIENT = `linear-gradient(to right, ${Array.from(
  { length: 25 },
  (_, h) => {
    const look = skyLookAt(h);
    return `${hex(mixColour(look.skyColour, 0x0b1530, look.night * 0.75))} ${(h / 24) * 100}%`;
  },
).join(', ')})`;

/** The toast after Copy to All Tabs: how many tabs took this tab's settings, and which kept their own. */
export function spaceSettingsCopyMessage({ styled, locked, unloaded }: StyleAllOutcome): string {
  const tabs = (n: number, kind = '') => `${n} ${kind}${n === 1 ? 'tab' : 'tabs'}`;
  const own = (n: number) => (n === 1 ? 'its own' : 'their own');
  const parts = [
    styled === 0
      ? 'No other tab took these Space Settings.'
      : `Copied this tab’s Space Settings to ${tabs(styled, 'other ')}.`,
  ];
  if (locked > 0) parts.push(`${tabs(locked, 'locked ')} kept ${own(locked)}.`);
  if (unloaded > 0) parts.push(`${tabs(unloaded)} couldn’t load and kept ${own(unloaded)}.`);
  return parts.join(' ');
}
