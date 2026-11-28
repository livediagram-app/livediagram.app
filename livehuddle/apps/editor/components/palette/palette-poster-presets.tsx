import { Glyph } from '@livehuddle/ui';
import { PIECE_VARIANT_SIZES } from '@livehuddle/document';
import { TILE_GLYPH_PX, type PaletteTileDef } from './tile-defs/types';

// The Poster tile's sizes (docs/specs/009-elements/poster.md "Sizes"), as the Screen tile opens its sizes
// (palette-screen-presets.tsx): each an ordinary tile carrying its size as its variant, which places, drags and
// previews as its tile does. Not in PALETTE_TILES: they live under the Poster tile, so Meet's tile count and Search
// keep the one Poster. A row per orientation, smallest first; the Medium Portrait is the Poster's own default.

// The Medium Portrait's box: the Poster's own default (shape-factory.ts), so its tile places a plain Poster.
const DEFAULT_BOX = { width: 56, height: 76 };

// Each size's frame in the glyph's 24 units: its longest side 10, 14 or 19 (small to large), its shape the box's.
const LONGEST: Record<string, number> = { small: 10, medium: 14, large: 19 };

// A frame of `w` by `h` centred in the glyph, with a sun and a hill inside once it is big enough to read them.
const frame = (w: number, h: number) => {
  const x = 12 - w / 2;
  const y = 12 - h / 2;
  const r = Math.min(w, h) > 9 ? 1.4 : 0;
  return (
    <Glyph size={TILE_GLYPH_PX} units={24}>
      <rect x={x} y={y} width={w} height={h} rx={1.2} />
      {r > 0 ? (
        <>
          <circle cx={x + w * 0.68} cy={y + h * 0.32} r={r} />
          <path
            d={`M${x + w * 0.18} ${y + h * 0.82}L${x + w * 0.42} ${y + h * 0.52}l${w * 0.16} ${h * 0.16}l${w * 0.08} -${h * 0.06}L${x + w * 0.82} ${y + h * 0.82}`}
          />
        </>
      ) : null}
    </Glyph>
  );
};

const ORIENTATIONS = [
  { key: 'portrait', name: 'Portrait', blurb: 'Taller than wide' },
  { key: 'landscape', name: 'Landscape', blurb: 'Wider than tall' },
  { key: 'square', name: 'Square', blurb: 'As wide as tall' },
] as const;

const SIZES = [
  { key: 'small', name: 'Small' },
  { key: 'medium', name: 'Medium' },
  { key: 'large', name: 'Large' },
] as const;

// The stored variant of a size and orientation: the Medium Portrait none (the plain Poster), another Medium its
// orientation alone, the rest `<size>-<orientation>` (POSTER_VARIANTS).
const variantOf = (size: string, orientation: string): string | undefined =>
  size === 'medium'
    ? orientation === 'portrait'
      ? undefined
      : orientation
    : `${size}-${orientation}`;

const poster = (
  size: (typeof SIZES)[number],
  orientation: (typeof ORIENTATIONS)[number],
): PaletteTileDef => {
  const variant = variantOf(size.key, orientation.key);
  const box = variant ? PIECE_VARIANT_SIZES.poster![variant]! : DEFAULT_BOX;
  const caption = `${size.name} ${orientation.name}`;
  const long = LONGEST[size.key]!;
  const scale = long / Math.max(box.width, box.height);
  return {
    id: `tools:poster${variant ? `-${variant}` : ''}`,
    section: 'tools',
    toolGroup: 'behaviour',
    tileGroup: 'meeting',
    caption,
    label: `Add ${caption} Poster`,
    blurb: `${orientation.blurb}, ${box.width} by ${box.height}`,
    description: `A ${size.name.toLowerCase()} ${orientation.name.toLowerCase()} picture frame, ${box.width} by ${box.height}, that hangs on a wall. Double-click it to choose its picture.`,
    filled: true,
    action: { type: 'shape', kind: 'poster', ...(variant ? { variant } : {}) },
    icon: frame(box.width * scale, box.height * scale),
  };
};

export const POSTER_PRESET_TILES: readonly PaletteTileDef[] = ORIENTATIONS.flatMap((o) =>
  SIZES.map((s) => poster(s, o)),
);
