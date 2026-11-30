// The hero office's motion (docs/specs/019-marketing/marketing-site.md "Hero"): each walk, each line said, as CSS
// keyframes written once on the server from the scene file. Everything moves by `transform` and `opacity` alone, so
// the browser composites it; a walker's legs swing only while it walks (its --hh-stride, 0 standing and 1 walking,
// scales the swing). Pure, so the test walks the whole loop.

import {
  CAST,
  depthScale,
  headTop,
  LOOP,
  PACE,
  STAGE,
  type Character,
  type Pose,
  type Stop,
  type Walker,
} from './scene';

// A segment of one walker's loop: standing at a stop, or walking from one stop to the next.
export type Segment =
  | { kind: 'hold'; from: number; to: number; stop: Stop; index: number }
  | { kind: 'walk'; from: number; to: number; a: Stop; b: Stop };

const dist = (a: Stop, b: Stop) => Math.hypot(b.x - a.x, b.y - a.y);

/**
 * A walker's loop as segments that fill LOOP exactly: the walks take the time their length takes at PACE, and the
 * stops share what is left in proportion to their holds.
 */
export function timeline(walker: Walker): Segment[] {
  const { stops } = walker;
  const walks = stops.map((a, i) => dist(a, stops[(i + 1) % stops.length]!) / PACE);
  const walking = walks.reduce((s, t) => s + t, 0);
  const holds = stops.reduce((s, stop) => s + stop.hold, 0);
  const stretch = (LOOP - walking) / holds;
  if (stretch <= 0) throw new Error(`${walker.name}'s walk is longer than the loop`);
  const out: Segment[] = [];
  let t = 0;
  stops.forEach((stop, i) => {
    const hold = stop.hold * stretch;
    out.push({ kind: 'hold', from: t, to: t + hold, stop, index: i });
    t += hold;
    const b = stops[(i + 1) % stops.length]!;
    out.push({ kind: 'walk', from: t, to: t + walks[i]!, a: stop, b });
    t += walks[i]!;
  });
  return out;
}

const pc = (t: number) => `${Math.round((t / LOOP) * 100000) / 1000}%`;
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Where a walker stands at a stop: its feet on the stop, drawn at the depth's scale. */
export const placeAt = (x: number, y: number) =>
  `translate(${r2(x)}px, ${r2(y)}px) scale(${r2(depthScale(y))})`;

// How long a walker takes to fall into step, or out of it, in seconds.
const EASE_STEP = 0.18;

/** One walker's keyframes: where it is (and its stride), and which way it faces. */
export function walkerCss(walker: Walker, id: string): string {
  const segs = timeline(walker);
  const moves: string[] = [];
  const faces: string[] = [];
  for (const seg of segs) {
    if (seg.kind === 'hold') {
      const { x, y } = seg.stop;
      moves.push(`${pc(seg.from)}{transform:${placeAt(x, y)};--hh-stride:0}`);
      faces.push(`${pc(seg.from)}{transform:scaleX(${seg.stop.face ?? 1})}`);
    } else {
      const { a, b } = seg;
      const ease = Math.min(EASE_STEP, (seg.to - seg.from) / 3);
      moves.push(`${pc(seg.from)}{transform:${placeAt(a.x, a.y)};--hh-stride:0}`);
      moves.push(`${pc(seg.from + ease)}{--hh-stride:1}`);
      moves.push(`${pc(seg.to - ease)}{--hh-stride:1}`);
      faces.push(`${pc(seg.from)}{transform:scaleX(${b.x >= a.x ? 1 : -1})}`);
    }
  }
  const first = segs[0] as Extract<Segment, { kind: 'hold' }>;
  moves.push(`100%{transform:${placeAt(first.stop.x, first.stop.y)};--hh-stride:0}`);
  return (
    `@keyframes hh-move-${id}{${moves.join('')}}` +
    `@keyframes hh-face-${id}{${faces.join('')}}` +
    `.hh-${id}{animation-name:hh-move-${id}}` +
    `.hh-${id} .hh-turn{animation-name:hh-face-${id}}`
  );
}

