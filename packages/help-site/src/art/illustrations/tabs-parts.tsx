// Tab-bar building blocks for the Tabs-category illustrations (liveworkspace/docs/specs/017-help/help-centre.md), shared by
// every product's help app: a tab on the bar (TabFrame), the + button, folder glyphs and folder groups on the
// bar, the bar strip, dialog tiles, format cards and the tab menu's rows. Composed only from the shared
// primitives so the house style holds.

import type { ReactNode } from 'react';
import { Label } from '../primitives';

/** A small padlock glyph drawn from its centre (the locked-tab marker). */
export function Padlock({ tone = 'accent' }: { tone?: 'accent' | 'muted' }) {
  const fill = tone === 'accent' ? 'fill-brand-600' : 'fill-slate-500';
  const stroke = tone === 'accent' ? 'stroke-brand-600' : 'stroke-slate-500';
  return (
    <g>
      <rect x={-4.5} y={-1} width={9} height={7} rx={1.5} className={fill} />
      <path
        d="M-2.8 -1 V-3.2 a2.8 2.8 0 0 1 5.6 0 V-1"
        fill="none"
        className={stroke}
        strokeWidth={1.5}
      />
    </g>
  );
}

/** One tab on the bar, standing on its bottom edge (TabFrame). The open tab is a white card that
 *  joins the bar's bottom edge, rounded only at the top, its name in the accent with its trailing
 *  ⋯; the others are bare names on the bar. Nothing runs along a tab's top, and no type icon. */
export function TabPill({
  x,
  y,
  w,
  label,
  active = false,
  locked = false,
  h = 26,
}: {
  x: number;
  y: number;
  w: number;
  label: string;
  active?: boolean;
  locked?: boolean;
  h?: number;
}) {
  const top = y - 4;
  const bottom = y + h + 8;
  const r = 7;
  const mid = (top + bottom) / 2;
  const textX = x + 12 + (locked ? 13 : 0);
  return (
    <g>
      {active && (
        <path
          d={`M${x} ${bottom} V${top + r} a${r} ${r} 0 0 1 ${r} ${-r} H${x + w - r} a${r} ${r} 0 0 1 ${r} ${r} V${bottom} Z`}
          className="fill-white stroke-slate-300"
          strokeWidth={0.75}
        />
      )}
      {locked && (
        <g transform={`translate(${x + 16} ${mid})`}>
          <Padlock tone={active ? 'accent' : 'muted'} />
        </g>
      )}
      <Label
        x={textX}
        y={mid + 1}
        size={11}
        weight={active ? 650 : 500}
        tone={active ? 'accent' : 'body'}
      >
        {label}
      </Label>
      {active && (
        <g>
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={x + w - 18 + i * 5} cy={mid} r={1.4} className="fill-slate-400" />
          ))}
        </g>
      )}
    </g>
  );
}

/** The `+` (Add tab) button after the last tab. */
export function AddTabButton({ x, y, h = 26 }: { x: number; y: number; h?: number }) {
  const cx = x + h / 2;
  const cy = y + h / 2 + 2;
  return (
    <path
      d={`M${cx - 5} ${cy} h10 M${cx} ${cy - 5} v10`}
      className="stroke-slate-500"
      strokeWidth={1.75}
      strokeLinecap="round"
    />
  );
}

/** A folder glyph drawn from its centre, closed or open (the folder tiles in the dialogs). */
export function FolderIcon({ open = false }: { open?: boolean }) {
  if (open) {
    return (
      <g>
        <path
          d="M-8 -5 h5 l2 2 h7 v2 h-14 Z"
          className="fill-slate-200 stroke-slate-500"
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
        <path
          d="M-8 -1 h17 l-2 6.5 h-15 Z"
          className="fill-white stroke-slate-500"
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
      </g>
    );
  }
  return (
    <path
      d="M-8 -5 h5 l2 2 h8 a1 1 0 0 1 1 1 v7 a1 1 0 0 1 -1 1 h-14 a1 1 0 0 1 -1 -1 v-9 a1 1 0 0 1 1 -1 Z"
      className="fill-slate-200 stroke-slate-500"
      strokeWidth={1.4}
      strokeLinejoin="round"
    />
  );
}

/** A folder's colour, as the editor derives it from the name (folder-colour.ts): a pale shelf
 *  behind its tabs, the chip a deeper tint with the stacked folder glyph and the name in the hue. */
