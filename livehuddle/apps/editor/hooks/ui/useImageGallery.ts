'use client';

// The person's image gallery for a picker (@liveworkspace/workbench/hooks/ui/useImageGallery), through this editor's
// api client and offline store: on a team's Space, the team's pictures first (liveworkspace/docs/specs/006-media/
// media.md "Team galleries").
import { createImageGallery } from '@liveworkspace/workbench/hooks/ui/useImageGallery';
import { apiFetchImageDataUrl, apiListImages, apiListPickerImages } from '@/lib/api-client';
import { isOfflineIdSync } from '@/lib/offline/offline-store';

export const useImageGallery = createImageGallery({
  apiListImages: (ownerId) => apiListImages(ownerId),
  apiListPickerImages: (ownerId, itemId) => apiListPickerImages(ownerId, itemId),
  apiFetchImageDataUrl: (ownerId, imageId) => apiFetchImageDataUrl(ownerId, imageId),
  isOfflineIdSync: (id) => isOfflineIdSync(id),
});
