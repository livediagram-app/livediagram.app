import { lucideCalendarCheck, lucideColumns2, lucideScale } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livediagram/ui';

// How the comparisons are written (packages/comparisons/README.md "Golden rule, plus a fairness rule"), each a
// rule every page keeps, so nothing here promises more than the pages do.
const PRINCIPLES = [
  {
    Icon: lucideGlyph(lucideScale, 20),
    title: 'Fair to the other tool',
    body: 'Every comparison has a section on where the other tool is the better pick, with real reasons to choose it.',
  },
  {
    Icon: lucideGlyph(lucideColumns2, 20),
    title: 'On its own ground',
    body: 'Each tool is compared at the job it does, side by side in a table, with the questions people ask when they switch.',
  },
  {
    Icon: lucideGlyph(lucideCalendarCheck, 20),
    title: 'Reviewed and dated',
    body: 'Every page names the day it was last reviewed, and describes other tools by their positioning, not prices that change.',
  },
];

export function ComparePrinciples() {
  return (
    <section aria-labelledby="how-we-compare" className="mt-20 sm:mt-28">
      <p className="text-sm font-semibold tracking-[.18em] text-slate-500 uppercase dark:text-slate-400">
        How we compare
      </p>
      <h2
        id="how-we-compare"
        className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
      >
        Honest, so you can choose.
      </h2>
      <ul className="mt-10 grid gap-4 sm:grid-cols-3">
        {PRINCIPLES.map(({ Icon, title, body }) => (
          <li
            key={title}
            className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/70"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
              <Icon />
            </span>
            <h3 className="mt-5 font-semibold text-slate-900 dark:text-white">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {body}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
