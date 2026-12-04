import { describe, expect, it } from 'vitest';
import { sceneFromExcalidrawText } from './read-text';
import { excalidrawBuilder, excalidrawText } from './fixtures';

const copy = () => excalidrawText([excalidrawBuilder().rectangle()]);

describe('sceneFromExcalidrawText', () => {
  it('reads a copy into a scene', () => {
    const r = sceneFromExcalidrawText(copy());
    expect(r.ok && r.scene.items.map((i) => i.kind)).toEqual(['shape']);
  });

  it('names the rejection of a broken copy', () => {
    expect(sceneFromExcalidrawText('{"type":"excalidraw/clipboard","elements":[')).toEqual({
      ok: false,
      error: "This Excalidraw scene isn't valid JSON.",
    });
  });
});
