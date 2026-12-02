'use client';

// The print estimate beside the camera views (docs/specs/032-model/model-pages.md "The print estimate"): how long the
// model prints and the filament it takes, kept up to date as it is built, and on a press each colour's grams and cost,
// the colour changes, and the infill and filament price it is worked out with (each person's own).
import { useDeferredValue, useMemo, useState } from 'react';
import { HoverCard } from '@liveworkspace/ui';
import { CLUSTER_CONTROL_REST } from '@liveworkspace/workbench/components/canvas/cluster-strip';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { MODEL_PALETTE } from '@livedesign/model-engine';
import {
  estimatePrint,
  materialOf,
  optimiseModel,
  PRICES_READ,
  PRINT_MATERIALS,
} from '@livedesign/model-engine/export';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import {
  ESTIMATE_CURRENCIES,
  setEstimatePrefs,
  useEstimatePrefs,
  type EstimateCurrency,
} from '@/lib/model-editor/estimate-settings';
import { Heading } from './model-tool-parts';
import { ModelClusterPopover } from './ModelClusterPopover';
import { modelEstimateHeroArt } from './model-hero-art';
import { ModelGlyphs } from './model-icons';

export function formatDuration(minutes: number): string {
  const m = Math.max(1, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${String(m % 60).padStart(2, '0')} min`;
}

const grams = (g: number) => (g < 10 ? `${g.toFixed(1)} g` : `${Math.round(g)} g`);
const colourName = (hex: string) =>
  MODEL_PALETTE.find((c) => c.hex === hex.toLowerCase())?.name ?? hex.toUpperCase();

const FIELD =
  'h-8 w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 text-sm tabular-nums outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

export function ModelEstimate({ model: view }: { model: ModelEditorView }) {
  const prefs = useEstimatePrefs();
  const [open, setOpen] = useState(false);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  // Worked out a beat behind a drag, never in its way.
  const model = useDeferredValue(view.model);
  const builder = view.builder;
  const meshes = view.meshes;
  const estimate = useMemo(() => {
    void meshes;
    if (!model || !builder) return null;
    try {
      return estimatePrint(builder.build(model), model, prefs);
    } catch {
      return null;
    }
  }, [model, builder, prefs, meshes]);
  const money = useMemo(
    () =>
      new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: prefs.currency,
        maximumFractionDigits: prefs.currency === 'JPY' ? 0 : 2,
      }),
    [prefs.currency],
  );
  const phone = useIsMobileViewport();
  if (!builder) return null;
  const short = estimate
    ? `${formatDuration(estimate.minutes)} · ${grams(estimate.grams)}`
    : 'Estimate';
  const optimiseButton =
    view.canEdit && estimate ? (
      <button
        type="button"
        data-model-optimise=""
        onClick={() => optimise(view, prefs, money.format.bind(money))}
        className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-700 text-sm font-medium text-white transition hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
      >
        {ModelGlyphs.optimise()}
        Optimise Model
      </button>
    ) : undefined;
  return (
    <>
      <HoverCard
        title="Print Estimate"
        description="About how long it prints and the filament it takes. Press for each colour's cost."
        disabled={open}
      >
        <button
          ref={setButton}
          type="button"
          data-model-estimate=""
          aria-label={`Print estimate: ${short}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setOpen((o) => !o)}
          className={`flex h-11 items-center justify-center transition ${
            phone ? 'w-11' : 'gap-2 px-3.5 text-sm font-medium tabular-nums'
          } ${
            open
              ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100'
              : CLUSTER_CONTROL_REST
          }`}
        >
          {ModelGlyphs.estimate()}
          {/* A phone's cluster has room for one row beside Undo and Ask AI: the stopwatch alone there, the time and
              grams in its label and its sheet. */}
          {phone ? null : <span aria-hidden>{short}</span>}
        </button>
      </HoverCard>
      {open ? (
        <ModelClusterPopover
          anchor={button}
          anchorSelector="[data-model-estimate]"
          art={modelEstimateHeroArt}
          title="Print Estimate"
          subtitle="Time, filament and cost"
          width={340}
          footer={optimiseButton}
          onClose={(focus) => {
            setOpen(false);
            if (focus) button?.focus();
          }}
        >
          <div className="flex flex-col gap-3">
            {estimate ? (
              <>
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                    {formatDuration(estimate.minutes)}
                  </span>
                  <span className="text-sm tabular-nums text-slate-600 dark:text-slate-300">
                    {grams(estimate.grams)} · {money.format(estimate.cost)}
                  </span>
                </div>
                <div>
                  <Heading>Filament</Heading>
                  <ul className="flex flex-col gap-1 px-1" aria-label="Filament by colour">
                    {estimate.colours.map((c) => (
                      <li key={c.colour} className="flex items-center gap-2 text-sm tabular-nums">
                        <span
                          aria-hidden
                          className="h-3.5 w-3.5 shrink-0 rounded ring-1 ring-inset ring-black/10"
                          style={{ background: c.colour }}
                        />
                        <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-200">
                          {colourName(c.colour)}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">{grams(c.grams)}</span>
                        <span className="w-16 text-right text-slate-900 dark:text-slate-50">
                          {money.format(c.cost)}
                        </span>
                      </li>
                    ))}
                    {estimate.changes > 0 ? (
                      <li className="flex items-center gap-2 text-sm tabular-nums text-slate-500 dark:text-slate-400">
                        <span aria-hidden className="h-3.5 w-3.5 shrink-0" />
                        <span className="min-w-0 flex-1 truncate">
                          {estimate.changes} colour {estimate.changes === 1 ? 'change' : 'changes'}{' '}
                          (purge)
                        </span>
                        <span>{grams(estimate.purgeGrams)}</span>
                        <span className="w-16 text-right">
                          {money.format((estimate.purgeGrams * prefs.pricePerKg) / 1000)}
                        </span>
                      </li>
                    ) : null}
                  </ul>
                </div>
              </>
            ) : (
              <p className="px-1 text-sm text-slate-500 dark:text-slate-400">
                Add a solid shape to see how long it prints.
              </p>
            )}
            <div className="flex flex-col gap-1 border-t border-slate-100 px-1 pt-3 dark:border-slate-800">
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Material
                </span>
                <select
                  aria-label="Material"
                  value={prefs.material}
                  onChange={(e) => setEstimatePrefs({ material: e.target.value })}
                  className={`${FIELD} cursor-pointer`}
                >
                  {PRINT_MATERIALS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
              <p
                className="text-[11px] text-slate-500 dark:text-slate-400"
                data-model-list-price=""
              >
                {listLine(prefs)}
              </p>
            </div>
            <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 px-1">
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Infill %
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={5}
                  aria-label="Infill percent"
                  value={Math.round(prefs.infill * 100)}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v))
                      setEstimatePrefs({ infill: Math.min(100, Math.max(0, v)) / 100 });
                  }}
                  onKeyDown={(e) => e.stopPropagation()}
                  className={FIELD}
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Price per kg
                </span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  aria-label="Filament price per kilogram"
                  value={prefs.pricePerKg}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0) setEstimatePrefs({ pricePerKg: v });
                  }}
                  onKeyDown={(e) => e.stopPropagation()}
                  className={FIELD}
                />
              </label>
              <select
                aria-label="Currency"
                value={prefs.currency}
                onChange={(e) => setEstimatePrefs({ currency: e.target.value as EstimateCurrency })}
                className={`${FIELD} w-auto cursor-pointer`}
              >
                {ESTIMATE_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <p className="px-1 text-xs text-slate-500 dark:text-slate-400">
              An estimate for a 0.4 mm nozzle at 0.2 mm layers in {materialOf(prefs.material).name},
              without supports. Your slicer gives the final figure.
            </p>
          </div>
        </ModelClusterPopover>
      ) : null}
    </>
  );
}

