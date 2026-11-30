import { describe, expect, it } from 'vitest';
import { createShape } from './shape-factory';
import { isValidElement } from './validate';
import { windowSvg } from './svg-render-doors';
import { WINDOW_SCENE_BANDS, windowArt, windowPaneLook } from './window-art';
import {
  WINDOW_VIEW_CHOICES,
  WINDOW_VIEWS,
  isWindowView,
  windowScene,
  windowViewOf,
  windowViewPatch,
  type StoredWindowView,
} from './window-view';

// docs/specs/009-elements/room-builder.md "Its View": what a Window's glass shows, stored as `windowView`.
const win = (windowView?: unknown) => ({
  ...createShape('window', 0, 0),
  id: 'w',
  ...(windowView === undefined ? {} : { windowView }),
});

describe("a Window's View", () => {
  it('is Auto when nothing (or something unknown) is stored, so a placed window keeps its look', () => {
    expect(createShape('window', 0, 0)).not.toHaveProperty('windowView');
    expect(windowViewOf(win())).toBe('auto');
    expect(windowViewOf(win('volcano'))).toBe('auto');
    for (const v of WINDOW_VIEWS) expect(windowViewOf(win(v))).toBe(v);
  });

  it('writes the view, and Auto clears the field', () => {
    expect(windowViewPatch('sea')).toEqual({ windowView: 'sea' });
    expect(windowViewPatch('see-through')).toEqual({ windowView: 'see-through' });
    expect(windowViewPatch('auto')).toEqual({ windowView: undefined });
  });

  it('offers Auto first, every stored view once', () => {
    expect(WINDOW_VIEW_CHOICES[0]).toBe('auto');
    expect([...WINDOW_VIEW_CHOICES].sort()).toEqual(['auto', ...WINDOW_VIEWS].sort());
  });

  it('validates the stored field', () => {
    for (const v of WINDOW_VIEWS) expect(isValidElement(win(v))).toBe(true);
    expect(isWindowView('auto')).toBe(false);
    expect(isValidElement(win('auto'))).toBe(false);
    expect(isValidElement(win(3))).toBe(false);
  });

  it('settles Auto by the Space floor, and See Through has no scene', () => {
    expect(windowScene('auto', false)).toBe('city');
    expect(windowScene('auto', true)).toBe('country');
    expect(windowScene('mountains', true)).toBe('mountains');
    expect(windowScene('see-through', false)).toBeNull();
  });
});

describe("the 2D pane's look for each View", () => {
  const pane = windowArt(120, 24).pane;

  it('keeps the glass wash on Auto', () => {
    expect(windowPaneLook(pane, undefined)).toEqual({ kind: 'glass' });
    expect(windowPaneLook(pane, 'nope')).toEqual({ kind: 'glass' });
  });

  it("paints each scene's sky over its land, filling the pane", () => {
    for (const v of ['city', 'country', 'sea', 'mountains'] as const) {
      const look = windowPaneLook(pane, v);
      if (look.kind !== 'scene') throw new Error(v);
      expect(look.sky.fill).toBe(WINDOW_SCENE_BANDS[v].sky);
      expect(look.land.fill).toBe(WINDOW_SCENE_BANDS[v].land);
      expect(look.sky.y).toBe(pane.y);
      expect(look.land.y + look.land.h).toBeCloseTo(pane.y + pane.h, 1);
      expect(look.sky.w).toBe(pane.w);
    }
  });

  it('draws See Through clearer, with a glint inside the pane', () => {
    const look = windowPaneLook(pane, 'see-through');
    expect(look.kind).toBe('clear');
    if (look.kind === 'clear') expect(look.glint).toMatch(/^M[\d.]+ [\d.]+L/);
  });

  it('exports what the canvas draws', () => {
    const shape = (v?: StoredWindowView) => ({
      ...createShape('window', 0, 0),
      id: 'w',
      windowView: v,
    });
    const plain = windowSvg(shape(), '#f5f0e6', '#334155');
    expect(plain).not.toContain(WINDOW_SCENE_BANDS.sea.land);
    const sea = windowSvg(shape('sea'), '#f5f0e6', '#334155');
    expect(sea).toContain(`fill="${WINDOW_SCENE_BANDS.sea.sky}"`);
    expect(sea).toContain(`fill="${WINDOW_SCENE_BANDS.sea.land}"`);
    const clear = windowSvg(shape('see-through'), '#f5f0e6', '#334155');
    expect(clear).toContain('fill-opacity="0.05"');
    expect(clear).toContain('stroke="#ffffff"');
  });
});
