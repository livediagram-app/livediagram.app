'use client';
import { Select } from '@liveworkspace/ui';

// The Part panel (docs/specs/032-model/model-pages.md "The Part panel"): what the selected parts are, and the place to
// change them by number. Name, Solid or Hole, Colour, Size, Position, Turn and the shape's own settings; a field the
// parts differ in shows blank and a value typed sets each. Size and Position are the selection's, as one: typing
// a width stretches the whole selection, typing X moves it. A Participant or a Viewer reads it.
import { CloseIcon, isComposingKey, Spinner } from '@liveworkspace/ui';
import { ModelTextField } from './model-text-field';
import { Section, SubLabel } from './part-panel-section';
import { finishesFor, ModelFinishPicker } from './ModelFinishPicker';
import { Callout } from '@liveworkspace/ui/callout';
import { SegmentedRadio } from '@liveworkspace/workbench/components/primitives/SegmentedRadio';
import { AspectLock, AXES, NumberField } from './part-fields';
import { useEffect, useRef, useState } from 'react';
import { ColourPicker } from '@/components/colour/ColourPicker';
import { QUICK_STYLE_SIDEBAR_CLASS } from '@/components/canvas/QuickStyleSidebar';
import {
  MODEL_PART_SIDEBAR_WIDTH,
  quickStyleSidebarFill,
} from '@/components/canvas/quick-style-sidebar-place';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import { uiScaleStyle } from '@liveworkspace/workbench/lib/ui-scale';
import { useDesignColours } from '@/hooks/ui/useDesignColours';
import {
  MODEL_PALETTE,
  PART_NAME_MAX,
  PART_TEXT_MAX,
  moveParts,
  partName,
  patchParts,
  takesFinish,
  FINISHES,
  finishSettings,
  FINISH_DEPTH_MAX,
  FINISH_DEPTH_MIN,
  FINISH_SPACING_MAX,
  FINISH_SPACING_MIN,
  scaleParts,
  selectionBounds,
  withGroups,
  SHAPE_NAMES,
  type Model,
  type Part,
  type Vec3,
} from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelUi, selectionOn, useModelUi } from '@/lib/model-editor/model-ui';
import { boundsFor, toggleHole, toggleLock } from '@/lib/model-editor/model-actions';
import { fontOf, MODEL_TEXT_FONTS, textPartOutline } from '@/lib/model-editor/text-outline';

const SIZE_NAMES = ['Width', 'Depth', 'Height'] as const;
const SIZE_TAGS = ['W', 'D', 'H'] as const;

/** One value the parts share, or null where they differ. */
function shared<T>(parts: readonly Part[], read: (p: Part) => T): T | null {
  if (!parts.length) return null;
  const first = read(parts[0]!);
  return parts.every((p) => JSON.stringify(read(p)) === JSON.stringify(first)) ? first : null;
}

// The filament colours as the colour picker's swatches, each handing back its hex.
const FILAMENTS = MODEL_PALETTE.map((c) => ({ id: c.hex, colour: c.hex, label: c.name }));

// Where a finish goes: the walls, the top, or both (docs/specs/032-model/model-pages.md "The Part panel").
const WHERE = [
  { id: 'sides', label: 'Sides' },
  { id: 'top', label: 'Top' },
  { id: 'both', label: 'Both' },
] as const satisfies readonly { id: 'sides' | 'top' | 'both' | 'mixed'; label: string }[];

// Which way a finish runs (docs/specs/032-model/model-pages.md "The Part panel").
const DIRECTIONS = [
  { id: 'upright', label: 'Upright' },
  { id: 'level', label: 'Level' },
  { id: 'slant', label: 'Slanted' },
] as const satisfies readonly { id: 'upright' | 'level' | 'slant' | 'mixed'; label: string }[];

const KINDS = [
  { id: 'solid', label: 'Solid' },
  { id: 'hole', label: 'Hole' },
] as const satisfies readonly { id: 'solid' | 'hole' | 'mixed'; label: string }[];

