// Image gallery calls (docs/specs/009-elements/images.md): list, upload, delete, usage index, and
// the authenticated blob-URL fetch for rendering.
import type { ImageSummary } from '@livedesign/api-schema';
import type { PickerGalleryList } from '@liveworkspace/workbench/hooks/ui/useImageGallery';
import { imageUploadQuery } from '@liveworkspace/subscription-ui/images';
import {
  createImageClaims,
  unusedImageIdsParam,
  type MediaUnusedResponse,
} from '@liveworkspace/media';
import { dedupeInFlight } from '@liveworkspace/workbench/lib/dedupe';
import {
  API_BASE,
  apiDelete,
  apiHeaders,
  expectOk,
  apiFetch,
  getWorkbenchConfinement,
} from './core';
import { unloadHeaders } from './tabs';
import { dataUrlToFile, isDataImageId } from '../offline/offline-images';
import { blobToDataUrl } from '@liveworkspace/workbench/lib/blob-data-url';
import {
  cachedDisplayCopy,
  displayEdge,
  releaseShownUrl,
  shownUrl,
} from '@liveworkspace/workbench/lib/image-display';

// Listing the owner's gallery. Returns null when the server reports
// 503 (R2 not provisioned on this deployment), letting the picker
// hide the gallery tab + the palette hide its Image entry without
// throwing through an error boundary. Other failures still throw.
//
// Deduped: when the editor mounts, both the Current Tab "Images"
// accordion and the lazy ImagePicker (if the user opens it
// immediately) fire this. React Strict Mode in dev doubles every
// effect on top. Without dedup that's 2 to 4 concurrent fetches
// for the same gallery; with it, the second+ callers receive the
// in-flight promise the first one started.
async function _apiListImages(ownerId: string): Promise<ImageSummary[] | null> {
  const res = await apiFetch(`${API_BASE}/images`, {
    headers: await apiHeaders(ownerId),
  });
  if (res.status === 503) return null;
  return expectOk<{ images: ImageSummary[] }>(res, 'list images').then((b) => b.images);
}
export const apiListImages = dedupeInFlight(_apiListImages, (ownerId) => ownerId);

// A picker's list for one item (`?d=`): the caller's own pictures and, on a team's item, the team's
// (liveworkspace/docs/specs/006-media/media.md "Team galleries", "In the editors"). Null when images are off here.
export async function apiListPickerImages(
  ownerId: string,
  itemId: string,
): Promise<PickerGalleryList | null> {
  const res = await apiFetch(`${API_BASE}/images?d=${encodeURIComponent(itemId)}`, {
    headers: await apiHeaders(ownerId),
  });
  if (res.status === 503) return null;
  return expectOk<PickerGalleryList>(res, 'list images');
}

// Upload bytes + index in the gallery. `sha256` and dimensions are
// computed client-side (the picker reads the file into an
// ArrayBuffer, calls crypto.subtle.digest, and decodes width/height
// via a transient <img>); the server independently re-verifies the
// SHA so a forged header can't poison the dedupe key. Returns the
// dedupe flag so the picker can flash "Already in your gallery"
// when the bytes had been uploaded before.
export async function apiUploadImage(
  ownerId: string,
  file: {
    bytes: ArrayBuffer;
    contentType: string;
    sha256: string;
    width: number;
    height: number;
    originalName?: string;
    // The item the picture is for, so the api can read its owner's tier beside the uploader's with Pro on
    // (liveworkspace/docs/specs/006-media/media.md "Who pays"). Left off the request with Pro off.
    itemId?: string | null;
  },
): Promise<{ image: ImageSummary; deduped: boolean }> {
  const headers = new Headers(await apiHeaders(ownerId));
  headers.set('Content-Type', file.contentType);
  headers.set('Content-Length', String(file.bytes.byteLength));
  headers.set('X-Image-Sha256', file.sha256);
  headers.set('X-Image-Width', String(file.width));
  headers.set('X-Image-Height', String(file.height));
  // Percent-encoded: a header holds Latin-1 only, and Headers.set throws on anything past it (a macOS
  // screenshot's narrow space before AM / PM, a Japanese or emoji name), failing the whole upload.
  if (file.originalName)
    headers.set('X-Image-Original-Name', encodeURIComponent(file.originalName));
  const res = await apiFetch(`${API_BASE}/images${imageUploadQuery(file.itemId)}`, {
    method: 'POST',
    headers,
    body: file.bytes,
  });
  // Goes through the shared `expectOk` like every other call, instead
  // of the bespoke status-string concat this used to do. On failure it
  // throws `ApiError` carrying the worker's `error` token (`gallery_full`,
  // `unsupported_type`, `file_too_large`, …) so the caller can map it to
  // a friendly message rather than show a raw status.
  return expectOk<{ image: ImageSummary; deduped: boolean }>(res, 'upload image');
}

