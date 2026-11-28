import { Glyph } from '@livehuddle/ui';

// The Whiteboards (docs/specs/009-elements/whiteboard.md): line glyphs in the palette's 24-unit style. The wall board
// with a squiggle on it and its tray, and the same board on an easel's legs.

type IconSizeProps = { size?: number };

export function WhiteboardIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <rect x="2" y="4" width="20" height="13" rx="1.5" />
      <path d="M6 13c1.5-3 3-3 4 0s2.5 3 4 0M16 9.5h2.5M5 20h14" />
    </Glyph>
  );
}

export function EaselWhiteboardIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <rect x="3" y="3" width="18" height="11" rx="1.5" />
      <path d="M7 10c1-2 2-2 3 0s2 2 3 0M8 14l-3 8M16 14l3 8M12 14v6" />
    </Glyph>
  );
}
