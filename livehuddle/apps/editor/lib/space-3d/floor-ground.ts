// The tab's floor drawn on the GPU (docs/specs/008-canvas/3d-view.md "The tab's floor is drawn, not painted";
// blueprint: 3d-view.md): the quad it covers and the tile its texture repeats. Pure: no DOM, no WebGL.

/** How far under the board the ground lies, in canvas px: the page floor's own `translate: 0 0 -2px`. */
export const FLOOR_GROUND_Z = -2;
/** Texels per canvas px of the tile, so the near floor is as sharp as the page drew it at any zoom the view allows. */
export const GROUND_TEXELS_PER_PX = 8;
/** The longest side a tile's texture may have. */
export const GROUND_TEXTURE_MAX = 2048;

type Rect = { left: number; top: number; right: number; bottom: number };

/** The drawn area as a triangle strip of four corners, x y z each, in canvas px. */
export function groundQuad(area: Rect, z = FLOOR_GROUND_Z): Float32Array {
  const { left, top, right, bottom } = area;
  return new Float32Array([left, top, z, right, top, z, left, bottom, z, right, bottom, z]);
}

/** The texture's size for a tile of `w` by `h` canvas px: GROUND_TEXELS_PER_PX each, the longest side capped. */
export function groundTexturePx(w: number, h: number): { width: number; height: number } {
  const longest = Math.max(1, w, h);
  const per = Math.min(GROUND_TEXELS_PER_PX, GROUND_TEXTURE_MAX / longest);
  return {
    width: Math.max(1, Math.round(Math.max(1, w) * per)),
    height: Math.max(1, Math.round(Math.max(1, h) * per)),
  };
}

/** One tile of the tab's pattern (`backgroundPatternTile`), raw SVG content in a box of `width` by `height`. */
export type GroundTile = { width: number; height: number; content: string };

/** What the ground draws: the tab's colour, and the pattern tile over it (none for a plain floor). */
export type GroundLook = { colour: string; tile: GroundTile | null };

/** The side of the plain colour's one-colour tile, in canvas px. */
const PLAIN_TILE = 16;

/**
 * The texture's tile as one SVG document: the tab's colour filling it, the pattern drawn over it, as the page laid
 * `background-color` under `background-image`. A plain floor is a small tile of its colour.
 */
export function groundTileSvg(look: GroundLook): { svg: string; width: number; height: number } {
  const width = look.tile?.width ?? PLAIN_TILE;
  const height = look.tile?.height ?? PLAIN_TILE;
  const colour = look.colour.replace(/"/g, '');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
    `viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">` +
    `<rect x="0" y="0" width="${width}" height="${height}" fill="${colour}"/>` +
    (look.tile?.content ?? '') +
    '</svg>';
  return { svg, width, height };
}

/** Whether two looks draw the same texture. */
export function sameGroundLook(a: GroundLook | null, b: GroundLook | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.colour === b.colour &&
    a.tile?.width === b.tile?.width &&
    a.tile?.height === b.tile?.height &&
    a.tile?.content === b.tile?.content
  );
}
