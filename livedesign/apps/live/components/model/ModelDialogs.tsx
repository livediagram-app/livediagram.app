'use client';

// The model pages' dialogs (docs/specs/032-model/model-pages.md "The 3D tools", "Exports"), centred modals each with
// its illustrated header. Icon…: the icon library searched, the one picked made 3D. 3D Print: which model page and
// which format, the plate warning with Drop to Plate, and the download.
import { useEffect, useId, useMemo, useState, useSyncExternalStore } from 'react';
import { Button, Dialog, DialogFooter, Tooltip } from '@livedesign/ui';
import { Glyph } from '@liveworkspace/ui';
import { iconPrimsMarkup, paletteRank, type IconDef } from '@liveworkspace/icons';
import {
  ensureIconCatalogs,
  getLoadedIconCatalog,
  isIconCatalogsLoaded,
  subscribeIconCatalogs,
} from '@liveworkspace/workbench/lib/icon-registry';
import { dropToPlate, plateOf, type Model } from '@livedesign/model-engine';
import type { LaidOutPage } from '@livedesign/design';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelUi, useModelUi } from '@/lib/model-editor/model-ui';
import { addOutline, boundsFor } from '@/lib/model-editor/model-actions';
import { outlineOfIconMarkup } from '@/lib/model-editor/outlines';
import { download, exportCheck, type ModelFormat } from '@/lib/model-editor/model-export';
import { IconPrims } from '@liveworkspace/workbench/components/primitives/icon-glyph';
import { track } from '@/lib/telemetry';
import { PhotoDialogHero } from '@/components/photo/PhotoDialogHero';
import { modelIconHeroArt, modelPrintHeroArt } from './model-hero-art';

const ICONS_SHOWN = 120;
// A page with no model yet: one object, so the plate check below is worked out once.
const EMPTY: Model = { parts: [] };

function IconDialog({ model: view, onClose }: { model: ModelEditorView; onClose: () => void }) {
  const titleId = useId();
  const [q, setQ] = useState('');
  const [making, setMaking] = useState<string | null>(null);
  const loaded = useSyncExternalStore(subscribeIconCatalogs, isIconCatalogsLoaded, () => false);
  useEffect(() => {
    void ensureIconCatalogs();
  }, []);
  const icons = useMemo(() => {
    if (!loaded) return [];
    const all = getLoadedIconCatalog();
    const needle = q.trim();
    if (!needle) return all.slice(0, ICONS_SHOWN);
    return all
      .map((i) => ({ i, r: paletteRank(needle, { name: i.label, keywords: i.keywords }) }))
      .filter((x) => x.r < 4)
      .sort((a, b) => a.r - b.r)
      .slice(0, ICONS_SHOWN)
      .map((x) => x.i);
  }, [loaded, q]);
  const pick = async (icon: IconDef) => {
    setMaking(icon.id);
    try {
      const made = await outlineOfIconMarkup(iconPrimsMarkup(icon.prims));
      if (!made) return view.toast('That icon has nothing to make 3D.');
      addOutline(view, made, 'ModelIcon', { name: icon.label });
      onClose();
    } finally {
      setMaking(null);
    }
  };
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="lg" backdrop="desktop-light">
      <PhotoDialogHero
        art={modelIconHeroArt}
        titleId={titleId}
        title="Make an Icon 3D"
        line="Pick an icon: it lands on the plate as a part 5 mm high."
        short="Pick an icon to make it 3D."
        onClose={onClose}
      />
      <div className="flex flex-col gap-3 px-6 py-4">
        <input
          type="search"
          aria-label="Search icons"
          placeholder="Search icons: heart, rocket, home…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
        <div
          className="grid max-h-[50vh] grid-cols-6 gap-1.5 overflow-y-auto sm:grid-cols-8"
          role="listbox"
          aria-label="Icons"
        >
          {!loaded ? (
            <p className="col-span-full py-8 text-center text-sm text-slate-500">Loading icons…</p>
          ) : icons.length === 0 ? (
            <p className="col-span-full py-8 text-center text-sm text-slate-500">
              No icon matches “{q}”.
            </p>
          ) : (
            icons.map((icon) => (
              <Tooltip key={icon.id} label={icon.label}>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  aria-label={icon.label}
                  disabled={making !== null}
                  onClick={() => void pick(icon)}
                  className="flex aspect-square cursor-pointer items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 disabled:cursor-wait dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {making === icon.id ? (
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-brand-500" />
                  ) : (
                    <Glyph size={24} units={24}>
                      <IconPrims iconId={icon.id} />
                    </Glyph>
                  )}
                </button>
              </Tooltip>
            ))
          )}
        </div>
      </div>
    </Dialog>
  );
}

