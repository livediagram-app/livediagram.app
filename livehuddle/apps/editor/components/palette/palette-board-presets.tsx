import type { AppBoardKind } from '@livehuddle/document';
import { Glyph } from '@livehuddle/ui';
import {
  DesignBoardIcon,
  DiagramBoardIcon,
  DocsBoardIcon,
  KnowledgeBoardIcon,
  PlanBoardIcon,
} from './palette-icons-team-utility';
import { TILE_GLYPH_PX, type PaletteTileDef } from './tile-defs/types';

// The app boards' tiles (docs/specs/009-elements/app-boards.md "Where they live", "Sizes"): one per app in the Meet
// category's Boards group, each opening its four sizes as the Screen's tile opens its own (palette-screen-presets.tsx).
// A size is an ordinary tile carrying its size as its variant, which places, drags and previews as its tile does. The
// sizes live under their board's tile, so Meet's tile count and Search keep one tile per board.

type Board = {
  kind: AppBoardKind;
  caption: string;
  blurb: string;
  description: string;
  icon: (size: number) => React.ReactNode;
};

const BOARDS: readonly Board[] = [
  {
    kind: 'diagram-board',
    caption: 'Diagram Board',
    blurb: 'A livediagram canvas, live',
    description:
      "A board for the wall that shows a livediagram canvas, live: the room's diagrams, flows and sketches as they change. Choose a canvas or make a new one from its menu; until then it shows the livediagram logo.",
    icon: (size) => <DiagramBoardIcon size={size} />,
  },
  {
    kind: 'plan-board',
    caption: 'Plan Board',
    blurb: 'A liveplanner board, live',
    description:
      "A board for the wall that shows a liveplanner board's columns and cards, live. Each person sees it with their own access to the plan; anyone else sees it locked.",
    icon: (size) => <PlanBoardIcon size={size} />,
  },
  {
    kind: 'docs-board',
    caption: 'Docs Board',
    blurb: 'A livedocuments document, live',
    description:
      'A board for the wall that shows a livedocuments document, live: a deck, an article or an infographic, for everyone who can open it.',
    icon: (size) => <DocsBoardIcon size={size} />,
  },
  {
    kind: 'design-board',
    caption: 'Design Board',
    blurb: 'A livedesign design, live',
    description:
      'A board for the wall that shows a livedesign design, live, page by page, for everyone who can open it.',
    icon: (size) => <DesignBoardIcon size={size} />,
  },
  {
    kind: 'knowledge-board',
    caption: 'Knowledge Board',
    blurb: 'A liveknowledge page, live',
    description:
      "A board for the wall that shows a page of a liveknowledge knowledgebase, live: the team's how-tos where the team works.",
    icon: (size) => <KnowledgeBoardIcon size={size} />,
  },
];

// A board of `w` by `h` (in the glyph's 24 units) with its header strip and tray, centred on the glyph's floor.
const sized = (w: number, h: number) => {
  const x = 12 - w / 2;
  const y = 20 - h;
  return (
    <Glyph size={TILE_GLYPH_PX} units={24}>
      <rect x={x} y={y} width={w} height={h} rx={Math.min(1.5, h / 6)} />
      <path d={`M${x} ${y + Math.min(3, h / 3)}h${w}M${12 - w * 0.3} 21.5h${w * 0.6}`} />
    </Glyph>
  );
};

const SIZES: readonly {
  variant: string | undefined;
  caption: string;
  box: string;
  glyph: React.ReactNode | null;
}[] = [
  { variant: 'small', caption: 'Small', box: '192 by 120', glyph: sized(11, 7) },
  // The Medium is the board's own tile and default; its glyph is the board's own.
  { variant: undefined, caption: 'Medium', box: '320 by 200', glyph: null },
  { variant: 'large', caption: 'Large', box: '480 by 300', glyph: sized(16, 10) },
  { variant: 'wall', caption: 'Wall', box: '640 by 400', glyph: sized(21, 13) },
];

const tileId = (kind: AppBoardKind, variant?: string) =>
  `tools:${kind}${variant ? `-${variant}` : ''}`;

function sizeTiles(b: Board): PaletteTileDef[] {
  return SIZES.map((s) => ({
    id: tileId(b.kind, s.variant),
    section: 'tools',
    toolGroup: 'behaviour',
    tileGroup: 'meeting',
    caption: s.caption,
    label: `Add ${s.caption} ${b.caption}`,
    blurb: `${b.caption}, ${s.box}`,
    description: `${b.description} ${s.caption}: ${s.box}.`,
    filled: true,
    action: { type: 'shape', kind: b.kind, ...(s.variant ? { variant: s.variant } : {}) },
    icon: s.glyph ?? b.icon(TILE_GLYPH_PX),
  }));
}

/** Each board's sizes, by kind, for its tile and the element menu's Type section (piece-type-tiles.ts). */
export const APP_BOARD_SIZE_TILES: Readonly<Record<AppBoardKind, readonly PaletteTileDef[]>> =
  Object.fromEntries(BOARDS.map((b) => [b.kind, sizeTiles(b)])) as unknown as Record<
    AppBoardKind,
    readonly PaletteTileDef[]
  >;

/** The Boards group's tiles, one per board, each opening its sizes. */
export const APP_BOARD_TILES: readonly PaletteTileDef[] = BOARDS.map((b) => ({
  id: tileId(b.kind),
  tileGroup: 'meeting',
  blurb: b.blurb,
  section: 'tools',
  toolGroup: 'behaviour',
  label: `Add ${b.caption}`,
  caption: b.caption,
  description: b.description,
  filled: true,
  action: { type: 'shape', kind: b.kind },
  variants: APP_BOARD_SIZE_TILES[b.kind],
  variantsHint: 'Pick a size to hang.',
  icon: b.icon(TILE_GLYPH_PX),
}));
