// @vitest-environment jsdom
// The GPU ground (docs/specs/008-canvas/3d-view.md "The tab's floor is drawn, not painted"): once it draws, <main>
// carries `data-floor-ground`, which takes the page's tilted floor out (space-3d.css), so the browser no longer
// rasterises a plane of up to 21,000 px square (about 860 MB of GPU tiles at 56%, the cause of the palette and the top
// corners dropping out for a frame). Without WebGL 2 the attribute never comes, so the page floor stays.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SCENE_DRAW_KEY } from '@/lib/workbench-keys';

const gl = vi.hoisted(() => ({
  ground: null as null | {
    setTile: ReturnType<typeof vi.fn>;
    draw: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
  },
}));
vi.mock('./floor-ground-gl', () => ({ createFloorGround: () => gl.ground }));
const frames = vi.hoisted(() => ({ run: null as null | (() => boolean | void), wakes: 0 }));
vi.mock('../real-3d/frame-end', () => ({
  eachFrameEnd: (run: () => boolean | void) => {
    frames.run = run;
    return {
      stop: () => {
        frames.run = null;
      },
      wake: () => {
        frames.wakes++;
      },
    };
  },
}));
vi.mock('@/lib/real-3d/projection', () => ({
  clipMatrix: () => new Float64Array(16).fill(1),
  scaleZ: () => 1,
}));
vi.mock('./useSpaceArea', () => ({
  useSpaceArea: () => ({ left: -100, top: -200, right: 100, bottom: 50 }),
}));

import SpaceFloorGround, { FLOOR_GROUND_ATTR } from './SpaceFloorGround';

const look = { colour: '#0d121a', tile: { width: 96, height: 96, content: '' } };

function mount() {
  const main = document.createElement('main');
  Object.defineProperty(main, 'clientWidth', { value: 800 });
  Object.defineProperty(main, 'clientHeight', { value: 600 });
  main.innerHTML = '<div data-space-stage><div data-canvas-content></div></div>';
  document.body.append(main);
  const view = render(<SpaceFloorGround size={{ width: 800, height: 600 }} look={look} />, {
    container: main,
  });
  // render() replaced the stage; put it back beside the ground's canvas.
  main.insertAdjacentHTML(
    'beforeend',
    '<div data-space-stage><div data-canvas-content></div></div>',
  );
  return { main, view };
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  URL.createObjectURL = vi.fn(() => 'blob:tile');
  URL.revokeObjectURL = vi.fn();
  HTMLImageElement.prototype.decode = () => Promise.resolve();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => ({ drawImage: vi.fn() }) as unknown as CanvasRenderingContext2D,
  );
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  gl.ground = null;
  frames.run = null;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('SpaceFloorGround', () => {
  it('draws the area through the stage, then takes the page floor out; puts it back on unmount', async () => {
    gl.ground = { setTile: vi.fn(), draw: vi.fn(), dispose: vi.fn() };
    const { main, view } = mount();
    await act(async () => {});
    expect(gl.ground.setTile).toHaveBeenCalledTimes(1);
    expect(main.hasAttribute(FLOOR_GROUND_ATTR)).toBe(false);
    act(() => {
      frames.run?.();
    });
    expect(gl.ground.draw).toHaveBeenCalledTimes(1);
    const [, quad] = gl.ground.draw.mock.calls[0]!;
    expect(Array.from(quad as Float32Array).slice(0, 2)).toEqual([-100, -200]);
    expect(main.hasAttribute(FLOOR_GROUND_ATTR)).toBe(true);
    // A frame with nothing moved draws nothing.
    act(() => {
      frames.run?.();
    });
    expect(gl.ground.draw).toHaveBeenCalledTimes(1);
    const ground = gl.ground;
    view.unmount();
    expect(main.hasAttribute(FLOOR_GROUND_ATTR)).toBe(false);
    expect(ground.dispose).toHaveBeenCalled();
  });

  it('sleeps once the view has stayed put a while, and a new tile wakes it', async () => {
    gl.ground = { setTile: vi.fn(), draw: vi.fn(), dispose: vi.fn() };
    const { view } = mount();
    await act(async () => {});
    let answers: (boolean | void)[] = [];
    act(() => {
      answers = Array.from({ length: 40 }, () => frames.run?.());
    });
    // The first frame draws; the loop keeps going while the view may still move, then answers false to sleep.
    expect(answers.slice(0, 29).every((a) => a === true)).toBe(true);
    expect(answers.at(-1)).toBe(false);
    const woken = frames.wakes;
    view.rerender(<SpaceFloorGround size={{ width: 800, height: 600 }} look={{ ...look }} />);
    await act(async () => {});
    expect(gl.ground.setTile).toHaveBeenCalledTimes(2);
    expect(frames.wakes).toBeGreaterThan(woken);
    view.unmount();
  });

  it("draws nothing under the test suite's switch, leaving the page floor", async () => {
    localStorage.setItem(SCENE_DRAW_KEY, 'off');
    try {
      gl.ground = { setTile: vi.fn(), draw: vi.fn(), dispose: vi.fn() };
      const { main, view } = mount();
      await act(async () => {});
      expect(frames.run).toBeNull();
      expect(main.hasAttribute(FLOOR_GROUND_ATTR)).toBe(false);
      view.unmount();
    } finally {
      localStorage.removeItem(SCENE_DRAW_KEY);
    }
  });

  it('leaves the page floor where WebGL 2 is missing', async () => {
    const { main } = mount();
    await act(async () => {});
    expect(frames.run).toBeNull();
    expect(main.hasAttribute(FLOOR_GROUND_ATTR)).toBe(false);
  });

  it('the stylesheet takes the page floor out only while the ground draws', () => {
    const css = readFileSync(join(__dirname, '../../../app/space-3d.css'), 'utf8');
    expect(css).toMatch(/\[data-floor-ground\] \[data-space-floor\] \{\s*display: none;\s*\}/);
  });
});
