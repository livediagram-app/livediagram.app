'use client';

// The Part panel (docs/specs/032-model/model-pages.md "The Part panel"): what the selected parts are, and the place to
// change them by number. Name, Solid or Hole, Colour, Size, Position, Turn and the shape's own settings; a field the
// parts differ in shows blank and a value typed sets each. Size and Position are the selection's, as one: typing
// a width stretches the whole selection, typing X moves it. A Participant or a Viewer reads it.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ColourPicker } from '@/components/colour/ColourPicker';
import { useDesignColours } from '@/hooks/ui/useDesignColours';
import { Tooltip } from '@livedesign/ui';
import {
  MODEL_PALETTE,
  PART_NAME_MAX,
  PART_TEXT_MAX,
  moveParts,
  partName,
  patchParts,
  scaleParts,
  selectionBounds,
  withGroups,
  SHAPE_NAMES,
  type Part,
  type Vec3,
} from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelUi, selectionOn, useModelUi } from '@/lib/model-editor/model-ui';
import { boundsFor, toggleHole } from '@/lib/model-editor/model-actions';
import { evalArith, showMm } from '@/lib/model-editor/arith';
import { fontOf, MODEL_TEXT_FONTS, textPartOutline } from '@/lib/model-editor/text-outline';

const AXES = ['X', 'Y', 'Z'] as const;
const SIZE_NAMES = ['Width', 'Depth', 'Height'] as const;

/** A number field: arithmetic allowed, set on Enter or leaving it, Escape puts it back. Blank shows the parts
 *  differ. */
function NumberField({
  label,
  name = label,
  value,
  unit,
  disabled,
  min,
  max,
  onSet,
}: {
  label: string;
  // The field's accessible name where its label alone repeats (Position X, Turn X).
  name?: string;
  value: number | null;
  unit?: string;
  disabled?: boolean;
  min?: number;
  max?: number;
  onSet: (v: number) => void;
}) {
  const shown = value === null ? '' : showMm(value);
  const [text, setText] = useState(shown);
  const [bad, setBad] = useState(false);
  // The value moved under the field (a drag, an undo, a peer): it shows the new one.
  const [was, setWas] = useState(shown);
  if (was !== shown) {
    setWas(shown);
    setText(shown);
    setBad(false);
  }
  const commit = () => {
    if (text === shown) return;
    const v = evalArith(text);
    if (v === null) {
      setBad(true);
      return;
    }
    const clamped = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
    setBad(false);
    onSet(clamped);
  };
  return (
    <label className="flex min-w-0 flex-col gap-0.5">
      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</span>
      <span
        className={`flex items-center rounded-md border bg-white px-2 dark:bg-slate-950 ${
          bad ? 'border-red-400' : 'border-slate-200 dark:border-slate-700'
        } focus-within:border-brand-500`}
      >
        <input
          type="text"
          inputMode="decimal"
          aria-label={name}
          aria-invalid={bad}
          value={text}
          placeholder={value === null ? 'Mixed' : undefined}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commit();
              (e.target as HTMLInputElement).select();
            } else if (e.key === 'Escape') {
              setText(shown);
              setBad(false);
              (e.target as HTMLInputElement).blur();
            }
            e.stopPropagation();
          }}
          className="h-8 w-full min-w-0 bg-transparent text-sm tabular-nums text-slate-900 outline-none disabled:text-slate-500 dark:text-slate-100"
        />
        {unit ? <span className="pl-1 text-xs text-slate-400">{unit}</span> : null}
      </span>
    </label>
  );
}

const Section = ({
  title,
  children,
  aside,
}: {
  title: string;
  children: ReactNode;
  aside?: ReactNode;
}) => (
  <section className="flex flex-col gap-2 border-t border-slate-100 px-4 py-3 first:border-t-0 dark:border-slate-800">
    <div className="flex items-center justify-between">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {title}
      </h3>
      {aside}
    </div>
    {children}
  </section>
);

/** One value the parts share, or null where they differ. */
function shared<T>(parts: readonly Part[], read: (p: Part) => T): T | null {
  if (!parts.length) return null;
  const first = read(parts[0]!);
  return parts.every((p) => JSON.stringify(read(p)) === JSON.stringify(first)) ? first : null;
}

