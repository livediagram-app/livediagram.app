'use client';

// The sky over a Space (docs/specs/008-canvas/sky-and-weather.md): the time of day's light (sky-light.ts), the shared
// weather (weather-mesh.ts) and the view out of every window (window-view-mesh.ts), built from the board and kept up
// to date by `update`, which the frame loop calls once a frame. The light and the weather are worked out again at most
// every SKY_REFRESH_MS; a frame otherwise sets a time uniform or two. Nothing here wakes the frame loop.

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import type { Element, TabWeather } from '@livehuddle/document';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import type { SpaceWall } from '@/lib/space-3d/space-3d-walls';
import { PREFERENCES_CHANGED_EVENT, readUserPreferences } from '@/lib/user-preferences';
import { SKY_REFRESH_MS, skyLookAt } from '@/lib/real-3d/time-of-day';
import type { WeatherKind } from '@/lib/real-3d/weather';
import { skyHour, tabWeatherAt } from '@/lib/real-3d/sky-settings';
import { indoorBoxes, type Box } from '@/lib/real-3d/indoor-boxes';
import { lampLights, type LampLight } from '@/lib/real-3d/lamp-lights';
import { windowPanes } from '@/lib/real-3d/window-views';
import { SkyLight, weathered } from './sky-light';
import { cloudNoise, WeatherLayers } from './weather-mesh';
import { WindowViews } from './window-view-mesh';
import { FLICKER_TIME } from './glow-spots';
import type { Real3DEngine } from './useReal3DEngine';

/**
 * The shaders' clock wraps every hour: a float keeps it precise, and every drift (the clouds, the window clouds) moves a
 * whole number of its pattern's tiles in an hour, so the wrap never shows.
 */
export const TIME_WRAP_MS = 3_600_000;

/** `update` answers whether weather is falling or drifting or a flame flickers, so a sleeping scene keeps drawing it. */
export type SceneSky = {
  update: (now: number, focus: { x: number; y: number }) => boolean;
  /** Each window's view and glow faded as its wall is (1 standing, 0 cut away); writes only what changed. */
  fadeWindows: (fadeOf: (wallId: string) => number) => void;
};

type Opts = {
  /** The tab's id, which picks its Automatic weather. */
  spaceId: string;
  /** The tab's Space Settings (docs/specs/011-theme/space-settings.md): a fixed weather, null or absent for Automatic. */
  weather?: TabWeather | null | undefined;
  /** The tab's fixed hour, null or absent for the day and night cycle. */
  timeOfDay?: number | null | undefined;
  /** A Space on Grass looks out on the countryside. */
  grassFloor: boolean;
  darkPaper: boolean;
};

/** The review pins in a page's query: an hour (0 to 24) and a weather kind, each absent unless given. */
export function skyPins(search: string): { hour?: number; weather?: WeatherKind } {
  const q = new URLSearchParams(search);
  const h = Number(q.get('sky'));
  const w = q.get('weather');
  const kinds: readonly WeatherKind[] = ['clear', 'clouds', 'rain', 'snow'];
  return {
    ...(q.has('sky') && Number.isFinite(h) && h >= 0 && h <= 24 ? { hour: h } : {}),
    ...(w && (kinds as readonly string[]).includes(w) ? { weather: w as WeatherKind } : {}),
  };
}

