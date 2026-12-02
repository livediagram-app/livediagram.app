'use client';

// The 3D Print export (docs/specs/032-model/model-pages.md "Exports"): which model, what of it (the whole model or the
// selected parts), then 3MF or STL.
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Select } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { downloadBlob } from '@liveworkspace/ui/download-blob';
import { Button, Dialog, DialogFooter } from '@livedesign/ui';
import {
  dropToPlate,
  groupLooseHoles,
  looseHoles,
  plateOf,
  withGroups,
  type Model,
} from '@livedesign/model-engine';
import type { LaidOutPage } from '@livedesign/design';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { selectionOn, useModelUi } from '@/lib/model-editor/model-ui';
import { boundsFor } from '@/lib/model-editor/model-actions';
import { exportCheck, type ModelFormat } from '@/lib/model-editor/model-export';
import { track } from '@/lib/telemetry';
import { PhotoDialogHero } from '@/components/photo/PhotoDialogHero';
import { modelPrintHeroArt } from './model-hero-art';

const EMPTY: Model = { parts: [] };
type Scope = 'model' | 'selection';

const pageLabel = (pages: readonly LaidOutPage[], id: string) => {
  const i = pages.findIndex((p) => p.id === id);
  return pages[i]?.name?.trim() || `Page ${i + 1}`;
};

/** What a scope exports: one model a file, each with the words its file name ends in. */
export function exportTargets(
  m: Model,
  scope: Scope,
  selection: readonly string[],
): { model: Model; suffix: string }[] {
  if (scope === 'selection') {
    const own = withGroups(m, selection);
    return [
      { model: { ...m, parts: m.parts.filter((p) => own.has(p.id)) }, suffix: ' - Selection' },
    ];
  }
  return [{ model: m, suffix: '' }];
}

function Choice({
  name,
  checked,
  onPick,
  label,
  line,
}: {
  name: string;
  checked: boolean;
  onPick: () => void;
  label: string;
  line: ReactNode;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 ${
        checked
          ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-500/10'
          : 'border-slate-200 dark:border-slate-700'
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onPick} className="mt-1" />
      <span>
        <span className="block text-sm font-semibold text-slate-900 dark:text-slate-50">
          {label}
        </span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">{line}</span>
      </span>
    </label>
  );
}

