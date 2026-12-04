'use client';

// A `.csv` (or `.tsv`) file dropped on the canvas in Plan mode places a Sheet filled from it, titled by the file's
// name (docs/specs/029-sheets/sheet.md "Placing a sheet"); any other file, or any file in another mode, goes on to
// the canvas's own file drop. The file is read here; the Sheet makes the sheet when it first draws.
import { createShape } from '@liveplanner/project';
import type { BoxedElement } from '@liveplanner/project';
import { placeNewSheet } from '@/lib/sheet-seeds';
import { track } from '@/lib/telemetry';
import { csvFileRefusal } from '@/components/sheets/sheet-csv';

export function isSheetCsvFile(file: Pick<File, 'name' | 'type'>): boolean {
  return (
    /\.(csv|tsv)$/i.test(file.name) ||
    file.type === 'text/csv' ||
    file.type === 'text/tab-separated-values'
  );
}

export function csvFileTitle(name: string): string {
  return name.replace(/\.(csv|tsv|txt)$/i, '');
}

type AddBoxedAt = <T extends BoxedElement>(
  x: number,
  y: number,
  make: (x: number, y: number) => T,
) => void;

export function useSheetCsvDrop({
  blocked,
  addBoxedAt,
  dropOther,
  toast,
}: {
  blocked: boolean;
  addBoxedAt: AddBoxedAt;
  dropOther: (file: File, at: { x: number; y: number }) => void;
  toast: (message: string) => void;
}): (file: File, at: { x: number; y: number }) => void {
  return (file, at) => {
    if (!isSheetCsvFile(file)) return dropOther(file, at);
    if (blocked) return;
    const refused = csvFileRefusal(file);
    if (refused) return toast(refused);
    void file.text().then((csv) => {
      const planSheet = placeNewSheet({ title: csvFileTitle(file.name), csv });
      addBoxedAt(at.x, at.y, (x, y) => ({ ...createShape('plan-sheet', x, y), planSheet }));
      track('Element', 'Added', 'PlanSheet');
      track('Sheet', 'Imported', 'Csv');
    });
  };
}
