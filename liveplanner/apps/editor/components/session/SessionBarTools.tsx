'use client';

// AI and Style in a Session tab's action bar (docs/specs/026-plan/session-tabs.md "The action bar"): the tab's tools,
// moved out of the bottom-right cluster into the bar while it is on screen, in line with its buttons. At the bar's
// end after a hairline (`placement="end"`), or, on a phone, as small icon buttons at the end of the "Moves to" line
// (`placement="line"`), so the controls row keeps its room for the fill button. The bar claims them
// (useClaimSessionBarTools) wherever it draws them.
import { SparkleIcon } from '@liveworkspace/ui';
import { HoverCard, ThemeLookIcon } from '@liveplanner/ui';
import { PHONE_HIDDEN, compact } from './session-bar-styles';
import { openSessionBarStyle, toggleSessionBarAi, useSessionBarTools } from './session-bar-tools';

const END = compact;
// On a phone's "Moves to" line: 40 by 32, reaching 44 px tall to tap without crowding its neighbour.
const LINE =
  'touch-target-y relative inline-flex h-8 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';
const PRESSED =
  '!border-brand-300 !bg-brand-50 !text-brand-700 dark:!border-brand-500/60 dark:!bg-brand-500/20 dark:!text-brand-100';

export function SessionBarTools({ placement = 'end' }: { placement?: 'end' | 'line' }) {
  const tools = useSessionBarTools();
  if (!tools.ai && !tools.style) return null;
  const line = placement === 'line';
  const base = line ? LINE : END;
  return (
    <div
      role="group"
      aria-label="Tab tools"
      // A second press on AI closes its panel through the toggle, not the panel's outside press (ClusterStrip's mark).
      data-dock-button=""
      data-session-bar-tools={placement}
      className={`flex shrink-0 items-center ${line ? 'gap-1.5' : 'ml-auto gap-2 border-l border-slate-200 pl-2 dark:border-slate-700'}`}
    >
      {tools.ai ? (
        <HoverCard
          title="AI"
          description="Ask about this tab, or tell AI what to change on it."
          disabled={tools.aiOpen}
        >
          <button
            type="button"
            data-tour-id="plan-ai"
            aria-label="Open AI"
            aria-expanded={tools.aiOpen}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => toggleSessionBarAi(e.currentTarget)}
            className={`${base} ${tools.aiOpen ? PRESSED : ''}`}
          >
            <SparkleIcon size={line ? 15 : 16} aria-hidden />
            {line ? null : <span className={PHONE_HIDDEN}>AI</span>}
          </button>
        </HoverCard>
      ) : null}
      {tools.style ? (
        <HoverCard
          title="Theme & Canvas"
          description="Change this tab's theme and canvas background."
        >
          <button
            type="button"
            data-tour-id="canvas-theme"
            aria-label="Theme and canvas"
            aria-haspopup="dialog"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={openSessionBarStyle}
            className={base}
          >
            <ThemeLookIcon />
            {line ? null : <span className={PHONE_HIDDEN}>Style</span>}
          </button>
        </HoverCard>
      ) : null}
    </div>
  );
}
