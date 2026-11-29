// Feature illustrations for where a Space is kept and who else sees it (docs/specs/019-marketing/marketing-site.md
// "Card illustrations"): the Space small in a card, its picture a real capture of it standing as a model in Edit mode.

import type { CSSProperties, ReactNode } from 'react';
import { Frame } from '@liveworkspace/marketing-site/components/feature-art/shared';
import { FONT } from '../art-tokens';
import { SpaceCapture } from '../SpaceCapture';
import { at } from './card-delay';

/** A Space small in a card, for the cards about where a Space is kept and who else sees it. */
function Thumb({ x, y, w, label }: { x: number; y: number; w: number; label: string }) {
  // The capture's own proportion, so the model is never squeezed.
  const h = Math.round(w * 0.3125);
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        width={w + 12}
        height={h + 30}
        rx={8}
        className="fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
      />
      <foreignObject x={6} y={6} width={w} height={h}>
        <SpaceCapture name="model" decorative className="size-full rounded-[3px] object-cover" />
      </foreignObject>
      <text
        x={8}
        y={h + 23}
        fontFamily={FONT}
        fontSize={11}
        fontWeight={600}
        className="fill-slate-700 dark:fill-slate-200"
      >
        {label}
      </text>
    </g>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return (
    <Frame canvas>
      <svg
        viewBox="0 0 300 96"
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 h-full w-full"
      >
        {children}
      </svg>
    </Frame>
  );
}

/** Keep a Space kept Offline: the Team Pod, kept here, with its Offline badge. */
export function BrowserSpaceArt() {
  return (
    <Panel>
      <Thumb x={70} y={8} w={120} label="Team Pod" />
      <g className="fa-a-pop" style={at(0.5)}>
        <rect
          x={150}
          y={64}
          width={86}
          height={18}
          rx={9}
          className="fill-slate-700 dark:fill-slate-200"
        />
        <text
          x={193}
          y={76.5}
          fontFamily={FONT}
          fontSize={9}
          fontWeight={700}
          textAnchor="middle"
          className="fill-white dark:fill-slate-900"
        >
          Offline
        </text>
      </g>
    </Panel>
  );
}

/** A copy in your Google Drive: the Space travelling into a Drive folder as its file. */
export function DriveCopyArt() {
  return (
    <Panel>
      <Thumb x={24} y={8} w={110} label="Team Pod" />
      <path
        d="M156 44 h34 m-10 -8 l10 8 l-10 8"
        fill="none"
        strokeWidth={2.5}
        strokeDasharray="4 4"
        className="fa-a-draw stroke-slate-400"
        style={{ '--len': 60, '--d': '0.3s' } as CSSProperties}
      />
      <g className="fa-a-pop" style={at(0.8)}>
        <path
          d="M204 26 h24 l6 7 h40 v42 h-70 z"
          className="fill-sky-100 stroke-sky-500 dark:fill-sky-950"
          strokeWidth={1.5}
        />
        <text
          x={239}
          y={58}
          fontFamily={FONT}
          fontSize={9}
          fontWeight={600}
          textAnchor="middle"
          className="fill-sky-800 dark:fill-sky-200"
        >
          Team Pod.json
        </text>
      </g>
    </Panel>
  );
}

/** Share a Space with the Community: its card in the gallery, filed under Office, with its likes. */
export function CommunitySpaceArt() {
  return (
    <Panel>
      <Thumb x={78} y={6} w={116} label="Stand-up Pod" />
      <g className="fa-a-pop" style={at(0.6)}>
        <rect x={176} y={62} width={70} height={18} rx={9} className="fill-emerald-600" />
        <text
          x={211}
          y={74.5}
          fontFamily={FONT}
          fontSize={9}
          fontWeight={700}
          textAnchor="middle"
          fill="#fff"
        >
          ♥ 24 likes
        </text>
      </g>
    </Panel>
  );
}
