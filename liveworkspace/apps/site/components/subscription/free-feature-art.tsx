// The drawings on the pricing page's free features (PricingFreeFeatures; liveworkspace/docs/specs/019-subscription/
// subscription.md "The pricing page"). Each is 280 by 120, static and decorative, in the site's slate with each app's
// hue, light and dark.

import type { ReactNode } from 'react';

const CARD = 'fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700';
const LINE = 'fill-slate-200 dark:fill-slate-700';
const SOFT = 'fill-slate-100 dark:fill-slate-800';
const STROKE = 'stroke-slate-400 dark:stroke-slate-500';
const TAG = 'text-[9px] font-semibold';
const MUTED = 'fill-slate-500 dark:fill-slate-400';

function Art({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 280 120" fill="none" aria-hidden className="h-full w-full">
      {children}
    </svg>
  );
}

// A window: a card with three dots along its top.
function Window({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x + 3} y={y + 4} width={w} height={h} rx="8" className={SOFT} />
      <rect x={x} y={y} width={w} height={h} rx="8" strokeWidth="1.5" className={CARD} />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={x + 10 + i * 7} cy={y + 9} r="2" className={LINE} />
      ))}
    </g>
  );
}

// A pointer with its person's name tag.
function Cursor({ x, y, name, hue }: { x: number; y: number; name: string; hue: string }) {
  return (
    <g>
      <path d={`M${x} ${y}l0 14 4-4 3 6 3-1.5-3-6 5.5 0z`} className={hue} />
      <rect
        x={x + 9}
        y={y + 13}
        width={name.length * 5.6 + 10}
        height="14"
        rx="7"
        className={hue}
      />
      <text x={x + 14} y={y + 23} className={`${TAG} fill-white`}>
        {name}
      </text>
    </g>
  );
}

export function liveArt() {
  return (
    <Art>
      <Window x={46} y={14} w={188} h={92} />
      <rect
        x="60"
        y="34"
        width="96"
        height="6"
        rx="3"
        className="fill-slate-300 dark:fill-slate-600"
      />
      <rect x="60" y="48" width="132" height="4" rx="2" className={LINE} />
      <rect x="60" y="58" width="112" height="4" rx="2" className={LINE} />
      <rect x="60" y="68" width="122" height="4" rx="2" className={LINE} />
      {/* One person's selection, highlighted in their hue. */}
      <rect x="58" y="56" width="62" height="8" rx="2" className="fill-sky-500/20" />
      <Cursor x={118} y={52} name="Sam" hue="fill-sky-500" />
      <Cursor x={168} y={24} name="Ana" hue="fill-rose-500" />
      {/* A comment on the side. */}
      <g>
        <rect x="196" y="70" width="64" height="30" rx="8" strokeWidth="1.5" className={CARD} />
        <circle cx="208" cy="85" r="5" className="fill-amber-400" />
        <rect x="217" y="80" width="34" height="3.5" rx="1.75" className={LINE} />
        <rect x="217" y="87" width="24" height="3.5" rx="1.75" className={LINE} />
      </g>
      {/* The share roles. */}
      {[
        ['Editor', 20, 'fill-emerald-500/15', 'fill-emerald-700 dark:fill-emerald-300'],
        ['Viewer', 66, 'fill-slate-500/15', MUTED],
      ].map(([label, x, bg, ink]) => (
        <g key={label as string}>
          <rect x={x as number} y="94" width="40" height="16" rx="8" className={bg as string} />
          <text x={(x as number) + 20} y="105" textAnchor="middle" className={`${TAG} ${ink}`}>
            {label}
          </text>
        </g>
      ))}
    </Art>
  );
}

