// The landing hero's stage (docs/specs/019-marketing/marketing-site.md "Hero"): the band is a Space's floor, the
// office furniture round its edges and the team walking about it, stopping in small groups to talk. Everything is
// drawn by Real 3D itself (scripts/hero-3d.mjs runs the editor's own engine): each piece is its model from one
// furniture atlas, a rug the editor's flat drawing tilted as the 3D view tilts its floor, and every character a film
// strip, its row of the cast atlas. The generated keyframes (app/hero-scenes/space-floor.generated.css) move them, so
// the hero adds no JavaScript. A server component; the two stylesheets are imported here, so only the page with the
// hero loads them.

import type { CSSProperties } from 'react';
import '../app/hero-scenes/space-floor.css';
import '../app/hero-scenes/space-floor.generated.css';
import {
  BACK_ROW_SPAN,
  FLOOR_ONLY,
  FLOOR_STAGES,
  HERO_CAST_HREF,
  HERO_FURNITURE_HREF,
  onBackRow,
  type FloorStage,
  type Walker,
} from './hero-space-floor-cast';
import atlas from './hero-3d.generated.json';
import { identityPaint } from './avatar-chip';
import {
  BUBBLE_HEIGHT,
  FRAME,
  bubbleBox,
  castKeys,
  chipTopOf,
  floorClass,
  timelineOf,
} from './hero-space-floor-motion';
import { SPACE_TILT_CSS } from './hero-space-tilt';

const stageOf = (key: FloorStage['key']) => FLOOR_STAGES.find((s) => s.key === key)!;

// Which widths a walker shows at: a wide-stage walker with a floor path of its own walks it below lg instead
// (FLOOR_ONLY, space-floor.css), so the two are never both shown.
type Shown = 'hsf-lg-only' | 'hsf-below-lg' | '';
type Placed = { stage: FloorStage; walker: Walker; shown: Shown };

/** One character: its film strip (its row of the cast atlas) in a one-still window, its feet on the box's origin. */
function Character({ stage, walker, shown }: Placed) {
  const row = atlas.rows.indexOf(walker.name);
  return (
    <div
      className={`hsf-walker ${floorClass(stage, walker)} ${shown}`.trimEnd()}
      style={{ zIndex: Math.round(walker.from.y) }}
    >
      <div
        className="hsf-frame"
        style={{ left: -FRAME.feetX, top: -FRAME.feetY, width: FRAME.width, height: FRAME.height }}
      >
        <div
          className={`hsf-strip ${floorClass(stage, walker, 'strip')}`}
          style={{
            width: FRAME.width * castKeys(walker.name).length,
            height: FRAME.height,
            backgroundImage: `url(${HERO_CAST_HREF})`,
            backgroundSize: `${atlas.sizes.cast[0]}px ${atlas.sizes.cast[1]}px`,
            backgroundPosition: `0 ${-row * FRAME.height}px`,
          }}
        />
      </div>
      {/* Over the head, in the person's colour, as Avatar mode draws a peer's chip (avatar-chip.tsx). */}
      <span
        className="hsf-chip bg-(--identity) text-(--identity-ink) dark:bg-(--identity-deep) dark:text-white"
        style={{ ...identityPaint(walker.colour), top: chipTopOf(walker) }}
      >
        {/* The name's cap band, not its line box, sits on the chip's middle (optical-alignment.md). */}
        <span className="text-optical-line">{walker.name}</span>
      </span>
    </div>
  );
}

type Placement = { key: string; x: number; y: number };
const places = atlas.pieces as Record<
  string,
  { x: number; y: number; width: number; height: number; ax: number; ay: number }
>;
const flats = atlas.flat as Record<
  string,
  { width: number; height: number; light: string; dark: string }
>;

/** A drawing as a CSS image, inline, so a rug costs no request of its own. */
const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

/**
 * One piece where it stands: its model from the furniture atlas, its middle on the piece's place; or a rug, the
 * editor's flat drawing of it tilted as the 3D view tilts its floor. Stacked by how far forward it stands.
 */
function Piece({ place }: { place: Placement }) {
  const flat = flats[place.key];
  if (flat)
    return (
      <div
        className="hsf-rug"
        style={{
          left: place.x - flat.width / 2,
          top: place.y - flat.height / 2,
          width: flat.width,
          height: flat.height,
          transform: SPACE_TILT_CSS,
        }}
      >
        {/* The editor's own flat drawing (scripts/hero-3d-request.ts), as a picture: no markup is injected. */}
        <span className="hsf-rug-art dark:hidden" style={{ backgroundImage: svgUrl(flat.light) }} />
        <span
          className="hsf-rug-art hidden dark:block"
          style={{ backgroundImage: svgUrl(flat.dark) }}
        />
      </div>
    );
  const at = places[place.key];
  if (!at) return null;
  return (
    <div
      className="hsf-piece"
      style={{
        left: place.x - at.ax,
        top: place.y - at.ay,
        width: at.width,
        height: at.height,
        zIndex: Math.round(place.y),
        backgroundImage: `url(${HERO_FURNITURE_HREF})`,
        backgroundSize: `${atlas.sizes.furniture[0]}px ${atlas.sizes.furniture[1]}px`,
        backgroundPosition: `${-at.x}px ${-at.y}px`,
      }}
    />
  );
}

