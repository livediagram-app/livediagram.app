// Feature illustrations for working on a Space together (docs/specs/019-marketing/marketing-site.md "Feature category
// pages"): the Virtual Office's Desks room with one desk picked or moved back, and a Space small in a card for where
// it is kept and who else sees it. Split from ./spaces (the rooms in use) by subject. (It showed the office's notes
// wall until sticky notes left livehuddle.)

import type { CSSProperties, ReactNode } from 'react';
import { Frame } from '@liveworkspace/marketing-site/components/feature-art/shared';
import { FONT } from '../art-tokens';
import { TEAM_POD, roomHref } from '../hero-space-cast';
import { OFFICE } from '../hero-space-places';
import { SpaceShot, at } from './space-shot';

const OFFICE_DESKS = [-460, -380, 600, 200] as const;

/** The office's Desks room with one desk singled out, for the cards about working on a piece together. */
function DesksShot({ children }: { children?: ReactNode }) {
  return (
    <SpaceShot spec={OFFICE} box={OFFICE_DESKS}>
      {children}
    </SpaceShot>
  );
}

// The front row's middle desk (the Virtual Office template's), the one each card singles out.
const DESK = { x: -271, y: -354, w: 120, h: 112 };

/** See what others are working on: Kit's colour glowing round the desk they picked, their initials on its corner. */
export function SelectedPieceArt() {
  return (
    <DesksShot>
      <g className="fa-a-pop" style={at(0.4)}>
        <rect
          x={DESK.x - 4}
          y={DESK.y - 4}
          width={DESK.w + 8}
          height={DESK.h + 8}
          rx={4}
          fill="none"
          stroke="#14b8a6"
          strokeWidth={3}
          style={{ filter: 'drop-shadow(0 0 5px rgb(20 184 166 / 0.7))' }}
        />
        <rect
          x={DESK.x + DESK.w - 18}
          y={DESK.y - 16}
          width={26}
          height={16}
          rx={4}
          fill="#14b8a6"
        />
        <text
          x={DESK.x + DESK.w - 5}
          y={DESK.y - 4}
          fontFamily={FONT}
          fontSize={10}
          fontWeight={700}
          fill="#fff"
          textAnchor="middle"
        >
          KT
        </text>
      </g>
    </DesksShot>
  );
}

/** Undo and redo: the desk you just moved, back where it was. */
export function PieceUndoArt() {
  return (
    <DesksShot>
      <rect
        x={DESK.x + 40}
        y={DESK.y + 24}
        width={DESK.w}
        height={DESK.h}
        rx={3}
        fill="none"
        strokeDasharray="5 5"
        strokeWidth={2}
        className="fa-a-in stroke-slate-400"
        style={at(0.3)}
      />
      <g transform={`translate(${DESK.x + DESK.w + 190} ${DESK.y + 40})`}>
        <g className="fa-a-pop" style={at(0.7)}>
          <rect
            width={64}
            height={30}
            rx={8}
            className="fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
          />
          <path
            d="M14 15 a8 8 0 1 1 3 6 M14 9 v6 h6"
            fill="none"
            strokeWidth={2}
            className="stroke-slate-700 dark:stroke-slate-200"
          />
          <path
            d="M50 15 a8 8 0 1 0 -3 6 M50 9 v6 h-6"
            fill="none"
            strokeWidth={2}
            className="stroke-slate-400"
          />
        </g>
      </g>
    </DesksShot>
  );
}

/** A Space small in a card, for the cards about where a Space is kept and who else sees it. */
function Thumb({ x, y, w, label }: { x: number; y: number; w: number; label: string }) {
  const h = w * (TEAM_POD.stage.height / TEAM_POD.stage.width);
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        width={w + 12}
        height={h + 30}
        rx={8}
        className="fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
      />
      <svg
        x={6}
        y={6}
        width={w}
        height={h}
        viewBox={`${TEAM_POD.stage.x} ${TEAM_POD.stage.y} ${TEAM_POD.stage.width} ${TEAM_POD.stage.height}`}
      >
        <rect
          x={TEAM_POD.stage.x}
          y={TEAM_POD.stage.y}
          width={TEAM_POD.stage.width}
          height={TEAM_POD.stage.height}
          className="fill-(--art-paper)"
        />
        <image
          href={roomHref(TEAM_POD, 'light')}
          x={TEAM_POD.stage.x}
          y={TEAM_POD.stage.y}
          width={TEAM_POD.stage.width}
          height={TEAM_POD.stage.height}
          className="dark:hidden"
        />
        <image
          href={roomHref(TEAM_POD, 'dark')}
          x={TEAM_POD.stage.x}
          y={TEAM_POD.stage.y}
          width={TEAM_POD.stage.width}
          height={TEAM_POD.stage.height}
          className="hidden dark:inline"
        />
      </svg>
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
