// Space Settings' glyphs (docs/specs/011-theme/space-settings.md): the screen's own mark (a sun over a tiled floor),
// one per section, one per weather, and Copy to All Tabs. Chrome glyphs: currentColor, decorative.
import {
  lucideCloud,
  lucideCloudRain,
  lucideCopy,
  lucideSnowflake,
  lucideSun,
  lucideSunMoon,
} from '@liveworkspace/icons/lucide';
import { Glyph, lucideGlyph } from '@livehuddle/ui';
import type { TabWeather } from '@livehuddle/document';
import type { ReactNode } from 'react';

/** A floor of tiles seen in perspective. */
export function FloorGlyph({ size = 18 }: { size?: number }) {
  return (
    <Glyph size={size} units={20}>
      <path d="M5.5 5h9l3 11h-15z" />
      <path d="M4 10.5h12M10 5v11M7.7 5l-1.3 11M12.3 5l1.3 11" />
    </Glyph>
  );
}

/** Space Settings: a sun over a floor of tiles. */
export function SpaceSettingsGlyph({ size = 18 }: { size?: number }) {
  return (
    <Glyph size={size} units={20}>
      <circle cx="10" cy="5" r="2.2" />
      <path d="M10 1v.6M5.6 5h.6M13.8 5h.6M6.9 1.9l.4.4M13.1 1.9l-.4.4" />
      <path d="M5.5 10h9l2.5 8h-14z" />
      <path d="M4.3 14h11.4M10 10v8" />
    </Glyph>
  );
}

/** Automatic weather: a sun half behind a cloud. */
export function AutoWeatherGlyph({ size = 20 }: { size?: number }) {
  return (
    <Glyph size={size} units={24}>
      <path d="M12 2v2M4.9 4.9l1.4 1.4M20 12h2M19.1 4.9l-1.4 1.4" />
      <path d="M15.9 13.1a4 4 0 00-6.6-4.4" />
      <path d="M13 22H7a5 5 0 114.9-6H13a3 3 0 010 6z" />
    </Glyph>
  );
}

export const WeatherSectionIcon = lucideGlyph(lucideCloudRain, 18);
export const NightDaySectionIcon = lucideGlyph(lucideSunMoon, 18);
export const CopyAllIcon = lucideGlyph(lucideCopy, 16);

const ClearIcon = lucideGlyph(lucideSun, 20);
const CloudsIcon = lucideGlyph(lucideCloud, 20);
const RainIcon = lucideGlyph(lucideCloudRain, 20);
const SnowIcon = lucideGlyph(lucideSnowflake, 20);

/** Each weather choice's glyph; null is Automatic. */
export function weatherGlyph(choice: TabWeather | null): ReactNode {
  switch (choice) {
    case null:
      return <AutoWeatherGlyph />;
    case 'clear':
      return <ClearIcon />;
    case 'clouds':
      return <CloudsIcon />;
    case 'rain':
      return <RainIcon />;
    case 'snow':
      return <SnowIcon />;
  }
}
