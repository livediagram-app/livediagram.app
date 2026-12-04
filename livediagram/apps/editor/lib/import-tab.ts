// Counterpart to export-tab.ts — parses an imported `.livediagram-
// tab.json` envelope back into a Tab. Markdown is also importable
// (docs/specs/020-import-export/markdown-import.md) via its own module (`markdown-import.ts`). The Import
// dialog (docs/specs/020-import-export/markdown-import.md) lets the user pick which format; the chosen format
// drives the picker's file filter + which parser runs. PNG / PDF
// remain export-only.

// The result of an import attempt, surfaced back to the Import dialog:
// 'done' (replaced the tab — close, or show the image report when the import
// met images, docs/specs/020-import-export/import-image-pipeline.md),
// 'cancelled' (file dialog dismissed — stay open, no error), or 'error'
// (parse / build failed — show it).
export type ImportOutcome =
  | {
      status: 'done';
      images?: ImportImageReport;
      // A board scene's report (docs/specs/020-import-export/board-scene.md "The report").
      scene?: BoardSceneReport;
      // Boards of a several-board import that could not land (the rest did).
      failures?: { title: string; message: string }[];
      // The documents an import made, one per board (docs/specs/020-import-export/board-import.md).
      documents?: { id: string; name: string }[];
      // The shape libraries a draw.io import made (docs/specs/013-workspace/shape-libraries.md).
      libraries?: { id: string; name: string }[];
      // The report's line under the dialog title, when "board" is the wrong word (an infrastructure import).
      subtitle?: string;
      // The report's heading in place of "Import complete" (an update from a tab's files).
      title?: string;
    }
  | { status: 'cancelled' }
  | { status: 'error'; error: string };

// JSON forward-compat: the envelope carries a numeric `schemaVersion`.
// Files at or below `TAB_SCHEMA_VERSION` are accepted; newer files are
// refused with a clear error so the user can update the editor rather
// than silently importing a half-understood shape. Backward compat:
// when we bump the schema we add a `migrate(version, tab)` branch in
// parseImportedTab that walks old shapes forward.

import {
  dropRetiredPlan,
  isValidElement,
  migrateIncomingElements,
  type Tab,
  TAB_SCHEMA_VERSION,
  type ExportedTabEnvelope,
} from '@livediagram/document';
import type { ImportImageReport } from './import-images';
import type { BoardSceneReport } from '@livediagram/board-scene/report';

type ImportResult = { ok: true; tab: Tab } | { ok: false; error: string };

// Parse text from a chosen `.json` file. Returns a discriminated
// union — callers branch on `.ok` and surface the error string to
// the user when present. Never throws on bad input; user-supplied
// JSON is expected to be wrong sometimes. `from` names what was read in the errors: a pasted text is never called a
// file (Work Tracker 1060).
export function parseImportedTab(text: string, from: 'file' | 'paste' = 'file'): ImportResult {
  const what = from === 'file' ? 'file' : 'pasted text';
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: `This ${what} isn't valid JSON.` };
  }
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Expected a JSON object at the top level.' };
  }
  const env = raw as Partial<ExportedTabEnvelope>;
  if (env.kind !== 'livediagram.tab') {
    return {
      ok: false,
      error: `This ${what} isn't a livediagram tab export (missing kind field).`,
    };
  }
  if (typeof env.schemaVersion !== 'number') {
    return { ok: false, error: 'Missing schemaVersion; refusing to guess.' };
  }
  if (env.schemaVersion > TAB_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `This tab was exported with schema v${env.schemaVersion}; this editor understands up to v${TAB_SCHEMA_VERSION}. Update the editor and try again.`,
    };
  }
  if (!env.tab || typeof env.tab !== 'object') {
    return { ok: false, error: 'Envelope is missing the tab payload.' };
  }
  const tab = env.tab;
  if (typeof tab.id !== 'string' || typeof tab.name !== 'string' || !Array.isArray(tab.elements)) {
    return { ok: false, error: 'Tab payload is missing required fields (id, name, elements).' };
  }
  // Every older version (v1: freehand points as `{ nx, ny }`, docs/specs/006-document/stroke-points.md)
  // migrates through the stored-element migrations, which leave current elements alone.
  //
  // Each element through the same guard clipboard paste uses. An array check
  // alone let `null`, `{}` or an arrow with no endpoints through: the last
  // threw in the id re-mint (leaving the Import dialog stuck on busy), the
  // others landed on the canvas as junk.
  //
  // A file exported while Plan was here imports as an ordinary tab, its Plan-only parts left behind
  // (dropRetiredPlan); its cards were never part of the tab.
  const elements = migrateIncomingElements(tab.elements).filter(isValidElement);
  return { ok: true, tab: dropRetiredPlan({ ...tab, elements }) };
}

