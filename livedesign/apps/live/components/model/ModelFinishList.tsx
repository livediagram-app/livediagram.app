'use client';

// The Part panel's Finish (docs/specs/032-model/model-pages.md "The Part panel" Finish): the textures cut into the
// selected parts, a row each in order: its swatch, name and line, a grip to drag it up or down and a Remove. A row
// opens its settings in a popover beside the panel (ModelFinishPopover); Add Finish adds one and opens it. At most
// FINISHES_MAX. Several parts selected share one list: the first's, set on every part that takes each finish.
import { useLayoutEffect, useRef, useState, type DragEvent } from 'react';
import { lucideGlyph, PlusIcon, TrashIcon } from '@liveworkspace/ui';
import { lucideGripVertical } from '@liveworkspace/icons/lucide';
import { useRowMotion } from '@liveworkspace/workbench/hooks/ui/useRowMotion';
import { Tooltip } from '@livedesign/ui';
import {
  FINISHES,
  FINISHES_MAX,
  finishesOf,
  setFinishes,
  type Model,
  type Part,
  type PartFinish,
} from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { FinishSwatch, kindsFor } from './ModelFinishPicker';
import { ModelFinishPopover } from './ModelFinishPopover';
import { finishLine } from './model-finish-text';

const GripIcon = lucideGlyph(lucideGripVertical, 14);

const same = (a: readonly PartFinish[], b: readonly PartFinish[]) =>
  JSON.stringify(a) === JSON.stringify(b);

/** A new finish: the first straight texture on the sides, or on the top when the sides have one already. */
function fresh(parts: readonly Part[], list: readonly PartFinish[]): PartFinish {
  const on = list.some((f) => f.on === 'sides') && kindsFor(parts, 'top').length ? 'top' : 'sides';
  return { kind: kindsFor(parts, on)[0] ?? 'ribbed', on };
}

