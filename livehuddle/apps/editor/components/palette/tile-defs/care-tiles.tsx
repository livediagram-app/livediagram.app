import {
  BedsideCabinetIcon,
  DripStandIcon,
  HospitalBedIcon,
  PrivacyCurtainIcon,
  WheelchairIcon,
} from '../palette-icons-care';
import { TILE_GLYPH_PX, type PaletteTileDef } from './types';

// The care pieces (docs/specs/009-elements/care-pieces.md): Home's Care group, the kit a ward or a care home has. The
// Hospital Bed is the Bed's `hospital` type, its own tile here as the Long Table's is the Meeting Table's. One section
// of the palette tile catalogue, joined into PALETTE_TILES by palette-tile-defs.tsx.

export const CARE_TILES: PaletteTileDef[] = [
  {
    id: 'tools:hospital-bed',
    tileGroup: 'home',
    blurb: 'A raised bed with rails',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Hospital Bed',
    caption: 'Hospital Bed',
    description:
      'A hospital bed raised on castors, with side rails and a pale blue blanket: walk your character onto it and it lies down. Its head goes against a wall.',
    filled: true,
    action: { type: 'shape', kind: 'bed', variant: 'hospital' },
    icon: <HospitalBedIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:bedside-cabinet',
    tileGroup: 'home',
    blurb: 'A cabinet beside the bed',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Bedside Cabinet',
    caption: 'Bedside Cabinet',
    description:
      'A small bedside cabinet with a drawer, a cupboard and a jug of water on top. Characters walk round it.',
    filled: true,
    action: { type: 'shape', kind: 'bedside-cabinet' },
    icon: <BedsideCabinetIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:privacy-curtain',
    tileGroup: 'home',
    blurb: 'A curtain to screen a bed',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Privacy Curtain',
    caption: 'Privacy Curtain',
    description:
      'A curtain on a wheeled rail to screen a bed off. Turn it to run along a bed; characters walk round its ends.',
    filled: true,
    action: { type: 'shape', kind: 'privacy-curtain' },
    icon: <PrivacyCurtainIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:drip-stand',
    tileGroup: 'home',
    blurb: 'A drip on its stand',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Drip Stand',
    caption: 'Drip Stand',
    description:
      'A drip stand on castors with a bag of fluid and a pump, for the head of a bed. Characters walk round its base.',
    filled: true,
    action: { type: 'shape', kind: 'drip-stand' },
    icon: <DripStandIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:wheelchair',
    tileGroup: 'home',
    blurb: 'A wheelchair waiting',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Wheelchair',
    caption: 'Wheelchair',
    description: 'A wheelchair to leave in a reception or a corridor. Characters walk round it.',
    filled: true,
    action: { type: 'shape', kind: 'wheelchair' },
    icon: <WheelchairIcon size={TILE_GLYPH_PX} />,
  },
];
