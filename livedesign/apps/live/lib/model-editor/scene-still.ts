// A model page's still (scene.ts): the model from the Home view in a viewport of its own.
import type { Model } from '@livedesign/model-engine';
import type { ModelBuilder } from '@livedesign/model-engine/build';
import { ModelScene, type SceneLook } from './scene';

/** A still of a model from the Home view, `width` x `height` px (a page's preview, a page image). Its own WebGL
 *  canvas, released after. */
export function renderStill(
  model: Model,
  builder: ModelBuilder,
  width: number,
  height: number,
  look: SceneLook,
): string | null {
  const canvas = document.createElement('canvas');
  const input = document.createElement('div');
  let scene: ModelScene | null = null;
  try {
    scene = new ModelScene(canvas, input, {
      canEdit: () => false,
      snap: () => 1,
      pick: () => {},
      moved: () => {},
      turned: () => {},
      sized: () => {},
    });
    scene.setLook(look);
    scene.setSize(width, height, 1);
    scene.setModel(model, builder);
    scene.view('home', false);
    return scene.snapshot();
  } catch {
    return null;
  } finally {
    scene?.dispose();
    scene?.renderer.forceContextLoss();
  }
}
