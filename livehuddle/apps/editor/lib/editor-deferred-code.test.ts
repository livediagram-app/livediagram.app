import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// prefetchSpace3D (docs/specs/008-canvas/3d-engine.md "First load"): the 3D code and both character packs as the
// editor mounts, but no packs while the suite's switch has the scene's drawing off ("The test suite's switch").
const { gamePack } = vi.hoisted(() => ({ gamePack: vi.fn<(pack: string) => null>() }));
vi.mock('@/components/canvas/real-3d/game-figure', () => ({ gamePack }));
vi.mock('@/components/canvas/real-3d/Real3DLayer', () => ({}));
vi.mock('@/components/canvas/space-3d/SpaceFloorGround', () => ({}));
vi.mock('@/components/canvas/space-3d/Space3DWalls', () => ({ Space3DWalls: () => null }));

const settle = () => new Promise((r) => setTimeout(r, 0));

describe('prefetchSpace3D', () => {
  beforeEach(() => {
    vi.resetModules();
    gamePack.mockClear();
    // It runs in a page only.
    vi.stubGlobal('window', {});
  });
  afterEach(() => vi.unstubAllGlobals());

  it('fetches both character packs as the editor mounts', async () => {
    const { prefetchSpace3D } = await import('./editor-deferred-code');
    prefetchSpace3D(false);
    await vi.waitFor(() => expect(gamePack.mock.calls.map((c) => c[0])).toEqual(['men', 'women']));
  });

  it('leaves the packs to the first character drawn with the scene drawing off', async () => {
    const { prefetchSpace3D } = await import('./editor-deferred-code');
    prefetchSpace3D(true);
    // The code still comes: wait for a load that does take the packs to finish, then look.
    await import('@/components/canvas/real-3d/Real3DLayer');
    await settle();
    await settle();
    expect(gamePack).not.toHaveBeenCalled();
  });

  it('runs once a page', async () => {
    const { prefetchSpace3D } = await import('./editor-deferred-code');
    prefetchSpace3D(false);
    prefetchSpace3D(false);
    await vi.waitFor(() => expect(gamePack).toHaveBeenCalledTimes(2));
    await settle();
    expect(gamePack).toHaveBeenCalledTimes(2);
  });
});
