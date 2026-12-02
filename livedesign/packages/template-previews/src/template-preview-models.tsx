import type { ReactElement, ReactNode } from 'react';
import type { TemplateKind } from '@livedesign/templates';

// The 3D Printing templates (docs/specs/032-model/model-pages.md "Templates"): each its thing on a build plate, drawn
// as the 3D Model blank draws its plate (above and to one side), in the filament colours it ships in. Hover story: the
// thing swells (pv-pulse).

// The plate's middle on the tile, and the projection: mm along X and Y to the right and down-right, Z up.
const CX = 40;
const CY = 30;
const r1 = (n: number) => Math.round(n * 10) / 10;
type P = [number, number];
const iso = (k: number, x: number, y: number, z: number): P => [
  r1(CX + (x - y) * k * 0.87),
  r1(CY + (x + y) * k * 0.5 - z * k),
];
const path = (pts: P[]) => `M${pts.map(([x, y]) => `${x} ${y}`).join(' L')} Z`;
// A colour darkened by a share (0 to 1), for the sides out of the light.
const shade = (hex: string, by: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - by)));
  return `rgb(${c.join(' ')})`;
};

// A box, its middle at x, y, its bottom at z (as a part stands).
function box(p: {
  k: number;
  x: number;
  y: number;
  z?: number;
  w: number;
  d: number;
  h: number;
  c: string;
}) {
  const { k, x, y, z = 0, w, d, h, c } = p;
  const at = (dx: number, dy: number, dz: number) => iso(k, x + dx, y + dy, z + dz);
  const [a, b] = [w / 2, d / 2];
  return (
    <>
      <path
        d={path([at(-a, b, 0), at(a, b, 0), at(a, b, h), at(-a, b, h)])}
        fill={shade(c, 0.18)}
      />
      <path
        d={path([at(a, -b, 0), at(a, b, 0), at(a, b, h), at(a, -b, h)])}
        fill={shade(c, 0.32)}
      />
      <path d={path([at(-a, -b, h), at(a, -b, h), at(a, b, h), at(-a, b, h)])} fill={c} />
    </>
  );
}

// A round part (a cylinder, or a pot): its side as a band and its top as a ring of points.
function round(p: {
  k: number;
  x: number;
  y: number;
  z?: number;
  r: number;
  h: number;
  c: string;
  sides?: number;
  inner?: number;
}) {
  const { k, x, y, z = 0, r, h, c, sides = 24, inner } = p;
  const ring = (rad: number, zz: number) =>
    Array.from({ length: sides }, (_, i) => {
      const t = (i / sides) * Math.PI * 2;
      return iso(k, x + rad * Math.cos(t), y + rad * Math.sin(t), zz);
    });
  const low = ring(r, z);
  const high = ring(r, z + h);
  // The near half of the side: the points facing the viewer (x + y large).
  const near = Array.from({ length: sides }, (_, i) => i).filter((i) => {
    const t = (i / sides) * Math.PI * 2;
    return Math.cos(t) + Math.sin(t) > -0.3;
  });
  const side = [...near.map((i) => low[i]!), ...near.reverse().map((i) => high[i]!)];
  return (
    <>
      <path d={path(side)} fill={shade(c, 0.25)} />
      <path d={path(high)} fill={c} />
      {inner ? <path d={path(ring(inner, z + h))} fill={shade(c, 0.45)} /> : null}
    </>
  );
}

// A dark round hole seen on a top face.
const hole = ({ k, x, y, z, r }: { k: number; x: number; y: number; z: number; r: number }) =>
  round({ k, x, y, z, r, h: 0, c: '#27272a', sides: 16 });
// Raised words, drawn as a few bars of the word's colour.
const words = ({
  k,
  x,
  y,
  z,
  w,
  d,
  c,
}: {
  k: number;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  c: string;
}) => {
  const bars = [-0.34, -0.12, 0.1, 0.32];
  return (
    <>
      {bars.map((f) => (
        <g key={f}>{box({ k, x: x + f * w, y, z, w: w * 0.16, d, h: 1.4, c })}</g>
      ))}
    </>
  );
};

function tile(children: ReactNode) {
  return (
    <svg width="80" height="50" viewBox="0 0 80 50" aria-hidden>
      <path
        d="M40 16 L70 30 L40 44 L10 30 Z"
        strokeWidth="0.8"
        style={{ fill: 'var(--color-brand-50)', stroke: 'var(--color-brand-300)' }}
      />
      <g className="pv-pulse">{children}</g>
    </svg>
  );
}

