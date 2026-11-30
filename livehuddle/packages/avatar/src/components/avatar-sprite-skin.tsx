// The sprite's skin (docs/specs/008-canvas/avatar-mode.md "Skin"): the two tones every part that paints skin (the
// head, the arms and hands, bare legs, a neckline, a held prop's hand, a status signature's hand) reads, handed down
// once per figure rather than threaded through each part. The default is the palette's own pair, so a part drawn
// outside `AvatarSkin` (or a config without the field) is drawn exactly as it always was.

import * as React from 'react';
import type { ReactNode } from 'react';
import type { AvatarSkin as AvatarSkinToken } from '../config';
import { DEFAULT_SKIN_TONES, skinTones, type SkinTones } from './avatar-sprite-palette';

// A server component (the marketing pages draw heads on the server) has no context: React's server build leaves
// createContext out, so there every part paints the default pair, as a figure outside `AvatarSkin` does.
const SkinContext =
  typeof React.createContext === 'function'
    ? React.createContext<SkinTones>(DEFAULT_SKIN_TONES)
    : null;

/** The skin tones the figure being drawn wears. */
export function useSkin(): SkinTones {
  return SkinContext ? React.use(SkinContext) : DEFAULT_SKIN_TONES;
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
  if (!SkinContext) return children;
  return <SkinContext.Provider value={skinTones(skin)}>{children}</SkinContext.Provider>;
}