const pageLabel = (pages: readonly LaidOutPage[], id: string) => {
  const i = pages.findIndex((p) => p.id === id);
  return pages[i]?.name?.trim() || `Page ${i + 1}`;
};

function ExportDialog({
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
  const modelPages = pages.filter((p) => p.kind === 'model');
  const [pageId, setPageId] = useState(view.focusId ?? modelPages[0]?.id ?? '');
  const [format, setFormat] = useState<ModelFormat>('3mf');
  const [busy, setBusy] = useState(false);
  const m: Model = view.models[pageId] ?? EMPTY;
  const check = useMemo(
    () => (view.builder ? exportCheck(m, view.builder) : null),
    [m, view.builder],
  );
  const floor = check?.floor ?? null;
  const off = floor !== null && Math.abs(floor) >= 0.01 ? floor : null;
  const plate = plateOf(m);
  const name = `${designName.trim() || 'Design'} - ${pageLabel(pages, pageId)}`;
  const go = async () => {
    if (!view.runtime || !view.builder) return;
    setBusy(true);
    try {
      const file = view.runtime.exportModel(m, view.builder, format, name);
      if (!file) return view.toast('Add a solid shape to export.');
      download(file.blob, file.name);
      track('Document', 'Exported', format === '3mf' ? 'Model3mf' : 'ModelStl');
      onClose();
    } finally {
      setBusy(false);
    }
  };
  const dropAll = () => {
    if (pageId !== view.focusId) return;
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
            <select
              value={pageId}
              onChange={(e) => setPageId(e.target.value)}
              className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {modelPages.map((p) => (
                <option key={p.id} value={p.id}>
                  {pageLabel(pages, p.id)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Format
          </legend>
          {(
            [
              [
                '3mf',
                '3MF',
                'Every group its own object, in its colours: Bambu Studio matches each to a filament.',
              ],
              ['stl', 'STL', 'One mesh, no colour. Opens anywhere.'],
            ] as const
          ).map(([id, label, line]) => (
            <label
              key={id}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 ${
                format === id
                  ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-500/10'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <input
                type="radio"
                name="model-format"
                checked={format === id}
                onChange={() => setFormat(id)}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-900 dark:text-slate-50">
                  {label}
                </span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{line}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Plate: {plate.label} ({plate.width} x {plate.depth} mm). Sizes are in millimetres.
        </p>
        {off !== null ? (
          <div className="flex items-center gap-3 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
            <span className="flex-1">
              {off > 0
                ? `The model floats ${Math.round(off * 10) / 10} mm above the plate.`
                : `The model sinks ${Math.round(-off * 10) / 10} mm below the plate.`}
            </span>
            {view.canEdit && pageId === view.focusId ? (
              <Button size="sm" variant="secondary" onClick={dropAll}>
                Drop to Plate
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      <DialogFooter>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" onClick={() => void go()} disabled={busy || !check?.prints}>
          {check && !check.prints
            ? 'Add a solid shape to export'
            : `Export ${format.toUpperCase()}`}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function ModelDialogs({
  model,
  pages,
  designName,
}: {
  model: ModelEditorView;
  pages: readonly LaidOutPage[];
  designName: string;
}) {
  const { dialog } = useModelUi();
  const close = () => modelUi.openDialog(null);
  if (dialog === 'icon' && model.canEdit) return <IconDialog model={model} onClose={close} />;
  if (dialog === 'export')
    return <ExportDialog model={model} pages={pages} designName={designName} onClose={close} />;
  return null;
}
