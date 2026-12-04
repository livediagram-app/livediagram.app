import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  FLOOR_MOTION,
  FLOOR_STAGES,
  HERO_CAST_HREF,
  HERO_FURNITURE_HREF,
  pieceKey,
  type Walker,
} from '@/components/hero-space-floor-cast';
import { castKeys, castNames, floorCss } from '@/components/hero-space-floor-motion';
import { SPACE_PERSPECTIVE_PX, SPACE_TILT_DEG } from '@/components/hero-space-tilt';
import atlas from '@/components/hero-3d.generated.json';

// The landing hero's Space (docs/specs/019-marketing/marketing-site.md "Hero"): its furniture and characters are
// drawn by Real 3D itself (scripts/hero-3d.mjs, through the editor's own engine), into two atlases and
// components/hero-3d.generated.json; the moves are keyframes written from the cast. This test guards that the drawn
// pictures still hold everything the cast asks for, and is the keyframes' generator:
// `HERO_SPACE_WRITE=1 vitest run lib/hero-space-floor.test.tsx` writes them afresh.

const appPath = (rel: string) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const editorPath = (rel: string) => fileURLToPath(new URL(`../../editor/${rel}`, import.meta.url));

describe('the hero Space, drawn by Real 3D', () => {
  it('has a picture of every piece on every stage (a model, or a rug laid flat)', () => {
    for (const stage of FLOOR_MOTION) {
      const placed = (atlas.stages as Record<string, { key: string }[]>)[stage.key] ?? [];
      expect(placed.map((p) => p.key)).toEqual(stage.furniture.map(pieceKey));
      for (const { key } of placed)
        expect(key in atlas.pieces || key in atlas.flat, `${stage.key}: ${key}`).toBe(true);
    }
  });

  it('has a row of stills for every character, in the order the strips read it', () => {
    expect(atlas.rows).toEqual(castNames());
    const widest = Math.max(...castNames().map((name) => castKeys(name).length));
    expect(atlas.sizes.cast[0]).toBeCloseTo(widest * atlas.frame.width, 0);
    expect(atlas.sizes.cast[1]).toBeCloseTo(castNames().length * atlas.frame.height, 0);
  });

  it('ships both atlases', () => {
    for (const href of [HERO_FURNITURE_HREF, HERO_CAST_HREF])
      expect(
        readFileSync(appPath(`public${href}`))
          .subarray(8, 12)
          .toString(),
      ).toBe('WEBP');
  });

  it('tilts a rug as the 3D view tilts its floor', () => {
    const tilt = readFileSync(editorPath('lib/space-3d/space-3d-tilt.ts'), 'utf8');
    expect(tilt).toContain(`SPACE_3D_TILT_DEG = ${SPACE_TILT_DEG};`);
    expect(tilt).toContain(`SPACE_3D_PERSPECTIVE_PX = ${SPACE_PERSPECTIVE_PX};`);
  });

  it('dresses a character the same on every stage, so they share their stills', () => {
    const byName = new Map<string, Walker>();
    for (const walker of FLOOR_MOTION.flatMap((s) => s.cast)) {
      const seen = byName.get(walker.name);
      if (seen) {
        expect(walker.config).toEqual(seen.config);
        expect(walker.colour).toBe(seen.colour);
        expect(walker.holding).toBe(seen.holding);
      }
      byName.set(walker.name, walker);
    }
  });

  it('draws only the stages it moves', () => {
    expect(FLOOR_STAGES.every((s) => FLOOR_MOTION.includes(s))).toBe(true);
  });

  it('moves as the committed keyframes say', () => {
    const css = floorCss(FLOOR_MOTION);
    const path = appPath('app/hero-scenes/space-floor.generated.css');
    if (process.env.HERO_SPACE_WRITE === '1') writeFileSync(path, css);
    expect(readFileSync(path, 'utf8')).toBe(css);
  });
});
