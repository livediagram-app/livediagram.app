'use client';

// The welcome wizard's steps (docs/specs/030-knowledgebase/welcome-wizard.md "The modal"): each step's number and
// name, the current one marked, the ones before it ticked. Every step already holds a value, so each name is a button
// that goes straight to it.
import { STEP_NAMES, type WelcomeStep } from '@/lib/knowledge-welcome/welcome-words';

function Tick() {
  return (
    <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.4">
      <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function WelcomeStepRow({
  steps,
  at,
  disabled,
  onGo,
}: {
  steps: readonly WelcomeStep[];
  at: number;
  disabled: boolean;
  onGo: (index: number) => void;
}) {
  return (
    <ol
      aria-label="Steps"
      className="flex shrink-0 items-center gap-1 border-b border-slate-100 px-3 py-2 sm:px-5 dark:border-slate-800"
      data-welcome-steps=""
    >
      {steps.map((step, index) => {
        const current = index === at;
        const done = index < at;
        return (
          <li key={step} className="flex min-w-0 items-center gap-1">
            {index > 0 ? (
              <span
                aria-hidden
                className={`h-px w-3 shrink-0 sm:w-6 ${
                  done || current
                    ? 'bg-brand-300 dark:bg-brand-500/60'
                    : 'bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ) : null}
            <button
              type="button"
              aria-current={current ? 'step' : undefined}
              disabled={disabled}
              onClick={() => onGo(index)}
              data-welcome-step={step}
              className={`group flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2 text-[13px] font-medium transition-colors duration-micro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed sm:min-h-9 ${
                current
                  ? 'text-slate-900 dark:text-slate-50'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <span
                aria-hidden
                className={`flex size-[22px] shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums transition-colors duration-short motion-reduce:transition-none ${
                  current
                    ? 'bg-brand-700 text-white shadow-[0_0_0_3px] shadow-brand-500/20 dark:bg-brand-600'
                    : done
                      ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-200'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {done ? <Tick /> : <span className="text-optical-centre">{index + 1}</span>}
              </span>
              {/* On a phone only the current step is named; the others keep their number or tick. */}
              <span className={current ? 'truncate' : 'truncate max-[440px]:sr-only'}>
                {STEP_NAMES[step]}
              </span>
              {done ? <span className="sr-only">, done</span> : null}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
