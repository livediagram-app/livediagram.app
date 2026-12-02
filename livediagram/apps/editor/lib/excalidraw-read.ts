// Reading an Excalidraw file into a board scene (docs/specs/020-import-export/excalidraw-import-export.md):
// a dropped or pasted file; text goes through the shared reader (@livediagram/board-scene/excalidraw/read-text). Lazy-loaded by its callers so
// the parser stays out of the editor's first bundle.

import type { BoardScene } from '@livediagram/board-scene/scene';
import { sceneFromExcalidrawText } from '@livediagram/board-scene/excalidraw/read-text';
import { extractExcalidrawScene, NO_SCENE, type ExcalidrawContainer } from './excalidraw-embedded';

export type ExcalidrawFileRead =
  | { kind: 'scene'; scene: BoardScene; container: ExcalidrawContainer }
  | { kind: 'not-excalidraw' }
  | { kind: 'error'; error: string };

/**
 * A pasted or dropped file's scene. A PNG or SVG without one is `not-excalidraw`: the caller goes
 * on with its ordinary image paste or drop.
 */
export async function readExcalidrawFile(file: File): Promise<ExcalidrawFileRead> {
  const extracted = await extractExcalidrawScene(new Uint8Array(await file.arrayBuffer()));
  if (!extracted.ok) {
    return extracted.error === NO_SCENE
      ? { kind: 'not-excalidraw' }
      : { kind: 'error', error: extracted.error };
  }
  const read = sceneFromExcalidrawText(extracted.text);
  return read.ok
    ? { kind: 'scene', scene: read.scene, container: extracted.container }
    : { kind: 'error', error: read.error };
}
