'use client';

// The Explorer's Google Drive marks (liveworkspace/docs/specs/005-drive/drive.md "The Explorer shows each item's sync"): beside an
// item's Updated time, a small cloud saying where it stands with Drive; beside its name, the unseen-folder mark when its file sits in a
// Drive folder liveworkspace can't see (that mark instead of the cloud). Only items the service mirrors carry
// either: it answers marks for the person's own work alone. And, while Google refuses the stored grant, a quiet
// banner with Reconnect.
import { useState, type ReactNode } from 'react';
import { Tooltip } from '@liveworkspace/ui';
import { ToastCard, ToastNotice } from '@liveworkspace/ui/toast';
import { driveConnectUrl, withCloudSyncOpen } from '@liveworkspace/drive/client';
import type { DriveMarkState } from '@liveworkspace/drive';
import type { RenderItemMark } from '../types';
import { Glyph } from '../ui/icons';
import type { DriveMarks } from './useDriveMarks';
import { useBrowserValue } from '../ui/useChanged';

const DRIVE_MARK_LABEL: Record<DriveMarkState, string> = {
  synced: 'Synced to Google Drive',
  waiting: 'Waiting to sync to Google Drive',
  syncing: 'Syncing to Google Drive…',
  failed: 'Couldn’t sync to Google Drive. Trying again automatically.',
};
const DRIVE_NOTICE_LABEL = 'Moved to a Drive folder liveworkspace can’t see.';

// Lucide's cloud glyphs (cloud-check, cloud-upload, cloud-sync, cloud-alert), on their 24-unit grid, split into the
// cloud, which stays as quiet as the metadata beside it, and the symbol on it, which alone takes a colour.
const CLOUD: Record<DriveMarkState, string> = {
  synced: 'M5.516 16.07A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 3.501 7.327',
  waiting: 'M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242',
  syncing: 'M20.996 15.251A4.5 4.5 0 0 0 17.495 8h-1.79a7 7 0 1 0-12.709 5.607',
  failed: 'M8.128 16.949A7 7 0 1 1 15.71 8h1.79a1 1 0 0 1 0 9h-1.642',
};
const SYMBOL: Record<DriveMarkState, readonly string[]> = {
  synced: ['m17 15-5.5 5.5L9 18'],
  waiting: ['M12 13v8', 'm8 17 4-4 4 4'],
  syncing: [
    'm17 18-1.535 1.605a5 5 0 0 1-8-1.5',
    'M17 22v-4h-4',
    'M7 10v4h4',
    'm7 14 1.535-1.605a5 5 0 0 1 8 1.5',
  ],
  failed: ['M12 12v4', 'M12 20h.01'],
};
const ACCENT: Record<DriveMarkState, string> = {
  synced: 'text-emerald-600 dark:text-emerald-400',
  waiting: 'text-blue-600 dark:text-blue-400',
  // Pulsing while it runs; still with reduced motion.
  syncing: 'text-blue-600 dark:text-blue-400 animate-pulse motion-reduce:animate-none',
  failed: 'text-amber-600 dark:text-amber-400',
};

// Lucide's folder-lock.
const FOLDER_LOCK = [
  'M10 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v2.5',
  'M20 17v-2a2 2 0 1 0-4 0v2',
] as const;

function DriveSyncMark({ state }: { state: DriveMarkState }) {
  const label = DRIVE_MARK_LABEL[state];
  return (
    <Tooltip label={label}>
      <span
        role="img"
        tabIndex={0}
        aria-label={label}
        data-drive-mark={state}
        className="inline-flex size-4 shrink-0 items-center justify-center rounded-sm text-slate-400 focus-visible:outline-2 focus-visible:outline-brand-500"
      >
        <Glyph size={14} units={24}>
          <path d={CLOUD[state]} />
          <g className={ACCENT[state]}>
            {SYMBOL[state].map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        </Glyph>
      </span>
    </Tooltip>
  );
}

function DriveNoticeMark() {
  return (
    <Tooltip label={DRIVE_NOTICE_LABEL}>
      <span
        role="img"
        tabIndex={0}
        aria-label={DRIVE_NOTICE_LABEL}
        data-drive-notice=""
        className="inline-flex shrink-0 items-center rounded-sm text-amber-600 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-amber-400"
      >
        <Glyph size={13} units={24}>
          <rect x={14} y={17} width={8} height={5} rx={1} />
          {FOLDER_LOCK.map((d) => (
            <path key={d} d={d} />
          ))}
        </Glyph>
      </span>
    </Tooltip>
  );
}

/** The host's own marks with Drive's after them: the notice beside the name, else the cloud beside the time. */
export function withDriveMarks(
  host: RenderItemMark | undefined,
  marks: DriveMarks,
): RenderItemMark | undefined {
  if (marks.byId.size === 0) return host;
  return (item, at) => {
    const own = host?.(item, at) ?? null;
    const mark = marks.byId.get(item.id);
    if (!mark) return own;
    const drive: ReactNode =
      at === 'title' ? (
        mark.notice ? (
          <DriveNoticeMark />
        ) : null
      ) : mark.notice ? null : (
        <DriveSyncMark state={mark.state} />
      );
    if (!drive) return own;
    return own ? (
      <>
        {own}
        {drive}
      </>
    ) : (
      drive
    );
  };
}

// Closed for this browser tab's session: the connection still needs reconnecting, and Cloud Sync still says so.
const DISMISS_KEY = 'liveworkspace:drive-reconnect-banner-dismissed';

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

/** The quiet banner while Google refuses the stored grant (liveworkspace/docs/specs/005-drive/drive.md "Tokens"): bottom-left,
 *  dismissible for the session. Nothing is deleted meanwhile. */
export function DriveReconnectBanner({
  workspaceOrigin,
  settingsParam = 'profile',
}: {
  workspaceOrigin: string;
  // How this page's Settings deep link names Account > Profile, to come back with Cloud Sync open.
  settingsParam?: string;
}) {
  // Read after the first paint, so a prerendered page and the browser agree.
  const stored = useBrowserValue(readDismissed, true);
  const [closed, setDismissed] = useState(false);
  if (stored || closed) return null;
  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // A convenience only.
    }
    setDismissed(true);
  };
  // A notice in the toast stack, bottom centre, where every toast sits (toasts.md "One place for everything that pops
  // up"), not a card of its own in the corner.
  return (
    <ToastNotice hold={false}>
      <ToastCard
        tone="warning"
        data-drive-reconnect=""
        message="Google Drive sync is paused."
        actions={[
          {
            label: 'Reconnect',
            // Drawn only after the first paint (dismissed until then), so the page's own address is known here.
            href: driveConnectUrl(
              workspaceOrigin,
              withCloudSyncOpen(window.location.href, settingsParam),
            ),
            primary: true,
          },
        ]}
        onClose={dismiss}
      />
    </ToastNotice>
  );
}
