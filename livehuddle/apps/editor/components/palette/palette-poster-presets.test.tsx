import { describe, expect, it } from 'vitest';
import { applyShapeVariant, createShape, POSTER_VARIANTS } from '@livehuddle/document';
import { PALETTE_TILES } from './palette-tile-defs';
import { POSTER_PRESET_TILES } from './palette-poster-presets';
import { pieceTypeChoices } from './piece-type-tiles';

// docs/specs/009-elements/poster.md "Sizes": Meet's Poster tile opens nine sizes, a row per orientation, smallest
// first, and a placed Poster's Type section offers the same nine.

const tile = (id: string) => PALETTE_TILES.find((t) => t.id === id)!;
const variantOf = (t: (typeof POSTER_PRESET_TILES)[number]) =>
  (t.action as { variant?: string }).variant;

describe('the poster size tiles', () => {
  it('hang under the Poster tile, a row per orientation, the Medium Portrait placing a plain Poster', () => {
    expect(tile('tools:poster').variants).toBe(POSTER_PRESET_TILES);
    expect(tile('tools:poster').variantsHint).toBeTruthy();
    expect(POSTER_PRESET_TILES.map(variantOf)).toEqual([
      'small-portrait',
      undefined,
      'large-portrait',
      'small-landscape',
      'landscape',
      'large-landscape',
      'small-square',
      'square',
      'large-square',
    ]);
    expect(POSTER_PRESET_TILES.map((t) => t.caption)).toEqual([
      'Small Portrait',
      'Medium Portrait',
      'Large Portrait',
      'Small Landscape',
      'Medium Landscape',
      'Large Landscape',
      'Small Square',
      'Medium Square',
      'Large Square',
    ]);
    for (const t of POSTER_PRESET_TILES) {
      expect(t.action).toMatchObject({ type: 'shape', kind: 'poster' });
      expect(t.icon).toBeTruthy();
      // Each card's words name the box its variant places.
      const el = applyShapeVariant(createShape('poster', 0, 0), variantOf(t));
      expect(t.description).toContain(`${el.width} by ${el.height}`);
    }
    expect(PALETTE_TILES.some((t) => t.id === 'tools:poster-large-square')).toBe(false);
  });

  it("offers every size in a Poster's Type section, named as its tile", () => {
    const types = pieceTypeChoices('poster').map((c) => c.type);
    expect([...types].sort()).toEqual([...POSTER_VARIANTS].sort());
    expect(pieceTypeChoices('poster').map((c) => c.label)).toEqual(
      POSTER_PRESET_TILES.map((t) => t.caption),
    );
  });
});
