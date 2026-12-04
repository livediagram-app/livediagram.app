'use client';

// The 3D palette's Icons (docs/specs/032-model/model-pages.md "The 3D tools"): livediagram's Icons category, the same
// groups and search over the one icon library, each icon a pick adds as a part 5 mm high at the middle of the view.
import { useMemo, useState } from 'react';
import { iconPrimsMarkup, paletteRank, type IconDef } from '@liveworkspace/icons';
import { getLineArtIconCatalog } from '@liveworkspace/workbench/lib/icons';
import { useIconCatalogs } from '@liveworkspace/workbench/hooks/ui/useIconCatalogs';
import { IconsCategoryTab } from '@/components/palette/IconsCategoryTab';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { addOutline } from '@/lib/model-editor/model-actions';
import { outlineOfIconMarkup } from '@/lib/model-editor/outlines';

/** Every icon matching `query`, best first; none for an empty query. */
export function searchIcons(all: readonly IconDef[], query: string): IconDef[] {
  const needle = query.trim();
  if (!needle) return [];
  return all
    .map((i) => ({ i, r: paletteRank(needle, { name: i.label, keywords: i.keywords }) }))
    .filter((x) => x.r < 4)
    .sort((a, b) => a.r - b.r)
    .map((x) => x.i);
}

/** Adds icon `id` to the model as a 3D part. */
export async function addIconPart(view: ModelEditorView, id: string): Promise<boolean> {
  const icon = getLineArtIconCatalog().find((i) => i.id === id);
  if (!icon) return false;
  const made = await outlineOfIconMarkup(iconPrimsMarkup(icon.prims));
  if (!made) {
    view.toast('That icon has nothing to make 3D.');
    return false;
  }
  addOutline(view, made, 'ModelIcon', { name: icon.label });
  return true;
}

// A print cannot move: the Animated group is left out.
const NO_MOTION = ['animated'] as const;

export function ModelIconsBrowser({ view, done }: { view: ModelEditorView; done: () => void }) {
  const loaded = useIconCatalogs();
  const [query, setQuery] = useState('');
  const results = useMemo(
    () => (loaded ? searchIcons(getLineArtIconCatalog(), query) : []),
    [loaded, query],
  );
  return (
    <IconsCategoryTab
      addIcon={(id) => void addIconPart(view, id).then((ok) => ok && done())}
      addSticker={() => {}}
      query={query}
      setQuery={setQuery}
      iconResults={results}
      stickerResults={[]}
      stickers={false}
      leaveOut={NO_MOTION}
      loading={!loaded}
    />
  );
}
