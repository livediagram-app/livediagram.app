// What a tab's Space Settings do to its sky (docs/specs/008-canvas/sky-and-weather.md "The tab's setting first";
// docs/specs/011-theme/space-settings.md): the hour the light is worked out for, and the weather that falls. A review
// pin beats everything, then each viewer's Always Daylight for the hour, then the tab's own setting, then the clock or
// the shared spell. Pure: no three.js, no DOM.
import type { TabWeather } from '@livehuddle/document';
import { DAY_HOUR, localHour } from './time-of-day';
import { weatherAt, type Weather, type WeatherKind } from './weather';

const CLEAR: Weather = { kind: 'clear', amount: 0 };

/** The hour the light is worked out for. */
export function skyHour({
  pinned,
  alwaysDaylight,
  fixed,
  now,
}: {
  pinned?: number | undefined;
  alwaysDaylight: boolean;
  fixed: number | null;
  now: Date;
}): number {
  if (pinned !== undefined) return pinned;
  if (alwaysDaylight) return DAY_HOUR;
  return fixed ?? localHour(now);
}

/** The weather now: none under reduced motion, a fixed one at full strength, else the tab's shared spell. */
export function tabWeatherAt({
  setting,
  pinned,
  spaceId,
  utcMs,
  reduced,
}: {
  setting: TabWeather | null;
  pinned?: WeatherKind | undefined;
  spaceId: string;
  utcMs: number;
  reduced: boolean;
}): Weather {
  if (reduced) return CLEAR;
  const fixed = pinned ?? setting;
  if (fixed) return fixed === 'clear' ? CLEAR : { kind: fixed, amount: 1 };
  return weatherAt(spaceId, utcMs, false);
}
