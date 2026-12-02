'use client';

// The header's scope toggle as one chip, below `lg` (HeaderScope.tsx; liveworkspace/docs/specs/010-site/site.md "The
// Explorer", Which app; first drawn for a phone's toolbar, Work Tracker 1516): the current scope's logo, its name and a
// chevron. A tap opens a sheet of the two scopes, the current one ticked. Its name truncates before the header would
// wrap, and on the narrowest phones (below 400px) only the logo shows.

import { useState } from 'react';
import type { AppScope } from '@liveworkspace/ui';
import type { Choice } from '../ui/ChoiceSheet';
import { LazyChoiceSheet, preloadChoiceSheet } from '../ui/lazy-choice-sheet';
import { CaretDownIcon } from '../ui/icons';
import { siteOf } from '../words';
import { useExplorer } from './context';
import { useHostExtras } from './host';
import { TOOLBAR_CONTROL } from '../ui/classes';

export function ScopeChip() {
  const { app, filter, setFilter, renderAppLogo } = useExplorer();
  const { allLabel } = useHostExtras();
  const [open, setOpen] = useState(false);
  const choices: [Choice<AppScope>, Choice<AppScope>] = [
    { value: 'app', label: siteOf(app).name, logo: renderAppLogo?.(app) },
    { value: 'all', label: allLabel, logo: renderAppLogo?.('all') },
  ];
  const current = filter === 'all' ? choices[1] : choices[0];
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Show: ${current.label}`}
        data-scope-chip={current.value}
        onPointerDown={() => void preloadChoiceSheet()}
        onFocus={() => void preloadChoiceSheet()}
        onClick={() => setOpen(true)}
        className={`${TOOLBAR_CONTROL} min-w-0 max-w-[11rem] gap-1.5 px-2.5 text-sm font-medium`}
      >
        {current.logo ? (
          <span aria-hidden className="inline-flex shrink-0 [&_svg]:size-4">
            {current.logo}
          </span>
        ) : null}
        <span className={`min-w-0 truncate ${current.logo ? 'max-[399px]:sr-only' : ''}`}>
          {current.label}
        </span>
        <span aria-hidden className="inline-flex shrink-0 text-slate-400">
          <CaretDownIcon />
        </span>
      </button>
      <LazyChoiceSheet
        open={open}
        title="Show"
        choices={choices}
        value={filter}
        onPick={setFilter}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
