'use client';

// Report a Bug in the footer (liveworkspace/docs/specs/007-community/bug-reports.md "Where it is"): a bug glyph alone,
// with the shared hover card, in every app's editor and Explorer bottom bar. The dialog's code loads the first time it
// opens (or when the button is pointed at or focused), so the footer carries a few hundred bytes. Mounted, it sends
// whatever this browser kept while offline, and again whenever the browser comes back online.
import { Suspense, lazy, useEffect, useState } from 'react';
import { HoverCard, lucideGlyph } from '@liveworkspace/ui';
import { lucideBug } from '@liveworkspace/icons/lucide';
import type { BugReportApp } from '../index';
import type { BugReporter } from './BugReportDialog';
import { flushQueue, readQueue } from './send';

const BugIcon = lucideGlyph(lucideBug, 16);

const loadDialog = () => import('./BugReportDialog');
const BugReportDialog = lazy(() => loadDialog().then((m) => ({ default: m.BugReportDialog })));

export function BugReportButton({
  app,
  base,
  reporter,
  appVersion,
  className,
}: {
  app: BugReportApp;
  /** The Community service's base (`…/api/community`). */
  base: string;
  reporter: BugReporter;
  appVersion?: string;
  /** The footer cluster's button classes (CHROME_BTN). */
  className: string;
}) {
  const [open, setOpen] = useState(false);
  const { getToken } = reporter;

  // The offline queue (bug-reports.md "Offline"): sent now when anything waits, and whenever the browser is back.
  useEffect(() => {
    const flush = () => {
      if (readQueue().length > 0) void flushQueue(getToken);
    };
    flush();
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, [getToken]);

  return (
    <>
      <HoverCard
        title="Report a Bug"
        description="Tell us what went wrong. Text on screen is blocked out of any screenshot."
      >
        <button
          type="button"
          aria-label="Report a Bug"
          aria-haspopup="dialog"
          data-bug-report-button=""
          className={className}
          onPointerEnter={() => void loadDialog()}
          onFocus={() => void loadDialog()}
          onClick={() => setOpen(true)}
        >
          <BugIcon />
        </button>
      </HoverCard>
      {open ? (
        <Suspense fallback={null}>
          <BugReportDialog
            app={app}
            base={base}
            reporter={reporter}
            appVersion={appVersion}
            onClose={() => setOpen(false)}
          />
        </Suspense>
      ) : null}
    </>
  );
}
