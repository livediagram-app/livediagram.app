'use client';

import { useCanvasSurface } from '@/components/canvas/CanvasSurfaceContext';
import { useFireLightAnimated } from './fire-light-slots';

// A fire's light on dark paper (docs/specs/009-elements/social-pieces.md "Fireplace, Campfire", the owner,
// 2026-11-30: "Bonfire element seems to emit no light in the dark"): a wide, warm pool of light round a Campfire, and
// in front of a Fireplace's hearth, fading with distance and running out past the piece's box onto the floor and what
// stands near it, as the Vending Machine's and the Reading Nook's lights do (SocialArt's NightGlow). It flickers
// gently with the flames: one CSS opacity loop on one ellipse (app/social-motion.css `lh-fire-light`), so nothing
// runs per frame in JavaScript, and it holds still, lit, under reduced motion (`lh-social-anim`). An SVG opacity loop
// repaints its pool each frame, so only the first FIRE_LIGHT_ANIMATED_MAX fires shown flicker; the rest glow steady. Light paper draws
// nothing: by day a fire lights nothing more than it did.

type Ellipse = { cx: number; cy: number; rx: number; ry: number };

/** Where each fire's light falls, on its drawing's grid: the Campfire round its ring, the Fireplace out in front. */
export const FIRE_LIGHT: Readonly<{
  colour: string;
  campfire: Ellipse;
  fireplace: Ellipse;
  fireplaceSide: Ellipse;
}> = {
  colour: '#fbbf24',
  // The Campfire (80 x 72, flames at 40, 50): a pool about three metres round, a little flattened as the floor is.
  campfire: { cx: 40, cy: 50, rx: 150, ry: 124 },
  // The Fireplace (128 x 120, flames at 64, 86): forward onto the floor in front of the hearth.
  fireplace: { cx: 64, cy: 112, rx: 132, ry: 72 },
  // Turned to face left, its fire a strip down the left: the light spills out to the left.
  fireplaceSide: { cx: 10, cy: 104, rx: 112, ry: 72 },
};

export function FireLight({
  pieceId,
  kind,
  side = false,
}: {
  // The piece's id: the first few fires shown flicker, the rest glow steady (fire-light-slots.ts).
  pieceId: string;
  kind: 'campfire' | 'fireplace';
  side?: boolean;
}) {
  const surface = useCanvasSurface();
  const dark = surface === 'dark';
  const animated = useFireLightAnimated(dark ? `${pieceId}:${side ? 'side' : 'front'}` : null);
  if (!dark) return null;
  const at =
    kind === 'campfire'
      ? FIRE_LIGHT.campfire
      : side
        ? FIRE_LIGHT.fireplaceSide
        : FIRE_LIGHT.fireplace;
  // One gradient per kind (the same on every copy), as NightGlow's are.
  const id = `lh-fire-light-${kind}`;
  return (
    <g aria-hidden data-fire-light={kind}>
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stopColor={FIRE_LIGHT.colour} stopOpacity={0.5} />
          <stop offset="0.35" stopColor={FIRE_LIGHT.colour} stopOpacity={0.24} />
          <stop offset="1" stopColor={FIRE_LIGHT.colour} stopOpacity={0} />
        </radialGradient>
      </defs>
      <ellipse
        {...at}
        fill={`url(#${id})`}
        className={animated ? 'lh-social-anim lh-fire-light' : undefined}
        data-fire-steady={animated ? undefined : ''}
      />
    </g>
  );
}
