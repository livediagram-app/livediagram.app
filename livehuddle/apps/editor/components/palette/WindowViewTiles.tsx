'use client';

// A Window's View as picture tiles (docs/specs/009-elements/room-builder.md "Its View"): each a window in its wall,
// looking out on that view, with its name under it and a hover card saying what it shows. The scenes use the 2D pane's
// colours (WINDOW_SCENE_BANDS), so the tile, the plan and the 3D view read as one view. Auto shows the city and the
// countryside side by side (the Space's floor picks one); See Through shows the room beyond clear glass.

import { useId, type ReactNode } from 'react';
import {
  WINDOW_SCENE_BANDS,
  WINDOW_VIEW_CHOICES,
  WINDOW_VIEW_HINTS,
  WINDOW_VIEW_LABELS,
  type WindowView,
} from '@livehuddle/document';
import { LookTile } from '@/components/palette/RoomLookTiles';

const W = 120;
const H = 90;
// The pane inside the frame.
const PX = 14;
const PY = 10;
const PW = 92;
const PH = 66;
const BOTTOM = PY + PH;

function City() {
  const towers: [number, number, number, string][] = [
    [14, 34, 16, '#b9c8d8'],
    [30, 26, 14, '#aebfd1'],
    [70, 22, 18, '#b9c8d8'],
    [88, 38, 18, '#aebfd1'],
    [20, 46, 18, '#7a8a9e'],
    [42, 30, 20, '#6f8299'],
    [64, 50, 16, '#94a3b5'],
    [82, 44, 24, '#7a8a9e'],
  ];
  return (
    <g>
      <rect x={PX} y={PY} width={PW} height={PH} fill={WINDOW_SCENE_BANDS.city.sky} />
      {towers.map(([x, top, w, tone]) => (
        <rect key={`${x}-${top}`} x={x} y={top} width={w} height={BOTTOM - top} fill={tone} />
      ))}
      <g fill="#28374b" fillOpacity={0.2}>
        {towers
          .slice(4)
          .map(([x, top, w]) =>
            Array.from({ length: Math.floor((BOTTOM - top - 6) / 7) }, (_, r) => (
              <rect key={`${x}-${r}`} x={x + 3} y={top + 4 + r * 7} width={w - 6} height={2} />
            )),
          )}
      </g>
    </g>
  );
}

function Country() {
  return (
    <g>
      <rect x={PX} y={PY} width={PW} height={PH} fill={WINDOW_SCENE_BANDS.country.sky} />
      <path d={`M${PX} 52 Q36 38 60 48 T${PX + PW} 44 V${BOTTOM} H${PX} Z`} fill="#9cc483" />
      <path
        d={`M${PX} 62 Q44 52 70 60 T${PX + PW} 58 V${BOTTOM} H${PX} Z`}
        fill={WINDOW_SCENE_BANDS.country.land}
      />
      <rect x={30} y={52} width={2} height={7} fill="#6b4a2b" />
      <circle cx={31} cy={50} r={5} fill="#3f7a3a" />
      <rect x={90} y={48} width={2} height={8} fill="#6b4a2b" />
      <circle cx={91} cy={46} r={6} fill="#4d8b41" />
      <rect x={60} y={50} width={14} height={9} fill="#b5452f" />
      <path d="M58 50 L67 44 L76 50 Z" fill="#4a3a33" />
    </g>
  );
}

function Sea() {
  return (
    <g>
      <rect x={PX} y={PY} width={PW} height={PH} fill={WINDOW_SCENE_BANDS.sea.sky} />
      <path d="M22 48 Q36 38 52 48 Z" fill="#86a39a" />
      <rect x={PX} y={48} width={PW} height={8} fill="#4b8fc4" />
      <rect x={PX} y={56} width={PW} height={BOTTOM - 56} fill={WINDOW_SCENE_BANDS.sea.land} />
      <g fill="#fff" fillOpacity={0.5}>
        <rect x={24} y={60} width={10} height={1.2} />
        <rect x={56} y={66} width={14} height={1.2} />
        <rect x={84} y={58} width={8} height={1.2} />
      </g>
      <path d="M76 52 L76 38 L85 52 Z" fill="#f8fafc" />
      <rect x={70} y={52} width={18} height={3} fill="#7c2d12" />
    </g>
  );
}

