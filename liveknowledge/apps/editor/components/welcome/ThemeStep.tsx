'use client';

// Step 1, Choose a Theme (docs/specs/030-knowledgebase/welcome-wizard.md): every theme Knowledgebase Style's Colours
// lists, each a small live page of writing in that theme, the knowledgebase's own typefaces and the reader's light or
// dark (the Colours panel's cards). Native radios in one group: the arrow keys move and choose, one click picks.
import { useId, useMemo } from 'react';
import type { KnowledgeStyle } from '@liveknowledge/document';
import { builtMarkup, htmlProps } from '@liveworkspace/trusted-types';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { LISTED_THEMES, withTheme } from '@/lib/knowledge-style/knowledge-looks';
import { themeName } from '@/lib/knowledge-style/knowledge-style-words';
import { lookPagePreview } from '@/lib/knowledge-style/look-page-preview';

const CARD =
  'group/theme relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-white text-left transition-[border-color,box-shadow,transform] duration-short motion-reduce:transition-none has-[:disabled]:cursor-not-allowed dark:bg-slate-900';
const CARD_ON =
  'border-brand-500 shadow-[0_0_0_3px] shadow-brand-500/20 dark:border-brand-400 dark:shadow-brand-400/25';
const CARD_OFF =
  'border-slate-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md hover:shadow-slate-900/5 motion-reduce:hover:translate-y-0 dark:border-slate-700 dark:hover:border-slate-500';

export function ThemeStep({
  style,
  theme,
  labelledBy,
  disabled,
  onPick,
}: {
  /** The knowledgebase's style as saved: its typefaces and heading style draw every card. */
  style: KnowledgeStyle;
  theme: string;
  labelledBy: string;
  disabled: boolean;
  onPick: (theme: string) => void;
}) {
  const name = useId();
  const { appearance } = useAppearance();
  // One drawing a theme, made once a style and appearance: a pick re-renders the marks, never the pictures.
  const previews = useMemo(
    () => new Map(LISTED_THEMES.map((t) => [t, lookPagePreview(withTheme(style, t), appearance)])),
    [style, appearance],
  );
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3"
      data-welcome-themes=""
    >
      {LISTED_THEMES.map((id) => {
        const on = id === theme;
        const preview = previews.get(id)!;
        return (
          <label key={id} className={`${CARD} ${on ? CARD_ON : CARD_OFF}`} data-welcome-theme={id}>
            <input
              type="radio"
              name={name}
              value={id}
              checked={on}
              disabled={disabled}
              onChange={() => onPick(id)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className="block aspect-[220/84] w-full overflow-hidden [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
              style={{ backgroundColor: preview.paper }}
              {...htmlProps(builtMarkup(preview.markup))}
            />
            <span
              className={`flex min-h-10 items-center gap-2 border-t px-2.5 py-1.5 text-[13px] font-semibold ${
                on
                  ? 'border-brand-100 bg-brand-50 text-slate-900 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-slate-50'
                  : 'border-slate-100 text-slate-800 dark:border-slate-800 dark:text-slate-100'
              }`}
            >
              <span className="min-w-0 flex-1 truncate">{themeName(id)}</span>
              <span
                aria-hidden
                className={`flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-short motion-reduce:transition-none ${
                  on
                    ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-600 dark:bg-brand-600'
                    : 'border-slate-300 dark:border-slate-600'
                }`}
              >
                {on ? (
                  <svg
                    viewBox="0 0 16 16"
                    className="size-2.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.8"
                  >
                    <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : null}
              </span>
            </span>
            {/* The keyboard's focus, ringed round the whole card. */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-xl peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600"
            />
          </label>
        );
      })}
    </div>
  );
}