// A Participant's placement claim (docs/specs/009-elements/images.md "Placement grants"): the design is granted
// the caller's own images of `ids`, so everyone who reads it sees them. Sent before the element ops that place
// them go to the room; each image is claimed once per page (@liveworkspace/media createImageClaims), and a failure
// is not thrown (the placement still goes; the next save carrying the image claims it again).
const imageClaims = createImageClaims();

export function apiClaimPlacedImages(
  ownerId: string,
  designId: string,
  imageIds: readonly string[],
  shareCode: string | null,
): Promise<void> {
  return imageClaims.claim(designId, imageIds, async (ids) => {
    const res = await apiFetch(`${API_BASE}/images/grants?d=${encodeURIComponent(designId)}`, {
      method: 'POST',
      headers: await apiHeaders(ownerId, { share: shareCode, body: true }),
      body: JSON.stringify({ ids }),
    });
    await expectOk<{ granted: number }>(res, 'claim images');
  });
}

// The same claim from the unload flush, which cannot wait: the request leaves at once (headers built synchronously,
// the held grant, `keepalive` so it outlives the page) and the ops go to the room straight after, unawaited. A
// claim body is at most IMAGE_GRANT_IDS_MAX ids (a few KB), well inside the browser's keepalive allowance.
export function claimPlacedImagesOnUnload(
  ownerId: string,
  designId: string,
  imageIds: readonly string[],
  shareCode: string | null,
): void {
  if (imageIds.length === 0) return;
  const headers = unloadHeaders(ownerId, designId, shareCode);
  if (!headers) return;
  void imageClaims.claim(designId, imageIds, async (ids) => {
    const res = await apiFetch(
      `${API_BASE}/images/grants?d=${encodeURIComponent(designId)}`,
      {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
        keepalive: true,
      },
      { designGrant: false },
    );
    await expectOk<{ granted: number }>(res, 'claim images');
  });
}

