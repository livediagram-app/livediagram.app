'use client';

import {
  bridgeParts,
  pieceVariant,
  riverParts,
  TRANSPORT_TONES,
  trainLineParts,
  type ShapeElement,
} from '@livehuddle/document';
import { GardenSizedView } from './GardenViews';

// The River, the Bridge and the Train Line (docs/specs/009-elements/water-and-transport.md): drawn at their own size
// as the Road is, so a long river keeps its banks and a long line its sleeper spacing. The river's water is the
// element's fill; the bridge's planks and the line's gravel keep their own colours.

const NAMES = { river: 'River', bridge: 'Bridge', 'train-line': 'Train Line' } as const;

/** Whether this module draws a kind. */
export function isTransportViewShape(kind: string): kind is keyof typeof NAMES {
  return Object.hasOwn(NAMES, kind);
}

export function TransportView({
  element,
  stroke,
  floor,
  animClass,
}: {
  element: ShapeElement;
  stroke: string;
  floor: string;
  animClass?: string;
}) {
  const { shape, width, height } = element;
  if (!isTransportViewShape(shape)) return null;
  const platform = shape === 'train-line' && pieceVariant(element) === 'platform';
  const parts =
    shape === 'river'
      ? riverParts(width, height)
      : shape === 'bridge'
        ? bridgeParts(width, height)
        : trainLineParts(width, height, platform);
  const seat =
    shape === 'river'
      ? floor
      : shape === 'bridge'
        ? TRANSPORT_TONES.plank
        : TRANSPORT_TONES.ballast;
  return (
    <GardenSizedView
      parts={parts}
      element={element}
      stroke={stroke}
      seat={seat}
      label={platform ? 'Train Platform' : NAMES[shape]}
      animClass={animClass}
    />
  );
}
