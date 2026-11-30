// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createShape } from '@livehuddle/document';
import { CanvasSurfaceProvider } from '@/components/canvas/CanvasSurfaceContext';
import { FurnitureView } from './FurnitureView';
import { FIRE_LIGHT } from './FireLight';
import { FIRE_LIGHT_ANIMATED_MAX } from './fire-light-slots';

// docs/specs/009-elements/social-pieces.md "Fireplace, Campfire": a fire lights the dark round it on dark paper.

afterEach(cleanup);

const view = (
  kind: 'campfire' | 'fireplace',
  surface: 'light' | 'dark',
  chairFacing?: 'n' | 's' | 'e' | 'w',
) =>
  render(
    <CanvasSurfaceProvider surface={surface}>
      <FurnitureView
        element={{
          ...createShape(kind, 0, 0),
          id: kind,
          ...(chairFacing ? { chairFacing } : {}),
        }}
        stroke="#94a3b8"
        sitters={[]}
      />
    </CanvasSurfaceProvider>,
  );

describe('a fire’s light', () => {
  it('casts a warm, flickering pool round a Campfire and before a Fireplace on dark paper', () => {
    for (const kind of ['campfire', 'fireplace'] as const) {
      const { container, unmount } = view(kind, 'dark');
      const light = container.querySelector(`[data-fire-light="${kind}"]`);
      expect(light, kind).not.toBeNull();
      expect(light!.querySelector('radialGradient')?.id).toBe(`lh-fire-light-${kind}`);
      const pool = light!.querySelector('ellipse')!;
      // It flickers with the flames, and holds still under reduced motion (lh-social-anim).
      expect(pool.getAttribute('class')).toContain('lh-fire-light');
      expect(pool.getAttribute('class')).toContain('lh-social-anim');
      unmount();
    }
  });

  it('flickers only the first few pools on a board of many fires, the rest steady, and frees a slot on leaving', () => {
    const many = FIRE_LIGHT_ANIMATED_MAX + 14;
    const fires = Array.from({ length: many }, (_, i) => ({
      ...createShape('campfire', i * 100, 0),
      id: `fire-${i}`,
    }));
    const board = (list: typeof fires) => (
      <CanvasSurfaceProvider surface="dark">
        {list.map((el) => (
          <FurnitureView key={el.id} element={el} stroke="#94a3b8" sitters={[]} />
        ))}
      </CanvasSurfaceProvider>
    );
    const { container, rerender } = render(board(fires));
    const pools = () => [...container.querySelectorAll('[data-fire-light] ellipse')];
    expect(pools()).toHaveLength(many);
    const flickering = () => pools().filter((p) => p.classList.contains('lh-fire-light'));
    expect(flickering()).toHaveLength(FIRE_LIGHT_ANIMATED_MAX);
    expect(container.querySelectorAll('[data-fire-steady]')).toHaveLength(
      many - FIRE_LIGHT_ANIMATED_MAX,
    );
    // The first one gone: the next in line takes its slot, still no more than the cap.
    rerender(board(fires.slice(1)));
    expect(flickering()).toHaveLength(FIRE_LIGHT_ANIMATED_MAX);
    expect(container.querySelectorAll('[data-fire-steady]')).toHaveLength(
      many - 1 - FIRE_LIGHT_ANIMATED_MAX,
    );
  });

  it('reaches a few metres past the piece, fading out', () => {
    const { campfire, fireplace } = FIRE_LIGHT;
    // About three metres: well past the Campfire's 80 x 72 box, a character's length and more each way.
    expect(campfire.rx).toBeGreaterThan(80 + 56);
    expect(fireplace.cy).toBeGreaterThan(86);
  });

  it('lights nothing on light paper, and nothing from behind a Fireplace', () => {
    for (const kind of ['campfire', 'fireplace'] as const) {
      const { container, unmount } = view(kind, 'light');
      expect(container.querySelector('[data-fire-light]'), kind).toBeNull();
      unmount();
    }
    const back = view('fireplace', 'dark', 's');
    expect(back.container.querySelector('[data-fire-light]')).toBeNull();
    back.unmount();
    const side = view('fireplace', 'dark', 'w');
    expect(side.container.querySelector('[data-fire-light="fireplace"]')).not.toBeNull();
  });
});
