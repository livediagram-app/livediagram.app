// What moves on water and transport (docs/specs/009-elements/water-and-transport.md): a River's glints and leaves,
// a Train Line's trains and its crossing lights, a Bus Stop's bus, a Food Truck's hatch and menu board, and a
// Fountain's running water. Each is worked out from the piece's id and the time alone, so every viewer whose clock
// agrees sees the same, with nothing sent. The board is read once into runs (`outdoorRuns`, on a board change); each
// frame writes what is seen into a sink, allocating nothing. Pure: no three.js, no DOM.
import { longRun, riverWater, trainTrack, pieceVariant, type Element } from '@livehuddle/document';
import { frameToCanvas, pieceFrame } from './piece-frame';
import { RISE } from './models/kit';
import { RIVER_WATER_Z, truckPlaces } from './models/transport';
import { BUS_LENGTH, BUS_WIDTH, CARRIAGE_GAP, CARRIAGE_LENGTH } from './models/transport-movers';
import { roadSeed, trafficRoads, type RoadLane } from './road-traffic';

/** Where what moves is written, one call per thing drawn; z is the scene's (risen) height. */
export interface MotionSink {
  /** A box `sx` across, `sy` along (its +y toward (ax, ay)) and `sz` up from z. */
  box(
    x: number,
    y: number,
    z: number,
    ax: number,
    ay: number,
    sx: number,
    sy: number,
    sz: number,
    colour: number,
    fade: number,
  ): void;
  leaf(x: number, y: number, z: number, ax: number, ay: number, colour: number, fade: number): void;
  ring(x: number, y: number, z: number, rx: number, ry: number, colour: number, fade: number): void;
  carriage(x: number, y: number, ax: number, ay: number, colour: number, fade: number): void;
  bus(x: number, y: number, ax: number, ay: number, fade: number): void;
}

type Box = { x: number; y: number; width: number; height: number };

// --- The schedules' constants ---------------------------------------------------------------------------------

/** The river's pace, canvas px a second, and a leaf's (a little slower, out in the stream). */
export const FLOW_SPEED = 22;
export const LEAF_SPEED = 17;
/** Glints per 60 px of river, at most this many on one river. */
const GLINTS_MAX = 24;
/** A train's slot (s): every slot sends one train through. */
export const TRAIN_SLOT_S = 150;
export const TRAIN_SPEED = 420;
/** How far a carriage or a bus fades in and out at the ends, canvas px. */
const FADE_PX = 60;
/** A crossing's lights start this long before a train reaches it (s). */
const CROSSING_WARN_S = 4;
/** A bus's slot (s), the share of slots that send one, its pace, braking distance and wait at the stop. */
export const BUS_SLOT_S = 200;
export const BUS_CHANCE = 0.75;
export const BUS_SPEED = 220;
const BUS_BRAKE = 150;
export const BUS_DWELL_S = 7;
/** How near a road a Bus Stop must stand (canvas px from its box to the road's long side). */
export const BUS_REACH = 96;

/** Each line's colour, by its id: signal red, navy, forest green, mustard, teal, plum. */
export const LINE_TONES: readonly number[] = [
  0xc8463d, 0x2e4a7d, 0x3f7a4f, 0xd8a531, 0x2f8f8c, 0x7a4b8c,
];
const LEAF_TONES: readonly number[] = [0x6f9d3e, 0xd9822b, 0xc9a23a];
const GLINT = 0xeef8ff;
const DROP = 0xd8f1ff;
const LAMP_ON = 0xff3b30;
const LAMP_OFF = 0x4a1f1f;
const POST = 0x8a9099;
const PLATE = 0xf5f5f0;

// --- Random numbers from a seed ------------------------------------------------------------------------------

