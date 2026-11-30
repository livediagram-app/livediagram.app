'use client';

// Space Settings' Night & Day section (docs/specs/011-theme/space-settings.md "The screen"): tiles for Follow the Clock
// (each viewer's own clock) and the moments a tab can be held at for everyone (Sunrise, Day, Sunset, Dusk, Night), each
// showing its sky; with a moment held, the Time of Day slider fine-tunes it, its track the sky through the day and its
// readout the time and the look.
import { useId } from 'react';
import { Callout } from '@liveworkspace/ui/callout';
import { TIME_OF_DAY_STEP } from '@livehuddle/document';
import {
  SKY_TRACK_GRADIENT,
  TIME_CHOICES,
  clockTime,
  skySlice,
  timeOfDayReadout,
} from '@/lib/space-settings';

export function NightDaySection({
  timeOfDay,
  alwaysDaylight,
  onSetCycle,
  onSetTimeOfDay,
}: {
  // The tab's fixed hour, null while the cycle runs.
  timeOfDay: number | null;
  // This viewer's own Always Daylight (Settings > Appearance): they see Day whatever the tab says.
  alwaysDaylight: boolean;
  onSetCycle: (on: boolean) => void;
  onSetTimeOfDay: (hour: number) => void;
}) {
  const sliderId = useId();
  return (
    <div className="flex flex-col gap-4">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Times of day">
        {TIME_CHOICES.map((choice) => {
          const picked = choice.hour === timeOfDay;
          return (
            <li key={choice.hour ?? 'cycle'}>
              <button
                type="button"
                aria-pressed={picked}
                data-time-choice={choice.hour ?? 'cycle'}
                onClick={() => {
                  if (picked) return;
                  if (choice.hour === null) onSetCycle(true);
                  else onSetTimeOfDay(choice.hour);
                }}
                className={`flex h-full w-full cursor-pointer flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  picked
                    ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/10 dark:ring-brand-400'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-800/60'
                }`}
              >
                <span
                  aria-hidden
                  className="h-6 w-full rounded-md ring-1 ring-slate-300/70 ring-inset dark:ring-slate-600"
                  style={{
                    background: choice.hour === null ? SKY_TRACK_GRADIENT : skySlice(choice.hour),
                  }}
                />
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
      {timeOfDay !== null ? (
        <div className="rounded-xl border border-slate-200 px-3 py-3 dark:border-slate-700">
          <div className="flex items-baseline justify-between gap-3">
            <label
              htmlFor={sliderId}
              className="text-sm font-semibold text-slate-800 dark:text-slate-100"
            >
              Exact Time
            </label>
            <span
              data-time-of-day-readout=""
              className="text-sm font-medium tabular-nums text-brand-700 dark:text-brand-300"
            >
              {timeOfDayReadout(timeOfDay)}
            </span>
          </div>
          <input
            id={sliderId}
            type="range"
            min={0}
            max={24 - TIME_OF_DAY_STEP}
            step={TIME_OF_DAY_STEP}
            value={timeOfDay}
            aria-valuetext={timeOfDayReadout(timeOfDay)}
            onChange={(e) => onSetTimeOfDay(Number(e.target.value))}
            className="mt-3 h-3 w-full cursor-pointer appearance-none rounded-full accent-brand-500 ring-1 ring-slate-300 ring-inset dark:ring-slate-600"
            style={{ background: SKY_TRACK_GRADIENT }}
          />
          <div
            aria-hidden
            className="mt-1 flex justify-between text-[10px] tabular-nums text-slate-500 dark:text-slate-400"
          >
            {[0, 6, 12, 18].map((h) => (
              <span key={h}>{clockTime(h)}</span>
            ))}
            <span>{clockTime(24 - TIME_OF_DAY_STEP)}</span>
          </div>
        </div>
      ) : null}
      {alwaysDaylight ? (
        <div data-always-daylight-note="">
          <Callout tone="info">
            You have Always Daylight on in Settings, so you see Day here. Everyone else sees this
            tab’s setting.
          </Callout>
        </div>
      ) : null}
      <p className="text-xs text-slate-500 dark:text-slate-400">
        The light shows in the 3D view: lamps and windows light up after dark.
      </p>
    </div>
  );
}
