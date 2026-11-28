import {
  BollardLightIcon,
  FestoonLightsIcon,
  GardenTorchIcon,
  LamppostIcon,
  LanternIcon,
} from '../palette-icons-lights';
import { TILE_GLYPH_PX, type PaletteTileDef } from './types';

// The outdoor lights (docs/specs/009-elements/outdoor-lights.md): the Lamppost, Festoon Lights, the Bollard Light, the
// Lantern and the Garden Torch, in the Garden category's Lights group beside the Street Lamp; joined into
// PALETTE_TILES by palette-tile-defs.tsx in catalogue order.

export const LIGHT_TILES: PaletteTileDef[] = [
  {
    id: 'tools:lamppost',
    tileGroup: 'garden',
    blurb: 'A heritage lamppost with two globes',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Lamppost',
    caption: 'Lamppost',
    description:
      'A classic green iron lamppost with a round globe at each end of its crossbar. Its globes light up from the evening on, throwing a wide warm pool on the ground. Characters walk round its base.',
    filled: true,
    action: { type: 'shape', kind: 'lamppost' },
    icon: <LamppostIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:festoon-lights',
    tileGroup: 'garden',
    blurb: 'A string of warm bulbs between two poles',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Festoon Lights',
    caption: 'Festoon Lights',
    description:
      'A string of warm bulbs sagging between two slim poles, for a terrace, a garden or a party. Stretch it to any length and turn it to run either way; it lights up after dark. Characters walk under it.',
    filled: true,
    action: { type: 'shape', kind: 'festoon-lights' },
    icon: <FestoonLightsIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:bollard-light',
    tileGroup: 'garden',
    blurb: 'A low light to line a path',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Bollard Light',
    caption: 'Bollard Light',
    description:
      'A low charcoal bollard with a glowing band under its cap. Place a row of them along a path or a drive to light the way after dark.',
    filled: true,
    action: { type: 'shape', kind: 'bollard-light' },
    icon: <BollardLightIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:lantern',
    tileGroup: 'garden',
    blurb: 'A candle lantern for a step or a table',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Lantern',
    caption: 'Lantern',
    description:
      'A black iron lantern standing on the ground with a candle inside. After dark its candle glows and flickers gently.',
    filled: true,
    action: { type: 'shape', kind: 'lantern' },
    icon: <LanternIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:garden-torch',
    tileGroup: 'garden',
    blurb: 'A bamboo torch for a beach or a garden',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Garden Torch',
    caption: 'Garden Torch',
    description:
      'A tall bamboo torch with a flame in its woven cup, for a beach, a garden or a party. After dark its flame flickers and lights the ground round it.',
    filled: true,
    action: { type: 'shape', kind: 'garden-torch' },
    icon: <GardenTorchIcon size={TILE_GLYPH_PX} />,
  },
];
