'use client';

// Basic's Image (docs/specs/032-model/model-pages.md "Adding parts"): the image picker every app has (Gallery, Upload,
// Search); the picture chosen is traced into its shape and added as a part 40 mm across and 5 mm tall.
import { MeshImportError } from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { ImagePicker } from '@/components/panels/ImagePicker';
import { apiFetchImageBlob } from '@/lib/api/images';
import { addPicture } from '@/lib/model-editor/model-import';

export function ModelImageDialog({
  model: view,
  onClose,
}: {
  model: ModelEditorView;
  onClose: () => void;
}) {
  const scope = view.blobs;
  if (!scope || !view.canEdit) return null;
  return (
    <ImagePicker
      ownerId={scope.ownerId}
      designId={scope.designId}
      forElementId={null}
      onClose={onClose}
      onSelect={(img) => {
        onClose();
        const name = (img.originalName ?? 'Image').replace(/\.[^.]+$/, '').slice(0, 60) || 'Image';
        void (async () => {
          const blob = await apiFetchImageBlob(scope.ownerId, img.id, {
            designId: scope.designId,
            shareCode: scope.shareCode,
          });
          if (!blob) return view.toast('That picture could not be opened.');
          try {
            await addPicture(view, blob, name, 'ModelImage');
          } catch (e) {
            view.toast(
              e instanceof MeshImportError ? e.message : `${name} could not be added. Try again.`,
            );
          }
        })();
      }}
    />
  );
}
