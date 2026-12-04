'use client';

// The dialog's Screenshot (liveworkspace/docs/specs/007-community/bug-reports.md "The dialog", 3): with none, a dashed
// tile offering Pick an Element and Whole Screen; while one is taken, the tile says so; with one, the very image that
// will be sent, on a checkered ground so its edges read, its size, and Retake and Remove.
import { Button, Spinner } from '@liveworkspace/ui';
import type { Capture } from './capture';

export type ScreenshotState =
  { kind: 'none'; failed?: boolean } | { kind: 'taking' } | { kind: 'kept'; capture: Capture };

// A faint checkerboard behind the preview, in slate, so a white or transparent edge reads as the image's edge.
const CHECKERS =
  'bg-[length:12px_12px] bg-[position:0_0,6px_6px] bg-[image:linear-gradient(45deg,rgb(148_163_184/0.12)_25%,transparent_25%,transparent_75%,rgb(148_163_184/0.12)_75%),linear-gradient(45deg,rgb(148_163_184/0.12)_25%,transparent_25%,transparent_75%,rgb(148_163_184/0.12)_75%)]';

export function ScreenshotField({
  state,
  onPick,
  onWholeScreen,
  onRemove,
  labelId,
}: {
  state: ScreenshotState;
  onPick: () => void;
  onWholeScreen: () => void;
  onRemove: () => void;
  labelId: string;
}) {
  if (state.kind === 'kept') {
    const { capture } = state;
    return (
      <div
        role="group"
        aria-labelledby={labelId}
        className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
      >
        <div
          className={`flex h-[200px] items-center justify-center p-3 ${CHECKERS} bg-slate-50 dark:bg-slate-900/60`}
        >
          <img
            src={capture.url}
            alt="The screenshot that will be sent, its text blocked out"
            className="max-h-full max-w-full rounded-md object-contain shadow-sm ring-1 ring-slate-900/5 dark:ring-white/10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 px-3 py-2 dark:border-slate-700">
          <span className="mr-auto text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {capture.width} × {capture.height}, text blocked out
          </span>
          <Button size="sm" variant="ghost" onClick={onPick}>
            Retake
          </Button>
          <Button size="sm" variant="secondary" onClick={onRemove}>
            Remove
          </Button>
        </div>
      </div>
    );
  }
  if (state.kind === 'taking') {
    return (
      <div
        role="status"
        aria-labelledby={labelId}
        className="flex h-[108px] items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 text-sm text-slate-600 dark:border-slate-600 dark:text-slate-300"
      >
        <Spinner />
        Taking the screenshot and blocking out text…
      </div>
    );
  }
  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-slate-300 px-4 py-4 text-center dark:border-slate-600"
    >
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" variant="primary" onClick={onPick}>
          Pick an Element
        </Button>
        <Button size="sm" variant="secondary" onClick={onWholeScreen}>
          Whole Screen
        </Button>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {state.failed
          ? "That part of the page couldn't be captured. You can still send the report without it."
          : 'Every bit of text is blocked out before it leaves your browser.'}
      </p>
    </div>
  );
}
