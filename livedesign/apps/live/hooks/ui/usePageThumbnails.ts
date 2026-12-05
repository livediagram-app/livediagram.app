'use client';

// Every page's picture for the Contents popover (docs/specs/007-editor/pages-mode.md "Contents"): the shared hook
// (@liveworkspace/workbench/hooks/ui/usePageThumbnails: only the rows near view, settled while the person works, a
// page whose inputs are unchanged keeping its picture) bound to this editor's pages. Each page is drawn by the headless
// renderer the exports use (lib/page-thumb.ts), from its own elements only (lib/page-element-buckets.ts), with the
// tab's arrow labels laid out once rather than once a page. Instances are expanded against the design's library first
// (docs/specs/009-elements/components.md "Exports, thumbnails and agents"), so a page pictures the component's
// elements, not a dashed Component frame.
import { useMemo } from 'react';
import {
  expandInstances,
  pagesOf,
  layOutPages,
  type Element,
  type LaidOutPage,
  type Tab,
} from '@livedesign/design';
import { useIconCatalogs } from '@liveworkspace/workbench/hooks/ui/useIconCatalogs';
import {
  usePageThumbnails as useSharedPageThumbnails,
  sameList,
  samePage,
  type PageThumbnailKit,
} from '@liveworkspace/workbench/hooks/ui/usePageThumbnails';
import { pageElementBuckets } from '@/lib/page-element-buckets';
import { useCanvasSurface } from '@liveworkspace/workbench/components/canvas/CanvasSurfaceContext';
import { useComponentFaces } from '@/components/canvas/component/component-face-context';
import { useImageSources } from '@/components/canvas/page-image-access';
import { thumbImageHref, thumbImageIds } from '@/lib/thumb-images';
import { pageThumbFor, tabArrowLabels, type PageThumb } from '@/lib/page-thumb';

export type PageThumbTab = Pick<
  Tab,
  'id' | 'name' | 'elements' | 'pages' | 'layers' | 'font' | 'finish'
>;

type Laid = {
  tab: Tab;
  byId: Map<string, LaidOutPage>;
  buckets: Map<string, Element[]>;
  imageIds: string[];
};
type Pass = {
  resolveImageHref: (imageId: string) => string | undefined;
  photoHrefs: ReadonlyMap<string, string>;
  labels: () => ReturnType<typeof tabArrowLabels> | undefined;
};
// A page's own inputs. `hrefs`: its pictures' URLs as drawn (a photo page's own last), so a picture arriving redraws
// only the pages that show it.
type Inputs = {
  page: LaidOutPage;
  elements: Element[];
  hrefs: readonly (string | undefined)[];
};
type Ctx = {
  iconsLoaded: boolean;
  surface: ReturnType<typeof useCanvasSurface>;
  lookup: NonNullable<ReturnType<typeof useComponentFaces>>['lookup'] | undefined;
  photoHrefs: ReadonlyMap<string, string>;
};

const KIT: PageThumbnailKit<PageThumbTab, Laid, Pass, Inputs, PageThumb, Ctx> = {
  shows: (tab) => [tab.elements, tab.pages, tab.layers, tab.font, tab.finish],
  layOut: (drawn, pageIds, { lookup }) => {
    const tab = lookup ? expandInstances(drawn as Tab, lookup) : (drawn as Tab);
    const laid = layOutPages(pagesOf(tab));
    const buckets = pageElementBuckets(tab.elements, laid);
    const byId = new Map(laid.map((p) => [p.id, p]));
    const imageIds = pageIds.flatMap((pageId) =>
      thumbImageIds(buckets.get(pageId) ?? [], byId.get(pageId)),
    );
    return { tab, byId, buckets, imageIds };
  },
  useImageSources,
  shared: ({ tab }, ctx) => [
    tab.id,
    tab.layers,
    tab.font,
    tab.finish,
    ctx.iconsLoaded,
    ctx.surface,
  ],
  pass: ({ tab }, _pageIds, imageSource, { photoHrefs }) => {
    let labels: ReturnType<typeof tabArrowLabels> | undefined;
    let laidLabels = false;
    return {
      resolveImageHref: thumbImageHref(imageSource),
      photoHrefs,
      // Arrow labels laid out once for the tab, and only when a page with an arrow redraws.
      labels: () => {
        if (!laidLabels && tab.elements.some((e) => e.type === 'arrow'))
          labels = tabArrowLabels(tab);
        laidLabels = true;
        return labels;
      },
    };
  },
  inputsOf: ({ byId, buckets }, pass, pageId) => {
    const page = byId.get(pageId);
    if (!page) return null;
    const elements = buckets.get(pageId) ?? [];
    return {
      page,
      elements,
      hrefs: [
        ...thumbImageIds(elements, page).map(pass.resolveImageHref),
        // A photo page's picture arriving (or changing) redraws that page.
        pass.photoHrefs.get(pageId),
      ],
    };
  },
  same: (a, b) =>
    samePage(a.page, b.page) && sameList(a.elements, b.elements) && sameList(a.hrefs, b.hrefs),
  draw: ({ tab }, pass, pageId, { elements }, ctx) => {
    const labels = pass.labels();
    return pageThumbFor(
      pageId,
      { ...tab, elements },
      {
        iconsLoaded: ctx.iconsLoaded,
        surface: ctx.surface,
        resolveImageHref: pass.resolveImageHref,
        photoHref: (id) => pass.photoHrefs.get(id),
        ...(labels ? { labels } : {}),
      },
    );
  },
};

export function usePageThumbnails(
  tab: PageThumbTab,
  pageIds: readonly string[],
  settleMs = 0,
  // Each photo page's picture by page id (usePhotoThumbHrefs): a photo page is its picture.
  photoHrefs: ReadonlyMap<string, string> = NO_PHOTOS,
): Map<string, PageThumb> {
  const iconsLoaded = useIconCatalogs();
  // The canvas's surface: a page with no fill is pictured on the paper as the canvas shows it.
  const surface = useCanvasSurface();
  // The design's library, where the editor provides it: a library change redraws only the pages with instances.
  const lookup = useComponentFaces()?.lookup;
  const ctx = useMemo(
    () => ({ iconsLoaded, surface, lookup, photoHrefs }),
    [iconsLoaded, surface, lookup, photoHrefs],
  );
  return useSharedPageThumbnails(KIT, tab, pageIds, settleMs, ctx);
}

const NO_PHOTOS: ReadonlyMap<string, string> = new Map();
