import { describe, expect, it } from 'vitest';
import { GLOW_FLARE, GLOW_MS, GLOW_REST, glowAt } from './scene-glow';

// docs/specs/032-model/model-pages.md "Selecting parts".
describe('glowAt', () => {
  it('flares at selection, settles to the rest tint, and never goes below it', () => {
    expect(glowAt(0)).toBeCloseTo(GLOW_FLARE);
    expect(glowAt(GLOW_MS / 2)).toBeLessThan(GLOW_FLARE);
    expect(glowAt(GLOW_MS / 2)).toBeGreaterThan(GLOW_REST);
    expect(glowAt(GLOW_MS)).toBe(GLOW_REST);
    expect(glowAt(GLOW_MS * 4)).toBe(GLOW_REST);
    expect(glowAt(-10)).toBeCloseTo(GLOW_FLARE);
  });
});
