'use client';

// The element-menu sections for the office pieces that carry a setting: a piece's facing
// (docs/specs/009-elements/furniture-facing.md) and the room's doorway (docs/specs/009-elements/office.md "Room"). The
// Collaborate elements' sections (the estimate card's scale, the agenda's segments, the decision record) left with
// those elements (docs/specs/002-project-scope/not-in-livehuddle.md "Retired elements").
//
// Their own file for the same reason PortalMenuSection has one: each is a small form, and none of it belongs in
// the data-shape sections beside charts and rails.

import {
  CHAIR_FACINGS,
  CHAIR_FACING_LABELS,
  type ChairFacing,
  type ShapeElement,
  elementKindLabel,
  pieceFacing,
  seatsACharacter,
  DEFAULT_ROOM_DOOR,
  ROOM_DOOR_LABELS,
  ROOM_DOORS,
  roomWallsOf,
  type RoomWalls,
  type RoomDoor,
  ROOM_FLOOR_COLOURS,
  roomFloorOf,
  type RoomFloor,
} from '@livehuddle/document';
import { MenuAccordionSection } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { MenuTile, MenuTileGrid } from '@liveworkspace/workbench/components/primitives/MenuTiles';
import { RoomFloorTiles, RoomWallsTiles } from '@/components/palette/RoomLookTiles';
import { ToolsMenuGlyph } from '@liveworkspace/workbench/components/palette/context-menu-icons';
import { FloorMenuGlyph, WallsMenuGlyph } from '@/components/palette/context-menu-icons';

// Each kind contributes exactly ONE section to the Tools group: a chair has Chair and nothing else.
// `MenuFlyoutSection` promotes a lone section into the host menu (docs/specs/008-canvas/canvas-and-palette.md),
// where it is an ordinary collapsible row like every other one, so the scaffold's `sectionProps` is passed straight
// through.

// --- Facing (docs/specs/009-elements/furniture-facing.md "Turning a placed piece") ------------------------------

const FACING_ARROW: Record<ChairFacing, string> = { n: '↓', e: '←', s: '↑', w: '→' };

// Every piece that turns has this section, titled for the piece (Sofa, Lockers), its four facings as tiles.
export function ChairMenuSection({
  target,
  sectionProps,
  onSetFacing,
}: {
  target: ShapeElement | undefined;
  sectionProps: (id: string) => { open: boolean; onToggle: () => void };
  onSetFacing: (facing: ChairFacing) => void;
}) {
  const facing = target ? pieceFacing(target) : 'n';
  const noun = target ? elementKindLabel(target) : 'Chair';
  // A Podium is stood at, and its speaker faces its front, so it keeps the front's line (venue-pieces.md "Speaking from
  // the Podium").
  const seats = !!target && seatsACharacter(target.shape) && target.shape !== 'podium';
  return (
    <MenuAccordionSection title={noun} icon={<ToolsMenuGlyph />} {...sectionProps('chair')}>
      {/* Tiles rather than a list: the arrow IS the answer here, which is the
          same test the palette applies to its own categories (docs/specs/010-palette/palette-top-level-categories.md). */}
      <MenuTileGrid cols={4}>
        {CHAIR_FACINGS.map((f) => (
          <MenuTile
            key={f}
            icon={
              <span aria-hidden className="text-[15px] leading-none">
                {FACING_ARROW[f]}
              </span>
            }
            label={facingWord(CHAIR_FACING_LABELS[f])}
            active={facing === f}
            onClick={() => onSetFacing(f)}
          />
        ))}
      </MenuTileGrid>
      <p className="px-2 pb-1.5 pt-1 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
        {seats ? (
          <>
            Which way somebody sitting here faces. In Walk, walk into the {noun.toLowerCase()} to
            sit down. R turns it a quarter.
          </>
        ) : (
          'Which way its front faces. Rotate Left and Rotate Right on the toolbar, or R, turn it a quarter.'
        )}
      </p>
    </MenuAccordionSection>
  );
}

// "Facing down" -> "Down": a tile's label in Title Case, as every menu label is.
function facingWord(label: string): string {
  const word = label.replace('Facing ', '');
  return word.charAt(0).toUpperCase() + word.slice(1);
}

// --- Room (docs/specs/009-elements/office.md "Room") -------------------------------------------------

