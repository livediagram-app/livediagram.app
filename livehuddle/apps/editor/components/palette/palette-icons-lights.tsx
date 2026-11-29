import { Glyph } from '@livehuddle/ui';

// The outdoor lights (docs/specs/009-elements/outdoor-lights.md): line glyphs in the palette's 24-unit style, beside
// the Street Lamp's (palette-icons-garden.tsx).

type IconSizeProps = { size?: number };

/** A heritage lamppost: a crossbar with a round globe hanging at each end over a post on a stepped base. */
export function LamppostIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M4 5h16M12 2.5V21M9 21.5h6M10 18.5h4" />
      <circle cx="5.5" cy="8.5" r="2.5" />
      <circle cx="18.5" cy="8.5" r="2.5" />
    </Glyph>
  );
}

/** A string of bulbs sagging between two poles. */
export function FestoonLightsIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M2.5 4v17M21.5 4v17" />
      <path d="M2.5 5.5Q12 14 21.5 5.5" />
      <circle cx="7" cy="11" r="1.5" />
      <circle cx="12" cy="13" r="1.5" />
      <circle cx="17" cy="11" r="1.5" />
    </Glyph>
  );
}

/** A low bollard with a lit band under its domed cap. */
export function BollardLightIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M7.5 8.5C7.5 5.5 9.5 4 12 4s4.5 1.5 4.5 4.5z" />
      <rect x="8" y="8.5" width="8" height="3.5" />
      <path d="M8 12v9h8v-9M6 21h12" />
    </Glyph>
  );
}

/** A lantern: a peaked roof and a ring handle over four glass sides round a candle. */
export function LanternIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M10 4.5a2 2 0 0 1 4 0M6.5 9L12 5l5.5 4z" />
      <rect x="7.5" y="9" width="9" height="10" />
      <path d="M6 21.5h12M12 12.5c-1 1.2-1 2.3 0 3c1-.7 1-1.8 0-3z" />
    </Glyph>
  );
}

/** A garden torch: a flame over a woven cup on a tall pole. */
export function GardenTorchIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M12 1.5c-2.5 2.8-2.8 4.8-1.5 6.5h3c1.3-1.7 1-3.7-1.5-6.5z" />
      <path d="M8.5 8h7l-1.5 4h-4z" />
      <path d="M12 12v10M10.5 16h3" />
    </Glyph>
  );
}
