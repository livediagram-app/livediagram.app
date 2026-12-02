// The model editor's working parts, loaded only once a tab has a model page (docs/specs/016-platform/
// web-performance.md): three.js, the manifold kernel and its builder, the viewport, stills and the 3D Print export.
// The editor's hook holds this module once it arrives, so a design without a model page never downloads them.
export { loadKernel, ModelBuilder } from '@livedesign/model-engine/build';
export { ModelScene } from './scene';
export { renderStill } from './scene-still';
export { exportCheck, exportModel } from './model-export';

export type ModelRuntime = typeof import('./runtime');
