import { Glyph } from '@livehuddle/ui';

// Water and transport (docs/specs/009-elements/water-and-transport.md): line glyphs in the palette's 24-unit style.

type IconSizeProps = { size?: number };

// The River: two banks with a wave between them.
export function RiverIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M1.5 6h21M1.5 18h21" />
      <path d="M3 12c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
    </Glyph>
  );
}

// The Bridge: a deck between two rails, planks across.
export function BridgeIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M7 2v20M17 2v20" />
      <path d="M7 7h10M7 12h10M7 17h10" />
    </Glyph>
  );
}

// The Train Line: two rails and sleepers across them.
export function TrainLineIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M1.5 9h21M1.5 15h21" />
      <path d="M4 6.5v11M9 6.5v11M14 6.5v11M19 6.5v11" />
    </Glyph>
  );
}

// The Train Platform: the track below a platform with its edge line.
export function TrainPlatformIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M1.5 4h21v6h-21z" />
      <path d="M1.5 15h21M1.5 20h21" />
      <path d="M5 13v9M11 13v9M17 13v9" />
    </Glyph>
  );
}

// The Bus Stop: a shelter's roof and back, a round sign on its pole.
export function BusStopIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M2 6h13M3.5 6v14M13.5 6v14M3.5 15h10" />
      <path d="M19 9v12" />
      <circle cx="19" cy="6" r="3" />
    </Glyph>
  );
}

// The Food Truck: a van with its serving hatch and two wheels.
export function FoodTruckIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M2 17V7h20v10z" />
      <path d="M9 10h9v4H9zM8 8h11" />
      <circle cx="6" cy="18.5" r="2" />
      <circle cx="18" cy="18.5" r="2" />
    </Glyph>
  );
}
