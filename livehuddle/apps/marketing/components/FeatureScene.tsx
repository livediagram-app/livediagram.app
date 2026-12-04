import { BrowserWindow, workAddress } from '@liveworkspace/marketing-site/components/BrowserWindow';
import { SpaceCapture } from './SpaceCapture';

// One beat's Space in its browser window, for a landing beat or a feature category page's hero
// (docs/specs/019-marketing/marketing-site.md "Feature scenes"): a real capture of the 3D Space in use, the editor's
// own chrome and all, so it is what a visitor gets. A server component: no script, nothing playing, and its images
// are lazy, so the window (hidden below the two-column breakpoint) costs a phone nothing.

export type FeatureSceneKey = 'space' | 'hall' | 'office';

// The Space each beat shows, by its name in the tab bar (which the window's address is made from).
const TITLES: Record<FeatureSceneKey, string> = {
  space: 'Team Pod',
  hall: 'All-Hands Hall',
  office: 'Virtual Office',
};

export function FeatureScene({ scene }: { scene: FeatureSceneKey }) {
  return (
    <BrowserWindow address={workAddress('livehuddle.app', 'document', TITLES[scene])}>
      <SpaceCapture name={scene} className="block h-auto w-full" />
    </BrowserWindow>
  );
}
