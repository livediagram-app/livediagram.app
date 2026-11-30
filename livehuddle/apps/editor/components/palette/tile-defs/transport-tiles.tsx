import {
  BridgeIcon,
  BusStopIcon,
  FoodTruckIcon,
  RiverIcon,
  TrainLineIcon,
  TrainPlatformIcon,
} from '../palette-icons-transport';
import { TILE_GLYPH_PX, type PaletteTileDef } from './types';

// Water and transport (docs/specs/009-elements/water-and-transport.md): the River, the Bridge, the Train Line and its
// Platform, the Bus Stop and the Food Truck, all in the Garden category; joined into PALETTE_TILES by
// palette-tile-defs.tsx in catalogue order.

export const TRANSPORT_TILES: PaletteTileDef[] = [
  {
    id: 'tools:river',
    tileGroup: 'garden',
    blurb: 'Flowing water to walk beside',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add River',
    caption: 'River',
    description:
      'A river between grassy banks, its water flowing by. Stretch it to any length; characters walk along it and cross on a Bridge.',
    filled: true,
    action: { type: 'shape', kind: 'river' },
    icon: <RiverIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:bridge',
    tileGroup: 'garden',
    blurb: 'A way over a river or road',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Bridge',
    caption: 'Bridge',
    description:
      'A wooden footbridge. Lay it across a River from bank to bank to walk over the water, or over a Road or Train Line to cross above the traffic.',
    filled: true,
    action: { type: 'shape', kind: 'bridge' },
    icon: <BridgeIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:train-line',
    tileGroup: 'street',
    blurb: 'Tracks with a passing train',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Train Line',
    caption: 'Train Line',
    description:
      'Railway tracks on sleepers. Every few minutes a short train passes through; crossing lights blink where a road or path crosses it.',
    filled: true,
    action: { type: 'shape', kind: 'train-line' },
    icon: <TrainLineIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:train-platform',
    tileGroup: 'street',
    blurb: 'Tracks beside a platform',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Train Platform',
    caption: 'Train Platform',
    description:
      'A station platform with its yellow edge beside the tracks, the trains passing through every few minutes.',
    filled: true,
    action: { type: 'shape', kind: 'train-line', variant: 'platform' },
    icon: <TrainPlatformIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:bus-stop',
    tileGroup: 'street',
    blurb: 'A shelter where a bus calls',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Bus Stop',
    caption: 'Bus Stop',
    description:
      'A bus shelter with its sign. Place it beside a Road and now and then a bus pulls in, opens its doors and drives on.',
    filled: true,
    action: { type: 'shape', kind: 'bus-stop' },
    icon: <BusStopIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:food-truck',
    tileGroup: 'street',
    blurb: 'Open for lunch',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Food Truck',
    caption: 'Food Truck',
    description:
      'A parked food truck that opens its hatch at lunchtime (11:30 to 14:00 on your clock). Walk up while it is open for a drink.',
    filled: true,
    action: { type: 'shape', kind: 'food-truck' },
    icon: <FoodTruckIcon size={TILE_GLYPH_PX} />,
  },
];