const WHITE = '#f4f4f5';
const BLACK = '#3f3f46';
const GREY = '#9ca3af';
const BLUE = '#3b82f6';
const GREEN = '#22c55e';
const ORANGE = '#f97316';
const PURPLE = '#8b5cf6';
const BROWN = '#a16207';

export function templatePreviewGroupModels(kind: TemplateKind): ReactElement | null {
  switch (kind) {
    case 'model-keyring': {
      // A blue tag, a name raised in white, a hole at its end.
      const k = 0.62;
      return tile(
        <>
          {box({ k, x: 0, y: 0, w: 56, d: 20, h: 3, c: BLUE })}
          {hole({ k, x: -22, y: 0, z: 3, r: 2.5 })}
          {words({ k, x: 5, y: 0, z: 3, w: 36, d: 10, c: WHITE })}
        </>,
      );
    }
    case 'model-door-sign': {
      const k = 0.3;
      return tile(
        <>
          {box({ k, x: 0, y: 0, w: 140, d: 40, h: 3, c: BLACK })}
          {hole({ k, x: -62, y: 0, z: 3, r: 3.2 })}
          {hole({ k, x: 62, y: 0, z: 3, r: 3.2 })}
          {words({ k, x: 0, y: 0, z: 3, w: 100, d: 13, c: WHITE })}
        </>,
      );
    }
    case 'model-coaster': {
      const k = 0.32;
      return tile(
        <>
          {round({ k, x: 0, y: 0, r: 47, h: 5, c: ORANGE, inner: 44 })}
          {words({ k, x: 0, y: 0, z: 3, w: 50, d: 14, c: WHITE })}
        </>,
      );
    }
    case 'model-phone-stand': {
      // A black base, a ramp leaning back, a lip at the front.
      const k = 0.26;
      const ramp = (x: number, y: number, z: number): P => iso(k, x, y, z);
      return tile(
        <>
          {box({ k, x: 0, y: 0, w: 80, d: 80, h: 4, c: BLACK })}
          <path
            d={path([ramp(-40, 40, 4), ramp(6, 40, 4), ramp(-40, 40, 74)])}
            fill={shade(BLACK, 0.2)}
          />
          <path
            d={path([ramp(-40, -40, 74), ramp(-40, 40, 74), ramp(6, 40, 4), ramp(6, -40, 4)])}
            fill={GREY}
          />
          {box({ k, x: 37, y: 0, z: 0, w: 6, d: 80, h: 14, c: BLACK })}
        </>,
      );
    }
    case 'model-cable-tidy': {
      const k = 0.42;
      return tile(
        <>
          {box({ k, x: -38, y: 0, w: 16, d: 16, h: 3, c: GREY })}
          {box({ k, x: 38, y: 0, w: 16, d: 16, h: 3, c: GREY })}
          {box({ k, x: 0, y: 0, w: 60, d: 16, h: 14, c: GREY })}
          {[-18, 0, 18].map((x) => (
            <g key={x}>{box({ k, x, y: 0, z: 8, w: 6, d: 16, h: 6, c: '#3f3f46' })}</g>
          ))}
        </>,
      );
    }
    case 'model-wall-hook': {
      const k = 0.36;
      return tile(
        <>
          {box({ k, x: -20, y: 5, w: 8, d: 70, h: 14, c: BLUE })}
          {box({ k, x: -4, y: -26, w: 40, d: 8, h: 14, c: BLUE })}
          {box({ k, x: 12, y: -20, w: 8, d: 20, h: 14, c: BLUE })}
        </>,
      );
    }
    case 'model-pen-pot': {
      const k = 0.24;
      return tile(<>{round({ k, x: 0, y: 0, r: 36, h: 95, c: PURPLE, sides: 6, inner: 33 })}</>);
    }
    case 'model-plant-label': {
      const k = 0.34;
      return tile(
        <>
          {box({ k, x: 0, y: -24, w: 10, d: 70, h: 2.4, c: GREEN })}
          {box({ k, x: 0, y: 20, w: 56, d: 22, h: 2.4, c: GREEN })}
          {words({ k, x: 0, y: 20, z: 2.4, w: 36, d: 12, c: BROWN })}
        </>,
      );
    }
    default:
      return null;
  }
}
