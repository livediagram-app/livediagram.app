'use client';

// The 3D palette's categories in the strip (docs/specs/032-model/model-pages.md "The 3D tools"): livediagram's category
// bar, every editor's one copy (@liveworkspace/workbench CategoryBar and CategoryBarFlyout), bound to the 3D tiles
// (model-catalogue): resting on a category opens its flyout, a click pins it, a tile adds its part at the middle of
// the view, and a tile dragged out lands where it is dropped on the plate (ModelCanvasOverlay's drop).
import { useLayoutEffect, useMemo, useRef, useState, type DragEvent, type RefObject } from 'react';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { createPortal } from 'react-dom';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import {
  CategoryBarButtons,
  useCategoryBar,
} from '@liveworkspace/workbench/components/palette/CategoryBar';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { CategoryBarFlyout } from '@liveworkspace/workbench/components/palette/CategoryBarFlyout';
import {
  flyoutCategoryWidthPx,
  type FlyoutKit,
} from '@liveworkspace/workbench/components/palette/category-flyout-kit';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { Divider } from '@/components/palette/strip-rail-items';
import { MODEL_CATEGORIES, type ModelCategory, type ModelTile } from './model-catalogue';
import { ModelIconsBrowser } from './ModelIconsBrowser';
import { BrowseLayoutContext } from '@/components/palette/PaletteCategoryBrowser';

/** The drag's data type: a tile's id, dropped on the plate. */
export const MODEL_TILE_TYPE = 'application/x-livedesign-model-tile';

const GRID = new Set(['model-basic']);

export const MODEL_KIT: FlyoutKit<ModelTile, ModelEditorView, null> = {
  displayName: (t) => t.label,
  visible: (tiles) => [...tiles],
  press: (t, view) => void t.add(view),
  active: () => false,
  dragStart: (t) =>
    t.drags
      ? (e: DragEvent) => {
          e.dataTransfer.setData(MODEL_TILE_TYPE, t.id);
          e.dataTransfer.effectAllowed = 'copy';
        }
      : undefined,
  dragEnd: () => {},
  useGlyph: () => ({ glyphStyle: undefined, glyphClass: '' }),
  opensSide: () => false,
  hint: { click: 'Click to add, or drag onto the plate.', touch: 'Tap to add it to the plate.' },
  // A category's tiles under their subheadings, in the order they first come; one untitled group when none has one.
  groups: (_id, tiles) => {
    const by = new Map<string, ModelTile[]>();
    for (const t of tiles) by.set(t.section ?? '', [...(by.get(t.section ?? '') ?? []), t]);
    return [...by].map(([title, list]) => ({
      id: title || 'all',
      title: title || null,
      tiles: list,
    }));
  },
  layout: (id) => (GRID.has(id) ? 'grid' : 'cards'),
  columns: () => 5,
  cardColumns: (n) => (n > 3 ? 2 : 1),
  tagline: (id, fallback) => MODEL_CATEGORIES.find((c) => c.id === id)?.description ?? fallback,
  catalogue: (content) => content,
};

export function ModelShapeBar({
  model: view,
  labels,
  shown,
}: {
  model: ModelEditorView;
  labels: boolean;
  // How many categories show, the rest behind More (the strip folding); null shows them all.
  shown: number | null;
}) {
  // The flyout hangs from the palette's root, as the palette's own does (an offset from its right edge): found from
  // the tools, and drawn into it.
  // The strip's UI scale (docs/specs/007-editor/ui-scale.md): the flyout counter-zooms by it, as the palette's own.
  const scale = useUiScale('toolbar');
  const phone = useIsMobileViewport();
  const [root, setRoot] = useState<HTMLElement | null>(null);
  // Found from the bar's own element: a parent's ref is not attached yet when a child's layout effect runs.
  const own = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    setRoot(own.current?.closest<HTMLElement>('[data-toolbar-palette]') ?? null);
  }, []);
  const paletteRoot = useMemo<RefObject<HTMLElement | null>>(() => ({ current: root }), [root]);
  const bar = useCategoryBar<ModelCategory>(paletteRoot, {
    widthOf: (c) => flyoutCategoryWidthPx(MODEL_KIT, c),
  });
  // Using a tile closes the tray, as the bar's contract has it (CategoryBar.tsx): the part and its handles show, not
  // hidden under it (a phone's tray covers the plate). A tray opened by hovering would close as the pointer left.
  const close = useLatest(bar.close);
  const kit = useMemo<typeof MODEL_KIT>(
    () => ({
      ...MODEL_KIT,
      press: (t, v, d) => {
        MODEL_KIT.press(t, v, d);
        close.current(false);
      },
      // Icons browses the icon library; a pick adds it and closes the tray, as a tile does.
      catalogue: (content, id) =>
        id === 'model-icons' ? (
          // Two panes edge to edge, the groups' rail beside a gallery of icons, as the board's Icons.
          <BrowseLayoutContext.Provider value="rail">
            <ModelIconsBrowser view={view} done={() => close.current(false)} />
          </BrowseLayoutContext.Provider>
        ) : (
          content
        ),
    }),
    [close, view],
  );
  return (
    <span ref={own} className="contents">
      <CategoryBarButtons
        bar={bar}
        categories={MODEL_CATEGORIES}
        labels={labels}
        divider={<Divider />}
        shown={shown}
        ariaLabel="3D parts"
        tourAnchors={false}
      />
      {root
        ? createPortal(
            <CategoryBarFlyout
              bar={bar}
              categories={MODEL_CATEGORIES}
              kit={kit}
              actions={view}
              pendingDraw={null}
              isMobile={phone}
              scale={scale}
            />,
            root,
          )
        : null}
    </span>
  );
}