export const FOLDER_TONES = {
  rose: {
    shelf: 'fill-rose-50',
    chip: 'fill-rose-100',
    ink: 'fill-rose-700 dark:fill-rose-300',
    stroke: 'stroke-rose-700 dark:stroke-rose-300',
  },
  violet: {
    shelf: 'fill-violet-50',
    chip: 'fill-violet-100',
    ink: 'fill-violet-700 dark:fill-violet-300',
    stroke: 'stroke-violet-700 dark:stroke-violet-300',
  },
} as const;

const FOLDER_OUTLINE =
  'M-8 -5 h5 l2 2 h8 a1 1 0 0 1 1 1 v7 a1 1 0 0 1 -1 1 h-14 a1 1 0 0 1 -1 -1 v-9 a1 1 0 0 1 1 -1 Z';

/** A tab folder's glyph as the chip draws it (FolderStackGlyph): one folder for one tab, two stacked for two, three
 *  for three or more, each behind stepping up and to the right, fainter, and hidden where the ones in front sit (a
 *  backing in the shelf's tint does here what the app's mask does). Centred on (x, y). */
export function FolderStackMark({
  x,
  y,
  count,
  scale,
  stroke,
  backing,
}: {
  x: number;
  y: number;
  count: number;
  scale: number;
  stroke: string;
  backing: string;
}) {
  const layers = Math.max(1, Math.min(3, count));
  const step = 3.5;
  const opacity = [1, 0.6, 0.35];
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {Array.from({ length: layers }, (_, i) => layers - 1 - i).map((k) => (
        <g key={k} transform={`translate(${k * step} ${-k * step})`}>
          {k < layers - 1 ? <path d={FOLDER_OUTLINE} className={backing} strokeWidth={0} /> : null}
          <path
            d={FOLDER_OUTLINE}
            fill="none"
            className={stroke}
            strokeWidth={2.2}
            strokeLinejoin="round"
            opacity={opacity[k]}
          />
        </g>
      ))}
    </g>
  );
}

/** A folder on the bar (TabFolderGroup): a shelf tinted in the folder's colour and shaped like a tab, always there,
 *  holding its header (a folder glyph that stacks one, two or three deep for its tabs, and the name, open or shut) and then whichever of its tabs
 *  show. Shut, only the tab you are on stays beside the header; open, every tab sits after it, in order. */
export function FolderGroup({
  x,
  y,
  name,
  count,
  chipW = 70,
  tabs = [],
  tone = 'rose',
}: {
  x: number;
  y: number;
  name: string;
  count: number;
  chipW?: number;
  tabs?: { label: string; w: number; active?: boolean }[];
  tone?: keyof typeof FOLDER_TONES;
}) {
  const t = FOLDER_TONES[tone];
  const w = chipW + tabs.reduce((s, tab) => s + tab.w + 2, 0) + 2;
  const top = y - 4;
  const bottom = y + 34;
  const r = 7;
  const mid = y + 15;
  const tabsX = x + chipW + 2;
  const layers = Math.min(count, 3) - 1;
  return (
    <g>
      <path
        d={`M${x} ${bottom} V${top + r} a${r} ${r} 0 0 1 ${r} ${-r} H${x + w - r} a${r} ${r} 0 0 1 ${r} ${r} V${bottom} Z`}
        className={t.shelf}
      />
      <FolderStackMark
        x={x + 14}
        y={mid + 0.5}
        scale={0.65}
        count={count}
        stroke={t.stroke}
        backing={t.shelf}
      />
      <Label x={x + 25 + layers * 1.5} y={mid + 1} size={10.5} weight={650} className={t.ink}>
        {name}
      </Label>
      {tabs.map((tab, i) => (
        <TabPill
          key={tab.label}
          x={tabsX + tabs.slice(0, i).reduce((s, t) => s + t.w + 2, 0)}
          y={y}
          w={tab.w}
          label={tab.label}
          active={tab.active}
        />
      ))}
    </g>
  );
}

/** The bottom tab-bar strip: a quiet slate band the tabs stand on. */
export function TabBar({ y, w }: { y: number; w: number }) {
  return (
    <g>
      <rect x={0} y={y} width={w} height={42} className="fill-slate-100" />
      <path d={`M0 ${y} H${w}`} className="stroke-slate-200" strokeWidth={0.75} />
    </g>
  );
}

/** A row in the Organise in Tab Folder list: a tile in the folder's colour, the name over its tab count, a
 *  Current pill on the tab's own folder, and its Edit button at the end (the folder's colour dot and "Edit", which opens
 *  the folder editor). `tone` null draws the No Folder row. */
