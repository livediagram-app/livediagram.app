import { describe, expect, it } from 'vitest';
import { COMPARED_TOOLS, comparedTools } from './directory';
import { COMPETITOR_LOOK } from './looks';

describe('COMPARED_TOOLS', () => {
  const tools = Object.values(COMPARED_TOOLS).flat();

  it('names each tool once, across every app, with a look of its own', () => {
    expect(new Set(tools.map((t) => t.slug)).size).toBe(tools.length);
    for (const t of tools) expect(COMPETITOR_LOOK[t.slug], t.slug).toBeDefined();
    expect(tools.length).toBe(Object.keys(COMPETITOR_LOOK).length);
  });

  it('gives every tool a short job for its tile', () => {
    for (const t of tools) expect(t.job.length, t.slug).toBeLessThanOrEqual(24);
  });

  it('finds an app by its name, and none for an app with no comparisons', () => {
    expect(comparedTools('livedesign')?.map((t) => t.slug)).toEqual(['figma']);
    expect(comparedTools('liveworkspace')).toBeNull();
  });
});
