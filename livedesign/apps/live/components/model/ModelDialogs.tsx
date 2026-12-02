'use client';
import { NoMatches } from '@liveworkspace/ui';
import { SearchInput } from '@liveworkspace/workbench/components/primitives/SearchInput';
import { Spinner } from '@liveworkspace/ui';

// The model pages' dialogs (docs/specs/032-model/model-pages.md "The 3D tools", "Exports"), centred modals each with
// its illustrated header. Icon…: the icon library searched, the one picked made 3D. 3D Print: which model page and
// which format (ModelExportDialog), the plate warning with Drop to Plate, and the download.
import { useEffect, useId, useMemo, useState, useSyncExternalStore } from 'react';
import { Dialog, Tooltip } from '@livedesign/ui';
import { Glyph } from '@liveworkspace/ui';
import { iconPrimsMarkup, paletteRank, type IconDef } from '@liveworkspace/icons';
import {
  ensureIconCatalogs,
  getLoadedIconCatalog,
  isIconCatalogsLoaded,
  subscribeIconCatalogs,
} from '@liveworkspace/workbench/lib/icon-registry';
import type { LaidOutPage } from '@livedesign/design';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelUi, useModelUi } from '@/lib/model-editor/model-ui';
import { addOutline } from '@/lib/model-editor/model-actions';
import { outlineOfIconMarkup } from '@/lib/model-editor/outlines';
import { IconPrims } from '@liveworkspace/workbench/components/primitives/icon-glyph';
import { PhotoDialogHero } from '@/components/photo/PhotoDialogHero';
import { modelIconHeroArt } from './model-hero-art';
import { ModelExportDialog } from './ModelExportDialog';

const ICONS_SHOWN = 120;
// A page with no model yet: one object, so the plate check below is worked out once.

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
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search icons: heart, rocket, home…"
          ariaLabel="Search icons"
          clearAriaLabel="Clear the search"
          clearDescription="Show every icon again."
        />
        <div
          className="grid max-h-[50vh] grid-cols-6 gap-1.5 overflow-y-auto sm:grid-cols-8"
          role="listbox"
          aria-label="Icons"
        >
          {!loaded ? (
            <p className="col-span-full py-8 text-center text-sm text-slate-500">Loading icons…</p>
          ) : icons.length === 0 ? (
            <div className="col-span-full">
              <NoMatches things="icons" query={q} onClear={() => setQ('')} />
            </div>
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
                    <span className="text-brand-700 dark:text-brand-300">
                      <Spinner size={18} />
                    </span>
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
    return (
      <ModelExportDialog model={model} pages={pages} designName={designName} onClose={close} />
    );
  return null;
}
