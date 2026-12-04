'use client';

// The tab's floor drawn on the GPU (docs/specs/008-canvas/3d-view.md "The tab's floor is drawn, not painted";
// blueprint: 3d-view.md): a canvas under the stage drawing the drawn area's quad in the tab's pattern, through the
// stage's own transforms, at each frame's end (as the 3D scene is). Once it has drawn, `<main>` carries
// `data-floor-ground` and the page's tilted floor layer (Space3DWalls) is taken out, so the browser no longer
// rasterises a plane of up to 21,000 px square. Without WebGL 2 nothing is drawn and the page floor stays.

import { useEffect, useRef } from 'react';
import { clipMatrix, scaleZ } from '@/lib/real-3d/projection';
import {
  groundQuad,
  groundTexturePx,
  groundTileSvg,
  type GroundLook,
} from '@/lib/space-3d/floor-ground';
import { eachFrameEnd, type FrameLoop } from '../real-3d/frame-end';
import { sceneDrawOff } from '@/lib/real-3d/scene-draw-switch';
import { createFloorGround, type FloorGround } from './floor-ground-gl';
import { useSpaceArea } from './useSpaceArea';

/** Set on `<main>` while the ground is drawn, which hides the page floor (space-3d.css). */
export const FLOOR_GROUND_ATTR = 'data-floor-ground';
// The sharpest the buffer is drawn: as the 3D scene's (real3d-scene-kit MAX_RATIO).
const MAX_RATIO = 2;
// How many frames in a row the view may stay put before the ground's loop sleeps (canvas-performance.md "A still Space
// does nothing"); the 3D scene's stir, a resize, a new area or tile wakes it.
const IDLE_FRAMES = 30;

/** The tile as an image the texture is made from: the SVG drawn at `groundTexturePx`. */
async function tileImage(look: GroundLook): Promise<{
  image: HTMLCanvasElement;
  tile: { width: number; height: number };
} | null> {
  const { svg, width, height } = groundTileSvg(look);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const px = groundTexturePx(width, height);
    const out = document.createElement('canvas');
    out.width = px.width;
    out.height = px.height;
    const ctx = out.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, px.width, px.height);
    return { image: out, tile: { width, height } };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function SpaceFloorGround({
  size,
  look,
}: {
  size: { width: number; height: number };
  look: GroundLook;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const groundRef = useRef<FloorGround | null>(null);
  // What the next frame draws, and whether it has changed since the last draw.
  const quadRef = useRef<Float32Array | null>(null);
  const tiledRef = useRef(false);
  const dirtyRef = useRef(true);
  const loopRef = useRef<FrameLoop | null>(null);
  // Something to draw again: marked, and a sleeping loop woken to draw it.
  const markDirty = () => {
    dirtyRef.current = true;
    loopRef.current?.wake();
  };
  const madeRef = useRef<{
    image: HTMLCanvasElement;
    tile: { width: number; height: number };
  } | null>(null);
  const area = useSpaceArea(size);

  useEffect(() => {
    quadRef.current = groundQuad(area);
    markDirty();
  }, [area]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const main = canvas?.parentElement;
    // The test suite's switch draws no WebGL (3d-engine.md "The test suite's switch"): the page floor stays.
    if (!canvas || !main || sceneDrawOff()) return;
    const ground = createFloorGround(canvas);
    if (!ground) return;
    groundRef.current = ground;
    // A ground made again (a remount on the same canvas) takes the tile already made.
    const made = madeRef.current;
    if (made) {
      ground.setTile(made.image, made.tile);
      tiledRef.current = true;
    }
    dirtyRef.current = true;
    // The canvas's box, measured when it changes, never each frame (no layout read in the frame).
    let box: { w: number; h: number } | null = null;
    const ro = new ResizeObserver(() => {
      box = null;
      markDirty();
    });
    ro.observe(main);
    let lastKey = '';
    let idle = 0;
    // Answers false once the view has stayed put for IDLE_FRAMES: the loop sleeps until woken.
    const frame = () => (draw() ? (idle = 0) : ++idle) < IDLE_FRAMES;
    // Draws the ground when the view or what it shows changed; answers whether it drew (or is still waiting to).
    const draw = (): boolean => {
      const quad = quadRef.current;
      if (!quad || !tiledRef.current) return false;
      const stage = main.querySelector<HTMLElement>(
        ':scope > [data-space-stage]:not([data-space-overlay])',
      );
      const world = stage?.querySelector<HTMLElement>(':scope > [data-canvas-content]');
      if (!stage || !world) return false;
      box ??= { w: main.clientWidth, h: main.clientHeight };
      const { w, h } = box;
      if (w <= 0 || h <= 0) return false;
      const ws = getComputedStyle(world);
      const clip = clipMatrix(getComputedStyle(stage).transform, ws.transform, scaleZ(ws.scale), {
        width: w,
        height: h,
      });
      const ratio = Math.min(MAX_RATIO, window.devicePixelRatio || 1);
      const key = `${Array.from(clip, (v) => v.toFixed(5)).join(',')}|${w}x${h}x${ratio}`;
      if (key === lastKey && !dirtyRef.current) return false;
      lastKey = key;
      dirtyRef.current = false;
      ground.draw(clip, quad, Math.round(w * ratio), Math.round(h * ratio));
      // Drawn: the page's floor steps out (space-3d.css).
      if (!main.hasAttribute(FLOOR_GROUND_ATTR)) main.setAttribute(FLOOR_GROUND_ATTR, '');
      return true;
    };
    const loop = eachFrameEnd(frame);
    loopRef.current = loop;
    return () => {
      loop.stop();
      loopRef.current = null;
      ro.disconnect();
      main.removeAttribute(FLOOR_GROUND_ATTR);
      groundRef.current = null;
      tiledRef.current = false;
      ground.dispose();
    };
  }, []);

  // The texture, made again only when the tab's colour or pattern changes.
  useEffect(() => {
    let live = true;
    void tileImage(look).then((made) => {
      if (!live || !made) return;
      madeRef.current = made;
      const ground = groundRef.current;
      if (!ground) return;
      ground.setTile(made.image, made.tile);
      tiledRef.current = true;
      markDirty();
    });
    return () => {
      live = false;
    };
  }, [look]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      data-floor-ground-canvas=""
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
