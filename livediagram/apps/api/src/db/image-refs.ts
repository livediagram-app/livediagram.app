// image_refs: the image reference index (docs/specs/009-elements/images.md, "Reference index"), in the
// document's own SQLite (docs/specs/015-api/api.md "Storage"). A projection of the image elements inside
// `tabs.data`, so the share check and the push to the media service never read a tab body.
//
// Writes are STATEMENTS appended to the batch that writes the body, so the index lands in the same transaction
// as the blob it mirrors. Each change fills the document's outbox (document-room/document-schema.ts), and the
// room's next push writes its placement grants and sends the document's whole set to the media service
// (document-room/document-outbox.ts). A tab's rows go with the tab
// (a foreign key).
//
// The SQL is @liveworkspace/api-kit's image-ref-index.ts; this binds livediagram's document database and its tabs.

import {
  createImageRefReaders,
  createImageRefWriters,
} from '@liveworkspace/api-kit/image-ref-index';
import {
  ELEMENT_IMAGE_FINDER,
  createSnapshotImageReaders,
  retainedImageIdsAmong,
} from '@liveworkspace/api-kit/snapshot-image-refs';
import type { DocumentEnv } from '../types';

const db = (env: DocumentEnv) => env.DOCUMENT_DB;

export const { imageRefReplaceStatements, imageRefAddStatements } = createImageRefWriters(db);

export const { itemImageIds: documentImageIds, itemPlacesImage: documentPlacesImage } =
  createImageRefReaders(db, { table: 'document_tabs', item: 'document_id' });

// The pictures the document's kept snapshots name (liveworkspace/docs/specs/014-snapshots/snapshots.md "Pictures a
// snapshot holds"): the push scans the snapshots it has not read yet, then reports these beside the tabs' own.
export const { scanSnapshotImages, keptSnapshotImageIds } = createSnapshotImageReaders(
  db,
  () => ELEMENT_IMAGE_FINDER,
);

// Of `ids`, those a kept snapshot of the document still names, scanning what no push has read yet: the "Unused after
// a delete" offer keeps them, since the editor that asks reads only the live tabs (docs/specs/009-elements/images.md
// "Deleting an unused picture").
export async function retainedImages(
  env: DocumentEnv,
  documentId: string,
  ids: readonly string[],
): Promise<string[]> {
  await scanSnapshotImages(env, documentId);
  return retainedImageIdsAmong(ids, await keptSnapshotImageIds(env, documentId));
}
