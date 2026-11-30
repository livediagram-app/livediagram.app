'use client';

// The one panorama every Window looks out on (docs/specs/008-canvas/sky-and-weather.md "Window views"), painted from
// code once a page on a 1024 x 2048 canvas in eight rows of 256, two a view: the city's towers (alpha where they
// stand) and their windows lit after dark (red), the countryside's hills, trees and farmhouse and its lights, the sea
// and its boats' lights, the mountains and a cabin's lights (room-builder.md "Its View" picks one a window). Each row
// tiles across, so a wall of windows reads one view. The sky and its clouds are the shader's (window-view-mesh.ts).

import * as THREE from 'three';

export const PANO_SIZE = 1024;
export const PANO_ROW = 256;
/** The rows, top down: each view's land row, then its lights row (window-views.ts WINDOW_VIEW_INDEX k: rows 2k, 2k+1). */
export const PANO_ROWS = {
  city: 0,
  cityLights: 1,
  country: 2,
  countryLights: 3,
  sea: 4,
  seaLights: 5,
  mountains: 6,
  mountainsLights: 7,
} as const;
export const PANO_ROW_COUNT = 8;
export const PANO_HEIGHT = PANO_ROW * PANO_ROW_COUNT;

type Ctx = Pick<
  CanvasRenderingContext2D,
  | 'fillStyle'
  | 'fillRect'
  | 'beginPath'
  | 'moveTo'
  | 'lineTo'
  | 'closePath'
  | 'fill'
  | 'arc'
  | 'ellipse'
>;

/** A seeded number source, the same panorama on every device. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Draws `draw(x)` at x and once more a whole width round, so what crosses the edge tiles. */
function wrapped(x: number, w: number, draw: (x: number) => void): void {
  draw(x);
  if (x + w > PANO_SIZE) draw(x - PANO_SIZE);
  if (x < 0) draw(x + PANO_SIZE);
}

/** The city: a far row of pale towers and a near row of deeper ones, with a grid of windows each. */
export function paintCity(ctx: Ctx, lights: Ctx): void {
  const rnd = seeded(41);
  const y0 = PANO_ROWS.city * PANO_ROW;
  const ly0 = PANO_ROWS.cityLights * PANO_ROW;
  const ground = PANO_ROW - 18;
  const rows = [
    { tones: ['#b9c8d8', '#c7d3df', '#aebfd1'], min: 70, max: 190, wMin: 40, wMax: 90 },
    { tones: ['#8193a8', '#6f8299', '#94a3b5', '#7a8a9e'], min: 50, max: 150, wMin: 50, wMax: 110 },
  ];
  for (const r of rows) {
    let x = rnd() * 30;
    while (x < PANO_SIZE) {
      const w = r.wMin + rnd() * (r.wMax - r.wMin);
      const h = r.min + rnd() * (r.max - r.min);
      const tone = r.tones[Math.floor(rnd() * r.tones.length)]!;
      const top = ground - h;
      const lit: [number, number][] = [];
      for (let wy = top + 10; wy < ground - 10; wy += 14)
        for (let wx = 7; wx < w - 9; wx += 12) if (rnd() < 0.35) lit.push([wx, wy]);
      wrapped(x, w, (bx) => {
        ctx.fillStyle = tone;
        ctx.fillRect(bx, y0 + top, w, h + 18);
        // A roof line and the windows' faint grid by day.
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(bx, y0 + top, w, 3);
        ctx.fillStyle = 'rgba(40,55,75,0.18)';
        for (let wy = top + 10; wy < ground - 10; wy += 14)
          for (let wx = 7; wx < w - 9; wx += 12) ctx.fillRect(bx + wx, y0 + wy, 5, 7);
        lights.fillStyle = '#ffffff';
        for (const [wx, wy] of lit) lights.fillRect(bx + wx, ly0 + wy, 5, 7);
      });
      x += w + 2 + rnd() * 14;
    }
  }
  // The street at their feet.
  ctx.fillStyle = '#5b6878';
  ctx.fillRect(0, y0 + ground, PANO_SIZE, 18);
}