/** Each line the character says, in the editor's bubble look, over where it stands as it says it. */
function Bubbles({ stage, walker, shown }: Placed) {
  return timelineOf(walker)
    .filter((seg) => seg.say)
    .map((seg, i) => {
      const box = bubbleBox(stage, walker, seg);
      return (
        <div
          key={seg.say}
          className={`hsf-say ${floorClass(stage, walker, `say-${i}`)} ${shown}`.trimEnd()}
          style={
            {
              left: seg.to.x + box.left,
              top: seg.to.y + box.top,
              width: box.width,
              height: BUBBLE_HEIGHT,
              '--hsf-edge': walker.colour,
              '--hsf-tail': `${box.tail}px`,
            } as CSSProperties
          }
        >
          <span className="hsf-say-text">{seg.say}</span>
          <span className="hsf-say-name" style={{ color: walker.colour }}>
            {walker.name}
          </span>
        </div>
      );
    });
}

/**
 * A stage, 1:1 in px: the furniture, the characters further back first, then every bubble over them all. The wide
 * stage also holds its floor paths (FLOOR_ONLY), shown below lg in place of the walkers they stand in for. `part`
 * splits the wide stage's characters: the back row's players live on its own layer (HeroSpaceBackRow), the rest on
 * the stage.
 */
export function HeroSpaceFloor({
  stage: key,
  className,
  part = 'stage',
  top,
}: {
  stage: Exclude<FloorStage['key'], 'floor'>;
  className: string;
  part?: 'stage' | 'back';
  top?: number;
}) {
  const stage = stageOf(key);
  const back = part === 'back';
  const twins = key === 'wide' && !back ? FLOOR_ONLY.cast : [];
  const cast: Placed[] = [
    ...stage.cast
      .filter((walker) => key !== 'wide' || onBackRow(walker) === back)
      .map((walker) => ({
        stage,
        walker,
        shown: (walker.floorBeats ? 'hsf-lg-only' : '') as Shown,
      })),
    ...twins.map((walker) => ({ stage: FLOOR_ONLY, walker, shown: 'hsf-below-lg' as Shown })),
  ].sort((a, b) => a.walker.from.y - b.walker.from.y);
  return (
    // Decorative and in motion (aria-hidden), so the optical audit skips it: a moving chip's text lands on a
    // different sub-pixel each frame. The chips still centre their names (text-optical-line, #1273).
    <div
      aria-hidden
      data-optical-ignore
      className={`hsf-stage pointer-events-none select-none ${className}`}
      style={{ width: stage.width, height: stage.height, top }}
    >
      {/* The back row's pieces on its own layer, the rest on the stage (a piece's place is its middle). A browser
          fetches an atlas only for an element it draws, so a hidden stage costs nothing. */}
      {(atlas.stages as Record<string, Placement[]>)
        [key]!.filter((place) => key !== 'wide' || place.y < BACK_ROW_SPAN.foot === back)
        .map((place, i) => (
          <Piece key={`${place.key}-${i}`} place={place} />
        ))}
      {cast.map((placed) => (
        <Character key={`${placed.stage.key}-${placed.walker.name}`} {...placed} />
      ))}
      {cast.map((placed) => (
        <Bubbles key={`${placed.stage.key}-${placed.walker.name}`} {...placed} />
      ))}
    </div>
  );
}

/**
 * The wide stage, its foot on the band's foot and centred, from `sm` up, its floor alone below `lg` (space-floor.css);
 * a phone has its own (HeroSpacePhone).
 */
export function HeroSpaceStage() {
  return (
    <HeroSpaceFloor
      stage="wide"
      className="hsf-floor-only absolute bottom-0 left-1/2 -translate-x-1/2 max-sm:hidden"
    />
  );
}

/**
 * The back of the office: a window onto the wide stage's y 144..324 (its drawing and its two players), its own layer
 * so it shows whole or not at all (space-floor.css `.hsf-back`). The same drawing as the stage, so nothing more is
 * fetched.
 */
export function HeroSpaceBackRow() {
  return (
    <div
      className="hsf-back pointer-events-none absolute left-1/2 -translate-x-1/2 overflow-hidden max-sm:hidden"
      style={{ width: stageOf('wide').width, height: BACK_ROW_SPAN.foot - BACK_ROW_SPAN.top }}
    >
      <HeroSpaceFloor
        stage="wide"
        part="back"
        className="absolute left-0"
        top={-BACK_ROW_SPAN.top}
      />
    </div>
  );
}

/** The phone's stage, in the flow under the calls to action, centred, below `sm`. */
export function HeroSpacePhone() {
  return (
    <div
      className="relative mt-6 overflow-hidden sm:hidden"
      style={{ height: stageOf('phone').height }}
    >
      <HeroSpaceFloor stage="phone" className="absolute top-0 left-1/2 -translate-x-1/2" />
    </div>
  );
}
