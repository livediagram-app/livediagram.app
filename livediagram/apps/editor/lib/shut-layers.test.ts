import { describe, expect, it } from 'vitest';
import { createShape, type Element, type Layer } from '@livediagram/document';
import { offShutLayers } from './shut-layers';

const on = (id: string, layerId?: string): Element => ({
  ...createShape('square', 0, 0),
  id,
  ...(layerId ? { layerId } : {}),
});

const layers: Layer[] = [
  { id: 'open', name: 'Layer 1' },
  { id: 'shut', name: 'Layer 2', locked: true },
];

describe('offShutLayers', () => {
  it('leaves copies alone on a tab with no shut layer', () => {
    const copies = [on('a', 'shut')];
    expect(offShutLayers(copies, [{ id: 'shut', name: 'Layer 1' }], 'with-copies')).toBe(copies);
  });

  it('a paste leaves a copy off a shut layer without one, for the commit to stamp', () => {
    const [a, b] = offShutLayers([on('a', 'shut'), on('b', 'open')], layers);
    expect(a!.layerId).toBeUndefined();
    expect(b!.layerId).toBe('open');
  });

  it("a duplicate moves it onto the rest of the copy's layer", () => {
    const out = offShutLayers([on('a', 'shut'), on('b', 'open')], layers, 'with-copies');
    expect(out.map((el) => el.layerId)).toEqual(['open', 'open']);
  });

  it('a duplicate with no copy on an open layer falls back to the active layer', () => {
    const [a] = offShutLayers([on('a', 'shut')], layers, 'with-copies');
    expect(a!.layerId).toBeUndefined();
  });
});
