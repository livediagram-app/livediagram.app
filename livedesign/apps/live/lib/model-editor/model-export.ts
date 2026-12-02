// The 3D Print export (docs/specs/032-model/model-pages.md "Exports"): a model page's solids as a 3MF (zipped) or a
// binary STL, named `<design> - <page>.3mf`, downloaded at once.
import { writeZip } from '@liveworkspace/workbench/lib/zip-writer';
import type { Model } from '@livedesign/model-engine';
import type { ModelBuilder } from '@livedesign/model-engine/build';
import { export3mf, exportStl, printedFloor, printedUnits } from '@livedesign/model-engine/export';

export type ModelFormat = '3mf' | 'stl';

/** A file name's unsafe characters taken out. */
export const fileSafe = (s: string): string =>
  [...s]
    .map((c) => (c.charCodeAt(0) < 32 || '\\/:*?"<>|'.includes(c) ? ' ' : c))
    .join('')
    .replace(/\s+/g, ' ')
    .trim() || 'Model';

/** What exporting the model would make: whether anything prints, and where its lowest point is (mm off the plate). */
export function exportCheck(
  model: Model,
  builder: ModelBuilder,
): { prints: boolean; floor: number | null } {
  const built = builder.build(model);
  return { prints: printedUnits(built).length > 0, floor: printedFloor(built) };
}

/** The file for the model, or null when nothing prints. */
export function exportModel(
  model: Model,
  builder: ModelBuilder,
  format: ModelFormat,
  name: string,
): { blob: Blob; name: string } | null {
  const built = builder.build(model);
  if (format === 'stl') {
    if (!printedUnits(built).length) return null;
    return {
      blob: new Blob([exportStl(built)], { type: 'model/stl' }),
      name: `${fileSafe(name)}.stl`,
    };
  }
  const files = export3mf(built, model, name);
  if (!files) return null;
  return {
    blob: new Blob([writeZip(files)], { type: 'model/3mf' }),
    name: `${fileSafe(name)}.3mf`,
  };
}

/** Saves a file to the person's downloads. */
export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
