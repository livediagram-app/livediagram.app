'use client';

// Space Settings' Weather section (docs/specs/011-theme/space-settings.md "The screen"): Automatic, then the four
// fixed weathers, as tiles with glyphs, the tab's choice ringed. A pick applies at once; the one already set does
// nothing.
import type { TabWeather } from '@livehuddle/document';
import { WEATHER_CHOICES } from '@/lib/space-settings';
import { weatherGlyph } from './space-settings-glyphs';

export function WeatherSection({
  current,
  onPick,
}: {
  // The tab's fixed weather, null for Automatic.
  current: TabWeather | null;
  onPick: (weather: TabWeather | null) => void;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Weather">
      {WEATHER_CHOICES.map((choice) => {
        const picked = current === choice.id;
        return (
          <li key={choice.id ?? 'auto'}>
            <button
              type="button"
              aria-pressed={picked}
              data-weather-choice={choice.id ?? 'auto'}
              onClick={() => {
                if (!picked) onPick(choice.id);
              }}
              className={`flex h-full w-full cursor-pointer flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                picked
                  ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/10 dark:ring-brand-400'
                  : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-800/60'
              }`}
            >
              <span
                aria-hidden
                className={
                  picked
                    ? 'text-brand-700 dark:text-brand-300'
                    : 'text-slate-500 dark:text-slate-400'
                }
              >
                {weatherGlyph(choice.id)}
              </span>
              <span
                className={`text-sm font-semibold ${
                  picked
                    ? 'text-brand-700 dark:text-brand-200'
                    : 'text-slate-800 dark:text-slate-100'
                }`}
              >
                {choice.label}
              </span>
              <span className="text-xs leading-snug text-slate-500 dark:text-slate-400">
                {choice.description}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
