// CSV in and out of a sheet (docs/specs/029-sheets/sheet.md "CSV"): Download CSV saves every row and column up to the
// last filled cell, each value as shown (@liveplanner/sheets sheetCsvText, which the api's data export writes too);
// Import CSV reads a file into the sheet (replacing it, or at the selection), each value read as typed.
import {
  parseCsv,
  pasteExternal,
  sheetCsvText,
  clearRanges,
  type GridRange,
  type Sheet,
  type SheetWrite,
  type Workbook,
} from '@liveplanner/sheets';
import { track } from '@/lib/telemetry';
import { sanitizeFilename } from '@liveworkspace/model-core/file-name';
import { downloadBlob } from '@liveworkspace/workbench/lib/download-blob';
import { toastName } from '@liveworkspace/workbench/lib/toast-name';
import type { SheetController } from './sheet-controller';

// The file Download CSV saves: made safe for a spreadsheet to open (no field runs as a formula, sheet.md "CSV").
export function downloadSheetCsv(wb: Workbook, sheet: Sheet): void {
  const name = `${sanitizeFilename(sheet.title, 'Sheet')}.csv`;
  downloadBlob(new Blob([sheetCsvText(wb, sheet)], { type: 'text/csv;charset=utf-8' }), name);
  track('Sheet', 'Exported', 'Csv');
}

export const CSV_TRUNCATED = 'Imported the first 10,000 rows and 200 columns';
export const CSV_EMPTY = 'That file has nothing to import.';

// Big enough for any CSV a sheet can hold (10,000 rows by 200 columns of short values). A larger file is refused before
// it is read, however it came (picked, dropped on the Import dialog or on the canvas): read whole, it held the tab.
export const SHEET_CSV_BYTES_MAX = 8 * 1024 * 1024;

// What a file past the cap is told, or null for one a sheet may read.
export function csvFileRefusal(file: Pick<File, 'name' | 'size'>): string | null {
  return file.size > SHEET_CSV_BYTES_MAX
    ? `${toastName(file.name) ?? 'That file'} is too large for a sheet`
    : null;
}

// A CSV file's text as the writes that put it in a sheet from `at`, each value read as typed (null for no rows).
export function csvWrites(
  wb: Workbook,
  sheetId: string,
  at: { r: number; c: number },
  text: string,
): { writes: SheetWrite[]; truncated: boolean } | null {
  const parsed = parseCsv(text);
  if (parsed.rows.length === 0) return null;
  const result = pasteExternal(
    wb,
    sheetId,
    { r1: at.r, c1: at.c, r2: at.r, c2: at.c },
    parsed.rows,
    'all',
  );
  if (!result) return null;
  return {
    writes: result.edits.map((e) => e.write),
    truncated: parsed.truncated || result.truncated,
  };
}

// A CSV file's text into the sheet: replacing every cell, or at the selection. Truncation is said in a toast.
export function importCsvText(c: SheetController, text: string, mode: 'replace' | 'insert'): void {
  const g = c.selectionNow().ranges[c.selectionNow().ranges.length - 1]!;
  const at = mode === 'replace' ? { r: 0, c: 0 } : { r: g.r1, c: g.c1 };
  const made = csvWrites(c.workbook, c.sheet.id, at, text);
  if (!made) return c.toast(CSV_EMPTY);
  const all: GridRange = {
    r1: 0,
    c1: 0,
    r2: c.sheet.layout.rows.length - 1,
    c2: c.sheet.layout.cols.length - 1,
  };
  // Replacing clears the sheet first; either way the import is one change, undone in one step.
  const writes = [
    ...(mode === 'replace' ? [clearRanges(c.sheet, [all], 'all')] : []),
    ...made.writes,
  ];
  if (
    !c.writeAll(
      writes.map((write) => ({ sheetId: c.sheet.id, write })),
      'Paste',
      // An import is stored as it is; values its rules do not allow are marked (data-validation.md).
      { unchecked: true },
    )
  )
    return;
  if (made.truncated) c.toast(CSV_TRUNCATED);
  track('Sheet', 'Imported', 'Csv');
}
