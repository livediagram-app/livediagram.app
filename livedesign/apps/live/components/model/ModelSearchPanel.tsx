'use client';

// Search on a model tab (docs/specs/032-model/model-pages.md "The 3D tools"): the 3D parts alone, by name, description
// and category, as the flyouts' cards, then the icons it matches (each made 3D, as Icons adds it); before anything is
// typed, all of them by category. A model never takes the
// board's element types, so they are not offered.
import { isComposingKey } from '@liveworkspace/ui';
import { useMemo, useState } from 'react';
import { getLineArtIconCatalog } from '@liveworkspace/workbench/lib/icons';
import { useIconCatalogs } from '@liveworkspace/workbench/hooks/ui/useIconCatalogs';
import { IconGrid } from '@/components/palette/IconPickerTab';
import { NoMatches } from '@livedesign/ui';
import { SearchInput } from '@liveworkspace/workbench/components/primitives/SearchInput';
import { CardList } from '@liveworkspace/workbench/components/palette/category-flyout-items';
import { FlyoutGroupTitle } from '@liveworkspace/workbench/components/palette/CategoryFlyout';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { MODEL_CATEGORIES, type ModelTile } from './model-catalogue';
import { MODEL_KIT } from './ModelShapeBar';
import { addIconPart, searchIcons } from './ModelIconsBrowser';

// Icons a search shows at most, under the parts: three rows.
const ICON_HITS = 15;

/** The tiles a query finds, each with its category's name: a name match before a description or category match. */
export function searchModelTiles(query: string): { category: string; tile: ModelTile }[] {
  const q = query.trim().toLowerCase();
  const all = MODEL_CATEGORIES.flatMap((c) =>
    (c.tiles ?? []).map((tile) => ({ category: c.label, tile })),
  );
  if (!q) return all;
  const named = all.filter(({ tile }) => tile.label.toLowerCase().includes(q));
  const rest = all.filter(
    (h) =>
      !named.includes(h) &&
      [h.tile.description, h.tile.section ?? '', h.category].some((w) =>
        w.toLowerCase().includes(q),
      ),
  );
  return [...named, ...rest];
}

export function ModelSearchPanel({
  model: view,
  close,
}: {
  model: ModelEditorView;
  close: () => void;
}) {
  const [query, setQuery] = useState('');
  const hits = searchModelTiles(query);
  const loaded = useIconCatalogs();
  const icons = useMemo(
    () => (loaded ? searchIcons(getLineArtIconCatalog(), query).slice(0, ICON_HITS) : []),
    [loaded, query],
  );
  const use = (t: ModelTile) => {
    void t.add(view);
    close();
  };
  const cards = (tiles: ModelTile[]) => (
    <CardList
      tiles={tiles}
      columns={2}
      kit={MODEL_KIT}
      actions={view}
      pendingDraw={null}
      onPress={(t) => use(t)}
      onHover={() => {}}
    />
  );
  const browsing = !query.trim();
  const byCategory = MODEL_CATEGORIES.map((c) => ({
    label: c.label,
    tiles: hits.filter((h) => h.category === c.label).map((h) => h.tile),
  })).filter((g) => g.tiles.length);
  return (
    <div className="flex w-[26rem] max-w-full flex-col gap-2">
      <SearchInput
        value={query}
        onChange={setQuery}
        onKeyDown={(e) => {
          if (isComposingKey(e) || e.key !== 'Enter' || !hits[0]) return;
          e.preventDefault();
          use(hits[0].tile);
        }}
        placeholder="Search 3D parts"
        ariaLabel="Search 3D parts"
        clearAriaLabel="Clear the 3D part search"
        clearDescription="Clear the search over every 3D part."
      />
      <div className="max-h-[60vh] overflow-y-auto">
        {hits.length === 0 && icons.length === 0 ? (
          <NoMatches things="3D parts" query={query} onClear={() => setQuery('')} />
        ) : browsing ? (
          byCategory.map((g) => (
            <section key={g.label} className="mb-2">
              <FlyoutGroupTitle>{g.label}</FlyoutGroupTitle>
              {cards(g.tiles)}
            </section>
          ))
        ) : (
          <>
            {cards(hits.map((h) => h.tile))}
            {icons.length ? (
              <section className="mt-2">
                <FlyoutGroupTitle>Icons</FlyoutGroupTitle>
                <IconGrid
                  icons={icons}
                  bounded={false}
                  addIcon={(id) => void addIconPart(view, id).then((ok) => ok && close())}
                />
              </section>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