/** The countryside: two rows of rolling hills, round trees on them and a red farmhouse with lit windows. */
export function paintCountry(ctx: Ctx, lights: Ctx): void {
  const rnd = seeded(73);
  const y0 = PANO_ROWS.country * PANO_ROW;
  const ly0 = PANO_ROWS.countryLights * PANO_ROW;
  const hill = (
    base: number,
    amp: number,
    periods: readonly number[],
    phase: number,
    tone: string,
  ) => {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(0, y0 + PANO_ROW);
    for (let x = 0; x <= PANO_SIZE; x += 8) {
      const t = (x / PANO_SIZE) * Math.PI * 2;
      const y =
        base -
        (amp * periods.reduce((s, p, i) => s + Math.sin(t * p + phase * (i + 1)), 0)) /
          periods.length;
      ctx.lineTo(x, y0 + y);
    }
    ctx.lineTo(PANO_SIZE, y0 + PANO_ROW);
    ctx.closePath();
    ctx.fill();
    return (x: number) => {
      const t = (x / PANO_SIZE) * Math.PI * 2;
      return (
        base -
        (amp * periods.reduce((s, p, i) => s + Math.sin(t * p + phase * (i + 1)), 0)) /
          periods.length
      );
    };
  };
  hill(150, 40, [2, 5], 0.7, '#9cc483');
  const near = hill(196, 26, [3, 7], 2.1, '#6fa457');
  for (let i = 0; i < 22; i++) {
    const x = rnd() * PANO_SIZE;
    const r = 9 + rnd() * 10;
    const y = near(x) - r * 0.6;
    wrapped(x - r, r * 2, (bx) => {
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(bx + r - 1.5, y0 + y, 3, r * 0.9);
      ctx.fillStyle = rnd() < 0.5 ? '#3f7a3a' : '#4d8b41';
      ctx.beginPath();
      ctx.arc(bx + r, y0 + y, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  // The farmhouse, a barn red under a dark roof, its two windows lit after dark.
  const fx = 610;
  const fy = near(fx + 30) - 34;
  ctx.fillStyle = '#b5452f';
  ctx.fillRect(fx, y0 + fy, 60, 36);
  ctx.fillStyle = '#4a3a33';
  ctx.beginPath();
  ctx.moveTo(fx - 6, y0 + fy);
  ctx.lineTo(fx + 30, y0 + fy - 20);
  ctx.lineTo(fx + 66, y0 + fy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f1e3c6';
  ctx.fillRect(fx + 10, y0 + fy + 10, 10, 10);
  ctx.fillRect(fx + 40, y0 + fy + 10, 10, 10);
  lights.fillStyle = '#ffffff';
  lights.fillRect(fx + 10, ly0 + fy + 10, 10, 10);
  lights.fillRect(fx + 40, ly0 + fy + 10, 10, 10);
}

/** The sea: a far headland on the horizon, water in two blues with glints, and three sailing boats, lit after dark. */
export function paintSea(ctx: Ctx, lights: Ctx): void {
  const rnd = seeded(29);
  const y0 = PANO_ROWS.sea * PANO_ROW;
  const ly0 = PANO_ROWS.seaLights * PANO_ROW;
  const horizon = 150;
  // A low headland far off, on part of the horizon only.
  ctx.fillStyle = '#86a39a';
  ctx.beginPath();
  ctx.moveTo(120, y0 + horizon);
  for (let x = 120; x <= 520; x += 8) {
    const t = (x - 120) / 400;
    ctx.lineTo(x, y0 + horizon - Math.sin(t * Math.PI) * (16 + 8 * Math.sin(t * 9)));
  }
  ctx.lineTo(520, y0 + horizon);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4b8fc4';
  ctx.fillRect(0, y0 + horizon, PANO_SIZE, 40);
  ctx.fillStyle = '#2f74ad';
  ctx.fillRect(0, y0 + horizon + 40, PANO_SIZE, PANO_ROW - horizon - 40);
  // Glints on the water, longer nearer.
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 90; i++) {
    const y = horizon + 4 + rnd() * (PANO_ROW - horizon - 8);
    const len = 4 + ((y - horizon) / (PANO_ROW - horizon)) * 22;
    const x = rnd() * PANO_SIZE;
    wrapped(x, len, (bx) => ctx.fillRect(bx, y0 + y, len, 1.5));
  }
  for (const [bx, by, s] of [
    [210, horizon + 22, 1],
    [640, horizon + 48, 1.4],
    [880, horizon + 12, 0.8],
  ] as const) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(bx, y0 + by - 26 * s);
    ctx.lineTo(bx + 15 * s, y0 + by - 3 * s);
    ctx.lineTo(bx, y0 + by - 3 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(bx - 12 * s, y0 + by - 3 * s, 30 * s, 5 * s);
    // Set each time: the lights may be the same canvas as the view.
    lights.fillStyle = '#ffffff';
    lights.fillRect(bx - 1.5 * s, ly0 + by - 8 * s, 3 * s, 3 * s);
  }
}

/** The mountains: a pale far range with snow caps, a nearer slate range, pine-dark foothills and a lit cabin. */
export function paintMountains(ctx: Ctx, lights: Ctx): void {
  const rnd = seeded(97);
  const y0 = PANO_ROWS.mountains * PANO_ROW;
  const ly0 = PANO_ROWS.mountainsLights * PANO_ROW;
  const range = (peaks: number, base: number, rise: number, tone: string, snow: boolean) => {
    const step = PANO_SIZE / peaks;
    for (let i = 0; i < peaks; i++) {
      const cx = i * step + step * (0.3 + rnd() * 0.4);
      const h = rise * (0.7 + rnd() * 0.3);
      const half = step * (0.7 + rnd() * 0.3);
      wrapped(cx - half, half * 2, (bx) => {
        const px = bx + half;
        ctx.fillStyle = tone;
        ctx.beginPath();
        ctx.moveTo(px - half, y0 + base);
        ctx.lineTo(px, y0 + base - h);
        ctx.lineTo(px + half, y0 + base);
        ctx.closePath();
        ctx.fill();
        if (!snow) return;
        // The cap: the top quarter of the peak, its foot ragged.
        const cap = h * 0.28;
        const w = (half * cap) / h;
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(px, y0 + base - h);
        ctx.lineTo(px + w, y0 + base - h + cap);
        ctx.lineTo(px + w * 0.3, y0 + base - h + cap * 0.8);
        ctx.lineTo(px - w * 0.2, y0 + base - h + cap);
        ctx.lineTo(px - w, y0 + base - h + cap * 0.85);
        ctx.closePath();
        ctx.fill();
      });
    }
  };
  range(4, 200, 170, '#a9b8cc', true);
  range(6, 226, 110, '#6b7f95', true);
  ctx.fillStyle = '#3d5a48';
  ctx.fillRect(0, y0 + 222, PANO_SIZE, PANO_ROW - 222);
  // Pines along the foothill.
  for (let i = 0; i < 70; i++) {
    const x = rnd() * PANO_SIZE;
    const h = 14 + rnd() * 16;
    const base = 232 + rnd() * 18;
    wrapped(x - h / 3, (h * 2) / 3, (bx) => {
      ctx.fillStyle = rnd() < 0.5 ? '#2c4a39' : '#355a42';
      ctx.beginPath();
      ctx.moveTo(bx, y0 + base);
      ctx.lineTo(bx + h / 3, y0 + base - h);
      ctx.lineTo(bx + (h * 2) / 3, y0 + base);
      ctx.closePath();
      ctx.fill();
    });
  }
  // A cabin, its window lit after dark.
  const cx = 400;
  ctx.fillStyle = '#7a4b2a';
  ctx.fillRect(cx, y0 + 218, 30, 18);
  ctx.fillStyle = '#3f2a1c';
  ctx.beginPath();
  ctx.moveTo(cx - 4, y0 + 218);
  ctx.lineTo(cx + 15, y0 + 206);
  ctx.lineTo(cx + 34, y0 + 218);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f1e3c6';
  ctx.fillRect(cx + 11, y0 + 223, 8, 7);
  lights.fillStyle = '#ffffff';
  lights.fillRect(cx + 11, ly0 + 223, 8, 7);
}

let shared: { texture: THREE.Texture; users: number } | null = null;

/** The panorama texture, made once and shared by every window mesh on the page; `release` frees it with the last. */
export function panoramaTexture(): { texture: THREE.Texture; release: () => void } {
  if (!shared) {
    const canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
    const ctx = canvas?.getContext('2d') ?? null;
    let texture: THREE.Texture;
    if (canvas && ctx) {
      canvas.width = PANO_SIZE;
      canvas.height = PANO_HEIGHT;
      paintCity(ctx, ctx);
      paintCountry(ctx, ctx);
      paintSea(ctx, ctx);
      paintMountains(ctx, ctx);
      texture = new THREE.CanvasTexture(canvas);
      texture.wrapS = THREE.RepeatWrapping;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
    } else {
      // No 2D canvas (tests, a very old browser): a plain grey view.
      texture = new THREE.DataTexture(new Uint8Array([150, 160, 175, 255]), 1, 1, THREE.RGBAFormat);
    }
    texture.needsUpdate = true;
    shared = { texture, users: 0 };
  }
  const mine = shared;
  mine.users++;
  let released = false;
  return {
    texture: mine.texture,
    release: () => {
      if (released) return;
      released = true;
      mine.users--;
      if (mine.users === 0 && shared === mine) {
        mine.texture.dispose();
        shared = null;
      }
    },
  };
}
