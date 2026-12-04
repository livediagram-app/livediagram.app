import type { ReactElement } from 'react';
import type { TemplateKind } from '@livediagram/templates';
import { Pop, PopDot } from '@liveworkspace/template-previews/story-parts';

// Group 28: the template gaps batch (docs/specs/008-canvas/canvas-and-palette.md "Templates"): the Lean Canvas,
// Porter's Five Forces and the Use Case Diagram, each drawn small as it opens, with a hover story of what it is for.
// Static SVG preview tiles, one branch per TemplateKind; TemplatePreview chains the groups with ??. Pure drawing: no
// builder or data import.

const INK = 'rgb(51 65 85)';
const LINE = 'rgb(100 116 139)';

// A canvas block's pale fill, its border and its sticky, as the builders' hues.
const BLUE = ['rgb(219 234 254)', 'rgb(147 197 253)', 'rgb(186 230 253)'] as const;
const AMBER = ['rgb(254 243 199)', 'rgb(245 158 11)', 'rgb(253 230 138)'] as const;
const GREEN = ['rgb(220 252 231)', 'rgb(134 239 172)', 'rgb(187 247 208)'] as const;
const VIOLET = ['rgb(237 233 254)', 'rgb(196 181 253)', 'rgb(221 214 254)'] as const;
const ROSE = ['rgb(255 228 230)', 'rgb(190 18 60)', 'rgb(254 205 211)'] as const;
const RATING = { high: 'rgb(190 18 60)', medium: 'rgb(180 83 9)', low: 'rgb(21 128 61)' } as const;

type Hue = readonly [string, string, string];

function Block({
  x,
  y,
  w,
  h,
  hue,
  thick,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  hue: Hue;
  thick?: boolean;
}) {
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx="1"
      fill={hue[0]}
      stroke={hue[1]}
      strokeWidth={thick ? 1.1 : 0.6}
    />
  );
}