export function FolderRow({
  x,
  y,
  w,
  name,
  sub,
  tone,
  current = false,
  dashed = false,
}: {
  x: number;
  y: number;
  w: number;
  name: string;
  sub?: string;
  tone: keyof typeof FOLDER_TONES | null;
  current?: boolean;
  dashed?: boolean;
}) {
  const t = tone ? FOLDER_TONES[tone] : null;
  const h = 34;
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={8}
        className={current ? 'fill-brand-50 stroke-brand-400' : 'fill-white stroke-slate-200'}
        strokeWidth={1.25}
        strokeDasharray={dashed ? '4 3' : undefined}
      />
      <rect
        x={x + 7}
        y={y + 6}
        width={22}
        height={22}
        rx={6}
        className={t ? t.chip : 'fill-slate-100'}
      />
      <g transform={`translate(${x + 18} ${y + 17}) scale(0.8)`}>
        {dashed ? (
          <path
            d="M-6 0 h12 M0 -6 v12"
            className="stroke-slate-500"
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        ) : (
          <>
            <FolderIcon />
            {!t && (
              <path d="M-3 -2 l6 6 M3 -2 l-6 6" className="stroke-slate-500" strokeWidth={1.3} />
            )}
          </>
        )}
      </g>
      <Label
        x={x + 38}
        y={sub ? y + 15 : y + 21}
        size={10}
        weight={600}
        tone={current ? 'accent' : 'strong'}
      >
        {name}
      </Label>
      {sub && (
        <Label x={x + 38} y={y + 27} size={9} tone="muted">
          {sub}
        </Label>
      )}
      {current && (
        <>
          <rect
            x={x + w - 100}
            y={y + 10}
            width={44}
            height={14}
            rx={7}
            className="fill-brand-100"
          />
          <Label x={x + w - 78} y={y + 20} anchor="middle" size={8} weight={600} tone="accent">
            Current
          </Label>
        </>
      )}
      {t && (
        <>
          <rect
            x={x + w - 50}
            y={y + 7}
            width={44}
            height={20}
            rx={10}
            className="fill-white stroke-slate-200"
            strokeWidth={1}
          />
          <circle cx={x + w - 39} cy={y + 17} r={4} className={t.ink} />
          <Label x={x + w - 31} y={y + 20.5} size={9} weight={600} tone="strong">
            Edit
          </Label>
        </>
      )}
    </g>
  );
}

/** A format card in the Import / Export dialogs: a small file badge and the format name. */
export function FormatCard({
  x,
  y,
  w = 98,
  title,
  badge,
}: {
  x: number;
  y: number;
  w?: number;
  title: string;
  badge: string;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={34}
        rx={7}
        className="fill-white stroke-slate-200"
        strokeWidth={0.75}
      />
      <rect
        x={x + 6}
        y={y + 9}
        width={36}
        height={16}
        rx={2}
        className="fill-none stroke-slate-300"
        strokeWidth={1.2}
      />
      <Label x={x + 24} y={y + 18} anchor="middle" size={10} weight={600} tone="body">
        {badge}
      </Label>
      <Label x={x + 48} y={y + 18} size={11} weight={700} tone="strong">
        {title}
      </Label>
    </g>
  );
}

/** The tab menu's full-width rows, in groups parted by a hairline: one entry per row, `null` for
 *  a separator. `highlight` tints one row as if under the pointer. */
export function MenuRowList({
  x,
  y,
  w,
  rows,
  highlight,
}: {
  x: number;
  y: number;
  w: number;
  rows: (string | null)[];
  highlight?: string;
}) {
  let cy = y;
  const out: ReactNode[] = [];
  rows.forEach((r, i) => {
    if (r === null) {
      out.push(
        <line
          key={`sep-${i}`}
          x1={x}
          y1={cy + 4}
          x2={x + w}
          y2={cy + 4}
          className="stroke-slate-200"
          strokeWidth={0.75}
        />,
      );
      cy += 8;
      return;
    }
    const on = r === highlight;
    out.push(
      <g key={r}>
        {on ? (
          <rect x={x + 4} y={cy} width={w - 8} height={18} rx={4} className="fill-brand-50" />
        ) : null}
        <rect
          x={x + 12}
          y={cy + 5}
          width={8}
          height={8}
          rx={2}
          className={on ? 'fill-none stroke-brand-500' : 'fill-none stroke-slate-300'}
          strokeWidth={1.2}
        />
        <Label
          x={x + 28}
          y={cy + 9.5}
          size={10}
          weight={on ? 600 : 400}
          tone={on ? 'accent' : 'body'}
        >
          {r}
        </Label>
      </g>,
    );
    cy += 18;
  });
  return <g>{out}</g>;
}
