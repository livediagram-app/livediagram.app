// Image re-homing for the Offline Mode conversions (docs/specs/006-document/offline-mode.md + docs/specs/009-elements/images.md).
//
// A cloud document's images live in R2 and elements carry an opaque
// `imageId`; an offline document must be self-contained, so its images are
// embedded straight into the element as a base64 `data:` URI (the renderer
// and exporters treat a data-URI imageId as the bytes themselves). The two
// conversions therefore re-home images in opposite directions:
//
//   Take Offline: download each referenced R2 image and embed it, BEFORE the
//   server copy is deleted. Without this the document row's deletion makes the
//   images "unused", and the api's 30-day retention reaper would delete the
//   bytes out from under the offline document.
//
//   Sync Space: upload each embedded image to the gallery (dedup by
//   SHA-256 server-side) and swap the data URI back to the returned R2 id,
//   so the cloud copy gets real gallery images instead of bloated tab JSON.
//
// Both directions are best-effort per image: a failed transfer keeps the
// element's current reference rather than aborting the whole conversion (a
// kept R2 id still renders while online; a kept data URI renders anywhere).

import { posterPicture, type Tab } from '@livehuddle/document';
import { apiFetchImageDataUrl } from '../api/images';
import { uploadImageFile } from '../upload-image';

export function isDataImageId(imageId: string | null | undefined): boolean {
  return typeof imageId === 'string' && imageId.startsWith('data:');
}

// The picture an element places: an Image element's, and a Poster's (docs/specs/009-elements/poster.md), which the
// server's reference index counts alike, so the unused-image reaper would take a Poster's left behind.
function elementPicture(el: Tab['elements'][number]): string | null {
  if (el.type === 'image') return el.imageId || null;
  return posterPicture(el);
}

// Every picture a tab names: its image elements' and its posters'.
export function tabImageIds(tab: Pick<Tab, 'elements'>): string[] {
  const ids = new Set<string>();
  for (const el of tab.elements) {
    const id = elementPicture(el);
    if (id) ids.add(id);
  }
  return [...ids];
}

// Distinct imageIds on the given tabs that match the predicate.
function collectImageIds(tabs: Tab[], match: (id: string) => boolean): string[] {
  const ids = new Set<string>();
  for (const tab of tabs) for (const id of tabImageIds(tab)) if (match(id)) ids.add(id);
  return [...ids];
}

// Swap every matching picture through the map (ids absent from the map are
// left untouched). Pure; exported for tests.
export function rewriteImageIds(tabs: Tab[], mapping: Map<string, string>): Tab[] {
  if (mapping.size === 0) return tabs;
  return tabs.map((tab) => ({
    ...tab,
    elements: tab.elements.map((el) => {
      const id = elementPicture(el);
      if (!id) return el;
      const next = mapping.get(id);
      return next && next !== id ? { ...el, imageId: next } : el;
    }),
  }));
}

// Decode a base64 data URL into a File for the shared upload flow. Pure
// (given browser/Node 18+ globals); exported for tests.
export function dataUrlToFile(dataUrl: string, name = 'offline-image'): File | null {
  const match = /^data:([^;,]+);base64,(.*)$/s.exec(dataUrl);
  if (!match) return null;
  const [, mime, payload] = match;
  try {
    const binary = atob(payload!);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new File([bytes], name, { type: mime! });
  } catch {
    return null;
  }
}

// Take Offline: fetch each referenced R2 image (authenticated, before the
// server copy goes away) and embed it as a data URI.
export async function embedTabImages(
  tabs: Tab[],
  ctx: { ownerId: string; documentId: string; shareCode: string | null },
): Promise<Tab[]> {
  const ids = collectImageIds(tabs, (id) => !isDataImageId(id));
  if (ids.length === 0) return tabs;
  const mapping = new Map<string, string>();
  await Promise.all(
    ids.map(async (id) => {
      const href = await apiFetchImageDataUrl(ctx.ownerId, id, {
        documentId: ctx.documentId,
        shareCode: ctx.shareCode,
      }).catch(() => null);
      if (href) mapping.set(id, href);
    }),
  );
  return rewriteImageIds(tabs, mapping);
}

// Sync Space: upload each embedded image to the gallery and swap the data
// URI for the stored image's id. The server dedupes by SHA-256, so syncing
// the same picture twice lands on one gallery entry.
// Also hands back the mapping (data URI -> gallery id), so an editor that already holds these tabs can
// re-point its own copy without reading them back (docs/specs/006-document/offline-mode.md "Syncing in
// place").
export async function uploadEmbeddedImages(
  ownerId: string,
  tabs: Tab[],
): Promise<{ tabs: Tab[]; imageIds: Map<string, string> }> {
  const ids = collectImageIds(tabs, isDataImageId);
  if (ids.length === 0) return { tabs, imageIds: new Map() };
  const mapping = new Map<string, string>();
  await Promise.all(
    ids.map(async (dataUrl) => {
      const file = dataUrlToFile(dataUrl);
      if (!file) return;
      try {
        const { image } = await uploadImageFile(ownerId, file);
        mapping.set(dataUrl, image.id);
      } catch {
        // Keep the data URI: it still renders on the cloud copy, and the
        // per-tab byte cap will surface a hard failure to the caller.
      }
    }),
  );
  return { tabs: rewriteImageIds(tabs, mapping), imageIds: mapping };
}