// Which of the caller's own pictures of `ids` nothing but this design uses, in any app
// (docs/specs/009-elements/images.md "Deleting an unused picture"): one request for a whole delete. Anything but an
// answer (offline, a refusal, the service down) is `[]`, so nothing is offered that could be in use.
export async function apiUnusedImages(
  ownerId: string,
  designId: string,
  ids: readonly string[],
): Promise<string[]> {
  try {
    const query = new URLSearchParams({ d: designId, ids: unusedImageIdsParam(ids) });
    const res = await apiFetch(`${API_BASE}/images/unused?${query}`, {
      headers: await apiHeaders(ownerId),
    });
    if (!res.ok) return [];
    const body = (await res.json()) as Partial<MediaUnusedResponse>;
    return Array.isArray(body.unused) ? body.unused.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export async function apiDeleteImage(ownerId: string, imageId: string): Promise<void> {
  return apiDelete(`${API_BASE}/images/${encodeURIComponent(imageId)}`, ownerId, {
    action: 'delete image',
    allow404: false,
  });
}

// Fetch the bytes of one image (authenticated) and return a blob
// URL the caller can stick on an `<img>`. The caller gives it back with
// releaseImageBlobUrl when the element unmounts (the URL is shared by
// every view of the same picture, so it is never revoked directly).
// Native `<img>` can't send auth headers, so the fetch-then-blob
// dance is the way every read gets owner / share auth without
// exposing the bytes publicly. Returns null on 404 / 403 / 503 so
// the renderer can show a broken-image placeholder.
// The bytes are the picture as shown (image-display.ts): no larger than `maxEdge` on its longest side,
// this device's display size by default, made once and shared by every view of the same picture.
// Exports read the original (apiFetchImageDataUrl).
export async function apiFetchImageBlobUrl(
  ownerId: string,
  imageId: string,
  opts: { designId?: string; shareCode?: string | null; maxEdge?: number } = {},
): Promise<string | null> {
  const key = [ownerId, imageId, opts.designId ?? '', opts.shareCode ?? ''].join('\0');
  const blob = await cachedDisplayCopy(key, opts.maxEdge ?? displayEdge(), async () => {
    const res = await fetchImage(ownerId, imageId, opts);
    return res ? res.blob() : null;
  });
  return blob ? shownUrl(blob) : null;
}

/** Gives back a URL apiFetchImageBlobUrl handed out. */
export const releaseImageBlobUrl = releaseShownUrl;

// Same authenticated fetch, but as a base64 `data:` URL rather than a blob
// URL. Used by the tab exporters (PNG / SVG / PDF): a data URL stays valid
// when the SVG is downloaded and saved elsewhere (a blob URL would dangle),
// and decodes onto the export canvas without tainting it (same-origin bytes).
// Returns null on 404 / 403 / 503 so the export falls back to a placeholder.
export async function apiFetchImageDataUrl(
  ownerId: string,
  imageId: string,
  opts: { designId?: string; shareCode?: string | null } = {},
): Promise<string | null> {
  // An offline picture is already its data URL: no decode and re-encode.
  if (isDataImageId(imageId)) return imageId;
  const res = await fetchImage(ownerId, imageId, opts);
  if (!res) return null;
  return blobToDataUrl(await res.blob());
}

// The original bytes of one image (a photo page opens a picture whole, docs/specs/031-photo/
// photo-pages.md "Making a photo page"), or null on any non-ok status.
export async function apiFetchImageBlob(
  ownerId: string,
  imageId: string,
  opts: { designId?: string; shareCode?: string | null } = {},
): Promise<Blob | null> {
  const res = await fetchImage(ownerId, imageId, opts);
  return res ? res.blob() : null;
}

// Shared authenticated GET for one image's bytes. Returns the ok Response, or
// null on any non-ok status (the callers map that to a broken / placeholder
// state). Native `<img src>` can't send auth headers, so every read goes
// through this fetch.
// An offline design's picture id IS its `data:` URL (upload-image.ts embedImageFile), so it is
// decoded in place, never sent to the images api (which answers 404 for it): docs/specs/009-elements/images.md.
async function fetchImage(
  ownerId: string,
  imageId: string,
  opts: { designId?: string; shareCode?: string | null },
): Promise<Response | null> {
  if (isDataImageId(imageId)) {
    const file = dataUrlToFile(imageId);
    return file ? new Response(file) : null;
  }
  const params = new URLSearchParams();
  // A workbench session reads images by its own design's path only (no owner shortcut).
  const designId = getWorkbenchConfinement()?.designId ?? opts.designId;
  if (designId) params.set('d', designId);
  const url = `${API_BASE}/images/${encodeURIComponent(imageId)}${
    params.toString() ? `?${params.toString()}` : ''
  }`;
  const headers = new Headers(await apiHeaders(ownerId, { share: opts.shareCode ?? null }));
  const res = await apiFetch(url, { headers });
  return res.ok ? res : null;
}
