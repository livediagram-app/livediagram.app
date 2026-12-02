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
import { ModelGlyphs } from './model-icons';
import { Heading, Item, ToolButton, ToolMenu } from './model-tool-parts';

const AXES = ['X', 'Y', 'Z'] as const;
const ALIGN_WORDS: Record<0 | 1 | 2, [string, string, string]> = {
  0: ['Left', 'Centre', 'Right'],
  1: ['Front', 'Centre', 'Back'],
  2: ['Bottom', 'Middle', 'Top'],
};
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
  const allHoles = chosen.length > 0 && chosen.every((p) => p.hole);
  const grouped = chosen.some((p) => p.group);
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
      {grouped ? (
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
      <span aria-hidden className="mx-0.5 h-6 w-px bg-slate-200 dark:bg-slate-700" />
      {/* The handles on the selection: Move, Turn or Size (W, E, R). */}
      <div role="radiogroup" aria-label="Handles" className="flex items-center gap-0.5">
        {HANDLES.map(([mode, name, key]) => (
          <ToolButton
            key={mode}
            label={name}
            wide={name}
            shortcut={key}
            on={ui.mode === mode}
            onClick={() => modelUi.setMode(mode)}
          >
            {ModelGlyphs[mode]()}
          </ToolButton>
        ))}
      </div>
      <span aria-hidden className="mx-0.5 h-6 w-px bg-slate-200 dark:bg-slate-700" />
      {/* Named in words, not a glyph alone: a hole is the idea newcomers miss, so its tooltip says what it does. */}
      <ToolButton
        label={
          allHoles
            ? 'Solid: it adds material again'
            : 'Hole: it cuts its shape out of the solids you group it with'
        }
        wide={allHoles ? 'Solid' : 'Hole'}
        shortcut="H"
        onClick={() => act.toggleHole(view)}
      >
        {allHoles ? ModelGlyphs.solid() : ModelGlyphs.hole()}
      </ToolButton>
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
        width={300}
        openSignal={ui.menu?.name === 'align' ? ui.menu.n : 0}
      >
        {(close) => [
          <p key="to" className="px-1 pb-1 text-xs text-slate-500 dark:text-slate-400">
            {units < 2 ? 'Lines it up with the plate.' : 'Lines them up with each other.'}
          </p>,
          ...([0, 1, 2] as const).map((axis) => (
            <div key={axis}>
              <Heading>{`${AXES[axis]} axis`}</Heading>
              <div className="grid grid-cols-3 gap-1">
                {/* Alone, a part has no plate top to meet: on Z only Bottom (onto the plate). */}
                {(units < 2 && axis === 2
                  ? (['min'] as const)
                  : (['min', 'mid', 'max'] as const)
                ).map((where, i) => (
                  <button
                    key={where}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      act.align(view, axis, where);
                      close();
                    }}
                    className="cursor-pointer rounded-lg px-2 py-2 text-sm text-slate-700 outline-none hover:bg-slate-50 focus-visible:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800"
                  >
                    {ALIGN_WORDS[axis][i]}
                  </button>
                ))}
              </div>
            </div>
          )),
        ]}
      </ToolMenu>
      <ToolButton label="Drop to Plate" wide="Drop" shortcut="D" onClick={() => act.drop(view)}>
        {ModelGlyphs.drop()}
      </ToolButton>
      <span className="mx-0.5 h-6 w-px bg-slate-200 dark:bg-slate-700" aria-hidden />
      <ToolButton label="Delete" shortcut="Delete" onClick={() => act.remove(view)}>
        {ModelGlyphs.trash()}
      </ToolButton>
    </div>
  );
}
