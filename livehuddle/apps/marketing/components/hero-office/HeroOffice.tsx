// The landing hero's office (docs/specs/019-marketing/marketing-site.md "Hero"): a Space seen as the 3D view's camera
// sees it, the team in it, walking between the desks, the coffee machine and the stand-up. A server component with
// no script: the room is drawn here, the furniture is the editor's own (drawings made by its renderer,
// public/hero/office-*.svg, see lib/hero-office-art.test.tsx), the characters are SVG and the motion is CSS keyframes
// on transform and opacity, written from the scene file (./motion). Reduced motion settles everyone at a stop.

import './hero-office.css';
import { Figure } from './Figure';
import {
  bubbleBox,
  CHIP_PX,
  idOf,
  lines,
  NAME_PX,
  placeAt,
  SAY_PX,
  sayCss,
  textWidth,
  walkerCss,
  type Line,
} from './motion';
import {
  CAST,
  FIGURE_HEIGHT,
  FIGURE_UNITS,
  FLOOR,
  headTop,
  LOOP,
  STAGE,
  type Character,
  type Pose,
} from './scene';

/** Where each furniture drawing is served from. */
export const OFFICE_ART_HREF = (layer: 'rugs' | 'back' | 'front') => `/hero/office-${layer}.svg`;

const UNIT = FIGURE_HEIGHT / FIGURE_UNITS;

// --- Name chips and bubbles, as the editor draws a peer's ------------------------------------------------------

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** The ink a chip's words take on its colour: white where it reads at AA, the dark ink where it does not. */
export const chipInk = (colour: string) =>
  1.05 / (luminance(colour) + 0.05) >= 4.5 ? '#ffffff' : '#020617';

function Chip({ person, top }: { person: Character; top: number }) {
  const text = person.status ? `${person.name} · ${person.status}` : person.name;
  const w = textWidth(text, CHIP_PX) + 12;
  return (
    <g transform={`translate(0 ${-top})`}>
      <rect x={-w / 2} y={-16} width={w} height={15} rx={4} fill={person.colour} />
      <text
        x={0}
        y={-5.2}
        fontSize={CHIP_PX}
        fontWeight={600}
        textAnchor="middle"
        fill={chipInk(person.colour)}
      >
        {text}
      </text>
    </g>
  );
}

/** A line said over a character's head, in the editor's bubble look: a card edged in their colour, their name under. */
function Bubble({ line }: { line: Line }) {
  const { left, top, width: w, height: h, tail } = bubbleBox(line);
  const { person } = line;
  return (
    <g className={`hh-say hh-say-${line.id}`}>
      <g transform={`translate(${left} ${top})`}>
        <path
          className="hh-bubble"
          stroke={person.colour}
          strokeWidth={1.5}
          d={`M8 0H${w - 8}Q${w} 0 ${w} 8V${h - 8}Q${w} ${h} ${w - 8} ${h}H${tail + 6}L${tail} ${h + 6}L${tail - 6} ${h}H8Q0 ${h} 0 ${h - 8}V8Q0 0 8 0Z`}
        />
        <text x={10} y={17} fontSize={SAY_PX} fontWeight={500} className="hh-say-text">
          {line.text}
        </text>
        <text x={10} y={29} fontSize={NAME_PX} fontWeight={600} fill={person.colour}>
          {person.name}
        </text>
      </g>
    </g>
  );
}

// --- The room ----------------------------------------------------------------------------------------------------

const { width: W, height: H } = STAGE;
const { backY, frontY, backInset: IN } = FLOOR;

/** The floor's tiles: rows closer together toward the back, columns running to the back wall. */
function floorTiles(): string {
  const rows = 8;
  const cols = 14;
  let d = '';
  for (let i = 1; i < rows; i++) {
    const t = i / rows;
    // Rows bunch toward the back: a perspective's foreshortening.
    const y = backY + (frontY - backY) * (t * t * 0.45 + t * 0.55);
    const inset = IN * (1 - (y - backY) / (frontY - backY));
    d += `M${Math.round(inset)} ${Math.round(y)}H${Math.round(W - inset)}`;
  }
  for (let i = 1; i < cols; i++) {
    const t = i / cols;
    d += `M${Math.round(IN + (W - 2 * IN) * t)} ${backY}L${Math.round(W * t)} ${frontY}`;
  }
  return d;
}

// The back wall's windows: where they stand, clear of what leans on the wall.
// Where the side walls' tops meet the stage's edges: a wall's height at the front of the room.
const SIDE_TOP = 330;

const WINDOWS = [
  { x: 372, w: 150 },
  { x: 1000, w: 70 },
] as const;

