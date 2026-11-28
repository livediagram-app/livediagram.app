// The time of day (docs/specs/008-canvas/sky-and-weather.md "Time of day"): five looks at their hours of the viewer's
// own clock, blended between, so the light never jumps. Day is exactly the scene's own light (scene-look.ts), so a
// Space at midday looks as it always has. Pure: no three.js, no DOM.

export type SkyKeyName = 'night' | 'morning' | 'day' | 'evening' | 'dusk';

export type SkyLook = {
  /** The nearest key's name, for `data-sky` and checks. */
  name: SkyKeyName;
  sunColour: number;
  sunStrength: number;
  /** Where the sun stands from its target, in canvas px (x right, y toward the camera, z up). */
  sunFrom: { x: number; y: number; z: number };
  skyColour: number;
  groundColour: number;
  skyStrength: number;
  /** The see-through wash laid over the floor: its colour and how strong (0 by day). */
  wash: { colour: number; alpha: number };
  /** How lit the lamps and the windows' outside faces are, 0 by day to 1 at night. */
  glow: number;
  /** How much night is in a window view's sky (0 by day, 1 at night). */
  night: number;
  /** How warm a window view's sky is (the morning and evening gold). */
  warm: number;
  /** The horizon's tint, as `rgba(r, g, b, a)` channels 0 to 255 and alpha 0 to 1. */
  fog: readonly [number, number, number, number];
};

type Key = Omit<SkyLook, 'name'>;

/** The hour Always Daylight holds a Space at (D154: inside the Day look). */
export const DAY_HOUR = 13;
/** How often the light is worked out again: it changes slowly. */
export const SKY_REFRESH_MS = 20_000;

const NIGHT: Key = {
  sunColour: 0xaebfe6,
  sunStrength: 0.45,
  sunFrom: { x: -500, y: 420, z: 1100 },
  skyColour: 0x7f93c2,
  groundColour: 0x3b3f55,
  skyStrength: 1.25,
  wash: { colour: 0x0b1530, alpha: 0.46 },
  glow: 1,
  night: 1,
  warm: 0,
  fog: [10, 20, 50, 0.6],
};
const MORNING: Key = {
  sunColour: 0xffd2a8,
  sunStrength: 1.25,
  sunFrom: { x: -1000, y: 300, z: 560 },
  skyColour: 0xdfe6f5,
  groundColour: 0xc9b49a,
  skyStrength: 1.9,
  wash: { colour: 0xff9e6b, alpha: 0.06 },
  glow: 0.15,
  night: 0.15,
  warm: 0.7,
  fog: [255, 190, 150, 0.25],
};
/** The scene's own light (scene-look.ts createLook), unchanged. */
const DAY: Key = {
  sunColour: 0xfff0d8,
  sunStrength: 1.75,
  sunFrom: { x: -620, y: 560, z: 1050 },
  skyColour: 0xe4efff,
  groundColour: 0xcbbf9f,
  skyStrength: 2.2,
  wash: { colour: 0xff9e6b, alpha: 0 },
  glow: 0,
  night: 0,
  warm: 0,
  fog: [255, 255, 255, 0],
};
const EVENING: Key = {
  sunColour: 0xffb070,
  sunStrength: 1.45,
  sunFrom: { x: 1000, y: 380, z: 520 },
  skyColour: 0xf3d9c0,
  groundColour: 0xb98d6c,
  skyStrength: 1.7,
  wash: { colour: 0xff8a3d, alpha: 0.1 },
  glow: 0.35,
  night: 0.1,
  warm: 1,
  fog: [255, 150, 80, 0.3],
};
const DUSK: Key = {
  sunColour: 0xd08a8a,
  sunStrength: 0.6,
  sunFrom: { x: 1100, y: 300, z: 300 },
  skyColour: 0x8f8fbf,
  groundColour: 0x5b4a5a,
  skyStrength: 1.4,
  wash: { colour: 0x2a2f5a, alpha: 0.3 },
  glow: 0.8,
  night: 0.65,
  warm: 0.45,
  fog: [60, 60, 120, 0.45],
};

/** The looks at their hours (D154), in order round the clock, the first and last both night. */
export const SKY_KEYS: readonly { hour: number; name: SkyKeyName; key: Key }[] = [
  { hour: 0, name: 'night', key: NIGHT },
  { hour: 5, name: 'night', key: NIGHT },
  { hour: 6.5, name: 'morning', key: MORNING },
  { hour: 9, name: 'day', key: DAY },
  { hour: 16.5, name: 'day', key: DAY },
  { hour: 18.5, name: 'evening', key: EVENING },
  { hour: 20, name: 'dusk', key: DUSK },
  { hour: 21, name: 'night', key: NIGHT },
  { hour: 24, name: 'night', key: NIGHT },
];

/** The hour on a clock, fractional (14:30 is 14.5), in the viewer's own time zone. */
export function localHour(d: Date): number {
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Two colours blended channel by channel. */
export function mixColour(a: number, b: number, t: number): number {
  const ch = (s: number) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** The look at an hour of the day, blended between the keys either side of it. */
export function skyLookAt(hour: number): SkyLook {
  const h = Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : DAY_HOUR;
  let i = 0;
  while (i < SKY_KEYS.length - 2 && SKY_KEYS[i + 1]!.hour <= h) i++;
  const lo = SKY_KEYS[i]!;
  const hi = SKY_KEYS[i + 1]!;
  const t = hi.hour > lo.hour ? (h - lo.hour) / (hi.hour - lo.hour) : 0;
  const a = lo.key;
  const b = hi.key;
  return {
    name: t < 0.5 ? lo.name : hi.name,
    sunColour: mixColour(a.sunColour, b.sunColour, t),
    sunStrength: lerp(a.sunStrength, b.sunStrength, t),
    sunFrom: {
      x: lerp(a.sunFrom.x, b.sunFrom.x, t),
      y: lerp(a.sunFrom.y, b.sunFrom.y, t),
      z: lerp(a.sunFrom.z, b.sunFrom.z, t),
    },
    skyColour: mixColour(a.skyColour, b.skyColour, t),
    groundColour: mixColour(a.groundColour, b.groundColour, t),
    skyStrength: lerp(a.skyStrength, b.skyStrength, t),
    // A wash fading to nothing keeps the colour it fades from.
    wash: {
      colour: a.wash.alpha === 0 ? b.wash.colour : mixColour(a.wash.colour, b.wash.colour, t),
      alpha: lerp(a.wash.alpha, b.wash.alpha, t),
    },
    glow: lerp(a.glow, b.glow, t),
    night: lerp(a.night, b.night, t),
    warm: lerp(a.warm, b.warm, t),
    fog: [
      Math.round(
        lerp(a.fog[3] === 0 ? b.fog[0] : a.fog[0], b.fog[3] === 0 ? a.fog[0] : b.fog[0], t),
      ),
      Math.round(
        lerp(a.fog[3] === 0 ? b.fog[1] : a.fog[1], b.fog[3] === 0 ? a.fog[1] : b.fog[1], t),
      ),
      Math.round(
        lerp(a.fog[3] === 0 ? b.fog[2] : a.fog[2], b.fog[3] === 0 ? a.fog[2] : b.fog[2], t),
      ),
      lerp(a.fog[3], b.fog[3], t),
    ],
  };
}
