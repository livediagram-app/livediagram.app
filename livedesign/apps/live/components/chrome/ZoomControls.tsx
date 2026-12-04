import { useCoarsePointer } from '@liveworkspace/workbench/hooks/ui/useCoarsePointer';
import { ZoomMenu, type ZoomRange } from '@/components/chrome/ZoomMenu';
import { ZenExitIcon, ZenIcon } from '@/components/palette/palette-icons';
import { HoverCard, Glyph } from '@livedesign/ui';

type ZoomControlsProps = {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onSetZoom: (zoom: number) => void;
  onFitToScreen: () => void;
  // Zen / focus mode (docs/specs/007-editor/zen-mode.md). The dock carries the EXIT button, shown
  // while zen is active (it is the only chrome left in zen). Entering
  // lives at the end of the canvas-tool dropdown; `zenEnterHere`
  // restores the old enter button for sessions with no palette (view-only
  // visitors), who'd otherwise have no visible way in.
  onToggleZen?: () => void;
  zenActive?: boolean;
  zenEnterHere?: boolean;
  // A phone (docs/specs/007-editor/live-app.md): the cluster also carries Activity + Layers there, so
  // the step buttons go (pinch zooms) and Fit stays.
  pinchOnly?: boolean;
  // An element maximised over the canvas: the controls stay in place, disabled, their hover cards saying why.
  zoomOff?: boolean;
  // What the controls zoom: the canvas, or a Sheet covering it, which only their hover cards tell apart; or a model
  // tab's 3D view (docs/specs/032-model/model-pages.md "One model a tab"), which has no level: Fit stands in the middle.
  zoomScope?: 'canvas' | 'sheet' | 'model';
  // The levels the zoom can reach, when narrower than the canvas's: the preset menu offers only those.
  zoomRange?: ZoomRange | undefined;
};

// The hover cards' lines, by what the controls zoom.
const ZOOM_COPY = {
  canvas: {
    out: 'Zoom out by 10%.',
    in: 'Zoom in by 10%.',
    fit: 'Pan and zoom so everything on the tab fits.',
  },
  sheet: {
    out: 'Zoom the sheet out by 10%.',
    in: 'Zoom the sheet in by 10%.',
    fit: 'Show the sheet at 100%.',
  },
  model: {
    out: 'Move the camera away from the model.',
    in: 'Move the camera toward the model.',
    fit: 'Frame the whole build plate.',
  },
} as const;

export const ZOOM_OFF_REASON = 'Zoom is off while a board, view or sheet fills the canvas.';

// Floating zoom controls, bottom-right of the canvas. Three
// controls: -10% / current % (click to fit, hover for the preset-level
// popover — see ZoomMenu) / +10%. Below `sm` the percentage button is
// hidden (and touch has no hover), so a plain Fit button stands in
// there. In zen mode it also carries the exit-zen button.
export function ZoomControls({
  zoom,
  onZoomIn,
  onZoomOut,
  onSetZoom,
  onFitToScreen,
  onToggleZen,
  zenActive,
  zenEnterHere,
  pinchOnly = false,
  zoomOff = false,
  zoomScope = 'canvas',
  zoomRange,
}: ZoomControlsProps) {
  const copy = ZOOM_COPY[zoomScope];
  const why = (description: string) => (zoomOff ? ZOOM_OFF_REASON : description);
  // On a touch screen (pinch zooms; a tablet too, not only a phone) with zoom off (a Dashboard, a covering board) all
  // that is left is a disabled level: nothing to offer, so the cluster goes rather than sit over the page (plan-tabs.md
  // "On a phone").
  const touch = useCoarsePointer();
  if ((pinchOnly || touch) && zoomOff && !(onToggleZen && (zenActive || zenEnterHere))) return null;
  return (
    <div
      data-zoom-controls
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      className="pointer-events-auto flex animate-fade-in items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-lg shadow-slate-900/5 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/40"
    >
      {pinchOnly ? null : (
        <IconButton onClick={onZoomOut} label="Zoom out" disabled={zoomOff}>
          <Glyph size={14} units={14}>
            <line x1="3" y1="7" x2="11" y2="7" />
          </Glyph>
        </IconButton>
      )}
      {zoomScope === 'model' ? (
        <HoverCard title="Fit" description={copy.fit}>
          <button
            type="button"
            onClick={onFitToScreen}
            aria-label="Fit"
            className="hidden h-9 items-center justify-center rounded-md px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 sm:flex dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Fit
          </button>
        </HoverCard>
      ) : (
        <ZoomMenu
          zoom={zoom}
          onSetZoom={onSetZoom}
          onFitToScreen={onFitToScreen}
          range={zoomRange}
          {...(zoomOff ? { offReason: ZOOM_OFF_REASON } : {})}
        />
      )}
      {pinchOnly ? null : (
        <IconButton onClick={onZoomIn} label="Zoom in" disabled={zoomOff}>
          <Glyph size={14} units={14}>
            <line x1="3" y1="7" x2="11" y2="7" />
            <line x1="7" y1="3" x2="7" y2="11" />
          </Glyph>
        </IconButton>
      )}
      {/* Mobile-only Fit: below `sm` the percentage button (whose click
          is Fit on desktop) is hidden, and hover popovers don't exist on
          touch, so a plain Fit button keeps the action reachable. */}
      <span className="contents sm:hidden">
        {pinchOnly ? null : (
          <div className="mx-0.5 h-6 w-px bg-slate-200 dark:bg-slate-700" aria-hidden />
        )}
        <HoverCard title="Fit to screen" description={why(copy.fit)}>
          <button
            type="button"
            onClick={onFitToScreen}
            aria-label="Fit to screen"
            disabled={zoomOff}
            className="flex h-9 items-center justify-center rounded-md px-2.5 text-xs font-medium text-slate-700 transition enabled:hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:enabled:hover:bg-slate-800"
          >
            Fit
          </button>
        </HoverCard>
      </span>
      {onToggleZen && (zenActive || zenEnterHere) ? (
        // Exit-only in normal sessions: entering zen moved to the
        // canvas-tool dropdown (its last entry), so outside zen the dock
        // stays minimal. Inside zen the dock is the only chrome left, so
        // the exit button lives here. zenEnterHere (palette-less sessions)
        // keeps the old enter button too.
        <>
          <div className="mx-0.5 h-6 w-px bg-slate-200 dark:bg-slate-700" aria-hidden />
          <HoverCard
            title={zenActive ? 'Exit zen mode' : 'Zen mode'}
            description={
              zenActive
                ? 'Bring back the toolbars and panels (Z or Esc).'
                : 'Hide every panel and toolbar to focus on the canvas (Z).'
            }
          >
            <IconButton onClick={onToggleZen} label={zenActive ? 'Exit zen mode' : 'Zen mode'}>
              {zenActive ? <ZenExitIcon /> : <ZenIcon />}
            </IconButton>
          </HoverCard>
        </>
      ) : null}
    </div>
  );
}

function IconButton({
  onClick,
  label,
  disabled = false,
  children,
}: {
  onClick: () => void;
  label: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      disabled={disabled}
      className="flex h-9 w-9 items-center justify-center rounded-md text-slate-600 transition enabled:hover:bg-slate-100 enabled:hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:enabled:hover:bg-slate-800 dark:enabled:hover:text-white"
    >
      {children}
    </button>
  );
}
