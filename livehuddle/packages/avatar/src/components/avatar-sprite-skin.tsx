// The sprite's skin (docs/specs/008-canvas/avatar-mode.md "Skin"): the two tones every part that paints skin (the
// head, the arms and hands, bare legs, a neckline, a held prop's hand, a status signature's hand) reads, handed down
// once per figure rather than threaded through each part. The default is the palette's own pair, so a part drawn
// outside `AvatarSkin` (or a config without the field) is drawn exactly as it always was.

import { createContext, useContext, type ReactNode } from 'react';
import type { AvatarSkin as AvatarSkinToken } from '../config';
import { DEFAULT_SKIN_TONES, skinTones, type SkinTones } from './avatar-sprite-palette';

const SkinContext = createContext<SkinTones>(DEFAULT_SKIN_TONES);

/** The skin tones the figure being drawn wears. */
export function useSkin(): SkinTones {
  return useContext(SkinContext);
}

/** Wraps a figure (or a head drawn on its own) so every part of it paints skin in `skin`'s tones. */
export function AvatarSkin({
  skin,
  children,
}: {
  skin: AvatarSkinToken | undefined;
  children: ReactNode;
}) {
  // skinTones hands back one object per tone, so the context value is stable across renders.
  return <SkinContext.Provider value={skinTones(skin)}>{children}</SkinContext.Provider>;
}
