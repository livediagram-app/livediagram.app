// The photo blobs a design's kept snapshots name (docs/specs/031-photo/photo-store.md "Retention"). A snapshot is the
// design's file, which names its photos' tiles, sources and previews by blob id but carries no blob refs, and a
// revert puts its tabs back under their own ids. So the daily photo sweep keeps every ref to a blob a kept snapshot
// names, and a revert finds its pixels; the blob goes once no snapshot kept names it and no tab does.
//
// `snapshot_photo_blobs` records, per snapshot, the blob ids it names, read once by the sweep before it drops any
// ref (@liveworkspace/api-kit snapshot-image-refs.ts, the same scan the media service's pictures use). A token of the
// snapshot's text counts only when it is a blob the design holds a ref to at that moment: a blob it holds no ref to
// can't be read through it anyway, and nothing else in the file is mistaken for one.

import {
  candidateImageFinder,
  createSnapshotImageReaders,
} from '@liveworkspace/api-kit/snapshot-image-refs';
import type { DesignEnv } from '../types';

/** The record table (design-room/design-schema.ts step 22). */
export const SNAPSHOT_PHOTO_BLOBS_TABLE = 'snapshot_photo_blobs';

const db = (env: DesignEnv) => env.DESIGN_DB;

// Every blob the design holds a ref to: the candidates a snapshot's text is read against.
async function heldBlobIds(env: DesignEnv): Promise<string[]> {
  const rows = await db(env)
    .prepare('SELECT DISTINCT blob_id FROM photo_blob_refs')
    .all<{ blob_id: string }>();
  return rows.results.map((r) => r.blob_id);
}

const { scanSnapshotImages, keptSnapshotImageIds } = createSnapshotImageReaders(
  db,
  async (env: DesignEnv) => candidateImageFinder(await heldBlobIds(env)),
  SNAPSHOT_PHOTO_BLOBS_TABLE,
);

/** Every blob a kept snapshot of the design names, reading first each snapshot no sweep has read yet. */
export async function snapshotHeldPhotoBlobs(
  env: DesignEnv,
  designId: string,
): Promise<Set<string>> {
  await scanSnapshotImages(env, designId);
  return new Set(await keptSnapshotImageIds(env, designId));
}
