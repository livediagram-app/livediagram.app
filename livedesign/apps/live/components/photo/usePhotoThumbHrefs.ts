'use client';

// Each photo page's picture for the Contents thumbnails (docs/specs/007-editor/pages-mode.md "Contents"): its
// preview's object URL (docs/specs/031-photo/photo-store.md "Previews"), from the cache the canvas's own preview
// layer fills (usePhotoPreviewUrl), so a picture is fetched once for both. Without one a photo page's thumbnail is
// the checkerboard and a picture glyph, as before its preview is made.
import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { useByValue } from '@liveworkspace/workbench/hooks/ui/useByValue';
import { sameList } from '@liveworkspace/workbench/hooks/ui/usePageThumbnails';
import type { PhotoEditorView } from '@/hooks/editor/usePhotoEditor';
import { previewUrlFor } from './usePhotoPreviewUrl';

const NONE: ReadonlyMap<string, string> = new Map();

/** The preview URL of each of `pageIds` that is a photo page with a preview, by page id. */
export function usePhotoThumbHrefs(
  photo: PhotoEditorView | undefined,
  pageIds: readonly string[],
): ReadonlyMap<string, string> {
  const photos = photo?.photos;
  // On the rows drawn, not the array's identity.
  const rows = useByValue(pageIds, sameList);
  // [page id, preview id] for the drawn rows that show a photo with a preview.
  const wanted = useMemo(
    () =>
      photos
        ? rows.flatMap((id) => {
            const preview = photos[id]?.preview;
            return preview ? [[id, preview] as const] : [];
          })
        : [],
    [photos, rows],
  );
  const [hrefs, setHrefs] = useState<ReadonlyMap<string, string>>(NONE);
  const scope = photo?.scope ?? null;
  const tabId = photo?.tabId ?? '';
  const store = photo?.store ?? null;
  // Nothing to picture: none, at once, while rendering.
  const none = !scope || wanted.length === 0;
  if (none && hrefs.size > 0) setHrefs(NONE);
  // The scope's identity changes with each render; the effect keys on its design alone and reads it at its newest.
  const designId = scope?.designId ?? null;
  const load = useEffectEvent((rowsWanted: typeof wanted) =>
    Promise.all(
      rowsWanted.map(([pageId, preview]) =>
        (scope
          ? previewUrlFor(scope, tabId, preview, store?.ownBlob(preview))
          : Promise.resolve(null)
        ).then((url) => [pageId, url] as const),
      ),
    ),
  );
  useEffect(() => {
    if (designId === null || wanted.length === 0) return;
    let live = true;
    void load(wanted).then((all) => {
      if (!live) return;
      const next = new Map<string, string>();
      for (const [pageId, url] of all) if (url) next.set(pageId, url);
      // The same pictures keep the same map, so the thumbnails do not redraw for nothing.
      setHrefs((was) =>
        was.size === next.size && [...next].every(([k, v]) => was.get(k) === v) ? was : next,
      );
    });
    return () => {
      live = false;
    };
  }, [wanted, tabId, designId]);
  return hrefs;
}
