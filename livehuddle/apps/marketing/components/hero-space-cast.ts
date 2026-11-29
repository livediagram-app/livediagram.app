// The Space feature scenes (docs/specs/019-marketing/marketing-site.md "Feature scenes"): who walks into a Space, the
// way they come, and what the room does once they are in. Pure data, in each template's own canvas coordinates
// (buildTemplate(kind, 0, 0)), so the characters stand where the template's furniture is. hero-space-scene.tsx draws
// a scene; app/hero-scenes/space.css moves it. This file holds the shape every scene shares and the Team Pod's
// stand-up; hero-space-places.ts holds the Virtual Office and the All-Hands Hall.

import type { AvatarConfig } from '@livehuddle/avatar/config';
import type { AvatarFacing } from '@livehuddle/avatar/walk';
import type { TemplateKind } from '@livehuddle/templates';

// The paper each drawing is inked for: the Default canvas's light paper and its dark one (pen-colours.ts).
export const SPACE_PAPER = { light: '#fbfaf7', dark: '#0d121a' } as const;

// The size every character is drawn at: Regular, as the Avatar panel's default.
export const SPACE_AVATAR_SCALE = 1.5;

// Walking pace in canvas px per second (Avatar mode walks at 260; the scenes stroll).
export const WALK_SPEED = 170;

// One stride frame, as the editor's walk cycle alternates its two frames.
export const STRIDE_S = 0.3;

// What the room says once it is in, one at a time, on a loop of LOOP_S seconds (space.css's 12s): each bubble
// shows for SAY_S of it, so the lines stand far enough apart that two never share the room.
export const LOOP_S = 12;
export const SAY_S = LOOP_S * 0.23;

export type Point = { x: number; y: number };

/** The part of the template a scene shows: the room drawings and the characters share this box. */
export type Stage = { x: number; y: number; width: number; height: number };

export const viewBoxOf = (stage: Stage) => `${stage.x} ${stage.y} ${stage.width} ${stage.height}`;

export type CastMember = {
  name: string;
  // The participant colour: the shirt and the name chip.
  colour: string;
  config: AvatarConfig;
  // Where the character first shows, and when (seconds after load).
  from: Point;
  start: number;
  // When it sets off, for one already in the room at `start` (Ana, by the coffee machine).
  leaves?: number;
  // The waypoints after `from`, walked in turn at WALK_SPEED. None: it is where it is from the start.
  path: Point[];
  // The way it faces once it stops.
  rest: AvatarFacing;
  // Sitting once it stops (a chair's or a desk's seat, Avatar mode's seated pose).
  sits?: boolean;
  // Focusing: headphones on, as Avatar mode's status draws it.
  headphones?: boolean;
  // A drink in the hand from the start (the coffee machine's).
  holding?: 'coffee';
  // Its reaction once everyone is in, on the room's loop: a cheer (Avatar mode's hop, arms up) or a wave.
  reaction?: { kind: 'cheer' | 'wave'; at: number };
};

/** A line said in a speech bubble on the loop. `who` is a cast member's name. */
export type SpeechLine = { who: string; text: string; at: number };

export type SpaceSceneSpec = {
  // The file names its drawings are written under (public/hero/<id>-*.svg).
  id: string;
  template: TemplateKind;
  stage: Stage;
  // The template's pieces the drawing leaves out besides its titles and hints (a sticker, the Avatar Pad).
  cast: readonly CastMember[];
  speech: readonly SpeechLine[];
};

/** The room drawings, one per appearance, served from the marketing app's public/ folder. */
export const roomHref = (spec: SpaceSceneSpec, scheme: 'light' | 'dark') =>
  `/hero/${spec.id}-${scheme}.svg`;

/** The characters' sprite sheet: every still the scene shows, one <symbol> each, drawn by Avatar mode's own sprite
 *  (lib/hero-space-room.test.tsx writes it), so the page's HTML holds a <use> per still rather than its pixels. */
export const castHref = (spec: SpaceSceneSpec) => `/hero/${spec.id}-cast.svg`;

// ── The Team Pod's stand-up ───────────────────────────────────────────────────────────────────────────────────────

// Where everyone comes in: under the pod's doorway (the room spans x -686..262 and y -307..284, its door at
// x -260..-164), just below the window's edge.
const POD_DOOR = { x: -212, y: 319 } as const;