// The filament colours as the colour picker's swatches, each handing back its hex.
const FILAMENTS = MODEL_PALETTE.map((c) => ({ id: c.hex, colour: c.hex, label: c.name }));

export function ModelPartPanel({
  model: view,
  sheet = false,
}: {
  model: ModelEditorView;
  sheet?: boolean;
}) {
  const ui = useModelUi();
  const yours = useDesignColours();
  const sel = selectionOn(ui, view.focusId);
  const model = view.model;
  const [lock, setLock] = useState(false);
  const [busy, setBusy] = useState(false);
  // Edit Text or a double-click on a text part: its words take the focus, all of them selected to type over.
  const textField = useRef<HTMLInputElement>(null);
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
  const may = view.canEdit;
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
  const patch = (fields: Partial<Part>, event?: string) =>
    view.edit((m) => patchParts(m, sel, fields), event);

  const setSize = (axis: 0 | 1 | 2, v: number) => {
    if (!size || !centre || size[axis] <= 0) return;
    const k = v / size[axis];
    const factor: Vec3 = lock
      ? [k, k, k]
      : [axis === 0 ? k : 1, axis === 1 ? k : 1, axis === 2 ? k : 1];
    view.edit((m) => scaleParts(m, sel, factor, centre), 'ModelSize');
  };
  const setPosition = (axis: 0 | 1 | 2, v: number) => {
    if (!centre) return;
    const d: Vec3 = [0, 0, 0];
    d[axis] = v - centre[axis];
    view.edit((m) => moveParts(m, sel, d));
  };
  const setText = async (text: string) => {
    const one = words;
    if (!one) return;
    setBusy(true);
    try {
      const made = await textPartOutline(text, one.font);
      if (!made) return view.toast('The text could not be drawn. Try again in a moment.');
      // The letters keep their height on the plate (depth) and take the width the words need.
      const depth = one.size[1];
      view.edit((m) =>
        patchParts(m, [one.id], {
          text,
          outline: made.outline,
          size: [Math.min(1000, depth * made.aspect), depth, one.size[2]],
        }),
      );
    } finally {
      setBusy(false);
    }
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
      className={
        sheet
          ? 'flex flex-col'
          : 'flex w-80 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white/95 shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95'
      }
    >
      <header className="flex items-center gap-2 px-4 pb-1 pt-3">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
          {title}
        </h2>
        {busy ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-brand-500" />
        ) : null}
        {sheet ? null : (
          <button
            type="button"
            aria-label="Close the Part panel"
            onClick={() => modelUi.shutPanel()}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            ×
          </button>
        )}
      </header>
      <div className="max-h-[min(70vh,640px)] overflow-y-auto">
        {/* The words first: what a text part is for (docs/specs/032-model/model-pages.md "The Part panel"). */}
        {words ? (
          <Section title="Text">
            <input
              type="text"
              aria-label="Text"
              maxLength={PART_TEXT_MAX}
              disabled={!may || busy}
              defaultValue={words.text ?? ''}
              key={`${words.id}:${words.text ?? ''}`}
              ref={textField}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                e.stopPropagation();
              }}
              onBlur={(e) => {
                const text = e.target.value.trim();
                if (text && text !== words.text) void setText(text);
              }}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-sm outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <label className="flex flex-col gap-0.5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Font
              </span>
              <select
                aria-label="Font"
                disabled={!may || busy}
                value={fontOf(words.font).id}
                onChange={(e) => void setFont(e.target.value)}
                className="h-8 cursor-pointer rounded-md border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {MODEL_TEXT_FONTS.map((id) => (
                  <option key={id} value={id}>
                    {fontOf(id).label}
                  </option>
                ))}
              </select>
            </label>
          </Section>
        ) : null}
        {one ? (
          <Section title="Name">
            <input
              type="text"
              aria-label="Name"
              maxLength={PART_NAME_MAX}
              disabled={!may}
              defaultValue={one.name ?? ''}
              key={`${one.id}:${one.name ?? ''}`}
              placeholder={SHAPE_NAMES[one.shape]}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                e.stopPropagation();
              }}
              onBlur={(e) => {
                const name = e.target.value.trim();
                if (name !== (one.name ?? '')) patch(name ? { name } : { name: undefined });
              }}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-sm outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </Section>
        ) : null}
        <Section title="Kind">
          <div
            role="radiogroup"
            aria-label="Solid or Hole"
            className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
          >
            {([false, true] as const).map((h) => (
              <button
                key={String(h)}
                type="button"
                role="radio"
                aria-checked={hole === h}
                disabled={!may}
                onClick={() => toggleHole(view, h)}
                className={`h-8 cursor-pointer rounded-md text-sm font-medium disabled:cursor-default ${
                  hole === h
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {h ? 'Hole' : 'Solid'}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {hole === true
              ? 'Cuts its shape out of the solids it is grouped with: select it and a solid, then Group.'
              : hole === false
                ? 'Adds material. A hole cuts its shape out of the solids you group it with.'
                : 'Some are solid, some are holes.'}
          </p>
        </Section>
        {hole ? null : (
          <Section title="Colour">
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
            aside={
              <Tooltip
                label={
                  lock
                    ? 'Proportions kept: click to size each side freely'
                    : 'Click to keep proportions'
                }
              >
                <button
                  type="button"
                  aria-pressed={lock}
                  aria-label="Keep proportions"
                  onClick={() => setLock((l) => !l)}
                  className={`cursor-pointer rounded px-1.5 py-0.5 text-xs ${lock ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'text-slate-500'}`}
                >
                  {lock ? 'Locked' : 'Free'}
                </button>
              </Tooltip>
            }
          >
            <div className="grid grid-cols-3 gap-2">
              {([0, 1, 2] as const).map((a) => (
                <NumberField
                  key={a}
                  label={SIZE_NAMES[a]}
                  value={size[a]}
                  min={0.1}
                  max={1000}
                  disabled={!may}
                  onSet={(v) => setSize(a, v)}
                />
              ))}
            </div>
          </Section>
        ) : null}
        {centre ? (
          <Section title="Position (mm)">
            <div className="grid grid-cols-3 gap-2">
              {([0, 1, 2] as const).map((a) => (
                <NumberField
                  key={a}
                  label={AXES[a]}
                  name={`Position ${AXES[a]}`}
                  value={centre[a]}
                  min={-2000}
                  max={2000}
                  disabled={!may}
                  onSet={(v) => setPosition(a, v)}
                />
              ))}
            </div>
          </Section>
        ) : null}
        {one ? (
          <Section title="Turn (°)">
            <div className="grid grid-cols-3 gap-2">
              {([0, 1, 2] as const).map((a) => (
                <NumberField
                  key={a}
                  label={AXES[a]}
                  name={`Turn ${AXES[a]}`}
                  value={one.turn?.[a] ?? 0}
                  disabled={!may}
                  onSet={(v) => {
                    const turn = [...(one.turn ?? [0, 0, 0])] as Vec3;
                    turn[a] = v;
                    patch({ turn }, 'ModelTurn');
                  }}
                />
              ))}
            </div>
          </Section>
        ) : null}
        {shape === 'box' ? (
          <Section title="Box">
            <NumberField
              label="Corner Radius"
              unit="mm"
              value={shared(parts, (p) => p.radius ?? 0)}
              min={0}
              max={500}
              disabled={!may}
              onSet={(v) => patch({ radius: v || undefined })}
            />
          </Section>
        ) : null}
        {shape === 'cylinder' || shape === 'cone' || shape === 'pyramid' ? (
          <Section title={SHAPE_NAMES[shape]}>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Sides"
                value={shared(parts, (p) => p.sides ?? (shape === 'pyramid' ? 4 : 64))}
                min={3}
                max={64}
                disabled={!may}
                onSet={(v) => patch({ sides: Math.round(v) })}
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
                />
              ) : null}
            </div>
          </Section>
        ) : null}
        {shape === 'tube' ? (
          <Section title="Tube">
            <NumberField
              label="Wall"
              unit="mm"
              value={shared(parts, (p) => p.wall ?? 2)}
              min={0.1}
              max={500}
              disabled={!may}
              onSet={(v) => patch({ wall: v })}
            />
          </Section>
        ) : null}
        {shape === 'torus' ? (
          <Section title="Torus">
            <NumberField
              label="Thickness"
              unit="mm"
              value={shared(parts, (p) => p.thickness ?? 3)}
              min={0.1}
              max={500}
              disabled={!may}
              onSet={(v) => patch({ thickness: v })}
            />
          </Section>
        ) : null}
      </div>
    </div>
  );
}