export function ModelPartPanel({
  model: view,
  sheet = false,
  docked = false,
}: {
  model: ModelEditorView;
  sheet?: boolean;
  // On a desktop: the Quick Style sidebar, docked down the canvas's left (docs/specs/032-model/model-pages.md "The Part
  // panel"), wearing its frame and filling its place.
  docked?: boolean;
}) {
  const ui = useModelUi();
  const panelScale = useUiScale('panels');
  const yours = useDesignColours();
  const sel = selectionOn(ui, view.focusId);
  const model = view.model;
  // Keep Aspect Ratio, on by default (docs/specs/032-model/model-pages.md "The Part panel").
  const [lock, setLock] = useState(true);
  const [busy, setBusy] = useState(false);
  // Edit Text or a double-click on a text part: its words take the focus, all of them selected to type over.
  const textField = useRef<HTMLInputElement>(null);
  const textAsked = useRef(0);
  useEffect(() => {
    if (!ui.editText) return;
    const el = textField.current;
    el?.focus();
    el?.select();
  }, [ui.editText]);
  if (!model || !sel.length || (ui.panelShut && !sheet)) return null;
  const ids = withGroups(model, sel);
  const parts = model.parts.filter((p) => ids.has(p.id));
  if (!parts.length) return null;
  // Locked: shown, never changed, until it is unlocked (docs/specs/032-model/model-pages.md "Locking").
  const locked = parts.some((p) => p.locked);
  const may = view.canEdit && !locked;
  const one = parts.length === 1 ? parts[0]! : null;
  // The words to edit: the one text part selected, alone or in its group (a Name Tag's).
  const lettered = parts.filter((p) => p.shape === 'text');
  const words = lettered.length === 1 ? lettered[0]! : null;
  const box = selectionBounds(model, sel, boundsFor(view, model));
  const size: Vec3 | null = box
    ? [box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]]
    : null;
  const centre: Vec3 | null = box
    ? [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, box.min[2]]
    : null;
  const hole = shared(parts, (p) => !!p.hole);
  const colour = shared(parts, (p) => p.colour);
  const shape = shared(parts, (p) => p.shape);
  // `live`: one step of a scrub or a wheel, shown at once and undone with its run (settled by `view.settle`).
  const patch = (fields: Partial<Part>, event?: string, live = false) =>
    view.edit((m) => patchParts(m, sel, fields), event, live);
  // The parts with a finish on: Depth and Spacing set theirs alone.
  const finished = parts.filter((p) => p.finish && p.finish !== 'smooth');
  const finishOn = finished.length ? finished : null;
  // Direction: for the finishes that run one way (Ribbed, Fluted, Wavy); Slanted for a round part's walls or a top.
  const steerable = finished.filter(
    (p) => p.finish === 'ribbed' || p.finish === 'fluted' || p.finish === 'wavy',
  );
  const directed = steerable.length ? steerable : null;
  const slants = steerable.every(
    (p) => p.shape === 'cylinder' || p.shape === 'tube' || p.finishWhere === 'top',
  );
  const patchFinish = (fields: Partial<Part>, live = false) =>
    view.edit(
      (m) =>
        patchParts(
          m,
          finished.map((p) => p.id),
          fields,
        ),
      live ? undefined : 'ModelFinishSize',
      live,
    );
  // Size and Position read the selection's box off the model each edit runs on, so a fast run never works from a stale
  // one.
  const boxOf = (m: Model) => selectionBounds(m, sel, boundsFor(view, m));
  const setSize = (axis: 0 | 1 | 2, v: number, live = false) =>
    view.edit(
      (m) => {
        const b = boxOf(m);
        if (!b) return null;
        const side = b.max[axis] - b.min[axis];
        if (side <= 0) return null;
        const k = v / side;
        const factor: Vec3 = lock
          ? [k, k, k]
          : [axis === 0 ? k : 1, axis === 1 ? k : 1, axis === 2 ? k : 1];
        const at: Vec3 = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, b.min[2]];
        return scaleParts(m, sel, factor, at);
      },
      'ModelSize',
      live,
    );
  const setPosition = (axis: 0 | 1 | 2, v: number, live = false) =>
    view.edit(
      (m) => {
        const b = boxOf(m);
        if (!b) return null;
        const now = axis === 2 ? b.min[2] : (b.min[axis] + b.max[axis]) / 2;
        const d: Vec3 = [0, 0, 0];
        d[axis] = v - now;
        return moveParts(m, sel, d);
      },
      undefined,
      live,
    );
  const settle = () => view.settle();
  const setTurn = (axis: 0 | 1 | 2, v: number, live = false) => {
    if (!one) return;
    const turn = [...(one.turn ?? [0, 0, 0])] as Vec3;
    turn[axis] = v;
    patch({ turn }, 'ModelTurn', live);
  };
  // Typed live (ModelTextField): each pause draws the words so far, one run to undo. A slower answer for older words
  // than the last asked for is dropped.
  const setText = async (text: string) => {
    const one = words;
    if (!one) return;
    const asked = ++textAsked.current;
    const made = await textPartOutline(text, one.font);
    if (asked !== textAsked.current) return;
    if (!made) return view.toast('The text could not be drawn. Try again in a moment.');
    // The letters keep their height on the plate (depth) and take the width the words need.
    const depth = one.size[1];
    view.edit(
      (m) =>
        patchParts(m, [one.id], {
          text,
          outline: made.outline,
          size: [Math.min(1000, depth * made.aspect), depth, one.size[2]],
        }),
      undefined,
      true,
    );
  };
  const setFont = async (font: string) => {
    const one = words;
    if (!one) return;
    setBusy(true);
    try {
      const made = await textPartOutline(one.text ?? 'Text', font);
      if (!made) return;
      const depth = one.size[1];
      view.edit((m) =>
        patchParts(m, [one.id], {
          font,
          outline: made.outline,
          size: [Math.min(1000, depth * made.aspect), depth, one.size[2]],
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const title = one ? partName(one) : `${parts.length} parts`;
  return (
    <div
      data-floating-panel=""
      data-model-part-panel=""
      role="region"
      aria-label="Part"
      data-quick-style-sidebar={docked ? '' : undefined}
      // Pressing in the sidebar never reaches the canvas: no deselect, no orbit.
      onPointerDown={docked ? (e) => e.stopPropagation() : undefined}
      style={
        docked
          ? {
              ...uiScaleStyle(panelScale),
              ...quickStyleSidebarFill(panelScale, MODEL_PART_SIDEBAR_WIDTH),
            }
          : undefined
      }
      className={
        docked
          ? QUICK_STYLE_SIDEBAR_CLASS
          : sheet
            ? 'flex flex-col'
            : 'flex w-80 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white/95 shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95'
      }
    >
      <header className="flex items-center gap-2 px-4 pb-1 pt-3">
        {/* One part names itself here, typed in place; a text part is named by its words, several by their count. */}
        {one && one.shape !== 'text' ? (
          <>
            <h2 className="sr-only">{title}</h2>
            <input
              type="text"
              aria-label="Name"
              maxLength={PART_NAME_MAX}
              disabled={!may}
              defaultValue={one.name ?? ''}
              key={`${one.id}:${one.name ?? ''}`}
              placeholder={SHAPE_NAMES[one.shape]}
              onKeyDown={(e) => {
                if (isComposingKey(e)) return;
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                e.stopPropagation();
              }}
              onBlur={(e) => {
                const name = e.target.value.trim();
                if (name !== (one.name ?? '')) patch(name ? { name } : { name: undefined });
              }}
              className="-mx-1.5 h-8 min-w-0 flex-1 truncate rounded-md border border-transparent bg-transparent px-1.5 text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-900 hover:border-slate-200 focus:border-brand-500 focus:bg-white disabled:hover:border-transparent dark:text-slate-50 dark:placeholder:text-slate-50 dark:hover:border-slate-700 dark:focus:bg-slate-950"
            />
          </>
        ) : (
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
            {title}
          </h2>
        )}
        {busy ? (
          <span className="text-brand-700 dark:text-brand-300">
            <Spinner size={16} />
          </span>
        ) : null}
        {sheet ? null : (
          <button
            type="button"
            aria-label="Close the Part panel"
            onClick={() => modelUi.shutPanel()}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <CloseIcon />
          </button>
        )}
      </header>
      <div
        className={
          docked
            ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain'
            : 'max-h-[min(70vh,640px)] overflow-y-auto'
        }
      >
        {locked && view.canEdit ? (
          <div className="mx-3 mt-3">
            <Callout
              tone="warning"
              size="sm"
              title="Locked"
              action={{ label: 'Unlock', onSelect: () => toggleLock(view) }}
            >
              Unlock it to move or change it.
            </Callout>
          </div>
        ) : null}
        {/* The words first: what a text part is for (docs/specs/032-model/model-pages.md "The Part panel"). */}
        {words ? (
          <Section title="Text">
            <ModelTextField
              key={words.id}
              text={words.text ?? ''}
              max={PART_TEXT_MAX}
              disabled={!may || busy}
              inputRef={textField}
              onType={setText}
              onDone={settle}
            />
            <label className="flex flex-col gap-0.5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Font
              </span>
              <Select
                aria-label="Font"
                size="sm"
                className="w-full"
                disabled={!may || busy}
                value={fontOf(words.font).id}
                onChange={(e) => void setFont(e.target.value)}
              >
                {MODEL_TEXT_FONTS.map((id) => (
                  <option key={id} value={id}>
                    {fontOf(id).label}
                  </option>
                ))}
              </Select>
            </label>
          </Section>
        ) : null}
        <Section>
          {/* The shared segmented switch; a fieldset holds it still for someone who may not change the part. */}
          <fieldset disabled={!may} className="contents">
            <SegmentedRadio
              label="Solid or Hole"
              options={KINDS}
              value={hole === null ? 'mixed' : hole ? 'hole' : 'solid'}
              onChange={(k) => k !== 'mixed' && toggleHole(view, k === 'hole')}
            />
          </fieldset>
          {hole === false ? null : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {hole === true
                ? 'Cuts its shape out of the solids it is grouped with: select it and a solid, then Group.'
                : 'Some are solid, some are holes.'}
            </p>
          )}
        </Section>
        {hole ? null : (
          <Section
            title="Colour"
            fold="colour"
            summary={
              <span
                aria-hidden
                className="inline-block h-3.5 w-3.5 rounded ring-1 ring-inset ring-black/10 align-middle"
                style={{ background: colour ?? 'transparent' }}
              />
            }
          >
            {/* The app's one colour picker (docs/specs/004-interface-design/colour-picker.md): the filament colours
                in place of a theme's, the standard colours, and the design's custom colours ending in +. */}
            {may ? (
              <ColourPicker
                label="Colour"
                value={colour ?? null}
                theme={[]}
                standard={[{ heading: 'Filament', options: FILAMENTS }]}
                yours={yours}
                onPick={(hex) => {
                  if (may && /^#[0-9a-f]{6}$/i.test(hex))
                    patch({ colour: hex.toLowerCase() }, 'ModelColour');
                }}
              />
            ) : (
              // Someone who may not edit reads the colour, with no picker to press.
              <p className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                <span
                  aria-hidden
                  className="h-5 w-5 rounded ring-1 ring-inset ring-black/10"
                  style={{ background: colour ?? 'transparent' }}
                />
                {colour ? (MODEL_PALETTE.find((c) => c.hex === colour)?.name ?? colour) : 'Mixed'}
              </p>
            )}
          </Section>
        )}
        {size ? (
          <Section
            title="Size (mm)"
            fold="size"
            summary={size ? size.map((v) => Math.round(v * 10) / 10).join(' x ') : undefined}
            aside={<AspectLock on={lock} disabled={!may} onToggle={() => setLock((l) => !l)} />}
          >
            <div className="grid grid-cols-3 gap-1.5">
              {([0, 1, 2] as const).map((a) => (
                <NumberField
                  key={a}
                  label={SIZE_NAMES[a]}
                  tag={SIZE_TAGS[a]}
                  value={size[a]}
                  min={0.1}
                  max={1000}
                  disabled={!may}
                  onSet={(v) => setSize(a, v)}
                  onLive={(v) => setSize(a, v, true)}
                  onSettle={settle}
                />
              ))}
            </div>
          </Section>
        ) : null}
        {centre ? (
          <Section
            title="Placement"
            fold="placement"
            summary={`${AXES.map((a, i) => `${a} ${Math.round(centre[i]! * 10) / 10}`).join(' ')}`}
          >
            <SubLabel>Position (mm)</SubLabel>
            <div className="grid grid-cols-3 gap-1.5">
              {([0, 1, 2] as const).map((a) => (
                <NumberField
                  key={a}
                  label={`Position ${AXES[a]}`}
                  tag={AXES[a]}
                  axis={a}
                  value={centre[a]}
                  min={-2000}
                  max={2000}
                  disabled={!may}
                  onSet={(v) => setPosition(a, v)}
                  onLive={(v) => setPosition(a, v, true)}
                  onSettle={settle}
                />
              ))}
            </div>
            {one ? (
              <>
                <SubLabel>Turn (°)</SubLabel>
                <div className="grid grid-cols-3 gap-1.5">
                  {([0, 1, 2] as const).map((a) => (
                    <NumberField
                      key={a}
                      label={`Turn ${AXES[a]}`}
                      tag={AXES[a]}
                      axis={a}
                      step={5}
                      value={one.turn?.[a] ?? 0}
                      disabled={!may}
                      onSet={(v) => setTurn(a, v)}
                      onLive={(v) => setTurn(a, v, true)}
                      onSettle={settle}
                    />
                  ))}
                </div>
              </>
            ) : null}
          </Section>
        ) : null}
        {hole || !finishesFor(parts).length ? null : (
          <Section
            title="Finish"
            fold="finish"
            fresh
            key={parts.map((p) => p.id).join()}
            summary={(() => {
              const f = shared(parts, (p) => p.finish ?? 'smooth');
              return f ? FINISHES[f].label : 'Mixed';
            })()}
          >
            <ModelFinishPicker
              parts={parts}
              disabled={!may}
              onPick={(finish) =>
                view.edit(
                  (m) =>
                    patchParts(
                      m,
                      parts.filter((p) => takesFinish(p, finish)).map((p) => p.id),
                      { finish: finish === 'smooth' ? undefined : finish },
                    ),
                  'ModelFinish',
                )
              }
            />
            {finishOn && directed ? (
              <fieldset disabled={!may} className="contents">
                <SegmentedRadio
                  label="Which way the finish runs"
                  options={slants ? DIRECTIONS : DIRECTIONS.slice(0, 2)}
                  value={shared(directed, (p) => p.finishDirection ?? 'upright') ?? 'mixed'}
                  onChange={(d) =>
                    d !== 'mixed' &&
                    patchFinish({ finishDirection: d === 'upright' ? undefined : d })
                  }
                />
              </fieldset>
            ) : null}
            {finishOn ? (
              <fieldset disabled={!may} className="contents">
                <SegmentedRadio
                  label="Where the finish goes"
                  options={WHERE}
                  value={shared(finishOn, (p) => p.finishWhere ?? 'sides') ?? 'mixed'}
                  onChange={(w) =>
                    w !== 'mixed' && patchFinish({ finishWhere: w === 'sides' ? undefined : w })
                  }
                />
              </fieldset>
            ) : null}
            {finishOn ? (
              <div className="grid grid-cols-2 gap-1.5">
                <NumberField
                  label="Groove"
                  unit="mm"
                  value={shared(finishOn, (p) => finishSettings(p).depth)}
                  min={FINISH_DEPTH_MIN}
                  max={FINISH_DEPTH_MAX}
                  step={0.1}
                  disabled={!may}
                  onSet={(v) => patchFinish({ finishDepth: v })}
                  onLive={(v) => patchFinish({ finishDepth: v }, true)}
                  onSettle={settle}
                />
                <NumberField
                  label="Spacing"
                  unit="mm"
                  value={shared(finishOn, (p) => finishSettings(p).spacing)}
                  min={FINISH_SPACING_MIN}
                  max={FINISH_SPACING_MAX}
                  step={0.5}
                  disabled={!may}
                  onSet={(v) => patchFinish({ finishSpacing: v })}
                  onLive={(v) => patchFinish({ finishSpacing: v }, true)}
                  onSettle={settle}
                />
              </div>
            ) : null}
          </Section>
        )}
        {shape === 'box' ? (
          <Section title="Box" fold="shape">
            <div className="grid grid-cols-2 gap-1.5">
              <NumberField
                label="Corner Radius"
                unit="mm"
                value={shared(parts, (p) => p.radius ?? 0)}
                min={0}
                max={500}
                disabled={!may}
                onSet={(v) => patch({ radius: v || undefined })}
                onLive={(v) => patch({ radius: v || undefined }, undefined, true)}
                onSettle={settle}
              />
              <NumberField
                label="Hollow Wall"
                unit="mm"
                value={shared(parts, (p) => p.wall ?? 0)}
                min={0}
                max={500}
                step={0.5}
                disabled={!may}
                onSet={(v) => patch({ wall: v || undefined })}
                onLive={(v) => patch({ wall: v || undefined }, undefined, true)}
                onSettle={settle}
              />
            </div>
          </Section>
        ) : null}
        {shape === 'cylinder' || shape === 'cone' || shape === 'pyramid' ? (
          <Section title={SHAPE_NAMES[shape]} fold="shape">
            <div className="grid grid-cols-2 gap-1.5">
              <NumberField
                label="Sides"
                value={shared(parts, (p) => p.sides ?? (shape === 'pyramid' ? 4 : 64))}
                min={3}
                max={64}
                disabled={!may}
                onSet={(v) => patch({ sides: Math.round(v) })}
                onLive={(v) => patch({ sides: Math.round(v) }, undefined, true)}
                onSettle={settle}
              />
              {shape === 'cone' ? (
                <NumberField
                  label="Top"
                  unit="%"
                  value={shared(parts, (p) => Math.round((p.top ?? 0) * 100))}
                  min={0}
                  max={100}
                  disabled={!may}
                  onSet={(v) => patch({ top: v / 100 || undefined })}
                  onLive={(v) => patch({ top: v / 100 || undefined }, undefined, true)}
                  onSettle={settle}
                />
              ) : null}
            </div>
          </Section>
        ) : null}
        {shape === 'tube' ? (
          <Section title="Tube" fold="shape">
            <NumberField
              label="Wall"
              unit="mm"
              value={shared(parts, (p) => p.wall ?? 2)}
              min={0.1}
              max={500}
              disabled={!may}
              onSet={(v) => patch({ wall: v })}
              onLive={(v) => patch({ wall: v }, undefined, true)}
              onSettle={settle}
            />
          </Section>
        ) : null}
        {shape === 'torus' ? (
          <Section title="Torus" fold="shape">
            <NumberField
              label="Thickness"
              unit="mm"
              value={shared(parts, (p) => p.thickness ?? 3)}
              min={0.1}
              max={500}
              disabled={!may}
              onSet={(v) => patch({ thickness: v })}
              onLive={(v) => patch({ thickness: v }, undefined, true)}
              onSettle={settle}
            />
          </Section>
        ) : null}
      </div>
    </div>
  );
}
