'use client';

// The element-menu sections for the office pieces that carry a setting: a piece's facing
// (docs/specs/009-elements/furniture-facing.md) and the room's doorway (docs/specs/009-elements/office.md "Room"). The
// Collaborate elements' sections (the estimate card's scale, the agenda's segments, the decision record) left with
// those elements (docs/specs/002-project-scope/not-in-livehuddle.md "Retired elements").
//
// Their own file for the same reason PortalMenuSection has one: each is a small form, and none of it belongs in
// the data-shape sections beside charts and rails.

import {
  type ChairFacing,
  type ShapeElement,
  elementKindLabel,
  pieceFacing,
  seatsACharacter,
  DEFAULT_ROOM_DOOR,
  ROOM_DOOR_LABELS,
  ROOM_DOORS,
  roomWallsOf,
  roomWallPaintOf,
  roomWallpaperOf,
  type RoomWalls,
  type RoomWallLookPick,
  type RoomDoor,
  ROOM_FLOOR_COLOURS,
  roomFloorOf,
  type RoomFloor,
} from '@livehuddle/document';
import { screenFacings } from '@/lib/screen-facings';
import { useSpace3DQuarter } from '@/components/canvas/space-3d/useSpace3DView';
import { MenuAccordionSection } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { MenuTile, MenuTileGrid } from '@liveworkspace/workbench/components/primitives/MenuTiles';
import { ColourSwatch } from '@liveworkspace/workbench/components/colour/ColourSwatch';
import { RoomFloorTiles, RoomWallsTiles } from '@/components/palette/RoomLookTiles';
import { RoomWallLookRows } from '@/components/palette/RoomWallLookRows';
import { ToolsMenuGlyph } from '@liveworkspace/workbench/components/palette/context-menu-icons';
import { FloorMenuGlyph, WallsMenuGlyph } from '@/components/palette/context-menu-icons';

// Each kind contributes exactly ONE section to the Tools group: a chair has Chair and nothing else.
// `MenuFlyoutSection` promotes a lone section into the host menu (docs/specs/008-canvas/canvas-and-palette.md),
// where it is an ordinary collapsible row like every other one, so the scaffold's `sectionProps` is passed straight
// through.

// --- Facing (docs/specs/009-elements/furniture-facing.md "Turning a placed piece") ------------------------------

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
  const quarter = useSpace3DQuarter();
  const noun = target ? elementKindLabel(target) : 'Chair';
  // A Podium is stood at, and its speaker faces its front, so it keeps the front's line (venue-pieces.md "Speaking from
  // the Podium").
  const seats = !!target && seatsACharacter(target.shape) && target.shape !== 'podium';
  return (
    <MenuAccordionSection title={noun} icon={<ToolsMenuGlyph />} {...sectionProps('chair')}>
      {/* Tiles rather than a list: the arrow IS the answer here, which is the
          same test the palette applies to its own categories (docs/specs/010-palette/palette-top-level-categories.md). */}
      <MenuTileGrid cols={4}>
        {/* Each tile the way the piece will face on the screen, under the camera's turn (lib/screen-facings.ts). */}
        {screenFacings(quarter).map((t) => (
          <MenuTile
            key={t.way}
            icon={
              <span aria-hidden className="text-[15px] leading-none">
                {t.arrow}
              </span>
            }
            label={t.way}
            active={facing === t.facing}
            onClick={() => onSetFacing(t.facing)}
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
  onSetWallLook,
}: {
  target: ShapeElement | undefined;
  sectionProps: (id: string) => { open: boolean; onToggle: () => void };
  onSetWalls: (walls: RoomWalls) => void;
  // A solid room's paint and wallpaper (office.md "Wall paint and wallpaper"); absent, no Paint or Wallpaper rows.
  onSetWallLook?: (pick: RoomWallLookPick) => void;
}) {
  const walls = target ? roomWallsOf(target) : 'solid';
  return (
    <MenuAccordionSection title="Walls" icon={<WallsMenuGlyph />} {...sectionProps('room-walls')}>
      <div className="px-2">
        <RoomWallsTiles walls={walls} fill={target?.fillColor} onSetWalls={onSetWalls} />
      </div>
      {/* Paint and Wallpaper only while Solid is chosen: glass draws neither. */}
      {walls === 'solid' && onSetWallLook ? (
        <RoomWallLookRows
          paint={target ? roomWallPaintOf(target) : 'default'}
          paper={target ? roomWallpaperOf(target) : 'none'}
          fill={target?.fillColor}
          onPick={onSetWallLook}
        />
      ) : null}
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

// A room's floor colours, the swatches every colour picker draws (docs/specs/004-interface-design/colour-picker.md), in
// a row: the element menu's Floor and the Space quick style's Floor Colour (QA 2026-11-29: tiny dots spread over a
// three-column grid of captions).
export function FloorColourSwatches({
  fill,
  onPick,
}: {
  fill: string | undefined;
  onPick: (hex: string) => void;
}) {
  const chosen = fill?.toLowerCase();
  return (
    <div className="flex flex-wrap gap-1.5">
      {ROOM_FLOOR_COLOURS.map((c) => (
        <ColourSwatch
          key={c.hex}
          label={c.name}
          title={c.name}
          colour={c.hex}
          picked={chosen === c.hex}
          onClick={() => onPick(c.hex)}
        />
      ))}
    </div>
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
  const picked = ROOM_FLOOR_COLOURS.find((c) => c.hex === fill);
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
      {/* Lined up with the Type heading, which sits inside the carousel's own inset. The colours are the swatches
          every colour picker draws (docs/specs/004-interface-design/colour-picker.md), in a row under the heading
          that names the one chosen (QA 2026-11-29: tiny dots spread over a three-column grid of captions). */}
      <div className="px-3 pb-2 pt-1" role="group" aria-label="Floor colour">
        <SubHeading>
          Colour
          {picked ? (
            <span className="ml-1.5 font-normal text-slate-500 dark:text-slate-400">
              {picked.name}
            </span>
          ) : null}
        </SubHeading>
        <div className="mt-1.5">
          <FloorColourSwatches fill={fill} onPick={onSetFloorColour} />
        </div>
      </div>
    </MenuAccordionSection>
  );
}
