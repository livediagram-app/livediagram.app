import { Glyph } from '@livehuddle/ui';
import { TILE_GLYPH_PX, type PaletteTileDef } from './tile-defs/types';
import { HospitalBedIcon } from './palette-icons-care';

// The Bed tile and its types (docs/specs/009-elements/bed.md "Where it lives"): the tile in Seats after the Sofa, and
// its Single, Double and Hospital cards, as the Tree tile opens its species (palette-tree-presets.tsx). Each card is an ordinary
// tile carrying its type as its variant (none for the Single, as an absent `variant` draws), so it places, drags and
// previews as its tile does. The cards are not in PALETTE_TILES: Seats and Search keep the one Bed.

/** A bed from the foot: a headboard, the pillows `pillows` across, and a duvet down the frame. */
export function BedIcon({ size = 14, double = false }: { size?: number; double?: boolean }) {
  return (
    <Glyph size={size} units={24}>
      <path d={double ? 'M2 9V4h20v5' : 'M5 9V4h14v5'} />
      <path d={double ? 'M2 9h20v11H2z' : 'M5 9h14v11H5z'} />
      <path d={double ? 'M2 13h20' : 'M5 13h14'} />
      {double ? (
        <path d="M4.5 11h6M13.5 11h6" strokeLinecap="round" />
      ) : (
        <path d="M8.5 11h7" strokeLinecap="round" />
      )}
      <path d={double ? 'M3 20v2M21 20v2' : 'M6 20v2M18 20v2'} />
    </Glyph>
  );
}

const bed = (
  variant: 'double' | 'hospital' | undefined,
  caption: string,
  blurb: string,
  description: string,
): PaletteTileDef => ({
  id: `tools:bed${variant ? `-${variant}` : ''}`,
  section: 'tools',
  toolGroup: 'behaviour',
  tileGroup: 'home',
  caption,
  label: `Add ${caption}${caption === 'Bed' ? '' : ' Bed'}`,
  blurb,
  description,
  filled: true,
  action: { type: 'shape', kind: 'bed', ...(variant ? { variant } : {}) },
  icon:
    variant === 'hospital' ? (
      <HospitalBedIcon size={TILE_GLYPH_PX} />
    ) : (
      <BedIcon size={TILE_GLYPH_PX} double={variant === 'double'} />
    ),
});

/** The Bed's types, Single first (the one its tile places). */
export const BED_PRESET_TILES: readonly PaletteTileDef[] = [
  bed(
    undefined,
    'Single',
    'A bed for one',
    'A single bed with a pillow and a duvet: walk your character onto it and it lies down. Its headboard goes against a wall.',
  ),
  bed(
    'double',
    'Double',
    'A bed for two',
    'A double bed with two pillows: walk on and you lie down on the nearer side, room for two. Its headboard goes against a wall.',
  ),
  // The Hospital Bed (docs/specs/009-elements/care-pieces.md), also its own tile in Home's Care group.
  bed(
    'hospital',
    'Hospital',
    'A raised bed with rails',
    'A hospital bed raised on castors, with side rails and a pale blue blanket: walk on and you lie down. Its head goes against a wall.',
  ),
];

/** The Bed tile (bed.md), in Seats after the Sofa. */
export const BED_TILE: PaletteTileDef = {
  // The Bed (docs/specs/009-elements/bed.md): a Single or a Double, lain on by Avatars.
  id: 'tools:bed',
  tileGroup: 'home',
  blurb: 'A bed to lie down on',
  section: 'tools',
  toolGroup: 'behaviour',
  label: 'Add Bed',
  caption: 'Bed',
  description:
    'A bed for a suite, a bedroom, a cabin or a ward: walk your character onto it and it lies down, one on a Single or a Hospital bed, two on a Double.',
  filled: true,
  action: { type: 'shape', kind: 'bed' },
  variants: BED_PRESET_TILES,
  variantsHint: 'Pick a Single, a Double or a Hospital bed.',
  icon: <BedIcon size={TILE_GLYPH_PX} />,
};