export function templatePreviewGroup28(kind: TemplateKind): ReactElement | null {
  switch (kind) {
    case 'lean-canvas': {
      // Maurya's nine blocks in the Business Model Canvas's grammar: Product blue on the left, the promise amber
      // (thick-bordered) in the middle, Market green on the right, the three tall blocks ending in their companion
      // box under a rule. Hover story: the canvas fills in Maurya's order, problem, customers, promise, solution.
      const tall: [number, Hue][] = [
        [4, BLUE],
        [33.2, AMBER],
        [62.4, GREEN],
      ];
      const halves: [number, Hue][] = [
        [18.6, BLUE],
        [47.8, GREEN],
      ];
      return (
        <svg width="76" height="46" viewBox="0 0 80 50" aria-hidden>
          <rect x="4" y="2.5" width="22" height="2.6" rx="0.6" fill={INK} />
          {[BLUE, AMBER, GREEN].map((hue, i) => (
            <rect
              key={hue[1]}
              x={56 + i * 7}
              y="2.5"
              width="6"
              height="2.6"
              rx="1.3"
              fill={hue[1]}
            />
          ))}
          {tall.map(([x, hue]) => (
            <g key={x}>
              <Block x={x} y={8} w={13.6} h={27} hue={hue} thick={hue === AMBER} />
              <line x1={x + 1.5} y1="28" x2={x + 12.1} y2="28" stroke={hue[1]} strokeWidth="0.5" />
              <rect x={x + 1.5} y="29.5" width="10.6" height="3.8" rx="0.4" fill={hue[2]} />
            </g>
          ))}
          {halves.map(([x, hue]) =>
            [8, 22].map((y) => <Block key={`${x}-${y}`} x={x} y={y} w={13.6} h={13} hue={hue} />),
          )}
          <rect x="35" y="11.5" width="10" height="7" rx="0.4" fill={AMBER[2]} />
          <Block x={4} y={36.5} w={35.5} h={10} hue={BLUE} />
          <Block x={40.5} y={36.5} w={35.5} h={10} hue={GREEN} />
          {[
            [5.5, 11.5, BLUE[2], 1000],
            [63.9, 11.5, GREEN[2], 1300],
            [34.7, 20.5, AMBER[2], 1600],
            [20.1, 11.5, BLUE[2], 1900],
            [49.3, 25.5, GREEN[2], 2200],
          ].map(([x, y, fill, at]) => (
            <Pop
              key={at as number}
              at={at as number}
              x={x as number}
              y={y as number}
              width="10.6"
              height="4.5"
              rx="0.4"
              fill={fill as string}
            />
          ))}
        </svg>
      );
    }
    case 'five-forces': {
      // Rivalry at the centre (rose, thick), the four outside forces around it in a plus with arrows pressing in,
      // the rating key top left and the market card top right, the moves strip beneath. Hover story: each force
      // gets its rating chip, the strongest first, then the moves are written.
      const forces: { x: number; y: number; hue: Hue; centre?: boolean }[] = [
        { x: 29, y: 15.5, hue: ROSE, centre: true },
        { x: 29, y: 2.5, hue: VIOLET },
        { x: 6, y: 15.5, hue: BLUE },
        { x: 52, y: 15.5, hue: GREEN },
        { x: 29, y: 28.5, hue: AMBER },
      ];
      return (
        <svg width="76" height="46" viewBox="0 0 80 50" aria-hidden>
          {forces.map((f) => (
            <g key={`${f.x}-${f.y}`}>
              <Block x={f.x} y={f.y} w={22} h={10.5} hue={f.hue} thick={f.centre} />
              {[0, 1, 2].map((n) => (
                <rect
                  key={n}
                  x={f.x + 1.5 + n * 6.6}
                  y={f.y + 5}
                  width="5.8"
                  height="4"
                  rx="0.4"
                  fill={f.hue[2]}
                />
              ))}
            </g>
          ))}
          <path
            d="M40 13 L40 15.3 M40 41.2 L40 39.2 M28 20.75 L28.8 20.75 M52 20.75 L51.2 20.75"
            fill="none"
            stroke={LINE}
            strokeWidth="1"
          />
          <polygon points="38.6,13.6 41.4,13.6 40,15.4" fill={LINE} />
          <polygon points="38.6,40.4 41.4,40.4 40,38.6" fill={LINE} />
          {/* The key's three chips and the market card. */}
          {[RATING.high, RATING.medium, RATING.low].map((fill, i) => (
            <rect key={fill} x="6" y={3 + i * 3.2} width="6" height="2.2" rx="1.1" fill={fill} />
          ))}
          <rect
            x="52"
            y="3"
            width="22"
            height="9"
            rx="0.8"
            fill="white"
            stroke="rgb(203 213 225)"
            strokeWidth="0.5"
          />
          <rect x="54" y="5" width="12" height="1.6" rx="0.4" fill={INK} />
          <rect x="54" y="8" width="17" height="1" rx="0.4" fill="rgb(148 163 184)" />
          <rect
            x="6"
            y="43"
            width="68"
            height="5"
            rx="0.8"
            fill="rgb(248 250 252)"
            stroke="rgb(148 163 184)"
            strokeWidth="0.7"
          />
          {[
            [44.5, 16.6, RATING.high, 900],
            [67.5, 16.6, RATING.high, 1150],
            [44.5, 3.6, RATING.medium, 1400],
            [44.5, 29.6, RATING.medium, 1650],
            [21.5, 16.6, RATING.low, 1900],
          ].map(([x, y, fill, at]) => (
            <Pop
              key={at as number}
              at={at as number}
              x={x as number}
              y={y as number}
              width="5"
              height="2"
              rx="1"
              fill={fill as string}
            />
          ))}
          {[0, 1, 2].map((i) => (
            <Pop
              key={i}
              at={2300 + i * 200}
              x={8 + i * 22.5}
              y={44.6}
              width="19"
              height="1.8"
              rx="0.4"
              fill={LINE}
            />
          ))}
        </svg>
      );
    }
    case 'use-case-diagram': {
      // The system boundary with nine use-case ovals in three columns, stick-figure actors outside it (the customer
      // left, the restaurant and courier right), the payment provider's «system» box beneath, plain associations
      // and dashed «include» arrows. Hover story: the customer places an order and its included steps light up.
      const cols = [27, 40, 53];
      const rows = [12, 22, 32];
      const figure = (x: number, y: number) => (
        <g key={`${x}-${y}`} stroke={INK} strokeWidth="0.7" fill="none">
          <circle cx={x} cy={y} r="1.6" />
          <path
            d={`M${x} ${y + 1.6} L${x} ${y + 5.6} M${x - 2.4} ${y + 3.2} L${x + 2.4} ${y + 3.2} M${x} ${y + 5.6} L${x - 2} ${y + 8.6} M${x} ${y + 5.6} L${x + 2} ${y + 8.6}`}
          />
        </g>
      );
      return (
        <svg width="76" height="46" viewBox="0 0 80 50" aria-hidden>
          <rect
            x="19"
            y="4"
            width="42"
            height="34"
            rx="1.2"
            fill="rgb(241 245 249)"
            stroke={LINE}
            strokeWidth="0.7"
          />
          <rect x="21" y="5.6" width="12" height="1.6" rx="0.4" fill={INK} />
          <path
            d="M11 20 L21.5 12 M11 21 L21.5 22 M11 22 L21.5 32 M69 17 L58.5 12 M69 18 L58.5 22 M69 32 L58.5 32 M40 34.6 L40 41"
            fill="none"
            stroke={LINE}
            strokeWidth="0.6"
          />
          <path
            d="M27 19.4 L34.5 12 M27 24.6 L34.5 32 M53 19.4 L45.5 12"
            fill="none"
            stroke={LINE}
            strokeWidth="0.6"
            strokeDasharray="1.2 0.8"
          />
          {cols.map((x) =>
            rows.map((y) => (
              <ellipse
                key={`${x}-${y}`}
                cx={x}
                cy={y}
                rx="5.6"
                ry="2.6"
                fill={x === 27 && y === 22 ? 'rgb(224 242 254)' : 'white'}
                stroke="rgb(14 165 233)"
                strokeWidth="0.6"
              />
            )),
          )}
          {figure(8, 15)}
          {figure(72, 12)}
          {figure(72, 27)}
          <rect
            x="33"
            y="41"
            width="14"
            height="6"
            rx="0.6"
            fill="white"
            stroke={LINE}
            strokeWidth="0.6"
          />
          <rect x="35.5" y="43.4" width="9" height="1.2" rx="0.4" fill={LINE} />
          {[
            [27, 22, 1000],
            [40, 12, 1400],
            [40, 32, 1800],
            [40, 44, 2200],
          ].map(([cx, cy, at]) => (
            <PopDot key={at} at={at!} cx={cx} cy={cy} r="1.2" fill="rgb(14 165 233)" />
          ))}
        </svg>
      );
    }
    default:
      return null;
  }
}
