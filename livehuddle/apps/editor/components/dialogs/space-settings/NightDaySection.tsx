'use client';

// Space Settings' Night & Day section (docs/specs/011-theme/space-settings.md "The screen"): the Night & Day Cycle
// switch (on: each viewer's own clock) and, with it off, the Time of Day slider that holds the tab at one time for
// everyone, its track the sky through the day and its readout the time and the look.
import { useId } from 'react';
import { SwitchRow } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { TIME_OF_DAY_STEP } from '@livehuddle/document';
import { SKY_TRACK_GRADIENT, clockTime, timeOfDayReadout } from '@/lib/space-settings';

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
  const cycle = timeOfDay === null;
  const sliderId = useId();
  return (
    <div className="flex flex-col gap-4">
      <SwitchRow
        checked={cycle}
        onChange={onSetCycle}
        aria-label="Night & Day Cycle"
        className="w-full cursor-pointer rounded-xl border border-slate-200 px-3 py-3 text-left hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60"
      >
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Night &amp; Day Cycle
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {cycle
              ? 'On: the light follows each person’s own clock, from morning to night.'
              : 'Off: the tab stays at one time of day for everyone.'}
          </span>
        </span>
      </SwitchRow>
      {timeOfDay !== null ? (
        <div className="rounded-xl border border-slate-200 px-3 py-3 dark:border-slate-700">
          <div className="flex items-baseline justify-between gap-3">
            <label
              htmlFor={sliderId}
              className="text-sm font-semibold text-slate-800 dark:text-slate-100"
            >
              Time of Day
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