export function useSceneSky(
  engineRef: RefObject<Real3DEngine | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  elements: readonly Element[],
  walls: readonly SpaceWall[],
  { spaceId, weather: weatherSetting = null, timeOfDay = null, grassFloor, darkPaper }: Opts,
): RefObject<SceneSky | null> {
  const skyRef = useRef<SceneSky | null>(null);
  const parts = useRef<{ light: SkyLight; weather: WeatherLayers; views: WindowViews } | null>(
    null,
  );
  // What the next refresh reads, and a flag that brings it forward.
  const opts = useRef({
    spaceId,
    weather: weatherSetting,
    timeOfDay,
    grassFloor,
    darkPaper,
    stale: true,
  });
  useEffect(() => {
    // A change of setting is worked out on the next frame, not at the next 20 s refresh.
    opts.current = {
      spaceId,
      weather: weatherSetting,
      timeOfDay,
      grassFloor,
      darkPaper,
      stale: true,
    };
  }, [spaceId, weatherSetting, timeOfDay, grassFloor, darkPaper]);

  useEffect(() => {
    const e = engineRef.current;
    const canvasEl = canvasRef.current;
    if (!e) return;
    const noise = cloudNoise();
    const light = new SkyLight(e.scene, e.look);
    const weather = new WeatherLayers(e.scene);
    const views = new WindowViews(e.scene, noise);
    parts.current = { light, weather, views };
    let always = readUserPreferences().alwaysDaylight === true;
    // A review aid (the blueprint's "Testing"): `?sky=<hour>` holds the hour, `?weather=<kind>` the weather.
    const pinned = skyPins(typeof location === 'undefined' ? '' : location.search);
    const onPrefs = () => {
      const next = readUserPreferences().alwaysDaylight === true;
      if (next !== always) {
        always = next;
        opts.current.stale = true;
      }
    };
    window.addEventListener(PREFERENCES_CHANGED_EVENT, onPrefs);
    let lastRefresh = -Infinity;
    let reduced = false;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    skyRef.current = {
      fadeWindows(fadeOf) {
        views.fadeWith(fadeOf);
      },
      update(now, focus) {
        const o = opts.current;
        if (o.stale || now - lastRefresh >= SKY_REFRESH_MS) {
          o.stale = false;
          lastRefresh = now;
          reduced = prefersReducedMotion();
          const look = skyLookAt(
            skyHour({
              pinned: pinned.hour,
              alwaysDaylight: always,
              fixed: o.timeOfDay,
              now: new Date(),
            }),
          );
          const w = tabWeatherAt({
            setting: o.weather,
            pinned: pinned.weather,
            spaceId: o.spaceId,
            utcMs: Date.now(),
            reduced,
          });
          light.apply(weathered(look, w), o.darkPaper);
          weather.set(w);
          views.setLook(look, o.grassFloor);
          const canvas = canvasRef.current;
          if (canvas) {
            canvas.dataset.sky = look.name;
            canvas.dataset.weather = weather.showing;
            const [r, g, bl, al] = look.fog;
            canvas.parentElement?.style.setProperty(
              '--space-sky-tint',
              `rgba(${r}, ${g}, ${bl}, ${al.toFixed(3)})`,
            );
          }
        }
        const t = (Date.now() % TIME_WRAP_MS) / 1000;
        views.tick(reduced ? 0 : t);
        light.follow(focus);
        // A candle's or a torch's flicker after dark (glow-spots.ts): ambient, so it rests in software WebGL.
        const flickering = !reduced && light.flickers && light.glowing;
        if (flickering) FLICKER_TIME.value = t;
        if (weather.showing === 'clear') return flickering;
        // How many screen px a canvas px is near the focus, for the flakes' size.
        let px = 1;
        if (weather.showing === 'snow') {
          a.set(focus.x, focus.y, 0).applyMatrix4(e.camera.projectionMatrix);
          b.set(focus.x + 10, focus.y, 0).applyMatrix4(e.camera.projectionMatrix);
          px = (Math.hypot(b.x - a.x, b.y - a.y) * e.renderer.domElement.width) / 20;
        }
        weather.update(t, focus, px);
        return !reduced || flickering;
      },
    };
    return () => {
      window.removeEventListener(PREFERENCES_CHANGED_EVENT, onPrefs);
      skyRef.current = null;
      parts.current = null;
      light.dispose();
      weather.dispose();
      views.dispose();
      noise.dispose();
      canvasEl?.parentElement?.style.removeProperty('--space-sky-tint');
    };
  }, [engineRef, canvasRef]);

  // The rooms the night wash lights and the rain keeps out of, rebuilt only when they change (kept by content).
  const roomsJson = useMemo(() => JSON.stringify(indoorBoxes(elements)), [elements]);
  useEffect(() => {
    const p = parts.current;
    if (!p) return;
    const boxes = JSON.parse(roomsJson) as Box[];
    p.light.setRooms(boxes);
    p.weather.setRooms(boxes);
  }, [roomsJson]);

  const lampsJson = useMemo(() => JSON.stringify(lampLights(elements)), [elements]);
  useEffect(() => {
    parts.current?.light.setLamps(JSON.parse(lampsJson) as LampLight[]);
  }, [lampsJson]);

  // The windows' quads, with the walls (a window's turn says which side is in) and each window's View.
  const windowsJson = useMemo(
    () =>
      JSON.stringify(
        elements.flatMap((el) =>
          el.type === 'shape' && el.shape === 'window'
            ? [
                {
                  id: el.id,
                  type: el.type,
                  shape: el.shape,
                  rotation: el.rotation ?? 0,
                  windowView: el.windowView,
                },
              ]
            : [],
        ),
      ),
    [elements],
  );
  const panes = useMemo(
    () => windowPanes(walls, JSON.parse(windowsJson) as Parameters<typeof windowPanes>[1]),
    [walls, windowsJson],
  );
  useEffect(() => {
    parts.current?.views.setPanes(panes);
  }, [panes]);

  return skyRef;
}
