'use client';

// The bar over the selected parts (docs/specs/032-model/model-pages.md "The selection bar"), as the canvas's
// selection toolbar floats over a selected element: Solid or Hole, Group or Ungroup, Duplicate, Mirror, Align, Drop to
// Plate and Delete. Above the selection's box on screen, or under it when there is no room above; gone while a part
// is dragged or turned, and for someone who may not edit.
import { useLayoutEffect, useRef, useState } from 'react';
import { withGroups } from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelUi, selectionOn, useModelUi } from '@/lib/model-editor/model-ui';
import * as act from '@/lib/model-editor/model-actions';
import type { ScreenBox } from '@/lib/model-editor/scene';
import { Tooltip } from '@livedesign/ui';
import { ModelAlignGrid } from './ModelAlignGrid';
import { ModelGlyphs } from './model-icons';
import { Item, ToolButton, ToolMenu } from './model-tool-parts';

const AXES = ['X', 'Y', 'Z'] as const;
const MIRROR_WORDS: Record<0 | 1 | 2, string> = {
  0: 'Left to Right',
  1: 'Front to Back',
  2: 'Top to Bottom',
};
// Its gap from the selection, and from the stage's edges.
const GAP = 14;
const EDGE = 8;

const same = (a: ScreenBox | null, b: ScreenBox | null) =>
  a === b ||
  (!!a &&
    !!b &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.right - b.right) < 0.5 &&
    Math.abs(a.bottom - b.bottom) < 0.5);

const HANDLES = [
  ['move', 'Move', 'W'],
  ['turn', 'Turn', 'E'],
  ['size', 'Size', 'R'],
] as const;

// The stage width (px) the bar needs to name its tools: its widest, Ungroup shown, is about 740.
const NAMED_ROOM = 800;
// Under this (a phone), the glyphs are 32 px apart rather than 36, so its ten tools and three dividers fit.
const TIGHT_ROOM = 440;

