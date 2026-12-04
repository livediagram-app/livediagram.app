import { Glyph } from '@livehuddle/ui';

// The care pieces (docs/specs/009-elements/care-pieces.md): line glyphs in the palette's 24-unit style, beside the
// office amenities' (palette-icons-amenities.tsx).

type IconSizeProps = { size?: number };

/** A hospital bed from the side: the head board, the mattress over its rail, the frame on two castors. */
export function HospitalBedIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M3 6v12M21 10v8" />
      <path d="M3 12h18" />
      <path d="M5 10h4" strokeLinecap="round" />
      <path d="M10 15h9M3 18h18" />
      <circle cx="6" cy="20.5" r="1.5" />
      <circle cx="18" cy="20.5" r="1.5" />
    </Glyph>
  );
}

/** A bedside cabinet: its top, a drawer and a door below, a cup on top. */
export function BedsideCabinetIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <rect x="5" y="8" width="14" height="13" rx="1.5" />
      <path d="M5 12.5h14M10.5 10.2h3M15 15v3" />
      <path d="M14 8V4.5h3V8" />
    </Glyph>
  );
}

/** A privacy curtain: a rail on two posts, the cloth hung in folds, castors at the feet. */
export function PrivacyCurtainIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M3 4h18M4 4v16M20 4v16M2.5 20h3M18.5 20h3" />
      <path d="M6 5v11c1 1 2 1 3 0 1 1 2 1 3 0 1 1 2 1 3 0 1 1 2 1 3 0V5" />
      <path d="M9 6v9M12 6v9M15 6v9" />
    </Glyph>
  );
}

/** A drip stand: the pole on its wheeled base, a bag on the hook, its line down to the pump. */
export function DripStandIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M12 3v17M6 21l6-1 6 1" />
      <path d="M12 4H8" />
      <rect x="6" y="4" width="4" height="7" rx="1.5" />
      <path d="M8 11c0 3 5 2 5 4" />
      <rect x="12" y="12.5" width="4.5" height="4" rx="0.8" />
    </Glyph>
  );
}

/** A wheelchair from the side: the big wheel, the seat and back, the leg rest and the castor in front. */
export function WheelchairIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <circle cx="14" cy="15" r="6" />
      <path d="M17 4v8H7l-2 7" />
      <path d="M17 4h3M7 12l-3 5H2" />
      <circle cx="5" cy="20.5" r="1.2" />
    </Glyph>
  );
}
