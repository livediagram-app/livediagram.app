import { BPMN_FILE_ACCEPT, BPMN_MAX_FILE_BYTES } from './bpmn/limits';
import { DRAWIO_MAX_FILE_BYTES, DRAWIO_TAB_FILE_ACCEPT } from '@livediagram/drawio-import/limits';
import { INFRA_FILE_ACCEPT, INFRA_FILE_MAX_BYTES } from './infra-import';
import { VISIO_MAX_FILE_BYTES, VISIO_TAB_FILE_ACCEPT } from './visio/limits';

// The files each Import format's picker takes (docs/specs/020-import-export/README.md "File types"), one table
// for the picker's `accept` and for the words the dialog shows, so the two never disagree.
export type ImportFileFormat =
  | 'json'
  | 'markdown'
  | 'mermaid'
  | 'plantuml'
  | 'excalidraw'
  | 'drawio'
  | 'visio'
  | 'bpmn'
  | 'infra';

export const IMPORT_FILE_ACCEPT: Record<ImportFileFormat, string> = {
  json: '.json,application/json',
  markdown: 'text/markdown,.md,.markdown,.mdown,.mkd,text/plain',
  mermaid: '.mmd,.mermaid,.txt,text/plain',
  // docs/specs/020-import-export/plantuml-import.md "Where it is used".
  plantuml: '.puml,.plantuml,.pu,.iuml,.wsd,.txt,text/plain',
  excalidraw: '.excalidraw,.json,application/json,.png,image/png,.svg,image/svg+xml',
  drawio: DRAWIO_TAB_FILE_ACCEPT,
  visio: VISIO_TAB_FILE_ACCEPT,
  bpmn: BPMN_FILE_ACCEPT,
  infra: INFRA_FILE_ACCEPT,
};

/** The file endings a format's picker takes, as a reader knows them: `.toml`, `.yml`, `.yaml`. */
export function importFileTypes(format: ImportFileFormat): string[] {
  return IMPORT_FILE_ACCEPT[format].split(',').filter((t) => t.startsWith('.'));
}

const MiB = 1024 * 1024;

// Each format's largest file (docs/specs/020-import-export/README.md "File types"): a picked file past it is refused
// before it is read, as reading a huge file would hang the tab first. Markdown and Mermaid sit far past what their node
// caps keep; Excalidraw's is its scene cap (EXCALIDRAW_MAX_SCENE_CHARS, a test holds them equal).
export const IMPORT_FILE_MAX_BYTES: Record<ImportFileFormat, number> = {
  json: 50 * MiB,
  markdown: 5 * MiB,
  mermaid: 5 * MiB,
  plantuml: 5 * MiB,
  excalidraw: 64 * MiB,
  drawio: DRAWIO_MAX_FILE_BYTES,
  visio: VISIO_MAX_FILE_BYTES,
  bpmn: BPMN_MAX_FILE_BYTES,
  infra: INFRA_FILE_MAX_BYTES,
};

// The formats whose file may be binary (a .drawio.png, an Excalidraw PNG, a .vsdx): read once, as bytes, by their
// importer rather than as text first.
export const IMPORT_FILE_BINARY: ReadonlySet<ImportFileFormat> = new Set([
  'drawio',
  'excalidraw',
  'visio',
]);

/** The refusal for a picked file past its format's cap (the infrastructure import words its own). */
export function importFileTooLarge(format: ImportFileFormat): string {
  return `This file is too large to import (the limit is ${Math.round(IMPORT_FILE_MAX_BYTES[format] / MiB)} MB).`;
}
