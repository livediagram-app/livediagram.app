// The pieces the 3D model art draws with (feature-art/model.tsx and the hero's Model scene, hero-model-board.tsx):
// the 3D view's Home seen isometrically, a printer's plate in its surface's look, boxes and cylinders in a part's
// filament colours (the same in both appearances, as the editor keeps a part's colour), and the panels' labels and
// rows, which follow the appearance.

import type { ReactNode } from 'react';
import { INK, INK_SOFT } from '@liveworkspace/marketing-site/components/feature-art/page-kit';

// Isometric, as the 3D view's Home is (x to the right and toward the viewer, y away, z up), at (ox, oy) and
// scale s: a few millimetres to a viewBox unit.
export type P3 = readonly [number, number, number];
const C = Math.cos(Math.PI / 6);
export function isoKit(ox: number, oy: number, s: number) {
  const iso = ([x, y, z]: P3): [number, number] => [
    ox + (x + y) * C * s,
    oy + ((x - y) * 0.5 - z) * s,
  ];
  const pts = (list: readonly P3[]) =>
    list
      .map((p) =>
        iso(p)
          .map((n) => n.toFixed(2))
          .join(','),
      )
      .join(' ');
  const ring = (cx: number, cy: number, z: number, r: number) =>
    pts(
      Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z] as const;
      }),
    );
  return { iso, pts, ring };
}
export type Kit = ReturnType<typeof isoKit>;

export type Faces = { top: string; left: string; right: string; line: string };
export const ORANGE: Faces = { top: '#fdba74', left: '#f97316', right: '#c2410c', line: '#9a3412' };
export const SKY: Faces = { top: '#7dd3fc', left: '#0ea5e9', right: '#0369a1', line: '#075985' };
export const GREEN: Faces = { top: '#6ee7b7', left: '#10b981', right: '#047857', line: '#065f46' };
export const VIOLET: Faces = { top: '#c4b5fd', left: '#8b5cf6', right: '#6d28d9', line: '#5b21b6' };

// The textured PEI plate's look (packages/model-engine src/model.ts).
export const PLATE = { top: '#a8834e', edge: '#8a6a3c', grain: '#97743f', print: '#f5e7c9' };

export function Plate({ kit, half }: { kit: Kit; half: number }) {
  const grain: ReactNode[] = [];
  const step = half / 2;
  for (let i = -half + step; i < half; i += step) {
    grain.push(
      <polyline
        key={`x${i}`}
        points={kit.pts([
          [i, -half, 0],
          [i, half, 0],
        ])}
      />,
      <polyline
        key={`y${i}`}
        points={kit.pts([
          [-half, i, 0],
          [half, i, 0],
        ])}
      />,
    );
  }
  return (
    <g>
      <polygon
        fill={PLATE.edge}
        points={kit.pts([
          [-half, -half, 0],
          [half, -half, 0],
          [half, half, 0],
          [half, half, -4],
          [half, -half, -4],
          [-half, -half, -4],
        ])}
      />
      <polygon
        fill={PLATE.top}
        points={kit.pts([
          [-half, -half, 0],
          [half, -half, 0],
          [half, half, 0],
          [-half, half, 0],
        ])}
      />
      <g stroke={PLATE.grain} strokeWidth="0.4" fill="none">
        {grain}
      </g>
    </g>
  );
}

// A box's three faces the Home view sees.
export function Box({
  kit,
  from,
  to,
  faces,
  width = 0.4,
}: {
  kit: Kit;
  from: P3;
  to: P3;
  faces: Faces;
  width?: number;
}) {
  const [x0, y0, z0] = from;
  const [x1, y1, z1] = to;
  return (
    <g stroke={faces.line} strokeWidth={width} strokeLinejoin="round">
      <polygon
        fill={faces.left}
        points={kit.pts([
          [x0, y0, z0],
          [x1, y0, z0],
          [x1, y0, z1],
          [x0, y0, z1],
        ])}
      />
      <polygon
        fill={faces.right}
        points={kit.pts([
          [x1, y0, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x1, y0, z1],
        ])}
      />
      <polygon
        fill={faces.top}
        points={kit.pts([
          [x0, y0, z1],
          [x1, y0, z1],
          [x1, y1, z1],
          [x0, y1, z1],
        ])}
      />
    </g>
  );
}

// An upright cylinder: its side as the view sees it, then its top.
export function Cylinder({
  kit,
  cx,
  cy,
  r,
  h,
  faces,
}: {
  kit: Kit;
  cx: number;
  cy: number;
  r: number;
  h: number;
  faces: Faces;
}) {
  // The half toward the viewer, from the leftmost point the view sees (225°) round to the rightmost (45°).
  const side: P3[] = Array.from({ length: 13 }, (_, i) => {
    const t = (5 / 4) * Math.PI + (i / 12) * Math.PI;
    return [cx + Math.cos(t) * r, cy + Math.sin(t) * r, 0] as const;
  });
  const top = side.map(([x, y]) => [x, y, h] as const).reverse();
  return (
    <g stroke={faces.line} strokeWidth="0.4">
      <polygon fill={faces.left} points={kit.pts([...side, ...top])} />
      <polygon fill={faces.top} points={kit.ring(cx, cy, h, r)} />
    </g>
  );
}

// A small label in the art's ink.
export function Label({
  x,
  y,
  children,
  soft = false,
  size = 4.4,
  weight,
  anchor,
}: {
  x: number;
  y: number;
  children: ReactNode;
  soft?: boolean;
  size?: number;
  weight?: number;
  anchor?: 'middle' | 'end';
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fontWeight={weight ?? (soft ? 500 : 700)}
      textAnchor={anchor}
      className={soft ? INK_SOFT : INK}
      fill={soft ? '#64748b' : '#1e293b'}
    >
      {children}
    </text>
  );
}

// A brand-rose button, as the editor's primary buttons are.
export function Primary({ x, y, w, label }: { x: number; y: number; w: number; label: string }) {
  return (
    <g>
      <rect
        className="fill-brand-700 dark:fill-brand-600"
        x={x}
        y={y}
        width={w}
        height="9"
        rx="2"
        fill="#be123c"
      />
      <text
        x={x + w / 2}
        y={y + 6.1}
        textAnchor="middle"
        fontSize="4.2"
        fontWeight="700"
        fill="#ffffff"
      >
        {label}
      </text>
    </g>
  );
}

// A row's soft fill, lit for the chosen one.
export const ROW = 'fill-slate-50 stroke-slate-200 dark:fill-slate-800 dark:stroke-slate-700';
export const ROW_LIT =
  'fill-brand-50 stroke-brand-300 dark:fill-brand-500/15 dark:stroke-brand-400/50';
