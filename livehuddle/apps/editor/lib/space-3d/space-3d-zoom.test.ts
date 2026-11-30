import { describe, expect, it } from 'vitest';
import { SPACE_3D_ZOOM, walkingZoom } from './space-3d-zoom';

describe('walkingZoom', () => {
  it('keeps 180% on a laptop, a desktop and a tablet', () => {
    expect(walkingZoom(1440, 900)).toBe(SPACE_3D_ZOOM);
    expect(walkingZoom(1100, 800)).toBe(SPACE_3D_ZOOM);
    expect(walkingZoom(768, 1024)).toBe(SPACE_3D_ZOOM);
  });
  it('lands at 100% on a phone, either way up', () => {
    expect(walkingZoom(390, 844)).toBe(1);
    expect(walkingZoom(844, 390)).toBe(1);
  });
  it('eases between the two by the short side', () => {
    const z = walkingZoom(560, 900);
    expect(z).toBeGreaterThan(1);
    expect(z).toBeLessThan(SPACE_3D_ZOOM);
  });
  it('falls back to 180% before the view has a size', () => {
    expect(walkingZoom(0, 0)).toBe(SPACE_3D_ZOOM);
  });
});