function Room() {
  return (
    <g>
      {/* The side walls, coming toward you, their tops capped as the 3D view caps a wall. */}
      <path className="hh-wall-side" d={`M${IN} 0V${backY}L0 ${frontY}V${SIDE_TOP}Z`} />
      <path className="hh-wall-side" d={`M${W - IN} 0V${backY}L${W} ${frontY}V${SIDE_TOP}Z`} />
      <path className="hh-cap" d={`M${IN} 0L0 ${SIDE_TOP}M${W - IN} 0L${W} ${SIDE_TOP}`} />
      <rect className="hh-wall" x={IN} y={0} width={W - 2 * IN} height={backY} />
      {WINDOWS.map(({ x, w }) => (
        <g key={x}>
          <rect className="hh-sky" x={x} y={16} width={w} height={62} rx={2} />
          <path
            className="hh-frame"
            d={`M${x} 16h${w}v62h${-w}ZM${x + w / 2} 16v62M${x} 47h${w}`}
          />
          <rect className="hh-sill" x={x - 5} y={77} width={w + 10} height={5} rx={1.5} />
        </g>
      ))}
      <rect className="hh-trim" x={IN} y={backY - 7} width={W - 2 * IN} height={7} />
      <path className="hh-floor" d={`M${IN} ${backY}H${W - IN}L${W} ${frontY}H0Z`} />
      <path className="hh-tiles" d={floorTiles()} />
      {/* The light from the windows, laid on the floor. */}
      <path className="hh-sunlight" d={`M372 ${backY}h150l70 130h-290Z`} />
      <path className="hh-floor-shade" d={`M${IN} ${backY}H${W - IN}L${W} ${frontY}H0Z`} />
    </g>
  );
}

/** The low wall along the front, over everyone's feet at the front of the room. */
function FrontWall() {
  return (
    <g>
      <rect className="hh-lip-top" x={0} y={frontY} width={W} height={7} />
      <rect className="hh-lip" x={0} y={frontY + 7} width={W} height={H - frontY - 7} />
    </g>
  );
}

// --- The team ----------------------------------------------------------------------------------------------------

const restOf = (c: Character) =>
  c.kind === 'walk' ? { x: c.stops[0]!.x, y: c.stops[0]!.y, face: c.stops[0]!.face ?? 1 } : c;

function Person({ person }: { person: Character }) {
  const pose: Pose = person.kind === 'walk' ? 'stand' : person.pose;
  const { x, y } = restOf(person);
  const face = person.kind === 'walk' ? (person.stops[0]!.face ?? 1) : (person.face ?? 1);
  return (
    <g
      className={`hh-person ${person.kind === 'walk' ? `hh-walker hh-${idOf(person)}` : ''}`}
      style={{ transform: placeAt(x, y) }}
    >
      <g className="hh-turn" style={{ transform: `scaleX(${face})` }}>
        <g transform={`scale(${UNIT})`}>
          <Figure look={person.look} pose={pose} />
        </g>
      </g>
      <Chip person={person} top={headTop(pose) + 4} />
    </g>
  );
}

/** The scene's keyframes, written once on the server. */
export function officeCss(): string {
  const walks = CAST.flatMap((c) => (c.kind === 'walk' ? [walkerCss(c, idOf(c))] : []));
  const says = lines().map((l) => sayCss(l.id, l.at, l.for));
  return `.hh-stage{--hh-loop:${LOOP}s}${walks.join('')}${says.join('')}`;
}

// The line shown when nothing moves (reduced motion): the stand-up's opener.
const STILL_LINE = 'sam-0';

export function HeroOffice({ className = '' }: { className?: string }) {
  const said = lines();
  // Further back first, so someone nearer stands in front.
  const people = [...CAST].sort((a, b) => restOf(a).y - restOf(b).y);
  return (
    <div aria-hidden className={`hh-stage ${className}`}>
      <style>{officeCss()}</style>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        className="block h-auto w-full"
        fontFamily="inherit"
      >
        <defs>
          <linearGradient id="hh-round" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#ffffff" stopOpacity={0.28} />
            <stop offset="0.42" stopColor="#ffffff" stopOpacity={0} />
            <stop offset="0.62" stopColor="#0f172a" stopOpacity={0} />
            <stop offset="1" stopColor="#0f172a" stopOpacity={0.26} />
          </linearGradient>
          <linearGradient id="hh-sky" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" className="hh-sky-top" />
            <stop offset="1" className="hh-sky-foot" />
          </linearGradient>
          <linearGradient id="hh-shade" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#0f172a" stopOpacity={0.1} />
            <stop offset="0.5" stopColor="#0f172a" stopOpacity={0} />
          </linearGradient>
        </defs>
        <Room />
        <image
          className="hh-rugs"
          href={OFFICE_ART_HREF('rugs')}
          x={0}
          y={0}
          width={W}
          height={H}
        />
        <image href={OFFICE_ART_HREF('back')} x={0} y={0} width={W} height={H} />
        {people.map((p) => (
          <Person key={p.name} person={p} />
        ))}
        <image href={OFFICE_ART_HREF('front')} x={0} y={0} width={W} height={H} />
        <FrontWall />
        {said.map((l) => (
          <g key={l.id} className={l.id === STILL_LINE ? 'hh-still' : undefined}>
            <Bubble line={l} />
          </g>
        ))}
      </svg>
    </div>
  );
}
