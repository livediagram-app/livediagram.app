'use client';

// One finish's settings (docs/specs/032-model/model-pages.md "The Part panel" Finish), in a popover beside the Part
// panel, pointing at its row: its texture, where it goes, which way it runs, its depth and spacing; moved up or down
// the list, or removed.
import { ArrowDownIcon, ArrowUpIcon, CloseIcon, TrashIcon } from '@liveworkspace/ui';
import { AnchoredPopover } from '@liveworkspace/workbench/components/primitives/AnchoredPopover';
import { SegmentedRadio } from '@liveworkspace/workbench/components/primitives/SegmentedRadio';
import { Tooltip } from '@livedesign/ui';
import {
  FINISH_DEPTH_MAX,
  FINISH_DEPTH_MIN,
  FINISH_SPACING_MAX,
  FINISH_SPACING_MIN,
  FINISHES,
  finishSettings,
  takesFinishOn,
  type FinishPlace,
  type Part,
  type PartFinish,
} from '@livedesign/model-engine';
import { FinishSwatch, kindsFor, ModelFinishPicker } from './ModelFinishPicker';
import { steerable } from './model-finish-text';
import { NumberField } from './part-fields';

const PLACES = [
  { id: 'sides', label: 'Sides' },
  { id: 'top', label: 'Top' },
] as const satisfies readonly { id: FinishPlace; label: string }[];
const RUNS = [
  { id: 'upright', label: 'Upright' },
  { id: 'level', label: 'Level' },
  { id: 'slant', label: 'Slanted' },
] as const;

const iconButton =
  'flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100';

export function ModelFinishPopover({
  anchor,
  beside,
  parts,
  finish,
  index,
  count,
  disabled,
  onChange,
  onLive,
  onSettle,
  onMove,
  onRemove,
  onClose,
}: {
  anchor: HTMLElement;
  beside: HTMLElement | null;
  // The parts it goes on: what textures and places they take.
  parts: readonly Part[];
  finish: PartFinish;
  index: number;
  count: number;
  disabled: boolean;
  onChange: (next: PartFinish) => void;
  // One step of a scrub (a number field's), undone with its run.
  onLive: (next: PartFinish) => void;
  onSettle: () => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const lead = parts[0]!;
  const size = finishSettings(lead, finish);
  // A round part's walls take every texture; a top takes any, a straight part's walls the straight ones alone.
  const kinds = kindsFor(parts, finish.on);
  const places = PLACES.filter((pl) => parts.some((p) => takesFinishOn(p, finish.kind, pl.id)));
  // Slanted runs up a round part's walls, or across a top.
  const slants =
    finish.on === 'top' || parts.every((p) => p.shape === 'cylinder' || p.shape === 'tube');
  const set = (more: Partial<PartFinish>) => {
    const next = { ...finish, ...more };
    if (!steerable(next.kind)) delete next.direction;
    onChange(next);
  };
  return (
    <AnchoredPopover
      anchor={anchor}
      beside={beside}
      name={`${FINISHES[finish.kind].label} finish`}
      width={300}
      // The panel itself takes the focus: no tooltip springs up on its first button.
      initialFocus="panel"
      onClose={onClose}
    >
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <FinishSwatch finish={finish.kind} small />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
              {FINISHES[finish.kind].label}
            </h3>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              Finish {index + 1} of {count}
            </p>
          </div>
          <Tooltip label="Done">
            <button type="button" aria-label="Done" onClick={onClose} className={iconButton}>
              <CloseIcon />
            </button>
          </Tooltip>
        </div>
        <fieldset disabled={disabled} className="contents">
          <ModelFinishPicker
            kinds={kinds}
            value={finish.kind}
            disabled={disabled}
            onPick={(kind) => set({ kind })}
          />
          {places.length > 1 ? (
            <SegmentedRadio
              label="Where the finish goes"
              options={places}
              value={finish.on}
              onChange={(on) => set({ on })}
            />
          ) : null}
          {steerable(finish.kind) ? (
            <SegmentedRadio
              label="Which way the finish runs"
              options={slants ? RUNS : RUNS.slice(0, 2)}
              value={finish.direction ?? 'upright'}
              onChange={(d) => set({ direction: d === 'upright' ? undefined : d })}
            />
          ) : null}
          <div className="grid grid-cols-2 gap-1.5">
            <NumberField
              label="Groove"
              unit="mm"
              value={size.depth}
              min={FINISH_DEPTH_MIN}
              max={FINISH_DEPTH_MAX}
              step={0.1}
              disabled={disabled}
              onSet={(depth) => set({ depth })}
              onLive={(depth) => onLive({ ...finish, depth })}
              onSettle={onSettle}
            />
            <NumberField
              label="Spacing"
              unit="mm"
              value={size.spacing}
              min={FINISH_SPACING_MIN}
              max={FINISH_SPACING_MAX}
              step={0.5}
              disabled={disabled}
              onSet={(spacing) => set({ spacing })}
              onLive={(spacing) => onLive({ ...finish, spacing })}
              onSettle={onSettle}
            />
          </div>
        </fieldset>
        <div className="-mx-3 -mb-3 flex items-center gap-1 border-t border-slate-100 px-2 py-1.5 dark:border-slate-800">
          <Tooltip label="Move Up">
            <button
              type="button"
              aria-label="Move Up"
              disabled={disabled || index === 0}
              onClick={() => onMove(-1)}
              className={iconButton}
            >
              <ArrowUpIcon />
            </button>
          </Tooltip>
          <Tooltip label="Move Down">
            <button
              type="button"
              aria-label="Move Down"
              disabled={disabled || index === count - 1}
              onClick={() => onMove(1)}
              className={iconButton}
            >
              <ArrowDownIcon />
            </button>
          </Tooltip>
          <button
            type="button"
            disabled={disabled}
            onClick={onRemove}
            className="ml-auto flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-default disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-500/10"
          >
            <TrashIcon />
            Remove
          </button>
        </div>
      </div>
    </AnchoredPopover>
  );
}