export function ModelFinishList({
  view,
  parts,
  disabled,
}: {
  view: ModelEditorView;
  // The selected parts that take a finish.
  parts: readonly Part[];
  disabled: boolean;
}) {
  const lead = parts[0]!;
  const list = finishesOf(lead);
  const mixed = parts.some((p) => !same(finishesOf(p), list));
  const ids = parts.map((p) => p.id);
  const rows = useRef<(HTMLElement | null)[]>([]);
  const list_ = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const motion = useRowMotion();

  const write = (next: readonly PartFinish[], event?: string, live = false) =>
    view.edit((m: Model) => setFinishes(m, ids, next), event, live);
  const add = () => {
    const next = [...list, fresh(parts, list)];
    motion.enter(list.length);
    write(next, 'ModelFinishAdd');
    setOpen(list.length);
  };
  const remove = (i: number) => {
    setOpen(null);
    motion.leave(i, () => {
      write(
        list.filter((_, j) => j !== i),
        'ModelFinishRemove',
      );
      // The keyboard carries on from the row that took its place, or Add Finish once none is left.
      requestAnimationFrame(() => {
        const box = list_.current;
        const at = document.activeElement;
        if (!box || (at && at !== document.body && !box.contains(at))) return;
        const rowsLeft = box.querySelectorAll<HTMLElement>('button[aria-haspopup]');
        (
          rowsLeft[Math.min(i, rowsLeft.length - 1)] ??
          box.querySelector<HTMLElement>('[data-finish-add]')
        )?.focus();
      });
    });
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= list.length || from === to) return;
    const next = [...list];
    const [f] = next.splice(from, 1);
    next.splice(to, 0, f!);
    write(next, 'ModelFinishMove');
    if (open === from) setOpen(to);
  };
  const change = (i: number, f: PartFinish, live = false) =>
    write(
      list.map((g, j) => (j === i ? f : g)),
      live ? undefined : 'ModelFinish',
      live,
    );

  const dragProps = (i: number) => ({
    onDragOver: (e: DragEvent) => {
      if (dragging === null) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (over !== i) setOver(i);
    },
    onDrop: (e: DragEvent) => {
      if (dragging === null) return;
      e.preventDefault();
      move(dragging, i);
      setDragging(null);
      setOver(null);
    },
  });

  // The open row, found once it is drawn (a finish just added has no row until then).
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setAnchor(open !== null ? (rows.current[open] ?? null) : null);
  }, [open, list.length]);
  const panel = anchor?.closest<HTMLElement>('[data-model-part-panel]') ?? null;
  return (
    <div ref={list_} className="flex flex-col gap-1.5">
      {mixed ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          The parts differ: a change sets this list on all of them.
        </p>
      ) : null}
      {list.length ? (
        <ul aria-label="Finishes" className="flex flex-col gap-1.5">
          {list.map((f, i) => {
            const row = motion.rowProps(i);
            const lifted = dragging === i;
            const target = over === i && dragging !== null && dragging !== i;
            return (
              <li
                // By place in the list: a change of texture keeps the row, and the popover pointing at it.
                key={i}
                className={`${row.className} rounded-lg`}
                onAnimationEnd={row.onAnimationEnd}
                {...dragProps(i)}
              >
                <div
                  ref={(el) => {
                    rows.current[i] = el;
                  }}
                  className={`group flex items-center gap-1 rounded-lg border bg-white pl-1 pr-1 transition-[border-color,box-shadow,opacity] dark:bg-slate-900 ${
                    open === i
                      ? 'border-brand-500 ring-2 ring-brand-500/20 dark:border-brand-400'
                      : target
                        ? 'border-brand-400 border-dashed'
                        : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                  } ${lifted ? 'opacity-50' : ''}`}
                >
                  <Tooltip label="Drag to reorder">
                    <span
                      draggable={!disabled && list.length > 1}
                      aria-hidden
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', String(i));
                        setOpen(null);
                        setDragging(i);
                      }}
                      onDragEnd={() => {
                        setDragging(null);
                        setOver(null);
                      }}
                      className={`flex h-10 w-4 shrink-0 items-center justify-center text-slate-300 dark:text-slate-600 ${
                        !disabled && list.length > 1
                          ? 'cursor-grab group-hover:text-slate-500 active:cursor-grabbing dark:group-hover:text-slate-400'
                          : 'invisible'
                      }`}
                    >
                      <GripIcon />
                    </span>
                  </Tooltip>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={open === i}
                    onClick={() => setOpen(open === i ? null : i)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      <FinishSwatch finish={f.kind} small />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                        {FINISHES[f.kind].label}
                      </span>
                      <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {finishLine(lead, f)}
                      </span>
                    </span>
                  </button>
                  <Tooltip label="Remove">
                    <button
                      type="button"
                      aria-label={`Remove ${FINISHES[f.kind].label}`}
                      disabled={disabled || motion.leaving === i}
                      onClick={() => remove(i)}
                      className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 focus-visible:opacity-100 group-hover:opacity-100 disabled:hidden dark:hover:bg-red-500/10 dark:hover:text-red-400 [@media(hover:none)]:opacity-100"
                    >
                      <TrashIcon />
                    </button>
                  </Tooltip>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Smooth all over. Add a texture to its sides or its top.
        </p>
      )}
      {disabled ? null : (
        <Tooltip
          label={list.length >= FINISHES_MAX ? `Up to ${FINISHES_MAX} finishes` : 'Add a texture'}
        >
          <button
            type="button"
            data-finish-add
            onClick={add}
            disabled={list.length >= FINISHES_MAX}
            className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 text-xs font-semibold text-slate-600 transition-colors hover:border-brand-400 hover:bg-brand-50/60 hover:text-brand-700 disabled:cursor-default disabled:opacity-50 disabled:hover:border-slate-300 disabled:hover:bg-transparent disabled:hover:text-slate-600 dark:border-slate-600 dark:text-slate-300 dark:hover:border-brand-400/60 dark:hover:bg-brand-500/10 dark:hover:text-brand-200"
          >
            <PlusIcon />
            Add Finish
          </button>
        </Tooltip>
      )}
      {open !== null && anchor && list[open] ? (
        <ModelFinishPopover
          anchor={anchor}
          beside={panel}
          parts={parts}
          finish={list[open]}
          index={open}
          count={list.length}
          disabled={disabled}
          onChange={(f) => change(open, f)}
          onLive={(f) => change(open, f, true)}
          onSettle={() => view.settle()}
          onMove={(by) => move(open, open + by)}
          onRemove={() => remove(open)}
          onClose={() => {
            // Back to the row that opened it, so the keyboard carries on from there.
            anchor
              .querySelector<HTMLElement>('button[aria-haspopup]')
              ?.focus({ preventScroll: true });
            setOpen(null);
          }}
        />
      ) : null}
    </div>
  );
}
