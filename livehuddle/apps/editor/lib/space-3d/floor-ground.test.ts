import { describe, expect, it } from 'vitest';
import {
  FLOOR_GROUND_Z,
  GROUND_TEXTURE_MAX,
  GROUND_TEXELS_PER_PX,
  groundQuad,
  groundTexturePx,
  groundTileSvg,
  sameGroundLook,
} from './floor-ground';

describe('groundQuad', () => {
  it('is the area as a strip of four corners under the board', () => {
    expect(Array.from(groundQuad({ left: -10, top: -20, right: 30, bottom: 40 }))).toEqual([
      -10,
      -20,
      FLOOR_GROUND_Z,
      30,
      -20,
      FLOOR_GROUND_Z,
      -10,
      40,
      FLOOR_GROUND_Z,
      30,
      40,
      FLOOR_GROUND_Z,
    ]);
  });
});

describe('groundTexturePx', () => {
  it('draws a tile at the texels per px', () => {
    expect(groundTexturePx(96, 48)).toEqual({
      width: 96 * GROUND_TEXELS_PER_PX,
      height: 48 * GROUND_TEXELS_PER_PX,
    });
  });
  it('caps the longest side, keeping the tile square in its texels', () => {
    const px = groundTexturePx(1000, 500);
    expect(px.width).toBe(GROUND_TEXTURE_MAX);
    expect(px.height).toBe(GROUND_TEXTURE_MAX / 2);
  });
  it('never makes an empty texture', () => {
    expect(groundTexturePx(0, 0).width).toBeGreaterThan(0);
  });
});

describe('groundTileSvg', () => {
  it('lays the colour under the pattern, as the page laid background-color under background-image', () => {
    const { svg, width, height } = groundTileSvg({
      colour: '#0d121a',
      tile: { width: 96, height: 96, content: "<rect width='48' height='48' fill='#262a2f'/>" },
    });
    expect([width, height]).toEqual([96, 96]);
    expect(svg.indexOf('fill="#0d121a"')).toBeGreaterThan(-1);
    expect(svg.indexOf('fill="#0d121a"')).toBeLessThan(svg.indexOf("fill='#262a2f'"));
  });
  it('is a small tile of the colour alone with no pattern', () => {
    const { svg, width } = groundTileSvg({ colour: 'rgba(1, 2, 3, 0.5)', tile: null });
    expect(width).toBeGreaterThan(0);
    expect(svg).toContain('fill="rgba(1, 2, 3, 0.5)"');
  });
});

describe('sameGroundLook', () => {
  const look = { colour: '#fff', tile: { width: 8, height: 8, content: 'a' } };
  it('matches equal looks and tells changed ones apart', () => {
    expect(sameGroundLook(look, { ...look, tile: { ...look.tile } })).toBe(true);
    expect(sameGroundLook(look, { ...look, colour: '#000' })).toBe(false);
    expect(sameGroundLook(look, { ...look, tile: null })).toBe(false);
    expect(sameGroundLook(null, look)).toBe(false);
  });
});
