'use client';

// Parts (docs/specs/032-model/model-pages.md "Parts"): a button in the bottom-right cluster, between Ask AI and the
// print estimate, opening a popover under an illustrated header that lists every part of the model in focus, a group
// as one row, each with its shape, colour and name. A press selects it (Shift or Cmd/Ctrl adds or takes away), so a
// part hidden among others is one press away; the rows in the selection are marked, and the popover stays open.
import { LayersStackIcon, lucideGlyph } from '@liveworkspace/ui';
import { lucideGroup } from '@liveworkspace/icons/lucide';
import { ClusterPopoverSegment } from '@liveworkspace/workbench/components/canvas/ClusterPopoverButton';
import { useEffect, useState } from 'react';
import { partName, SHAPE_NAMES, type Part } from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelUi, selectionOn, useModelUi } from '@/lib/model-editor/model-ui';
import { ModelClusterPopover } from './ModelClusterPopover';
import { modelPartsHeroArt } from './model-hero-art';
import { SHAPE_GLYPHS } from './model-icons';

export type PartsRow = {
  // The part's id, or the group's key.
  key: string;
  ids: string[];
  name: string;
  // What the row says under its name: the shape, or how many parts a group holds.
  line: string;
  shape: Part['shape'] | null;
  colour: string | null;
  hole: boolean;
};

const mm = (n: number) => Math.round(n * 10) / 10;

/** A row's second line: its shape, or its size where its name already says the shape ("Box" over "Box"). */
function rowLine(p: Part): string {
  const shape = p.hole ? `${SHAPE_NAMES[p.shape]} hole` : SHAPE_NAMES[p.shape];
  if (partName(p) !== SHAPE_NAMES[p.shape]) return shape;
  return `${p.size.map(mm).join(' x ')} mm${p.hole ? ' hole' : ''}`;
}

/** The panel's rows, in the model's order: each ungrouped part, and each group once, where its first part stands. */
export function partsRows(parts: readonly Part[]): PartsRow[] {
  const rows: PartsRow[] = [];
  const groups = new Map<string, PartsRow>();
  for (const p of parts) {
    if (!p.group) {
      rows.push({
        key: p.id,
        ids: [p.id],
        name: partName(p),
        line: rowLine(p),
        shape: p.shape,
        colour: p.hole ? null : p.colour,
        hole: !!p.hole,
      });
      continue;
    }
    const had = groups.get(p.group);
    if (had) {
      had.ids.push(p.id);
      had.line = `Group of ${had.ids.length}`;
      if (!p.hole && !had.colour) had.colour = p.colour;
      continue;
    }
    const row: PartsRow = {
      key: p.group,
      ids: [p.id],
      name: p.name || 'Group',
      line: 'Group of 1',
      shape: null,
      colour: p.hole ? null : p.colour,
      hole: false,
    };
    groups.set(p.group, row);
    rows.push(row);
  }
  return rows;
}

// Past the row slide's 150 ms.
const ROW_SLIDE_MS = 250;

const GroupGlyph = lucideGlyph(lucideGroup, 16);

const rowKeys = (keys: string): ReadonlySet<string> => new Set(keys ? keys.split(' ') : []);

/** The model's parts as rows to select from. */
export function ModelPartsList({ model: view }: { model: ModelEditorView }) {
  const ui = useModelUi();
  const model = view.model;
  const rows = model ? partsRows(model.parts) : [];
  const keys = rows.map((r) => r.key).join(' ');
  // The rows already shown: a new one slides in, never on the list's first draw. It joins them once its slide is done.
  const [known, setKnown] = useState<ReadonlySet<string>>(() => rowKeys(keys));
  useEffect(() => {
    const now = rowKeys(keys);
    // The same rows keep the same set: the list's first draw renders nothing more.
    const t = window.setTimeout(
      () =>
        setKnown((was) => (was.size === now.size && [...now].every((k) => was.has(k)) ? was : now)),
      ROW_SLIDE_MS,
    );
    return () => window.clearTimeout(t);
  }, [keys]);
  if (!view.focusId) return null;
  if (!rows.length)
    return (
      <p className="px-1 py-2 text-sm text-slate-500 dark:text-slate-400">
        No parts yet. Add one from the palette.
      </p>
    );
  const selected = new Set(selectionOn(ui, view.focusId));
  const pick = (row: PartsRow, add: boolean) => {
    if (!view.focusId) return;
    if (add) modelUi.toggle(view.focusId, row.ids);
    else modelUi.select(view.focusId, row.ids);
  };
  return (
    <ul
      role="listbox"
      aria-label="Parts in the model"
      aria-multiselectable
      className="-m-1 flex flex-col"
    >
      {rows.map((row) => {
        const on = row.ids.some((id) => selected.has(id));
        return (
          <li
            key={row.key}
            className={!known.has(row.key) ? 'motion-safe:animate-slide-row-in' : ''}
          >
            <button
              type="button"
              role="option"
              aria-selected={on}
              onClick={(e) => pick(row, e.shiftKey || e.metaKey || e.ctrlKey)}
              className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 ${
                on
                  ? 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-100'
                  : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/70'
              }`}
            >
              <span
                className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                  on
                    ? 'bg-white text-brand-700 dark:bg-slate-900 dark:text-brand-200'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {row.shape ? (SHAPE_GLYPHS[row.shape]?.() ?? <GroupGlyph />) : <GroupGlyph />}
                {/* Its colour, or the stripes a hole wears. */}
                <span
                  aria-hidden
                  className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-slate-900"
                  style={
                    row.hole || !row.colour
                      ? {
                          background:
                            'repeating-linear-gradient(135deg,#334155 0 2px,#94a3b8 2px 4px)',
                        }
                      : { background: row.colour }
                  }
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{row.name}</span>
                <span
                  className={`block truncate text-[11px] ${on ? 'text-brand-700/80 dark:text-brand-200/80' : 'text-slate-500 dark:text-slate-400'}`}
                >
                  {row.line}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Parts in the cluster: its count beside the glyph, opening the list. */
export function ModelPartsButton({ model: view }: { model: ModelEditorView }) {
  const [open, setOpen] = useState(false);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const count = view.model ? partsRows(view.model.parts).length : 0;
  return (
    <>
      <ClusterPopoverSegment
        buttonRef={setButton}
        label={`Parts: ${count}`}
        hoverTitle="Parts"
        hoverDescription="Every part and group in the model. Press one to select it."
        icon={<LayersStackIcon />}
        name="Parts"
        popoverOpen={open}
        onTogglePopover={() => setOpen((o) => !o)}
      />
      {open ? (
        <ModelClusterPopover
          anchor={button}
          art={modelPartsHeroArt}
          title="Parts"
          subtitle="Press one to select it"
          width={300}
          onClose={(focus) => {
            setOpen(false);
            if (focus) button?.focus();
          }}
        >
          <ModelPartsList model={view} />
        </ModelClusterPopover>
      ) : null}
    </>
  );
}