/** Optimise Model: one edit (one Undo) that lays free-standing parts flatter, sets floating ones on the plate and
 *  merges near-identical colours, then says what it saved. */
function optimise(
  view: ModelEditorView,
  prefs: { infill: number; pricePerKg: number },
  money: (n: number) => string,
): void {
  const model = view.model;
  const builder = view.builder;
  if (!model || !builder || !view.canEdit) return;
  const out = optimiseModel(builder.build(model), model, prefs);
  if (!out) {
    view.toast(
      'Already optimised: nothing to lay flat, set on the plate, slim, even or merge.',
      'done',
    );
    return;
  }
  view.edit(() => out.model, 'ModelOptimise');
  const after = estimatePrint(builder.build(out.model), out.model, prefs);
  const did = [
    out.turned ? `laid ${out.turned} ${out.turned === 1 ? 'part' : 'parts'} flatter` : '',
    out.dropped ? `set ${out.dropped} on the plate` : '',
    out.slimmed
      ? `slimmed ${out.slimmed} raised ${out.slimmed === 1 ? 'detail' : 'details'} to 1.2 mm`
      : '',
    out.evened ? `evened ${out.evened} ${out.evened === 1 ? 'height' : 'heights'}` : '',
    out.merged
      ? `merged ${out.merged} near-identical ${out.merged === 1 ? 'colour' : 'colours'}`
      : '',
  ].filter(Boolean);
  const saved = after
    ? ` ${formatDuration(out.before.minutes)} to ${formatDuration(after.minutes)}, ${money(out.before.cost)} to ${money(after.cost)}.`
    : '';
  view.toast(`Optimised: ${did.join(', ')}.${saved} Undo puts it back.`, 'done');
}

// Where the price comes from: the material's list price on Bambu Lab's UK store (in pounds), said beside the field.
function listLine(prefs: { material: string; currency: string; pricePerKg: number }): string {
  const m = materialOf(prefs.material);
  const list = `£${m.gbpPerKg.toFixed(2)}`;
  if (prefs.currency !== 'GBP')
    return `Bambu Lab UK lists ${m.name} at ${list} a kg (${PRICES_READ}). Enter what you pay in ${prefs.currency}.`;
  return Math.abs(prefs.pricePerKg - m.gbpPerKg) < 0.005
    ? `Bambu Lab's list price, ${list} a kg, not a sale price (${PRICES_READ}).`
    : `Your own price. Bambu Lab lists ${m.name} at ${list} a kg.`;
}
