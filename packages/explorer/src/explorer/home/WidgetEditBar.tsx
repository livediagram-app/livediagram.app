'use client';

// A movable widget's bar while Home's layout is edited (one-explorer.md "Edit layout"): a grip to drag it by, its
// name, and its moves as real buttons (Move Up, Move Down, Move to Main or Move to Side), each named and with a
// tooltip, so keys and touch move it as a pointer does. An added widget has Remove beside its moves.

import { Tooltip } from '@liveworkspace/ui';
import type { HomeLayout } from '@liveworkspace/index-client';
import { FOCUS_RING } from '../../ui/classes';
import type { WidgetPlace } from './dashboard';
import {
  GripIcon,
  MoveDownIcon,
  MoveUpIcon,
  RemoveIcon,
  ToMainIcon,
  ToSideIcon,
} from './home-icons';

const MOVE_BUTTON = `inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition duration-micro hover:bg-white hover:text-slate-900 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white ${FOCUS_RING}`;

export function WidgetEditBar({
  name,
  place,
  onGrab,
  onStep,
  onCross,
  onRemove,
}: {
  name: string;
  place: WidgetPlace;
  onGrab: (e: React.PointerEvent) => void;
  onStep: (by: -1 | 1) => void;
  onCross: () => void;
  /** An added widget's Remove (one-explorer.md "Widgets you add"); the four movable widgets have none. */
  onRemove?: () => void;
}) {
  const to: keyof HomeLayout = place.column === 'main' ? 'side' : 'main';
  const crossLabel = `Move ${name} to ${to === 'main' ? 'Main' : 'Side'}`;
  return (
    <div
      data-widget-edit-bar=""
      className="flex items-center gap-1 rounded-t-[19px] border-b border-dashed border-brand-200 bg-brand-50/70 px-1.5 py-1 dark:border-brand-400/30 dark:bg-brand-500/10"
    >
      <Tooltip label={`Drag ${name}`}>
        <button
          type="button"
          aria-label={`Drag ${name}`}
          onPointerDown={onGrab}
          className={`${MOVE_BUTTON} cursor-grab touch-none active:cursor-grabbing`}
        >
          <GripIcon size={16} />
        </button>
      </Tooltip>
      <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-brand-800 dark:text-brand-200">
        {place.column === 'main' ? 'Main column' : 'Side column'}
      </span>
      <Tooltip label={`Move ${name} Up`}>
        <button
          type="button"
          aria-label={`Move ${name} Up`}
          disabled={place.index === 0}
          onClick={() => onStep(-1)}
          className={MOVE_BUTTON}
        >
          <MoveUpIcon size={15} />
        </button>
      </Tooltip>
      <Tooltip label={`Move ${name} Down`}>
        <button
          type="button"
          aria-label={`Move ${name} Down`}
          disabled={place.index === place.size - 1}
          onClick={() => onStep(1)}
          className={MOVE_BUTTON}
        >
          <MoveDownIcon size={15} />
        </button>
      </Tooltip>
      <Tooltip label={crossLabel}>
        <button type="button" aria-label={crossLabel} onClick={onCross} className={MOVE_BUTTON}>
          {to === 'main' ? <ToMainIcon size={15} /> : <ToSideIcon size={15} />}
        </button>
      </Tooltip>
      {onRemove ? (
        <Tooltip label={`Remove ${name}`}>
          <button
            type="button"
            aria-label={`Remove ${name}`}
            onClick={onRemove}
            className={`${MOVE_BUTTON} hover:!bg-red-50 hover:!text-red-700 dark:hover:!bg-red-500/15 dark:hover:!text-red-300`}
          >
            <RemoveIcon size={15} />
          </button>
        </Tooltip>
      ) : null}
    </div>
  );
}
