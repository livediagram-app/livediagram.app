'use client';

// Every page's picture for the Contents popover (docs/specs/007-editor/pages-mode.md "Contents"): the shared hook
// (@liveworkspace/workbench/hooks/ui/usePageThumbnails: only the rows near view, settled while the person works, a
// page whose inputs are unchanged keeping its picture) bound to this editor's pages. Each page is drawn as its page
// slide is framed (slide-thumb), on its background, from its own elements only (lib/page-element-buckets.ts), with the
// tab's arrow labels laid out once rather than once a page. An article's writing is read for every page in one pass
// (writingBarsByPage), and a page whose lines of writing did not move keeps its picture
// (docs/specs/008-canvas/canvas-performance.md "Pictures of every page").
import { useMemo } from 'react';
import { useMapGeometryFor } from '@/lib/map-geometry-loader';
import {
  pagesOf,
  layOutPages,
  type ArticleDrawOp,
  type ArticleStyle,
  type Element,
  type LaidOutPage,
  type Slide,
  type Tab,
} from '@livedocuments/document';
import { useIconCatalogs } from '@liveworkspace/workbench/hooks/ui/useIconCatalogs';
import {
  usePageThumbnails as useSharedPageThumbnails,
  sameList,
  samePage,
  type PageThumbnailKit,
} from '@liveworkspace/workbench/hooks/ui/usePageThumbnails';
import { pageElementBuckets } from '@/lib/page-element-buckets';
import { useCanvasSurface } from '@liveworkspace/workbench/components/canvas/CanvasSurfaceContext';
import { useImageSources } from '@/components/canvas/page-image-access';
import { thumbImageHref, thumbImageIds } from '@/lib/thumb-images';
import { slideThumbFor, tabArrowLabels, type SlideThumb } from '@/lib/slide-thumb';
import { sameBars, writingBarsByPage } from '@/lib/article/page-writing-bars';

export type PageThumbTab = Pick<
  Tab,
  'id' | 'name' | 'elements' | 'pages' | 'layers' | 'font' | 'finish' | 'articles'
> &
  // The tab's theme and page design: each picture draws the design's still frame in the theme's colours
  // (docs/specs/011-theme/page-designs.md "Exports and thumbnails").
  Partial<Pick<Tab, 'theme' | 'pageDesign'>>;

type Laid = {
  tab: Tab;
  byId: Map<string, LaidOutPage>;
  buckets: Map<string, Element[]>;
  imageIds: string[];
};
type Pass = {
  resolveImageHref: (imageId: string) => string | undefined;
  bars: Map<string, readonly ArticleDrawOp[]>;
  labels: () => ReturnType<typeof tabArrowLabels> | undefined;
};
// A page's own inputs. `hrefs`: its pictures' URLs as drawn, so a picture arriving redraws only the pages that show
// it; an article page's writing as drawn (its soft bars) and its article's style (its Lines' ruling).
type Inputs = {
  page: LaidOutPage;
  elements: Element[];
  hrefs: readonly (string | undefined)[];
  bars: readonly ArticleDrawOp[];
  style: ArticleStyle | undefined;
};
type Ctx = {
  iconsLoaded: boolean;
  surface: ReturnType<typeof useCanvasSurface>;
  mapGeometry: unknown;
};

// A page with no writing.
const NO_BARS: readonly ArticleDrawOp[] = [];

const KIT: PageThumbnailKit<PageThumbTab, Laid, Pass, Inputs, SlideThumb, Ctx> = {
  shows: (tab) => [
    tab.elements,
    tab.pages,
    tab.layers,
    tab.font,
    tab.finish,
    tab.articles,
    tab.theme,
    tab.pageDesign,
  ],
  layOut: (tab, pageIds) => {
    const full = tab as Tab;
    const laid = layOutPages(pagesOf(full));
    const buckets = pageElementBuckets(full.elements, laid);
    const byId = new Map(laid.map((p) => [p.id, p]));
    const imageIds = pageIds.flatMap((pageId) =>
      thumbImageIds(buckets.get(pageId) ?? [], byId.get(pageId)),
    );
    return { tab: full, byId, buckets, imageIds };
  },
  useImageSources,
  // The articles are not shared: each page compares its own writing and style.
  shared: ({ tab }, ctx) => [
    tab.id,
    tab.layers,
    tab.font,
    tab.finish,
    tab.theme,
    tab.pageDesign,
    ctx.iconsLoaded,
    ctx.surface,
    ctx.mapGeometry,
  ],
  pass: ({ tab, byId }, pageIds, imageSource) => {
    let labels: ReturnType<typeof tabArrowLabels> | undefined;
    let laidLabels = false;
    return {
      resolveImageHref: thumbImageHref(imageSource),
      bars: writingBarsByPage(
        pageIds.flatMap((id) => byId.get(id) ?? []),
        undefined,
        tab,
      ),
      // Arrow labels laid out once for the tab, and only when a page with an arrow redraws.
      labels: () => {
        if (!laidLabels && tab.elements.some((e) => e.type === 'arrow'))
          labels = tabArrowLabels(tab);
        laidLabels = true;
        return labels;
      },
    };
  },
  inputsOf: ({ tab, byId, buckets }, pass, pageId) => {
    const page = byId.get(pageId);
    if (!page) return null;
    const elements = buckets.get(pageId) ?? [];
    return {
      page,
      elements,
      hrefs: thumbImageIds(elements, page).map(pass.resolveImageHref),
      bars: pass.bars.get(pageId) ?? NO_BARS,
      style: page.flow ? tab.articles?.[page.flow]?.style : undefined,
    };
  },
  same: (a, b) =>
    samePage(a.page, b.page) &&
    sameList(a.elements, b.elements) &&
    sameList(a.hrefs, b.hrefs) &&
    a.style === b.style &&
    sameBars(a.bars, b.bars),
  draw: ({ tab }, pass, pageId, { elements, bars }, ctx) => {
    const slide: Slide = { id: `contents-${pageId}`, tabId: tab.id, elementIds: [], pageId };
    const labels = pass.labels();
    return slideThumbFor(
      slide,
      { ...tab, elements },
      {
        iconsLoaded: ctx.iconsLoaded,
        surface: ctx.surface,
        resolveImageHref: pass.resolveImageHref,
        writingBars: bars,
        ...(labels ? { labels } : {}),
      },
    );
  },
};

export function usePageThumbnails(
  tab: PageThumbTab,
  pageIds: readonly string[],
  settleMs = 0,
): Map<string, SlideThumb> {
  const iconsLoaded = useIconCatalogs();
  // A map's land, once loaded (docs/specs/009-elements/map.md): fetched only when the tab has a map.
  const mapGeometry = useMapGeometryFor(tab.elements);
  // The canvas's surface: a page with no fill is pictured on the paper as the canvas shows it.
  const surface = useCanvasSurface();
  const ctx = useMemo(
    () => ({ iconsLoaded, surface, mapGeometry }),
    [iconsLoaded, surface, mapGeometry],
  );
  return useSharedPageThumbnails(KIT, tab, pageIds, settleMs, ctx);
}