// Five teammates. Ana is already by the coffee machine; the other four walk in through the door one after
// another, then everyone gathers round the meeting table (x -129..103, y -91..77) for the stand-up: one at each
// end and three behind it, facing the room, as the stand-up's Timer stands on its near side (x -42..86, y 161..249).
// The paths go round the furniture (between the table and the Timer, clear of the whiteboard at x 201..341).
export const TEAM_POD: SpaceSceneSpec = {
  id: 'team-pod',
  template: 'team-pod',
  // The pod, its Phone Booth on the back wall and its door, a little paper round it.
  stage: { x: -936, y: -392, width: 1440, height: 724 },
  cast: [
    {
      name: 'Maya',
      colour: '#10b981',
      config: { gender: 'female', clothing: 'tee', hair: 'ponytail', size: 'regular' },
      from: POD_DOOR,
      start: 0.4,
      path: [
        { x: -212, y: -107 },
        { x: -63, y: -107 },
      ],
      rest: 'down',
    },
    {
      name: 'Sam',
      colour: '#0ea5e9',
      config: { gender: 'male', clothing: 'hoodie', hair: 'short', size: 'regular' },
      from: POD_DOOR,
      start: 1.2,
      path: [
        { x: -212, y: -7 },
        { x: -185, y: -7 },
      ],
      rest: 'right',
      reaction: { kind: 'wave', at: 8.0 },
    },
    {
      name: 'Priya',
      colour: '#ec4899',
      config: { gender: 'female', clothing: 'jumper', hair: 'bob', size: 'regular' },
      from: POD_DOOR,
      start: 2.0,
      path: [
        { x: -212, y: -107 },
        { x: 7, y: -107 },
      ],
      rest: 'down',
    },
    {
      name: 'Leo',
      colour: '#f59e0b',
      config: { gender: 'male', clothing: 'flannel', hair: 'curly', size: 'regular' },
      from: POD_DOOR,
      start: 2.8,
      path: [
        { x: -212, y: 135 },
        { x: 165, y: 135 },
        { x: 165, y: -7 },
      ],
      rest: 'left',
      reaction: { kind: 'cheer', at: 10.4 },
    },
    {
      name: 'Ana',
      colour: '#8b5cf6',
      config: { gender: 'female', clothing: 'suit', hair: 'long', size: 'regular' },
      from: { x: -712, y: 130 },
      start: 0,
      leaves: 2.8,
      path: [
        { x: 130, y: 130 },
        { x: 130, y: -107 },
        { x: 77, y: -107 },
      ],
      rest: 'down',
      holding: 'coffee',
    },
  ],
  speech: [
    { who: 'Maya', text: 'Morning all! Stand-up?', at: 7.4 },
    { who: 'Leo', text: 'Beta is out! 🎉', at: 10.4 },
    { who: 'Priya', text: 'Five minutes on the timer', at: 13.4 },
    { who: 'Ana', text: 'Coffee first ☕', at: 16.4 },
  ],
};

// ── Walking ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The straight legs of a walk: each waypoint's offset from the last, its duration and the way it faces. */
export function legsOf(member: CastMember): {
  dx: number;
  dy: number;
  start: number;
  duration: number;
  facing: AvatarFacing;
}[] {
  const legs = [];
  let at = member.leaves ?? member.start;
  let last = member.from;
  for (const point of member.path) {
    const dx = point.x - last.x;
    const dy = point.y - last.y;
    const duration = Math.hypot(dx, dy) / WALK_SPEED;
    const facing: AvatarFacing =
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    legs.push({ dx, dy, start: at, duration, facing });
    at += duration;
    last = point;
  }
  return legs;
}

/** When the member stops for good: as it shows, for one that never walks. */
export function arrivalOf(member: CastMember): number {
  const lastLeg = legsOf(member).at(-1);
  return lastLeg ? lastLeg.start + lastLeg.duration : member.start;
}

/** Where the member ends up. */
export function restOf(member: CastMember): Point {
  return member.path[member.path.length - 1] ?? member.from;
}

/** One still the scene shows of a character: how it stands, sits or strides, and what it is doing. */
export type StillKey =
  'idle' | 'stand' | `walk-${AvatarFacing}-${0 | 1}` | `cheer-${0 | 1 | 2}` | `wave-${0 | 1}`;

/** A still's id in the sprite sheet. */
export function stillId(member: CastMember, key: StillKey): string {
  return `${member.name.toLowerCase()}-${key}`;
}

/** Every still the scene shows of the member, so the sheet holds exactly those. */
export function stillKeysOf(member: CastMember): StillKey[] {
  const keys: StillKey[] = member.leaves === undefined ? [] : ['idle'];
  for (const leg of legsOf(member)) {
    for (const step of [0, 1] as const) {
      const key: StillKey = `walk-${leg.facing}-${step}`;
      if (!keys.includes(key)) keys.push(key);
    }
  }
  keys.push('stand');
  if (member.reaction?.kind === 'cheer') keys.push('cheer-0', 'cheer-1', 'cheer-2');
  if (member.reaction?.kind === 'wave') keys.push('wave-0', 'wave-1');
  return keys;
}

// The cheer's three heights (Avatar mode's hop, arms up): on the ground, rising and at the top.
export const CHEER_LIFTS = [0, 12, 20] as const;

// ── The Space's host ──────────────────────────────────────────────────────────────────────────────────────────────

// The Receptionist (docs/specs/008-canvas/receptionist.md "Where he is"), as the editor draws him
// (apps/editor/lib/receptionist/receptionist-look.ts): a man in a waistcoat with curly dark brown hair and an amber
// shirt, his name chip The Receptionist in amber. Not in any scene: the cards that show him draw him from his own
// sheet (lib/hero-space-room.test.tsx writes it), standing and waving.
export const RECEPTIONIST: CastMember = {
  name: 'Receptionist',
  colour: '#f59e0b',
  config: {
    gender: 'male',
    clothing: 'vest',
    hair: 'curly',
    size: 'regular',
    hairColour: 'dark-brown',
  },
  from: { x: 0, y: 0 },
  start: 0,
  path: [],
  rest: 'down',
  reaction: { kind: 'wave', at: 0 },
};

/** The Receptionist's sprite sheet: his stand and his wave. */
export const RECEPTIONIST_SHEET = '/hero/receptionist-cast.svg';
