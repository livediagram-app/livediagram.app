// Importing files onto a model page (docs/specs/032-model/model-pages.md "Importing a file"). A mesh (STL, OBJ,
// 3MF) is read, welded, checked to be a closed solid, stored in the design's blob store and added as a part (a 3MF's
// build items each a part, kept where the file put them, grouped); a drawing (SVG, PNG, JPEG, WebP) is traced into
// an outline and added as an extrusion, as a pasted drawing is.
import {
  encodeMesh,
  fitMesh,
  MESH_BLOB_TYPE,
  MeshImportError,
  meshFormatOf,
  PART_SIZE_MAX,
  rawBounds,
  readMeshFile,
  weld,
  type RawMesh,
  type Vec3,
} from '@livedesign/model-engine';
import { blobIdOf, PHOTO_BLOB_MAX_BYTES } from '@livedesign/photo-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { uploadBlobs } from '@/lib/photo-editor/blob-client';
import { addOutline, addPieces, type Piece } from './model-actions';
import { outlineOfAlpha, type MadeOutline } from './outlines';

/** What the Import picker offers: models. A picture comes in from Basic's Image (the image picker), or dropped. */
export const MODEL_IMPORT_ACCEPT = '.stl,.3mf,.obj,model/stl';

// The largest file read: a mesh of the most triangles allowed is well under it.
const FILE_MAX = 100 * 1024 * 1024;
const PICTURE_MAX = 20 * 1024 * 1024;
// The longest side a picture is traced at, px.
const TRACE_PX = 480;

const PICTURE = /\.(svg|png|jpe?g|webp)$/i;
const baseName = (name: string) => name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Model';

/** Whether a file is one Import takes. */
export const importable = (f: File): boolean => !!meshFormatOf(f.name) || PICTURE.test(f.name);

/** Imports each file in turn, at the point given (the plate under a drop) or the middle of the view. */
export async function importModelFiles(
  view: ModelEditorView,
  files: readonly File[],
  at?: [number, number],
): Promise<void> {
  if (!view.canEdit || !view.builder) return;
  const taken = files.filter(importable);
  if (!taken.length)
    return view.toast('Import takes STL, 3MF and OBJ models, and SVG, PNG, JPEG or WebP drawings.');
  for (const file of taken) {
    try {
      if (meshFormatOf(file.name)) await importMesh(view, file, at);
      else await importPicture(view, file, at);
    } catch (e) {
      view.toast(
        e instanceof MeshImportError ? e.message : `${file.name} could not be imported. Try again.`,
      );
    }
  }
}

async function importMesh(view: ModelEditorView, file: File, at?: [number, number]) {
  const builder = view.builder;
  const scope = view.blobs;
  if (!builder) return;
  if (!scope) return view.toast('Sign in to import a model.');
  if (file.size > FILE_MAX) throw new MeshImportError(`${file.name} is larger than 100 MB.`);
  const read = await readMeshFile(
    new Uint8Array(await file.arrayBuffer()),
    meshFormatOf(file.name)!,
  );
  const meshes = inMillimetres(read.map(weld));
  // Where the file put them all, so a plate of parts keeps its layout about the drop point.
  const all = unionOf(meshes);
  const mid: Vec3 = [(all.min[0] + all.max[0]) / 2, (all.min[1] + all.max[1]) / 2, all.min[2]];
  const pieces: Piece[] = [];
  const stored: { id: string; bytes: Uint8Array }[] = [];
  for (const m of meshes) {
    const fitted = fitMesh(m);
    if (!builder.isSolid(fitted.data))
      throw new MeshImportError(
        `${file.name} is not a closed solid, so it cannot be printed or cut. Repair it in your slicer (Bambu Studio and PrusaSlicer both offer Fix Model), then import it again.`,
      );
    const bytes = encodeMesh(fitted.data);
    if (bytes.length > PHOTO_BLOB_MAX_BYTES)
      throw new MeshImportError(
        `${file.name} is too detailed to store. Simplify it in your slicer or modelling app, then import it again.`,
      );
    const id = await blobIdOf(bytes);
    builder.setMesh(id, fitted.data);
    stored.push({ id, bytes });
    pieces.push({
      shape: 'mesh',
      mesh: id,
      size: fitted.size,
      ...(m.name ? { name: m.name.slice(0, 60) } : {}),
      offset: [
        Math.round((fitted.centre[0] - mid[0]) * 10) / 10,
        Math.round((fitted.centre[1] - mid[1]) * 10) / 10,
        Math.round((fitted.centre[2] - fitted.size[2] / 2 - mid[2]) * 10) / 10,
      ],
    });
  }
  // Stored before the parts that name them exist: a peer reads the bytes as soon as it sees the part.
  const unique = [...new Map(stored.map((s) => [s.id, s])).values()];
  await uploadBlobs(
    scope,
    view.tabId,
    unique.map((s) => ({ id: s.id, type: MESH_BLOB_TYPE, bytes: s.bytes })),
  );
  view.meshLoaded();
  // Dropped on a spot, it lands there; from the picker, beside what is already on the plate.
  addPieces(view, pieces, 'ModelImport', { at, name: baseName(file.name), clear: !at });
}