const DOOR_GLYPH: Record<RoomDoor, string> = { n: '↑', e: '→', s: '↓', w: '←', none: '✕' };

export function RoomMenuSection({
  target,
  sectionProps,
  onSetDoor,
}: {
  target: ShapeElement | undefined;
  sectionProps: (id: string) => { open: boolean; onToggle: () => void };
  onSetDoor: (door: RoomDoor) => void;
}) {
  const door = target?.roomDoor ?? DEFAULT_ROOM_DOOR;
  return (
    <MenuAccordionSection title="Room" icon={<ToolsMenuGlyph />} {...sectionProps('room')}>
      <MenuTileGrid cols={3}>
        {ROOM_DOORS.map((d) => (
          <MenuTile
            key={d}
            icon={
              <span aria-hidden className="text-[13px] leading-none">
                {DOOR_GLYPH[d]}
              </span>
            }
            label={ROOM_DOOR_LABELS[d]}
            active={door === d}
            onClick={() => onSetDoor(d)}
          />
        ))}
      </MenuTileGrid>
      <p className="px-2 pb-1.5 pt-1 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
        Which wall the doorway is in. Avatar-mode characters walk through the doorway and nowhere
        else; with None, only a portal gets you in.
      </p>
    </MenuAccordionSection>
  );
}

// --- A room's walls (docs/specs/009-elements/office.md "Glass walls") ---------------------------------

export function RoomWallsMenuSection({
  target,
  sectionProps,
  onSetWalls,
}: {
  target: ShapeElement | undefined;
  sectionProps: (id: string) => { open: boolean; onToggle: () => void };
  onSetWalls: (walls: RoomWalls) => void;
}) {
  const walls = target ? roomWallsOf(target) : 'solid';
  return (
    <MenuAccordionSection title="Walls" icon={<WallsMenuGlyph />} {...sectionProps('room-walls')}>
      <div className="px-2">
        <RoomWallsTiles walls={walls} fill={target?.fillColor} onSetWalls={onSetWalls} />
      </div>
      <p className="px-2 pb-1.5 pt-1 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
        Glass walls let everyone see who is inside. They still block walking, and nobody outside
        hears the room.
      </p>
    </MenuAccordionSection>
  );
}

// --- Floor (docs/specs/009-elements/office.md "Floors") -------------------------------------------------------------

// A heading inside the Floor section, over its types and over its colours.
function SubHeading({ children }: { children: React.ReactNode }) {
  return (
    <span className="select-none text-[10px] font-medium text-slate-500 dark:text-slate-400">
      {children}
    </span>
  );
}

// A floor colour's swatch on its tile.
export function FloorColourSwatch({ hex }: { hex: string }) {
  return (
    <span
      aria-hidden
      className="block size-3.5 rounded-[4px] ring-1 ring-black/15 dark:ring-white/20"
      style={{ background: hex }}
    />
  );
}

export function RoomFloorMenuSection({
  target,
  sectionProps,
  onSetFloor,
  onSetFloorColour,
}: {
  target: ShapeElement | undefined;
  sectionProps: (id: string) => { open: boolean; onToggle: () => void };
  onSetFloor: (floor: RoomFloor) => void;
  onSetFloorColour: (hex: string) => void;
}) {
  const floor = target ? roomFloorOf(target) : 'boards';
  const fill = target?.fillColor?.toLowerCase();
  return (
    <MenuAccordionSection title="Floor" icon={<FloorMenuGlyph />} {...sectionProps('room-floor')}>
      <div className="px-2">
        <RoomFloorTiles
          floor={floor}
          fill={target?.fillColor}
          heading={<SubHeading>Type</SubHeading>}
          onSetFloor={onSetFloor}
        />
      </div>
      {/* Lined up with the Type heading, which sits inside the carousel's own inset. */}
      <div className="px-3 pt-1">
        <SubHeading>Colour</SubHeading>
      </div>
      <MenuTileGrid cols={3}>
        {ROOM_FLOOR_COLOURS.map((c) => (
          <MenuTile
            key={c.hex}
            icon={<FloorColourSwatch hex={c.hex} />}
            label={c.name}
            active={fill === c.hex}
            onClick={() => onSetFloorColour(c.hex)}
          />
        ))}
      </MenuTileGrid>
    </MenuAccordionSection>
  );
}