export function templatesArt() {
  return (
    <Art>
      {/* A plan's board, fanned left. */}
      <g transform="rotate(-8 80 64)">
        <rect x="30" y="22" width="92" height="80" rx="8" strokeWidth="1.5" className={CARD} />
        {[0, 1, 2].map((c) => (
          <g key={c}>
            <rect x={38 + c * 27} y="32" width="22" height="4" rx="2" className="fill-violet-400" />
            {Array.from({ length: 3 - c }, (_, i) => (
              <rect
                key={i}
                x={38 + c * 27}
                y={42 + i * 15}
                width="22"
                height="11"
                rx="3"
                className={SOFT}
              />
            ))}
          </g>
        ))}
      </g>
      {/* A slide, fanned right. */}
      <g transform="rotate(8 200 64)">
        <rect x="158" y="22" width="92" height="80" rx="8" strokeWidth="1.5" className={CARD} />
        <rect x="170" y="36" width="52" height="7" rx="3.5" className="fill-amber-400" />
        <rect x="170" y="50" width="68" height="4" rx="2" className={LINE} />
        <rect x="170" y="60" width="58" height="4" rx="2" className={LINE} />
        <rect x="170" y="72" width="30" height="20" rx="4" className="fill-amber-500/20" />
        <rect x="206" y="72" width="30" height="20" rx="4" className={SOFT} />
      </g>
      {/* A diagram in front. */}
      <g>
        <rect
          x="96"
          y="14"
          width="92"
          height="92"
          rx="8"
          className={SOFT}
          transform="translate(3 4)"
        />
        <rect x="96" y="14" width="92" height="92" rx="8" strokeWidth="1.5" className={CARD} />
        <rect x="124" y="26" width="36" height="18" rx="5" className="fill-sky-500" />
        <rect x="106" y="74" width="32" height="18" rx="5" className="fill-sky-500/25" />
        <rect x="146" y="74" width="32" height="18" rx="5" className="fill-sky-500/25" />
        <path d="M142 44v12m0 0h-20v18m20-18h20v18" strokeWidth="1.5" className={STROKE} />
      </g>
    </Art>
  );
}

// A file chip: its extension on a soft label.
function FileChip({ x, y, ext, hue }: { x: number; y: number; ext: string; hue: string }) {
  return (
    <g>
      <rect x={x} y={y} width="44" height="20" rx="6" strokeWidth="1.5" className={CARD} />
      <rect x={x + 6} y={y + 6} width="8" height="8" rx="2" className={hue} />
      <text x={x + 18} y={y + 14} className={`${TAG} ${MUTED}`}>
        {ext}
      </text>
    </g>
  );
}

export function importExportArt() {
  return (
    <Art>
      <FileChip x={14} y={20} ext=".docx" hue="fill-sky-500" />
      <FileChip x={14} y={50} ext=".md" hue="fill-slate-400" />
      <FileChip x={14} y={80} ext=".xlsx" hue="fill-emerald-500" />
      <path
        d="M62 30c18 0 20 30 40 30M62 60h40M62 90c18 0 20-30 40-30"
        strokeWidth="1.5"
        strokeDasharray="3 3"
        className={STROKE}
      />
      <Window x={106} y={30} w={68} h={62} />
      <rect
        x="116"
        y="48"
        width="40"
        height="5"
        rx="2.5"
        className="fill-slate-300 dark:fill-slate-600"
      />
      <rect x="116" y="59" width="48" height="3.5" rx="1.75" className={LINE} />
      <rect x="116" y="67" width="42" height="3.5" rx="1.75" className={LINE} />
      <rect x="116" y="75" width="46" height="3.5" rx="1.75" className={LINE} />
      <path
        d="M178 60c20 0 20-30 40-30M178 60h40M178 60c20 0 20 30 40 30"
        strokeWidth="1.5"
        strokeDasharray="3 3"
        className={STROKE}
      />
      <FileChip x={222} y={20} ext=".pdf" hue="fill-rose-500" />
      <FileChip x={222} y={50} ext=".png" hue="fill-violet-500" />
      <FileChip x={222} y={80} ext=".pptx" hue="fill-amber-500" />
    </Art>
  );
}

export function offlineArt() {
  return (
    <Art>
      {/* A laptop. */}
      <rect x="70" y="20" width="140" height="80" rx="8" strokeWidth="1.5" className={CARD} />
      <rect x="80" y="30" width="120" height="62" rx="4" className={SOFT} />
      <path d="M52 100h176l-10 10H62z" className="fill-slate-200 dark:fill-slate-700" />
      <rect
        x="90"
        y="40"
        width="56"
        height="5"
        rx="2.5"
        className="fill-slate-300 dark:fill-slate-600"
      />
      <rect x="90" y="52" width="96" height="3.5" rx="1.75" className={LINE} />
      <rect x="90" y="60" width="80" height="3.5" rx="1.75" className={LINE} />
      <rect x="90" y="68" width="88" height="3.5" rx="1.75" className={LINE} />
      {/* No connection, still saving. */}
      <g transform="translate(206 14)">
        <circle cx="16" cy="16" r="16" className="fill-white dark:fill-slate-900" />
        <circle cx="16" cy="16" r="15" strokeWidth="1.5" className={`fill-none ${STROKE}`} />
        <path
          d="M8 14a12 12 0 0 1 16 0M11 18a7 7 0 0 1 10 0"
          strokeWidth="1.8"
          strokeLinecap="round"
          className={STROKE}
        />
        <circle cx="16" cy="22" r="1.6" className="fill-slate-400 dark:fill-slate-500" />
        <path d="M7 7l18 18" strokeWidth="1.8" strokeLinecap="round" className="stroke-rose-500" />
      </g>
      <g transform="translate(150 74)">
        <rect width="52" height="14" rx="7" className="fill-emerald-500/15" />
        <path
          d="M8 7l3 3 5-6"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-emerald-600 dark:stroke-emerald-300"
        />
        <text x="20" y="10.5" className={`${TAG} fill-emerald-700 dark:fill-emerald-300`}>
          Saved
        </text>
      </g>
    </Art>
  );
}