export function ModelExportDialog({
  model: view,
  pages,
  designName,
  onClose,
}: {
  model: ModelEditorView;
  pages: readonly LaidOutPage[];
  designName: string;
  onClose: () => void;
}) {
  const titleId = useId();
  const ui = useModelUi();
  const modelPages = pages.filter((p) => p.kind === 'model');
  const [pageId, setPageId] = useState(view.focusId ?? modelPages[0]?.id ?? '');
  const [format, setFormat] = useState<ModelFormat>('3mf');
  const [busy, setBusy] = useState(false);
  const m: Model = view.models[pageId] ?? EMPTY;
  const inFocus = pageId === view.focusId;
  const picked = selectionOn(ui, pageId);
  const selection = useMemo(() => (inFocus ? picked : []), [inFocus, picked]);
  const scopes: [Scope, string, string][] = [
    ['model', 'The Model', 'Every part on the plate.'],
    ...(selection.length
      ? ([['selection', 'Selected Parts', 'Only what is selected, its groups whole.']] as [
          Scope,
          string,
          string,
        ][])
      : []),
  ];
  const [asked, setScope] = useState<Scope | null>(null);
  const scope = scopes.some(([id]) => id === asked) ? asked! : scopes[0]![0];
  const targets = useMemo(() => exportTargets(m, scope, selection), [m, scope, selection]);
  // Holes sitting in a solid they are not grouped with: shown as holes, printed as nothing.
  const loose = useMemo(() => looseHoles(m, boundsFor(view, m)).length, [m, view]);
  const groupLoose = () =>
    view.edit((model) => groupLooseHoles(model, boundsFor(view, model)), 'ModelGroupLooseHoles');
  const check = useMemo(
    () => (view.builder && targets[0] ? exportCheck(targets[0].model, view.builder) : null),
    [targets, view.builder],
  );
  const floor = check?.floor ?? null;
  const off = floor !== null && Math.abs(floor) >= 0.01 ? floor : null;
  const printer = plateOf(m);
  const name = `${designName.trim() || 'Design'} - ${pageLabel(pages, pageId)}`;
  const go = async () => {
    if (!view.runtime || !view.builder) return;
    setBusy(true);
    try {
      let made = 0;
      for (const t of targets) {
        const file = view.runtime.exportModel(t.model, view.builder, format, name + t.suffix);
        if (!file) continue;
        downloadBlob(file.blob, file.name);
        made += 1;
        // Several files: a moment apart, so the browser takes each.
        if (targets.length > 1) await new Promise((r) => setTimeout(r, 250));
      }
      if (!made) return view.toast('Add a solid shape to export.');
      track('Document', 'Exported', format === '3mf' ? 'Model3mf' : 'ModelStl');
      onClose();
    } finally {
      setBusy(false);
    }
  };
  const dropAll = () => {
    if (!inFocus) return;
    view.edit(
      (mm) =>
        dropToPlate(
          mm,
          mm.parts.map((p) => p.id),
          boundsFor(view, mm),
        ),
      'ModelDrop',
    );
  };
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="md" backdrop="desktop-light">
      <PhotoDialogHero
        art={modelPrintHeroArt}
        titleId={titleId}
        title="Export for 3D Printing"
        line="A file your slicer opens: Bambu Studio, OrcaSlicer or PrusaSlicer."
        short="A file for your slicer."
        onClose={onClose}
      />
      <div className="flex flex-col gap-4 px-6 py-4">
        {modelPages.length > 1 ? (
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Model</span>
            <Select value={pageId} onChange={(e) => setPageId(e.target.value)}>
              {modelPages.map((p) => (
                <option key={p.id} value={p.id}>
                  {pageLabel(pages, p.id)}
                </option>
              ))}
            </Select>
          </label>
        ) : null}
        {scopes.length > 1 ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              Export
            </legend>
            {scopes.map(([id, label, line]) => (
              <Choice
                key={id}
                name="model-scope"
                checked={scope === id}
                onPick={() => setScope(id)}
                label={label}
                line={line}
              />
            ))}
          </fieldset>
        ) : null}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Format
          </legend>
          <Choice
            name="model-format"
            checked={format === '3mf'}
            onPick={() => setFormat('3mf')}
            label="3MF"
            line="Every group its own object, in its colours: Bambu Studio matches each to a filament."
          />
          <Choice
            name="model-format"
            checked={format === 'stl'}
            onPick={() => setFormat('stl')}
            label="STL"
            line="One mesh, no colour. Opens anywhere."
          />
        </fieldset>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Plate: {printer.label} ({printer.width} x {printer.depth} mm). Sizes are in millimetres.
        </p>
        {loose ? (
          <Callout
            tone="warning"
            title={loose === 1 ? 'A hole will not cut' : `${loose} holes will not cut`}
            action={
              view.canEdit && inFocus ? { label: 'Group and Cut', onSelect: groupLoose } : undefined
            }
          >
            {loose === 1
              ? 'It sits in a part it is not grouped with, so the print leaves it out. Group it with that part to cut it.'
              : 'They sit in parts they are not grouped with, so the print leaves them out. Group each with its part to cut it.'}
          </Callout>
        ) : null}
        {off !== null ? (
          <Callout
            tone="warning"
            action={
              view.canEdit && inFocus ? { label: 'Drop to Plate', onSelect: dropAll } : undefined
            }
          >
            {off > 0
              ? `The model floats ${Math.round(off * 10) / 10} mm above the plate.`
              : `The model sinks ${Math.round(-off * 10) / 10} mm below the plate.`}
          </Callout>
        ) : null}
      </div>
      <DialogFooter>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" onClick={() => void go()} disabled={busy || !check?.prints}>
          {check && !check.prints
            ? 'Add a solid shape to export'
            : targets.length > 1
              ? `Export ${targets.length} ${format.toUpperCase()} Files`
              : `Export ${format.toUpperCase()}`}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
