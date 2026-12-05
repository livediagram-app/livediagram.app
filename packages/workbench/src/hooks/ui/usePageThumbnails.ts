'use client';

// Every page's picture for Contents (each paged editor's docs/specs/007-editor/pages-mode.md "Contents"), shared by
// livedesign, livedocuments and liveknowledge: only while the list is on screen (the caller mounts this then), for the
// rows near view (`pageIds`). The docked sidebar stays on screen while the person works, so it passes `settleMs`: the
// pictures redraw once the tab has rested that long, never on every frame of a drag or every key typed. Each page
// draws from its own inputs, and a page whose inputs are unchanged keeps its picture: an edit redraws the page it
// touched, not the tab (docs/specs/008-canvas/canvas-performance.md "Pictures of every page"). The editor hands in what
// is its own as a kit (a module constant): what a picture shows, the layout, the image store, a page's inputs and
// its renderer.
import { useEffect, useMemo, useState } from 'react';
import { useByValue } from './useByValue';

/** What an editor hands the shared pictures: a module constant, so its functions and hook never change identity.
 *  `Ctx` is what the editor's own hooks give the pictures (the icon catalogues, the canvas's surface), memoised. */
export type PageThumbnailKit<
  T,
  Laid extends { imageIds: readonly string[] },
  Pass,
  In,
  Thumb,
  Ctx,
> = {
  // The tab's fields a picture shows, in a fixed order: a change to any redraws; the tab object's identity does not.
  shows: (tab: T) => readonly unknown[];
  // The tab as it rests, laid out: its pages and each one's own elements, and the pictures on the rows drawn.
  layOut: (tab: T, pageIds: readonly string[], ctx: Ctx) => Laid;
  // The pictures' URLs (each fetched once while a drawn row shows it, shared with the canvas's copy).
  useImageSources: (ids: readonly string[]) => (imageId: string) => string | undefined;
  // What every picture shares: a change to any redraws them all.
  shared: (laid: Laid, ctx: Ctx) => readonly unknown[];
  // Worked out once a pass, for every page drawn (an article's writing, read in one pass; the arrow labels, once).
  pass: (
    laid: Laid,
    pageIds: readonly string[],
    imageSource: (imageId: string) => string | undefined,
    ctx: Ctx,
  ) => Pass;
  // A page's own inputs, or null where it is not in the row: equal inputs (`same`) keep its picture.
  inputsOf: (laid: Laid, pass: Pass, pageId: string) => In | null;
  same: (a: In, b: In) => boolean;
  draw: (laid: Laid, pass: Pass, pageId: string, inputs: In, ctx: Ctx) => Thumb | null;
};

// The pictures drawn last time and what they were drawn from: a render-time memo (as useMemo's own), so a pass reuses
// every picture whose inputs are unchanged. Its contents depend only on the inputs, so a render React throws away
// leaves nothing wrong behind.
class Pictures<In, Thumb> {
  private shared: readonly unknown[] = [];
  private pages = new Map<string, { inputs: In; thumb: Thumb | null }>();
  draw(
    shared: readonly unknown[],
    pageIds: readonly string[],
    inputsOf: (pageId: string) => In | null,
    same: (a: In, b: In) => boolean,
    draw: (pageId: string, inputs: In) => Thumb | null,
  ): Map<string, Thumb> {
    const kept = sameList(shared, this.shared) ? this.pages : new Map<string, never>();
    const next = new Map<string, { inputs: In; thumb: Thumb | null }>();
    const out = new Map<string, Thumb>();
    for (const pageId of pageIds) {
      const inputs = inputsOf(pageId);
      if (!inputs) continue;
      const was = kept.get(pageId);
      const entry = was && same(was.inputs, inputs) ? was : { inputs, thumb: draw(pageId, inputs) };
      next.set(pageId, entry);
      if (entry.thumb) out.set(pageId, entry.thumb);
    }
    this.shared = shared;
    this.pages = next;
    return out;
  }
}

export function usePageThumbnails<
  T,
  Laid extends { imageIds: readonly string[] },
  Pass,
  In,
  Thumb,
  Ctx,
>(
  kit: PageThumbnailKit<T, Laid, Pass, In, Thumb, Ctx>,
  tab: T,
  pageIds: readonly string[],
  settleMs: number,
  ctx: Ctx,
): Map<string, Thumb> {
  const { useImageSources } = kit;
  // What a picture shows, as one value kept while what it shows holds, so a rest can hold the last one drawn.
  const live = useByValue({ tab, pageIds, shows: [...kit.shows(tab), pageIds.join(',')] }, (a, b) =>
    sameList(a.shows, b.shows),
  );
  const drawn = useSettled(live, settleMs);
  const laid = useMemo(() => kit.layOut(drawn.tab, drawn.pageIds, ctx), [kit, drawn, ctx]);
  const imageSource = useImageSources(laid.imageIds);
  const [pictures] = useState(() => new Pictures<In, Thumb>());
  return useMemo(() => {
    const pass = kit.pass(laid, drawn.pageIds, imageSource, ctx);
    return pictures.draw(
      kit.shared(laid, ctx),
      drawn.pageIds,
      (pageId) => kit.inputsOf(laid, pass, pageId),
      kit.same,
      (pageId, inputs) => kit.draw(laid, pass, pageId, inputs, ctx),
    );
  }, [kit, pictures, drawn, laid, imageSource, ctx]);
}

/** Whether two lists hold the same values, one by one (Object.is). */
export function sameList(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
}

/** The same page, where it was: its own fields (the stored page's), and its place on the canvas. */
export function samePage<
  P extends { rect: { x: number; y: number; width: number; height: number } },
>(a: P, b: P): boolean {
  const { rect: ra, ...fa } = a;
  const { rect: rb, ...fb } = b;
  if (ra.x !== rb.x || ra.y !== rb.y || ra.width !== rb.width || ra.height !== rb.height)
    return false;
  const ka = Object.keys(fa) as (keyof typeof fa)[];
  return ka.length === Object.keys(fb).length && ka.every((k) => Object.is(fa[k], fb[k]));
}

// `value`, or with `ms` the value it last held for `ms` without changing (the first at once).
function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (ms <= 0 || Object.is(value, settled)) return;
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, settled, ms]);
  return ms > 0 ? settled : value;
}
