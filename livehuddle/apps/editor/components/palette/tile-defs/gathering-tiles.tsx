import {
  BalloonsIcon,
  ChessTableIcon,
  GardenBedIcon,
  KaraokeMicIcon,
} from '../palette-icons-gathering';
import { TILE_GLYPH_PX, type PaletteTileDef } from './types';

// The gathering pieces (docs/specs/009-elements/gathering-pieces.md "In the palette"): Play's Games and Lounge, and
// the Garden's Plants. Joined into PALETTE_TILES by palette-tile-defs.tsx.

export const GATHERING_TILES: PaletteTileDef[] = [
  {
    id: 'tools:chess-table',
    tileGroup: 'recreation',
    blurb: 'Chess or draughts for two',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Chess Table',
    caption: 'Chess Table',
    description:
      'A games table with a stool at each end. Two people sit down and play chess or draughts; anyone can watch.',
    filled: true,
    action: { type: 'shape', kind: 'chess-table' },
    icon: <ChessTableIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:karaoke-mic',
    tileGroup: 'recreation',
    blurb: 'Sing with the lyrics on a Screen',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Karaoke Mic',
    caption: 'Karaoke Mic',
    description:
      'A microphone on a stand. Hold it and your voice carries; the nearest Screen shows the lyrics you sing.',
    filled: true,
    action: { type: 'shape', kind: 'karaoke-mic' },
    icon: <KaraokeMicIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:balloons',
    tileGroup: 'recreation',
    blurb: 'Confetti when people gather',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Balloons',
    caption: 'Balloons',
    description:
      'A bunch of balloons with a message. They burst into confetti for everyone when three gather round, or on Celebrate.',
    filled: true,
    action: { type: 'shape', kind: 'balloons' },
    icon: <BalloonsIcon size={TILE_GLYPH_PX} />,
  },
  {
    id: 'tools:garden-bed',
    tileGroup: 'garden',
    blurb: 'Grows as the team spends time here',
    section: 'tools',
    toolGroup: 'behaviour',
    label: 'Add Team Garden',
    caption: 'Team Garden',
    description:
      'A raised planter bed whose plants grow from seeds to flowers over days as the team spends time in the Space. Anyone taking part can water it.',
    filled: true,
    action: { type: 'shape', kind: 'garden-bed' },
    icon: <GardenBedIcon size={TILE_GLYPH_PX} />,
  },
];
