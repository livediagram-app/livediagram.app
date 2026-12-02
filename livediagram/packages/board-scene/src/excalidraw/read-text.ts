// Excalidraw text to a board scene (docs/specs/020-import-export/excalidraw-import-export.md): the envelope, then the
// scene, or the rejection's message. Never throws. The editor's paste, drop and Import dialog come through here
// (apps/editor/lib/excalidraw-read.ts), and so does the MCP's import_document.

import type { BoardScene } from '../scene';
import { readExcalidrawEnvelope } from './envelope';
import { excalidrawToBoardScene } from './scene';

type ExcalidrawSceneRead = { ok: true; scene: BoardScene } | { ok: false; error: string };

/** An Excalidraw text read into a board scene, or the rejection's message. */
export function sceneFromExcalidrawText(text: string): ExcalidrawSceneRead {
  const read = readExcalidrawEnvelope(text);
  if (!read.ok) {
    console.warn('[excalidraw-paste] rejected', read.rejection);
    return { ok: false, error: read.error };
  }
  return { ok: true, scene: excalidrawToBoardScene(read.envelope) };
}
