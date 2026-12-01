// Explorer Home illustration (each product's liveworkspace/docs/specs/017-help/help-centre.md): the dashboard, with
// Continue and Pinned across the top, Recent in the main column and Inbox, Live Now and Most Used in the side column.
// Drawn from the real labels in the shared Explorer's HomeDashboard. Composed from the shared primitives, so the house
// style holds. A product names its own items.

import { appSamples } from '../app-samples';
import { Label, Scene } from '../primitives';

// --- Local parts -------------------------------------------------------------

/** One dashboard panel: a white card with its heading. */
function Panel({
  x,
  y,
  w,
  h,
  title,
  aside,
  dot = false,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  aside?: string;
  /** Live Now's red dot before the title. */
  dot?: boolean;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={8}
        className="fill-white stroke-slate-200"
        strokeWidth={0.75}
      />
      {dot ? <circle cx={x + 11} cy={y + 11} r={2.5} className="fill-red-500" /> : null}
      <Label x={x + (dot ? 17 : 8)} y={y + 14} size={9} weight={700} tone="strong">
        {title}
      </Label>
      {aside ? (
        <Label x={x + w - 8} y={y + 14} size={7.5} weight={600} tone="accent" anchor="end">
          {aside}
        </Label>
      ) : null}
    </g>
  );
}

/** An item's preview: a soft frame with two lines inside, the item's drawing standing in. */
function Preview({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={4}
        className="fill-slate-50 stroke-slate-200"
        strokeWidth={0.75}
      />
      <rect
        x={x + w * 0.2}
        y={y + h * 0.35}
        width={w * 0.6}
        height={2}
        rx={1}
        className="fill-slate-200"
      />
      <rect
        x={x + w * 0.2}
        y={y + h * 0.55}
        width={w * 0.4}
        height={2}
        rx={1}
        className="fill-slate-200"
      />
    </g>
  );
}

/** Plain names that fit any app, after its own samples run out. */
const EXTRA = [
  'Kick-off',
  'Budget',
  'Hiring',
  'Q3 Goals',
  'Weekly Sync',
  'Vendors',
  'Offsite',
  'Pricing',
];

/** Home's dashboard (HomeDashboard): Continue (the item last opened or made, its preview large, Continue under its
 *  name) and Pinned (six places, three by two, one still empty and dashed) across the top; under them Recent's cards
 *  in the main column, and the side column's Inbox, Live Now (a red dot, who edited) and Most Used (ranked rows,
 *  each with its 14-day chart). */
