// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { setModelFootprints } from '../office-geometry';
import { useModelFootprintsOn } from './useModelFootprintsOn';

// A world built on the footprints is rebuilt the moment the 3D view switches them (3d-engine.md "What blocks you").
afterEach(() => setModelFootprints(null));

const turn = () => new Promise<void>((resolve) => queueMicrotask(resolve));

it('renders again when the 3D view turns the model footprints on and off', async () => {
  const { result } = renderHook(() => useModelFootprintsOn());
  expect(result.current).toBe(false);
  await act(async () => {
    setModelFootprints(() => ({ facing: 'e', x0: 0, y0: 0, x1: 1, y1: 1 }));
    await turn();
  });
  expect(result.current).toBe(true);
  await act(async () => {
    setModelFootprints(null);
    await turn();
  });
  expect(result.current).toBe(false);
});