export function ModelSelectionToolbar({
  model: view,
  onDrawn,
  selectionBox,
}: {
  model: ModelEditorView;
  // Calls back after each frame the view draws; returns the unsubscribe.
  onDrawn: (fn: () => void) => () => void;
  // The selection's box on the stage, px from its top left; null while there is none to show (a drag).
  selectionBox: () => ScreenBox | null;
}) {
  const ui = useModelUi();
  // The handles in use, shown on the Handles dropdown.
  const current = HANDLES.find(([mode]) => mode === ui.mode) ?? HANDLES[0];
  const sel = selectionOn(ui, view.focusId);
  // Followed frame by frame, re-rendering only this bar.
  const [box, setBox] = useState<ScreenBox | null>(null);
  useLayoutEffect(() => {
    const read = () => {
      const next = selectionBox();
      setBox((b) => (same(b, next) ? b : next));
    };
    read();
    return onDrawn(read);
  }, [onDrawn, selectionBox]);
  const bar = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  // A stage too narrow for the bar's words (a phone, a narrow window) shows its glyphs alone, as the palette does.
  const [glyphsAlone, setGlyphsAlone] = useState(false);
  // A phone's stage: the glyphs closer together, so the whole bar fits across it.
  const [tight, setTight] = useState(false);
  const shown = view.canEdit && sel.length > 0 && !!box;

  useLayoutEffect(() => {
    const el = bar.current;
    if (!shown || !el || !box) return setAt(null);
    // Kept inside the stage it floats over (its offset parent).
    const stage = el.offsetParent as HTMLElement | null;
    const roomW = stage?.clientWidth || Infinity;
    const roomH = stage?.clientHeight || Infinity;
    setGlyphsAlone(roomW < NAMED_ROOM);
    setTight(roomW < TIGHT_ROOM);
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const left = Math.max(EDGE, Math.min((box.left + box.right) / 2 - w / 2, roomW - w - EDGE));
    // Above the parts, clear of the strip along the top; else under them, inside the stage's bottom.
    const above = box.top - GAP - h;
    const top = above >= 72 ? above : Math.min(box.bottom + GAP, roomH - h - EDGE);
    setAt((a) => (a && a.left === left && a.top === top ? a : { left, top }));
    // Placed again once the names or the spacing change its width.
  }, [shown, box, glyphsAlone, tight]);

  if (!shown) return null;
  const parts = view.model?.parts ?? [];
  const set = view.model ? withGroups(view.model, sel) : new Set<string>();
  const chosen = parts.filter((p) => set.has(p.id));
  const grouped = chosen.some((p) => p.group);
  // All locked: only Duplicate and Unlock act on it (docs/specs/032-model/model-pages.md "Locking").
  const locked = chosen.length > 0 && chosen.every((p) => p.locked);
  // One unit (a part, or one group) aligns to the plate; several, to each other.
  const units = new Set(chosen.map((p) => p.group ?? p.id)).size;
  return (
    <div
      ref={bar}
      data-model-selection-bar=""
      role="toolbar"
      data-strip-glyphs={glyphsAlone ? '' : undefined}
      aria-label="Selected parts"
      onPointerDown={(e) => e.stopPropagation()}
      className={`pointer-events-auto absolute z-10 flex animate-fade-in items-center rounded-lg border ${tight ? 'gap-0 [&_button]:!w-8 [&>span]:!mx-0' : 'gap-0.5'} border-slate-200 bg-white p-1 shadow-lg shadow-slate-900/10 dark:border-slate-800 dark:bg-slate-900 dark:shadow-slate-950/40`}
      style={at ? { left: at.left, top: at.top } : { left: 0, top: 0, visibility: 'hidden' }}
    >
      {/* Duplicate and Group (or Ungroup) first and Delete last, glyphs alone as everyone knows them; between them,
          each tool named in a short word beside its glyph. */}
      <ToolButton label="Duplicate" shortcut="⌘D" onClick={() => act.duplicate(view)}>
        {ModelGlyphs.duplicate()}
      </ToolButton>
      {locked ? null : grouped ? (
        <ToolButton label="Ungroup" shortcut="⇧⌘G" onClick={() => act.ungroup(view)}>
          {ModelGlyphs.ungroup()}
        </ToolButton>
      ) : (
        <ToolButton
          label="Group"
          shortcut="⌘G"
          disabled={chosen.length < 2}
          onClick={() => act.group(view)}
        >
          {ModelGlyphs.group()}
        </ToolButton>
      )}
      {locked ? null : (
        <>
          <span aria-hidden className="mx-0.5 h-6 w-px bg-slate-200 dark:bg-slate-700" />
          {/* The handles on the selection, one dropdown (docs/specs/032-model/model-pages.md "The selection bar"): the
          handles in use with a caret, a menu of Move, Turn and Size (W, E, R). */}
          <ToolMenu
            label="Handles"
            glyph={null}
            width={220}
            trigger={({ ref, open, toggle }) => (
              <Tooltip label={`Handles: ${current[1]} (W, E, R)`}>
                <button
                  ref={ref}
                  type="button"
                  aria-label={`Handles: ${current[1]}`}
                  aria-haspopup="menu"
                  aria-expanded={open}
                  onClick={toggle}
                  className={`flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-md pl-2 pr-1.5 text-sm font-medium ${
                    open
                      ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/25 dark:text-brand-100'
                      : 'bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-200 dark:hover:bg-brand-500/25'
                  }`}
                >
                  {ModelGlyphs[current[0]]()}
                  <span className="whitespace-nowrap [[data-strip-glyphs]_&]:hidden">
                    {current[1]}
                  </span>
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    className={`h-3.5 w-3.5 opacity-70 motion-safe:transition-transform ${open ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.25}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
              </Tooltip>
            )}
          >
            {(close) =>
              HANDLES.map(([mode, name, key]) => (
                <Item
                  key={mode}
                  glyph={ModelGlyphs[mode]()}
                  name={name}
                  shortcut={key}
                  checked={ui.mode === mode}
                  onPick={() => {
                    modelUi.setMode(mode);
                    close();
                  }}
                />
              ))
            }
          </ToolMenu>
          <span aria-hidden className="mx-0.5 h-6 w-px bg-slate-200 dark:bg-slate-700" />
          <ToolMenu
            label="Mirror"
            wide="Mirror"
            shortcut="M"
            glyph={ModelGlyphs.mirror()}
            width={230}
            openSignal={ui.menu?.name === 'mirror' ? ui.menu.n : 0}
          >
            {(close) =>
              ([0, 1, 2] as const).map((axis) => (
                <Item
                  key={axis}
                  name={`${AXES[axis]}: ${MIRROR_WORDS[axis]}`}
                  shortcut={AXES[axis]}
                  onPick={() => {
                    act.mirror(view, axis);
                    close();
                  }}
                />
              ))
            }
          </ToolMenu>
          <ToolMenu
            label="Align"
            wide="Align"
            shortcut="L"
            glyph={ModelGlyphs.align()}
            width={200}
            openSignal={ui.menu?.name === 'align' ? ui.menu.n : 0}
          >
            {(close) => <ModelAlignGrid model={view} alone={units < 2} onDone={close} />}
          </ToolMenu>
          <ToolButton label="Drop to Plate" wide="Drop" shortcut="D" onClick={() => act.drop(view)}>
            {ModelGlyphs.drop()}
          </ToolButton>
        </>
      )}
      <span className="mx-0.5 h-6 w-px bg-slate-200 dark:bg-slate-700" aria-hidden />
      <ToolButton
        label={locked ? 'Unlock' : 'Lock'}
        shortcut="⇧⌘L"
        on={locked}
        onClick={() => act.toggleLock(view)}
      >
        {locked ? ModelGlyphs.lock() : ModelGlyphs.unlock()}
      </ToolButton>
      {locked ? null : (
        <ToolButton label="Delete" shortcut="Delete" onClick={() => act.remove(view)}>
          {ModelGlyphs.trash()}
        </ToolButton>
      )}
    </div>
  );
}
