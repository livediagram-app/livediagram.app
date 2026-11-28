import { describe, expect, it } from 'vitest';
import { SCENE_DRAW_KEY } from '@/lib/workbench-keys';
import { sceneDrawOff } from './scene-draw-switch';

const store = (v: string | null) => ({ getItem: (k: string) => (k === SCENE_DRAW_KEY ? v : null) });

describe('sceneDrawOff', () => {
  it('is off only when the suite set the switch to off', () => {
    expect(sceneDrawOff(store('off'))).toBe(true);
    expect(sceneDrawOff(store(null))).toBe(false);
    expect(sceneDrawOff(store('on'))).toBe(false);
  });
  it('draws when storage is missing or throws', () => {
    expect(sceneDrawOff(null)).toBe(false);
    expect(
      sceneDrawOff({
        getItem: () => {
          throw new Error('blocked');
        },
      }),
    ).toBe(false);
  });
});