function Mountains() {
  return (
    <g>
      <rect x={PX} y={PY} width={PW} height={PH} fill={WINDOW_SCENE_BANDS.mountains.sky} />
      <path d="M8 62 L40 22 L72 62 Z M50 62 L84 18 L118 62 Z" fill="#a9b8cc" />
      <path
        d="M40 22 L47 31 L42 30 L38 32 L33 31 Z M84 18 L91 27 L86 26 L82 28 L77 27 Z"
        fill="#f8fafc"
      />
      <path
        d="M10 66 L34 40 L58 66 Z M52 66 L70 44 L96 66 Z"
        fill={WINDOW_SCENE_BANDS.mountains.land}
      />
      <rect x={PX} y={64} width={PW} height={BOTTOM - 64} fill="#3d5a48" />
      <g fill="#2c4a39">
        {[20, 30, 46, 58, 76, 92, 100].map((x) => (
          <path key={x} d={`M${x - 3} 68 L${x} 58 L${x + 3} 68 Z`} />
        ))}
      </g>
    </g>
  );
}

function SeeThrough() {
  return (
    <g>
      {/* The Space beyond: its floor and somebody standing in it, seen through clear glass. */}
      <rect x={PX} y={PY} width={PW} height={PH} fill="#eef2f6" />
      <rect x={PX} y={56} width={PW} height={BOTTOM - 56} fill="#d9d0bf" />
      <g fill="#64748b">
        <circle cx={70} cy={34} r={6} />
        <path d="M60 64 c0-12 4-20 10-20 s10 8 10 20z" />
      </g>
      <rect x={PX} y={PY} width={PW} height={PH} fill="#bae6fd" fillOpacity={0.25} />
      <g stroke="#fff" strokeOpacity={0.9} strokeWidth={2} strokeLinecap="round">
        <path d="M24 46 L38 20 M30 50 L40 32 M88 46 L100 24" />
      </g>
    </g>
  );
}

const SCENES: Record<Exclude<WindowView, 'auto'>, () => ReactNode> = {
  city: City,
  country: Country,
  sea: Sea,
  mountains: Mountains,
  'see-through': SeeThrough,
};

/** A window in its wall, looking out on `view`. */
export function WindowViewPicture({ view }: { view: WindowView }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const half = PX + PW / 2;
  const Scene = view === 'auto' ? null : SCENES[view];
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full"
      data-window-view-picture={view}
    >
      <defs>
        <clipPath id={`${id}-l`}>
          <rect x={PX} y={PY} width={PW / 2} height={PH} />
        </clipPath>
        <clipPath id={`${id}-r`}>
          <rect x={half} y={PY} width={PW / 2} height={PH} />
        </clipPath>
      </defs>
      {/* The wall round the window. */}
      <rect width={W} height={H} fill="#ece5d8" />
      {view === 'auto' ? (
        <>
          <g clipPath={`url(#${id}-l)`}>
            <City />
          </g>
          <g clipPath={`url(#${id}-r)`}>
            <Country />
          </g>
        </>
      ) : Scene ? (
        <Scene />
      ) : null}
      {/* The frame, its mullion and the sill. */}
      <g stroke="#f8fafc" strokeWidth={3} fill="none">
        <rect x={PX} y={PY} width={PW} height={PH} />
        <path d={`M${half} ${PY}V${BOTTOM}`} />
      </g>
      <rect x={PX - 4} y={BOTTOM + 1.5} width={PW + 8} height={4} fill="#d6ccb8" />
    </svg>
  );
}

export function WindowViewTiles({
  view,
  onSetView,
}: {
  view: WindowView;
  onSetView: (view: WindowView) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-1.5 p-1" data-window-view-tiles="">
      {WINDOW_VIEW_CHOICES.map((v) => (
        <LookTile
          key={v}
          label={WINDOW_VIEW_LABELS[v]}
          hint={WINDOW_VIEW_HINTS[v]}
          active={view === v}
          onClick={() => onSetView(v)}
        >
          <WindowViewPicture view={v} />
        </LookTile>
      ))}
    </div>
  );
}
