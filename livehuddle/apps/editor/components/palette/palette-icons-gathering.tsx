import { Glyph } from '@livehuddle/ui';

// The gathering pieces (docs/specs/009-elements/gathering-pieces.md): line glyphs in the palette's 24-unit style.

type IconSizeProps = { size?: number };

export function ChessTableIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <rect x="5" y="4" width="14" height="10" rx="1" />
      <path d="M12 4v10M5 9h14M8 14v6M16 14v6M2.5 12v6M21.5 12v6" />
    </Glyph>
  );
}

export function BalloonsIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <ellipse cx="8" cy="7" rx="4" ry="5" />
      <ellipse cx="16" cy="6" rx="4" ry="5" />
      <path d="M8 12l4 7M16 11l-4 8M9.5 19h5v3h-5z" />
    </Glyph>
  );
}

export function KaraokeMicIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <rect x="9" y="2" width="6" height="9" rx="3" />
      <path d="M12 11v9M8 21h8M6 7.5c0 4 2.5 6 6 6s6-2 6-6" />
    </Glyph>
  );
}

export function GardenBedIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M2 14h20v6H2zM6 14v-3M12 14V8M18 14v-3" />
      <path d="M12 8c-2-1-3-3-2-5 2 0 3 2 2 5zM12 9c2-1 4-1 5 1-2 1-4 1-5-1z" />
    </Glyph>
  );
}
