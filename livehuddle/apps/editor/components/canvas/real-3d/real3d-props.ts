// What the Real 3D layer takes (Real3DLayer.tsx; docs/specs/008-canvas/3d-engine.md).

import type { Element, TabWeather } from '@livehuddle/document';
import type { PosterPictureSource } from './usePosterPictures';

export type Real3DProps = {
  elements: readonly Element[];
  /** The tab shown, whose drag previews (ours and collaborators') the scene draws as they happen. */
  tabId: string;
  /** The camera's quarter turns, for the walls cut away in front of you. */
  turn: number;
  /** A changing value whenever the palette's tokens may have changed (theme, wall colour). */
  paletteKey: string;
  /** Whose pictures the Posters read (docs/specs/009-elements/poster.md); absent, they hang empty. */
  pictureSource?: PosterPictureSource;
  /** The Space's own floor is Grass: a room standing on it, in no other building, has a roof (3d-view.md). */
  grassFloor?: boolean;
  /**
   * The tab's content is in (not a lazy tab still fetching): only a board built from it counts for the first load's
   * screen (3d-engine.md "First load"). Absent, it is.
   */
  boardLoaded?: boolean;
  /** The tab's Space Settings (docs/specs/011-theme/space-settings.md): a fixed weather (null: Automatic) and a fixed
   *  hour (null: the day and night cycle). */
  weather?: TabWeather | null;
  timeOfDay?: number | null;
};