// Open the browser's file picker and resolve with the chosen file's name
// + text content. `accept` narrows the picker to the format the user
// chose in the Import dialog (JSON vs Markdown).
//
// Crucially, this ALWAYS settles — resolving `null` on cancel. Browsers
// don't fire `change` when the file dialog is dismissed, so we detect a
// cancel via the window regaining focus: when the dialog closes, `focus`
// fires; if no `change` lands shortly after, it was a cancel. Without
// this the promise hangs forever and the caller (e.g. the Import dialog)
// is stuck "busy" with its buttons disabled.
// The picked file's text, plus the File itself for a format that may be
// binary (an Excalidraw PNG export).
// `tooBig` (its text then empty, never read) when the file is past the `maxBytes` the caller allows.
type PickedTabFile = { name: string; text: string; file: File; tooBig?: true };

type PickOptions = { maxBytes?: number; binary?: boolean };

// One chosen file read as the options say: past the caller's limit it is never read (reading a huge file would hang
// the tab before it is refused); a binary one is handed over unread.
async function readPicked(file: File, opts: PickOptions): Promise<PickedTabFile> {
  if (opts.maxBytes !== undefined && file.size > opts.maxBytes)
    return { name: file.name, text: '', file, tooBig: true };
  if (opts.binary) return { name: file.name, text: '', file };
  return { name: file.name, text: await file.text(), file };
}

export async function pickTabFile(
  accept = 'application/json,.json,text/markdown,.md,.markdown,.mdown,.mkd,text/plain',
  // `binary`: the file is handed over unread (a .vsdx is read as bytes by its importer).
  opts: PickOptions = {},
): Promise<PickedTabFile | null> {
  const files = await pickFiles(accept, false);
  if (!files) return null;
  try {
    return await readPicked(files[0]!, opts);
  } catch {
    return null;
  }
}

// Several files at once (the infrastructure import, docs/specs/020-import-export/infrastructure-import.md "The
// editor"), each read as pickTabFile reads one; null on cancel, or when none could be read.
export async function pickTabFiles(
  accept: string,
  opts: PickOptions = {},
): Promise<PickedTabFile[] | null> {
  const files = await pickFiles(accept, true);
  if (!files) return null;
  const read = await Promise.all(files.map((f) => readPicked(f, opts).catch(() => null)));
  const ok = read.filter((f): f is PickedTabFile => f !== null);
  return ok.length > 0 ? ok : null;
}

function pickFiles(accept: string, multiple: boolean): Promise<File[] | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;

    let settled = false;
    // `picked` flips synchronously the instant `change` fires (before we
    // await the file's text), so the focus-based cancel check below never
    // misfires for a slow-reading large file.
    let picked = false;
    const finish = (value: File[] | null) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('focus', onFocus);
      resolve(value);
    };

    function onFocus() {
      window.removeEventListener('focus', onFocus);
      // `change` (when a file WAS chosen) fires just after focus returns,
      // so wait a beat before declaring a cancel.
      window.setTimeout(() => {
        if (!picked) finish(null);
      }, 500);
    }

    input.onchange = () => {
      const files = [...(input.files ?? [])];
      picked = files.length > 0;
      finish(picked ? files : null);
    };

    window.addEventListener('focus', onFocus);
    input.click();
  });
}