let state = 0;
function start(seed: number, lane: number, slot: number): void {
  let h = seed ^ Math.imul(lane + 1, 0x9e3779b1) ^ Math.imul(slot, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  state = (h ^ (h >>> 15)) >>> 0;
}
function next(): number {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const frac = (v: number) => v - Math.floor(v);
/** The last point `place` worked out: kept here so a frame allocates nothing. */
let PX = 0;
let PY = 0;
/** A point `s` along and `a` across a long piece starting at `s0`, into PX, PY. */
function place(horizontal: boolean, s0: number, s: number, a: number): void {
  PX = horizontal ? s0 + s : a;
  PY = horizontal ? a : s0 + s;
}
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

// --- The runs -------------------------------------------------------------------------------------------------

export type RiverRun = {
  id: string;
  seed: number;
  bounds: Box;
  horizontal: boolean;
  /** The water's start along the river and its length, its near edge across it and its width. */
  s0: number;
  length: number;
  a0: number;
  water: number;
};

export type Crossing = { s: number; half: number };

export type LineRun = {
  id: string;
  seed: number;
  bounds: Box;
  horizontal: boolean;
  s0: number;
  length: number;
  /** The track's middle across the line, and its edges. */
  mid: number;
  t0: number;
  t1: number;
  tone: number;
  crossings: Crossing[];
};

export type StopRun = {
  id: string;
  seed: number;
  bounds: Box;
  roadId: string;
  laneIndex: number;
  lane: RoadLane;
  /** Where along the lane the bus stops (its middle), from the lane's start. */
  at: number;
};

export type TruckRun = {
  id: string;
  bounds: Box;
  cx: number;
  cy: number;
  yaw: number;
  front: number;
  hatch: ReturnType<typeof truckPlaces>['hatch'];
  menu: ReturnType<typeof truckPlaces>['menu'];
};

export type FountainRun = {
  id: string;
  bounds: Box;
  cx: number;
  cy: number;
  R: number;
  k: number;
  s: number;
  z: (v: number) => number;
};

export type OutdoorRuns = {
  rivers: RiverRun[];
  lines: LineRun[];
  stops: StopRun[];
  trucks: TruckRun[];
  fountains: FountainRun[];
};

function indoors(rooms: readonly Box[], px: number, py: number): boolean {
  return rooms.some((r) => px > r.x && px < r.x + r.width && py > r.y && py < r.y + r.height);
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

const boxOf = (el: Box): Box => ({ x: el.x, y: el.y, width: el.width, height: el.height });

/** Reads the board's water and transport pieces into the runs the frames draw. */
export function outdoorRuns(elements: readonly Element[]): OutdoorRuns {
  const out: OutdoorRuns = { rivers: [], lines: [], stops: [], trucks: [], fountains: [] };
  const rooms: Box[] = [];
  const crossers: Box[] = [];
  let any = false;
  for (const el of elements) {
    if (el.type !== 'shape') continue;
    if (el.shape === 'room' || el.shape === 'corridor') rooms.push(el);
    else if (el.shape === 'road' || el.shape === 'garden-path') crossers.push(el);
    else if (
      el.shape === 'river' ||
      el.shape === 'train-line' ||
      el.shape === 'bus-stop' ||
      el.shape === 'food-truck' ||
      el.shape === 'fountain'
    )
      any = true;
  }
  if (!any) return out;
  let roads: ReturnType<typeof trafficRoads> | null = null;
  for (const el of elements) {
    if (el.type !== 'shape' || el.width <= 0 || el.height <= 0) continue;
    if (el.shape === 'river') {
      const { horizontal } = longRun(el.width, el.height);
      const w = riverWater(el);
      out.rivers.push({
        id: el.id,
        seed: roadSeed(el.id),
        bounds: boxOf(el),
        horizontal,
        s0: horizontal ? w.x : w.y,
        length: horizontal ? w.width : w.height,
        a0: horizontal ? w.y : w.x,
        water: horizontal ? w.height : w.width,
      });
    } else if (el.shape === 'train-line') {
      if (indoors(rooms, el.x + el.width / 2, el.y + el.height / 2)) continue;
      const { horizontal, length, across } = longRun(el.width, el.height);
      const { a0, a1 } = trainTrack(across, pieceVariant(el) === 'platform');
      const base = horizontal ? el.y : el.x;
      const s0 = horizontal ? el.x : el.y;
      const crossings: Crossing[] = [];
      for (const c of crossers) {
        if (!overlaps(c, el)) continue;
        // Across the line: a road or path whose own run is the other way round.
        if (longRun(c.width, c.height).horizontal === horizontal) continue;
        const mid = horizontal ? c.x + c.width / 2 : c.y + c.height / 2;
        crossings.push({ s: mid - s0, half: (horizontal ? c.width : c.height) / 2 });
      }
      const seed = roadSeed(el.id);
      out.lines.push({
        id: el.id,
        seed,
        bounds: boxOf(el),
        horizontal,
        s0,
        length,
        mid: base + (a0 + a1) / 2,
        t0: base + a0,
        t1: base + a1,
        tone: LINE_TONES[seed % LINE_TONES.length]!,
        crossings,
      });
    } else if (el.shape === 'bus-stop') {
      roads ??= trafficRoads(elements);
      const stop = busStopOn(el, roads);
      if (stop) out.stops.push(stop);
    } else if (el.shape === 'food-truck') {
      const f = pieceFrame(el);
      const p = truckPlaces(f.W);
      out.trucks.push({
        id: el.id,
        bounds: boxOf(el),
        cx: f.cx,
        cy: f.cy,
        yaw: f.yaw,
        front: f.foot.y1,
        hatch: p.hatch,
        menu: p.menu,
      });
    } else if (el.shape === 'fountain') {
      const f = pieceFrame(el);
      const { x0, y0, x1, y1 } = f.foot;
      const c = frameToCanvas(f, (x0 + x1) / 2, (y0 + y1) / 2);
      const R = (x1 - x0) / 2;
      const s = R / 60;
      const zk = Math.max(0.8, Math.min(1.25, s));
      out.fountains.push({
        id: el.id,
        bounds: boxOf(el),
        cx: c.x,
        cy: c.y,
        R,
        k: Math.max(0.8, Math.min(1, (y1 - y0) / (x1 - x0))),
        s,
        z: (v) => v * zk * RISE,
      });
    }
  }
  return out;
}

/** A Bus Stop's bus: the nearest driving road beside it, the lane nearer it, where along it the bus stops. */
function busStopOn(
  stop: Box & { id: string },
  roads: ReturnType<typeof trafficRoads>,
): StopRun | null {
  const mx = stop.x + stop.width / 2;
  const my = stop.y + stop.height / 2;
  let best: StopRun | null = null;
  let bestGap = Infinity;
  for (const r of roads) {
    const { x, y, width, height } = r.box;
    const horizontal = width >= height;
    // Alongside: the stop's middle within the road's length; beside: the gap to its long side.
    const alongside = horizontal ? mx > x && mx < x + width : my > y && my < y + height;
    if (!alongside) continue;
    const gap = horizontal
      ? Math.max(y - (stop.y + stop.height), stop.y - (y + height), 0)
      : Math.max(x - (stop.x + stop.width), stop.x - (x + width), 0);
    if (gap > BUS_REACH || gap >= bestGap) continue;
    let li = 0;
    let near = Infinity;
    r.lanes.forEach((lane, i) => {
      const d = horizontal ? Math.abs(lane.y0 - my) : Math.abs(lane.x0 - mx);
      if (d < near) {
        near = d;
        li = i;
      }
    });
    const lane = r.lanes[li]!;
    const at = horizontal ? Math.abs(mx - lane.x0) : Math.abs(my - lane.y0);
    // Room to pull in and out: a bus's half length and a braking distance either side.
    if (at - BUS_LENGTH / 2 < BUS_BRAKE || lane.length - BUS_LENGTH / 2 - at < BUS_BRAKE) continue;
    bestGap = gap;
    best = {
      id: stop.id,
      seed: roadSeed(stop.id),
      bounds: {
        x: Math.min(x, stop.x),
        y: Math.min(y, stop.y),
        width: Math.max(x + width, stop.x + stop.width) - Math.min(x, stop.x),
        height: Math.max(y + height, stop.y + stop.height) - Math.min(y, stop.y),
      },
      roadId: r.id,
      laneIndex: li,
      lane,
      at,
    };
  }
  return best;
}

// --- River -----------------------------------------------------------------------------------------------------

/** A river's glints and leaves at time `t` (seconds since the epoch). */
export function riverMotion(r: RiverRun, t: number, sink: MotionSink): void {
  const z = RIVER_WATER_Z * RISE + 0.15;
  const ax = r.horizontal ? 1 : 0;
  const ay = r.horizontal ? 0 : 1;
  const glints = Math.min(GLINTS_MAX, Math.ceil(r.length / 60));
  for (let i = 0; i < glints; i++) {
    start(r.seed, 1, i);
    const across = r.a0 + r.water * (0.12 + 0.76 * next());
    const speed = FLOW_SPEED * (0.8 + 0.4 * next());
    const s = frac(next() + (t * speed) / r.length) * r.length;
    const twinkle = 0.5 + 0.5 * Math.sin(t * (1.1 + next()) + next() * 6.283);
    const fade = Math.min(1, s / 40, (r.length - s) / 40) * (0.3 + 0.7 * twinkle);
    if (fade <= 0.02) continue;
    place(r.horizontal, r.s0, s, across);
    sink.box(PX, PY, z, ax, ay, 1.6, 10 + 8 * next(), 0.3, GLINT, fade);
  }
  // Now and then a leaf: each is on the water a little under half its cycle.
  const leaves = Math.max(1, Math.floor(r.length / 500));
  const period = (r.length / LEAF_SPEED) * 2.2;
  for (let i = 0; i < leaves; i++) {
    start(r.seed, 2, i);
    const phase = next();
    const s = frac(t / period + phase) * period * LEAF_SPEED;
    if (s >= r.length) continue;
    const tone = LEAF_TONES[Math.floor(next() * LEAF_TONES.length)]!;
    const across =
      r.a0 + r.water * (0.25 + 0.5 * next()) + Math.sin(t * 0.4 + phase * 9) * r.water * 0.06;
    const turn = t * 0.35 + phase * 6.283;
    place(r.horizontal, r.s0, s, across);
    sink.leaf(
      PX,
      PY,
      z + 0.1,
      Math.cos(turn),
      Math.sin(turn),
      tone,
      Math.min(1, s / FADE_PX, (r.length - s) / FADE_PX),
    );
  }
}

// --- Train Line ------------------------------------------------------------------------------------------------

/** The train `trainOf` found: its head's distance from the end it entered, its carriages and its way. */
let HEAD = 0;
let CARS = 0;
let FORWARD = true;

/** Whether slot `slot`'s train is on a line at `t` (into HEAD, CARS, FORWARD). */
function trainOf(l: LineRun, t: number, slot: number): boolean {
  start(l.seed, 0, slot);
  FORWARD = next() < 0.5;
  CARS = 3 + (next() < 0.5 ? 1 : 0);
  const long = CARS * CARRIAGE_LENGTH + (CARS - 1) * CARRIAGE_GAP;
  const travel = (l.length + long) / TRAIN_SPEED;
  const off = slot * TRAIN_SLOT_S + next() * Math.max(0, TRAIN_SLOT_S - travel);
  const age = t - off;
  if (age < 0 || age >= travel) return false;
  HEAD = age * TRAIN_SPEED;
  return true;
}

/** A line's train and its crossings' lights at `t`; `moving` false (reduced motion) leaves no train, lights dark. */
export function lineMotion(l: LineRun, t: number, moving: boolean, sink: MotionSink): number {
  let drawn = 0;
  const ax = l.horizontal ? 1 : 0;
  const ay = l.horizontal ? 0 : 1;
  const k = Math.floor(t / TRAIN_SLOT_S);
  const train = moving && (trainOf(l, t, k) || trainOf(l, t, k - 1));
  const long = train ? CARS * CARRIAGE_LENGTH + (CARS - 1) * CARRIAGE_GAP : 0;
  if (train) {
    const dir = FORWARD ? 1 : -1;
    for (let j = 0; j < CARS; j++) {
      const c = HEAD - CARRIAGE_LENGTH / 2 - j * (CARRIAGE_LENGTH + CARRIAGE_GAP);
      const fade = clamp01(
        Math.min(c - CARRIAGE_LENGTH / 2, l.length - CARRIAGE_LENGTH / 2 - c) / FADE_PX,
      );
      if (fade <= 0) continue;
      place(l.horizontal, l.s0, FORWARD ? c : l.length - c, l.mid);
      sink.carriage(PX, PY, ax * dir, ay * dir, l.tone, fade);
      drawn += 1;
    }
  }
  // Each crossing's two lights, blinking in turn while a train comes and goes.
  const blink = Math.floor(t * 2) % 2;
  for (const c of l.crossings) {
    let on = false;
    if (train) {
      const at = FORWARD ? c.s : l.length - c.s;
      on = HEAD > at - c.half - CROSSING_WARN_S * TRAIN_SPEED && HEAD - long < at + c.half;
    }
    for (let side = -1; side <= 1; side += 2) {
      const s = c.s + side * (c.half + 14);
      const a = side < 0 ? l.t0 - 12 : l.t1 + 12;
      place(l.horizontal, l.s0, s, a);
      sink.box(PX, PY, 0, ax, ay, 3, 3, 46 * RISE, POST, 1);
      sink.box(PX, PY, 46 * RISE, ax, ay, 2, 18, 5, PLATE, 1);
      for (let lamp = -1; lamp <= 1; lamp += 2) {
        const lit = on && (lamp < 0 ? blink === 0 : blink === 1);
        place(l.horizontal, l.s0, s + lamp * 6, a);
        sink.box(PX, PY, 38 * RISE, ax, ay, 4, 4, 4, lit ? LAMP_ON : LAMP_OFF, 1);
      }
    }
  }
  return drawn;
}

// --- Bus Stop --------------------------------------------------------------------------------------------------

const BUS_A = (BUS_SPEED * BUS_SPEED) / (2 * BUS_BRAKE);
const BUS_TB = (2 * BUS_BRAKE) / BUS_SPEED;

/** The window `busWindow` found: when the bus enters its lane and leaves it (s since the epoch). */
let WIN_FROM = 0;
let WIN_TO = 0;
/** What `busAlong` found: the bus's middle along its lane and how open its doors are (0..1). */
let BUS_S = 0;
let BUS_DOORS = 0;

/** Whether slot `slot` sends a stop's bus (into WIN_FROM, WIN_TO). */
export function busWindow(st: StopRun, slot: number): boolean {
  start(st.seed, 0, slot);
  if (next() >= BUS_CHANCE) return false;
  const d1 = st.at - BUS_LENGTH / 2 - BUS_BRAKE;
  const d3 = st.lane.length - BUS_LENGTH / 2 - st.at - BUS_BRAKE;
  const total = d1 / BUS_SPEED + BUS_TB + BUS_DWELL_S + BUS_TB + d3 / BUS_SPEED;
  WIN_FROM = slot * BUS_SLOT_S + next() * Math.max(0, BUS_SLOT_S - total);
  WIN_TO = WIN_FROM + total;
  return true;
}

/** The last window `busWindow` found. */
export function lastBusWindow(): { from: number; to: number } {
  return { from: WIN_FROM, to: WIN_TO };
}

/** Where a bus is along its lane `age` seconds after entering it (into BUS_S, BUS_DOORS); returns BUS_S. */
export function busAlong(st: StopRun, age: number): number {
  const s0 = BUS_LENGTH / 2;
  const d1 = st.at - s0 - BUS_BRAKE;
  const t1 = d1 / BUS_SPEED;
  BUS_DOORS = 0;
  let u = age - t1;
  if (age < t1) BUS_S = s0 + age * BUS_SPEED;
  else if (u < BUS_TB) BUS_S = s0 + d1 + BUS_SPEED * u - (BUS_A * u * u) / 2;
  else if ((u -= BUS_TB) < BUS_DWELL_S) {
    BUS_S = st.at;
    BUS_DOORS = clamp01(Math.min(u - 0.5, BUS_DWELL_S - 0.5 - u) / 0.8);
  } else if ((u -= BUS_DWELL_S) < BUS_TB) BUS_S = st.at + (BUS_A * u * u) / 2;
  else BUS_S = st.at + BUS_BRAKE + (u - BUS_TB) * BUS_SPEED;
  return BUS_S;
}

/** How open the doors were at the last `busAlong`. */
export function lastBusDoors(): number {
  return BUS_DOORS;
}

/** Whether a stop's bus is on its lane at any time from `from` to `to`: no car is sent down it then. */
export function busOnLaneBetween(st: StopRun, from: number, to: number): boolean {
  for (let k = Math.floor(from / BUS_SLOT_S) - 1; k <= Math.floor(to / BUS_SLOT_S); k++)
    if (busWindow(st, k) && WIN_FROM < to && WIN_TO > from) return true;
  return false;
}

/** Whether any stop's bus is on a road's lane from `from` to `to` (road-traffic-mesh.ts keeps cars off it). */
export function laneHasBus(
  stops: readonly StopRun[],
  roadId: string,
  lane: number,
  from: number,
  to: number,
): boolean {
  for (const st of stops)
    if (st.roadId === roadId && st.laneIndex === lane && busOnLaneBetween(st, from, to))
      return true;
  return false;
}

/** A stop's bus at `t`, its doors opening on the kerb's side. Returns whether one was drawn. */
export function busMotion(st: StopRun, t: number, sink: MotionSink): boolean {
  const k = Math.floor(t / BUS_SLOT_S);
  for (let slot = k; slot >= k - 1; slot--) {
    if (!busWindow(st, slot) || t < WIN_FROM || t >= WIN_TO) continue;
    const s = busAlong(st, t - WIN_FROM);
    const doors = BUS_DOORS;
    const L = st.lane.length;
    const fade = clamp01(Math.min(s - BUS_LENGTH / 2, L - BUS_LENGTH / 2 - s) / FADE_PX + 0.02);
    const ax = (st.lane.x1 - st.lane.x0) / L;
    const ay = (st.lane.y1 - st.lane.y0) / L;
    const x = st.lane.x0 + ax * s;
    const y = st.lane.y0 + ay * s;
    sink.bus(x, y, ax, ay, fade);
    // The doors on its right (the kerb's side): the model's -x is (-ay, ax) on the canvas.
    const rx = -ay;
    const ry = ax;
    for (let door = 0; door < 2; door++) {
      const along = door === 0 ? BUS_LENGTH * 0.36 : -BUS_LENGTH * 0.06;
      const slide = doors * 14;
      const dx = x + rx * (BUS_WIDTH / 2 + 0.6 + doors * 1.5) + ax * (along - slide);
      const dy = y + ry * (BUS_WIDTH / 2 + 0.6 + doors * 1.5) + ay * (along - slide);
      sink.box(dx, dy, 6 * RISE, ax, ay, 1.2, 16, 25 * RISE, 0x2b3a46, fade);
    }
    return true;
  }
  return false;
}

// --- Food Truck ------------------------------------------------------------------------------------------------

/** A point of a truck's frame on the canvas (its yaw's cosine and sine), into PX, PY. */
function atTruck(tr: TruckRun, c: number, s: number, x: number, y: number): void {
  PX = tr.cx + x * c - y * s;
  PY = tr.cy + x * s + y * c;
}

/** A truck's hatch flap, counter light and menu board, open or shut by the viewer's local clock. */
export function truckMotion(tr: TruckRun, open: boolean, sink: MotionSink): void {
  const c = Math.cos(tr.yaw);
  const s = Math.sin(tr.yaw);
  const h = tr.hatch;
  const mx = (h.x0 + h.x1) / 2;
  const w = h.x1 - h.x0;
  const tall = h.z1 - h.z0;
  if (open) {
    // The flap raised over the counter as an awning, the opening lit warm.
    atTruck(tr, c, s, mx, tr.front + tall / 2);
    sink.box(PX, PY, h.z1 * RISE, c, s, tall, w, 1.2, 0xe85d4a, 1);
    atTruck(tr, c, s, mx, tr.front + 0.6);
    sink.box(PX, PY, (h.z0 + 1) * RISE, c, s, 0.6, w - 4, (tall - 2) * RISE, 0xffe3a3, 1);
  } else {
    atTruck(tr, c, s, mx, tr.front + 0.6);
    sink.box(PX, PY, h.z0 * RISE, c, s, 0.8, w, tall * RISE, 0xc9c4ba, 1);
  }
  const m = tr.menu;
  atTruck(tr, c, s, (m.x0 + m.x1) / 2, tr.front + 0.8);
  sink.box(
    PX,
    PY,
    m.z0 * RISE,
    c,
    s,
    0.8,
    m.x1 - m.x0,
    (m.z1 - m.z0) * RISE,
    open ? 0xffd27a : 0x3a3f47,
    1,
  );
}

// --- Fountain --------------------------------------------------------------------------------------------------

/** A fountain's running water at `t`: the jets' droplets, a rising jet, the bowl's spill, ripples and a shimmer. */
export function fountainMotion(fo: FountainRun, t: number, sink: MotionSink): void {
  const { cx, cy, R, k, s, z } = fo;
  const top = z(35);
  const land = z(8.7);
  const lip = z(28.6);
  const water = z(8.6) + 0.2;
  const drop = 1.6 * Math.max(0.8, Math.min(1.3, s));
  // Eight jets arcing out from the spout into the basin, four drops on each.
  for (let j = 0; j < 8; j++) {
    const a = (j / 8) * Math.PI * 2;
    const ex = Math.cos(a) * R * 0.5;
    const ey = Math.sin(a) * R * 0.5 * k;
    for (let d = 0; d < 4; d++) {
      const u = frac(t * 0.9 + d / 4 + j * 0.13);
      const zz = top + (land - top) * u + 4 * 6 * RISE * u * (1 - u);
      sink.box(cx + ex * u, cy + ey * u, zz, 1, 0, drop, drop, drop, DROP, 1);
    }
    // Where each jet lands, a small ring.
    const v = frac(t * 0.9 + j * 0.13);
    sink.ring(cx + ex, cy + ey, water, 2 + v * 6 * s, (2 + v * 6 * s) * k, DROP, 1 - v);
  }
  // The rising jet: drops up out of the spout and back.
  for (let i = 0; i < 5; i++) {
    const u = frac(t * 1.2 + i / 5);
    sink.box(cx, cy, top + 14 * RISE * 4 * u * (1 - u), 1, 0, drop, drop, drop, DROP, 1);
  }
  // The bowl's spill: drops falling from its lip all round into the basin.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + t * 0.05;
    const u = frac(t * 1.4 + i * 0.37);
    const r = (17 + 2 * u) * s;
    sink.box(
      cx + Math.cos(a) * r,
      cy + Math.sin(a) * r * k,
      lip - (lip - land) * u * u,
      1,
      0,
      drop,
      drop,
      drop,
      DROP,
      1,
    );
  }
  // Rings spreading across the basin, and a shimmer drifting round it.
  const basin = R - 9;
  for (let i = 0; i < 3; i++) {
    const u = frac(t * 0.3 + i / 3);
    const r = basin * (0.35 + 0.6 * u);
    sink.ring(cx, cy, water, r, r * k, GLINT, (1 - u) * 0.8);
  }
  for (let i = 0; i < 4; i++) {
    const a = t * 0.15 + (i * Math.PI) / 2;
    const tw = 0.5 + 0.5 * Math.sin(t * 1.7 + i * 2.1);
    sink.box(
      cx + Math.cos(a) * basin * 0.72,
      cy + Math.sin(a) * basin * 0.72 * k,
      water,
      -Math.sin(a),
      Math.cos(a),
      1.4,
      7 * s,
      0.25,
      GLINT,
      0.25 + 0.6 * tw,
    );
  }
}