export function HomeOverview({ recent }: { recent?: readonly string[] }) {
  const { work } = appSamples();
  // Each item shows once on Home, so every place draws its own: the app's sample names, then plain ones, no repeats.
  const pool = [...new Set([...(recent ?? []), ...work.slice(4), ...work.slice(0, 4), ...EXTRA])];
  const current = pool[0] ?? 'Roadmap';
  const cards = pool.slice(1, 7);
  const pins = pool.slice(7, 12);
  const liveName = pool[12] ?? 'Launch';
  const used = pool.slice(13, 16);
  const short = (name: string, max: number) =>
    name.length > max ? `${name.slice(0, max - 1)}…` : name;
  // Each Most Used row's 14 days, 0 to 3 opens a day: a fixed pattern, so the drawing never changes between builds.
  const days = [
    [0, 1, 2, 0, 3, 2, 1, 3, 2, 3, 1, 2, 3, 3],
    [1, 0, 0, 2, 1, 0, 2, 1, 0, 1, 2, 0, 1, 2],
    [0, 0, 1, 0, 0, 1, 0, 2, 1, 0, 0, 1, 1, 0],
  ];
  const main = { x: 16, w: 252 };
  const side = { x: 276, w: 128 };
  return (
    <Scene w={420} h={298} bg="plain">
      {/* Continue. */}
      <Panel x={main.x} y={12} w={main.w} h={104} title="Continue" />
      <Preview x={main.x + 8} y={35} w={112} h={73} />
      <Label x={main.x + 130} y={50} size={7.5} tone="muted">
        Opened 8 min ago
      </Label>
      <Label x={main.x + 130} y={64} size={11} weight={700} tone="strong">
        {current}
      </Label>
      <Label x={main.x + 130} y={77} size={8} tone="muted">
        Design Team
      </Label>
      <rect x={main.x + 130} y={86} width={52} height={16} rx={5} className="fill-brand-600" />
      <Label x={main.x + 156} y={97} size={8} weight={700} tone="onAccent" anchor="middle">
        Continue
      </Label>
      {/* Pinned: five used, one dashed place. */}
      <Panel x={side.x} y={12} w={side.w} h={104} title="Pinned" aside="5 of 6" />
      {Array.from({ length: 6 }, (_, i) => {
        const px = side.x + 8 + (i % 3) * 38;
        const py = 35 + Math.floor(i / 3) * 39;
        const name = pins[i];
        return name ? (
          <g key={i}>
            <Preview x={px} y={py} w={36} h={24} />
            <Label x={px + 1} y={py + 32} size={6} weight={600} tone="body">
              {short(name, 9)}
            </Label>
          </g>
        ) : (
          <rect
            key={i}
            x={px}
            y={py}
            width={36}
            height={31}
            rx={4}
            className="fill-none stroke-slate-300"
            strokeWidth={0.75}
            strokeDasharray="2 2"
          />
        );
      })}
      {/* The main column: Recent's cards. */}
      <Panel x={main.x} y={124} w={main.w} h={162} title="Recent" aside="See All" />
      {cards.map((name, i) => {
        const cx = main.x + 8 + (i % 3) * 80;
        const cy = 151 + Math.floor(i / 3) * 67;
        return (
          <g key={`${name}-${i}`}>
            <Preview x={cx} y={cy} w={76} h={38} />
            <Label x={cx + 2} y={cy + 48} size={7.5} weight={600} tone="body">
              {short(name, 16)}
            </Label>
            <Label x={cx + 2} y={cy + 57} size={6.5} tone="muted">
              {['Opened 1 hour ago', 'Opened 3 hours ago', 'Made yesterday'][i % 3]}
            </Label>
          </g>
        );
      })}
      {/* The side column: Inbox, Live Now, Most Used. */}
      <Panel x={side.x} y={124} w={side.w} h={42} title="Inbox" aside="2 new" />
      <circle cx={side.x + 13} cy={152} r={4.5} className="fill-brand-200" />
      <Label x={side.x + 22} y={155} size={7} tone="body">
        Priya mentioned you
      </Label>
      <Panel x={side.x} y={172} w={side.w} h={48} title="Live Now" dot />
      <Label x={side.x + 8} y={200} size={7.5} weight={600} tone="body">
        {short(liveName, 20)}
      </Label>
      <Label x={side.x + 8} y={210} size={6.5} tone="muted">
        Sam edited 2 min ago
      </Label>
      <Panel x={side.x} y={226} w={side.w} h={60} title="Most Used" />
      {used.map((name, i) => {
        const ry = 252 + i * 12;
        return (
          <g key={name}>
            <Label x={side.x + 8} y={ry + 3} size={6.5} weight={700} tone="muted">
              {i + 1}
            </Label>
            <Label x={side.x + 16} y={ry + 3} size={6.5} weight={600} tone="body">
              {short(name, 10)}
            </Label>
            {(days[i] ?? []).map((n, d) => (
              <rect
                key={d}
                x={side.x + 64 + d * 4}
                y={ry - 1}
                width={3}
                height={3}
                rx={0.75}
                className={
                  ['fill-slate-200', 'fill-brand-200', 'fill-brand-400', 'fill-brand-600'][n]
                }
              />
            ))}
          </g>
        );
      })}
    </Scene>
  );
}