export function driveArt() {
  return (
    <Art>
      {/* A folder in the cloud, files going both ways. */}
      <path
        d="M168 86h66a22 22 0 0 0 2-44 30 30 0 0 0-56-8 24 24 0 0 0-12 52z"
        strokeWidth="1.5"
        className={CARD}
      />
      <path d="M190 54h12l4 5h18v20h-34z" className="fill-sky-500/25" />
      <path d="M190 59h34v20h-34z" className="fill-sky-500" />
      <Window x={30} y={24} w={88} h={72} />
      <rect
        x="42"
        y="44"
        width="48"
        height="5"
        rx="2.5"
        className="fill-slate-300 dark:fill-slate-600"
      />
      <rect x="42" y="56" width="64" height="3.5" rx="1.75" className={LINE} />
      <rect x="42" y="64" width="56" height="3.5" rx="1.75" className={LINE} />
      <rect x="42" y="72" width="60" height="3.5" rx="1.75" className={LINE} />
      <path
        d="M124 50h34m-6-5 6 5-6 5"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={STROKE}
      />
      <path
        d="M158 72h-34m6-5-6 5 6 5"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={STROKE}
      />
      <text x="141" y="40" textAnchor="middle" className={`${TAG} ${MUTED}`}>
        Save
      </text>
      <text x="141" y="92" textAnchor="middle" className={`${TAG} ${MUTED}`}>
        Open
      </text>
    </Art>
  );
}

export function assistantsArt() {
  return (
    <Art>
      {/* A terminal running the CLI. */}
      <rect
        x="22"
        y="22"
        width="132"
        height="80"
        rx="8"
        className="fill-slate-900 dark:fill-slate-950"
      />
      <rect
        x="22"
        y="22"
        width="132"
        height="80"
        rx="8"
        strokeWidth="1.5"
        className="stroke-slate-800 dark:stroke-slate-700"
      />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={32 + i * 7} cy="31" r="2" className="fill-slate-600" />
      ))}
      <text x="32" y="52" className="fill-emerald-400 font-mono text-[9px]">
        $ liveworkspace
      </text>
      <rect x="32" y="60" width="72" height="3.5" rx="1.75" className="fill-slate-600" />
      <rect x="32" y="68" width="96" height="3.5" rx="1.75" className="fill-slate-700" />
      <rect x="32" y="76" width="60" height="3.5" rx="1.75" className="fill-slate-700" />
      <rect x="32" y="86" width="5" height="8" className="fill-emerald-400" />
      {/* An assistant asking through the MCP server. */}
      <path d="M154 62h18" strokeWidth="1.5" strokeDasharray="3 3" className={STROKE} />
      <rect x="172" y="30" width="90" height="62" rx="10" strokeWidth="1.5" className={CARD} />
      <path
        d="M190 44l2.4 5.6 5.6 2.4-5.6 2.4-2.4 5.6-2.4-5.6-5.6-2.4 5.6-2.4z"
        className="fill-violet-500"
      />
      <rect x="204" y="46" width="46" height="4" rx="2" className={LINE} />
      <rect x="204" y="55" width="34" height="4" rx="2" className={LINE} />
      <rect x="184" y="70" width="66" height="12" rx="6" className="fill-violet-500/15" />
      <text
        x="217"
        y="79"
        textAnchor="middle"
        className={`${TAG} fill-violet-700 dark:fill-violet-300`}
      >
        MCP
      </text>
    </Art>
  );
}