// A line fades in and out over this long, in seconds.
const FADE = 0.35;

/** A line said from `at` for `for` seconds of the loop, as an opacity keyframe on its bubble. */
export function sayCss(id: string, at: number, length: number): string {
  const end = at + length;
  const steps = [
    `0%{opacity:0;transform:translateY(4px)}`,
    `${pc(at)}{opacity:0;transform:translateY(4px)}`,
    `${pc(at + FADE)}{opacity:1;transform:none}`,
    `${pc(end - FADE)}{opacity:1;transform:none}`,
    `${pc(end)}{opacity:0;transform:translateY(4px)}`,
    `100%{opacity:0;transform:translateY(4px)}`,
  ];
  return `@keyframes hh-say-${id}{${steps.join('')}}.hh-say-${id}{animation-name:hh-say-${id}}`;
}

// The longest a line stays up, in seconds: long enough to read, short enough that the lines take turns.
const SAY_FOR = 3.8;

/** When a walker says its stop's line: a beat after it arrives, for as long as it reads (or its stop lasts). */
export function walkerLines(
  walker: Walker,
): { text: string; at: number; for: number; stop: Stop }[] {
  return timeline(walker).flatMap((seg) =>
    seg.kind === 'hold' && seg.stop.say
      ? [
          {
            text: seg.stop.say,
            at: seg.from + 0.3,
            for: Math.min(SAY_FOR, seg.to - seg.from - 0.8),
            stop: seg.stop,
          },
        ]
      : [],
  );
}

// --- What is said, and where ------------------------------------------------------------------------------------

export const idOf = (c: Character) => c.name.toLowerCase();

export type Line = {
  id: string;
  person: Character;
  text: string;
  at: number;
  for: number;
  x: number;
  y: number;
  pose: Pose;
};

/** Every line said in the loop: who, what, when, and where they stand to say it. */
export function lines(): Line[] {
  return CAST.flatMap((person): Line[] => {
    const id = idOf(person);
    if (person.kind === 'walk') {
      return walkerLines(person).map((line, i) => ({
        id: `${id}-${i}`,
        person,
        text: line.text,
        at: line.at,
        for: line.for,
        x: line.stop.x,
        y: line.stop.y,
        pose: 'stand' as Pose,
      }));
    }
    return (person.says ?? []).map((line, i) => ({
      id: `${id}-${i}`,
      person,
      text: line.text,
      at: line.at,
      for: line.for,
      x: person.x,
      y: person.y,
      pose: person.pose,
    }));
  });
}

// The bubble's type and the chip's, and roughly how wide a character of each runs (for the box round the words).
export const SAY_PX = 13;
export const NAME_PX = 9;
export const CHIP_PX = 11;
export const textWidth = (text: string, px: number) => Math.ceil(text.length * px * 0.56);

export const BUBBLE_HEIGHT = 36;
// The chip's height and the gap over it.
export const CHIP_ROOM = 22;

/** A line's bubble on the stage: its box, and where along its foot its tail points down at the speaker. */
export function bubbleBox(line: Line): {
  left: number;
  top: number;
  width: number;
  height: number;
  tail: number;
} {
  const s = depthScale(line.y);
  const width = Math.max(textWidth(line.text, SAY_PX), textWidth(line.person.name, NAME_PX)) + 20;
  // Over the chip, which stands over the head.
  const bottom = line.y - (headTop(line.pose) + CHIP_ROOM) * s - 6;
  // Kept on the stage.
  const left = Math.min(STAGE.width - width - 6, Math.max(6, line.x - width / 2));
  const tail = Math.min(width - 14, Math.max(14, line.x - left));
  return { left, top: bottom - BUBBLE_HEIGHT, width, height: BUBBLE_HEIGHT, tail };
}