// A model with no stated unit (an OBJ, most often, from an app that works in metres) comes in tiny: one whose longest
// side is under 2 mm is read as metres. One past the largest part is scaled down to fit it.
function inMillimetres(meshes: RawMesh[]): RawMesh[] {
  const b = unionOf(meshes);
  const longest = Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]);
  const k =
    longest > 0 && longest < 2 ? 1000 : longest > PART_SIZE_MAX ? PART_SIZE_MAX / longest : 1;
  if (k === 1) return meshes;
  return meshes.map((m) => ({ ...m, positions: m.positions.map((v) => v * k) }));
}

function unionOf(meshes: readonly RawMesh[]): { min: Vec3; max: Vec3 } {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const m of meshes) {
    const b = rawBounds(m);
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, b.min[k]!);
      max[k] = Math.max(max[k]!, b.max[k]!);
    }
  }
  return { min, max };
}

async function importPicture(view: ModelEditorView, file: File, at?: [number, number]) {
  await addPicture(view, file, baseName(file.name), 'ModelImport', at);
}

/** A picture's shape added as a part 40 mm across and 5 mm tall; throws (MeshImportError) when it has none. */
export async function addPicture(
  view: ModelEditorView,
  picture: Blob,
  name: string,
  event: string,
  at?: [number, number],
): Promise<void> {
  if (picture.size > PICTURE_MAX) throw new MeshImportError(`${name} is larger than 20 MB.`);
  const made = await outlineOfPicture(picture);
  if (!made)
    throw new MeshImportError(
      `${name} has no shape to make 3D: it needs a see-through background, or dark shapes on a light one.`,
    );
  addOutline(view, made, event, { name }, 40, 5, at);
}

/** A picture's shape: where it is opaque, or (a picture with no see-through part) where it is dark. Drawn through an
 *  image, so an SVG runs nothing. Null when it draws nothing. */
export async function outlineOfPicture(file: Blob): Promise<MadeOutline | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const w0 = img.naturalWidth || 300;
    const h0 = img.naturalHeight || 300;
    const k = TRACE_PX / Math.max(w0, h0);
    const w = Math.max(1, Math.round(w0 * k));
    const h = Math.max(1, Math.round(h0 * k));
    const pad = 4;
    const canvas = document.createElement('canvas');
    canvas.width = w + pad * 2;
    canvas.height = h + pad * 2;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(img, pad, pad, w, h);
    const data = g.getImageData(0, 0, canvas.width, canvas.height).data;
    const n = canvas.width * canvas.height;
    let clear = 0;
    for (let y = pad; y < pad + h; y++)
      for (let x = pad; x < pad + w; x++) if (data[(y * canvas.width + x) * 4 + 3]! < 128) clear++;
    const seeThrough = clear > w * h * 0.02;
    const alpha = new Uint8ClampedArray(n);
    for (let i = 0; i < n; i++) {
      const a = data[i * 4 + 3]!;
      if (seeThrough) alpha[i] = a;
      else {
        const lum = 0.299 * data[i * 4]! + 0.587 * data[i * 4 + 1]! + 0.114 * data[i * 4 + 2]!;
        alpha[i] = a > 128 && lum < 128 ? 255 : 0;
      }
    }
    return outlineOfAlpha(alpha, canvas.width, canvas.height);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
