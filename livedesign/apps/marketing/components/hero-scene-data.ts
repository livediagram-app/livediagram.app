// The editor-window scenes (docs/specs/019-marketing/marketing-site.md "Story beats"): one live
// design per kind of page at work, each in the editor window it is drawn in. Each landing beat and
// feature category page plays the one that shows its feature (FeatureScene.tsx), so a scene is
// declared once, here.
//
// The data alone, without the boards: a page that shows one scene (FeatureScene) loads only that
// scene's board, never all of them.

import type { TabDef } from './hero-editor-window';
import { MODEL_BAR } from './hero-model-bar';
import type { BarCategory } from './hero-pages-bar';

export type HeroSceneKey = 'logo' | 'photo' | 'model' | 'together';

type HeroSceneData = {
  key: HeroSceneKey;
  // The design's name in the window's header.
  title: string;
  tabs: TabDef[];
  shared: boolean;
  // The landscape viewBox, when the scene reaches past the shared 600 by 400 one (LANDSCAPE_VIEWBOX):
  // as tall, so the canvas draws it at the same scale, only wider.
  landscapeViewBox?: string;
  // The palette strip's categories, where the page is not Pages' (the Model scene's 3D tools).
  bar?: readonly (readonly BarCategory[])[];
};

const HERO_SCENE_DATA: HeroSceneData[] = [
  {
    key: 'logo',
    title: 'Bloom brand',
    tabs: [
      { name: 'Logo', color: '#0ea5e9', active: true },
      { name: 'App screens', color: '#10b981' },
    ],
    shared: true,
  },
  {
    key: 'photo',
    title: 'Bloom brand',
    tabs: [
      { name: 'Photos', color: '#f59e0b', active: true },
      { name: 'Logo', color: '#0ea5e9' },
    ],
    shared: true,
  },
  {
    key: 'model',
    title: 'Bloom brand',
    tabs: [
      { name: '3D prints', color: '#8b5cf6', active: true },
      { name: 'Logo', color: '#0ea5e9' },
    ],
    shared: true,
    bar: MODEL_BAR,
  },
  {
    key: 'together',
    title: 'Spring launch',
    tabs: [
      { name: 'App screens', color: '#10b981', active: true },
      { name: 'Logo', color: '#0ea5e9' },
    ],
    shared: true,
  },
];

export function heroSceneData(key: HeroSceneKey): HeroSceneData {
  return HERO_SCENE_DATA.find((scene) => scene.key === key)!;
}
