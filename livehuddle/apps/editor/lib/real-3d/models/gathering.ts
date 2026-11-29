// Real 3D's gathering pieces (docs/specs/009-elements/gathering-pieces.md; 3d-engine.md "Block models"): the Chess
// Table with its game's position on the board, the Balloons on their ribbons, the Karaoke Mic on its stand and the
// Team Garden at its growth stage. Low poly, turned shapes for what is round. The board and the garden are read from
// the piece's stored play (ModelContext.play), so a move or a stage rebuilds only that piece's model.

import {
  boardSquares,
  GARDEN_STAGES,
  gardenStage,
  isPiecePlay,
  type BoardGame,
  type PiecePlay,
} from '@livehuddle/document';
import type { Rgb } from '../mesh-builder';
import { KIND_HEIGHT, mix, SEAT_Z, type Builder, type ModelContext, type ModelTable } from './kit';

// DEFAULTS D250, D251.
const WOOD = 0xb98352;
const WOOD_DEEP = 0x7a4b2a;
const SQUARE_LIGHT = 0xe8d2a6;
const SQUARE_DARK = 0x8a5a33;
const CREAM = 0xefe3c8;
const WALNUT = 0x5b3a24;
const STOOL = 0x6a87ad;
export const BALLOON_COLOURS: readonly Rgb[] = [0xef4444, 0xfacc15, 0x3b82f6, 0x22c55e, 0xec4899];
const RIBBON = 0x94a3b8;
const GIFT = 0xa855f7;
const GIFT_BAND = 0xfde68a;
const CHROME = 0xcbd5e1;
const CHROME_DEEP = 0x64748b;
const GRILLE = 0x334155;
const CABLE = 0xdc2626;
const SOIL = 0x4a2f1d;
const LEAF = 0x4caf50;
const LEAF_DEEP = 0x2e7d32;
const WILTED = 0x9a7b4f;
const PETALS: readonly Rgb[] = [0xf472b6, 0xfacc15, 0xf97316, 0xa78bfa, 0xf472b6, 0xfde047];
const CAN = 0x0ea5e9;

/** The board's square, in canvas px before the rise, and its top's height over the floor. */
export const CHESS_SQUARE = 6;
const BOARD = CHESS_SQUARE * 8;

function playOf(c: ModelContext, kind: string): PiecePlay | null {
  return isPiecePlay(c.play, kind) ? c.play : null;
}

// --- Chess Table ------------------------------------------------------------------------------------------------

type Turned = readonly { r: number; z: number }[];

// Each chess man as a turned profile, bottom to top, in px over the board (a pawn 5 tall, a king 10).
const MEN: Record<string, Turned> = {
  p: [
    { r: 2, z: 0 },
    { r: 2, z: 0.8 },
    { r: 1, z: 1.6 },
    { r: 0.8, z: 3.2 },
    { r: 1.4, z: 4 },
    { r: 1.3, z: 4.8 },
    { r: 0.4, z: 5.4 },
  ],
  r: [
    { r: 2.2, z: 0 },
    { r: 2.2, z: 0.8 },
    { r: 1.4, z: 1.6 },
    { r: 1.4, z: 5 },
    { r: 2, z: 5.4 },
    { r: 2, z: 6.8 },
    { r: 1.2, z: 6.8 },
  ],
  n: [
    { r: 2.2, z: 0 },
    { r: 2.2, z: 0.8 },
    { r: 1.4, z: 1.6 },
    { r: 1.2, z: 3.6 },
  ],
  b: [
    { r: 2.2, z: 0 },
    { r: 2.2, z: 0.8 },
    { r: 1.1, z: 1.8 },
    { r: 0.9, z: 4.4 },
    { r: 1.6, z: 5.6 },
    { r: 1.2, z: 7.2 },
    { r: 0.3, z: 8 },
  ],
  q: [
    { r: 2.4, z: 0 },
    { r: 2.4, z: 0.8 },
    { r: 1.2, z: 2 },
    { r: 1, z: 6 },
    { r: 2, z: 7.4 },
    { r: 1.6, z: 8.4 },
    { r: 0.5, z: 9 },
  ],
  k: [
    { r: 2.4, z: 0 },
    { r: 2.4, z: 0.8 },
    { r: 1.3, z: 2 },
    { r: 1.1, z: 6.4 },
    { r: 1.9, z: 7.6 },
    { r: 1.4, z: 8.6 },
    { r: 0.6, z: 9 },
  ],
};

/**
 * Where a board square (0..63, a1 first) lies on the table, in the model's frame: the ranks run along the table from
 * the left seat (White's, or Dark's, rank 1) to the right, the a-file at the back (White's left as it faces right).
 */
export function squareAt(sq: number, cx: number, cy: number): { x: number; y: number } {
  const file = sq % 8;
  const rank = Math.floor(sq / 8);
  return {
    x: cx - BOARD / 2 + (rank + 0.5) * CHESS_SQUARE,
    y: cy - BOARD / 2 + (file + 0.5) * CHESS_SQUARE,
  };
}

function chessMan(m: Builder, letter: string, x: number, y: number, z: number): void {
  const white = letter === letter.toUpperCase();
  const kind = letter.toLowerCase();
  const colour = white ? CREAM : WALNUT;
  const profile = MEN[kind];
  if (!profile) return;
  m.lathe(
    x,
    y,
    profile.map((p) => ({ r: p.r, z: z + p.z })),
    colour,
    { segments: 8 },
  );
  if (kind === 'n') {
    // A knight's head, leaning toward the other side.
    const toward = white ? 1 : -1;
    m.c(x + toward * 0.6, y, 2.4, 1.8, z + 3.4, z + 6.4, colour);
    m.c(x + toward * 1.6, y, 2, 1.6, z + 5, z + 6.2, colour);
  }
  if (kind === 'k') {
    // The king's cross.
    m.c(x, y, 0.6, 0.6, z + 9, z + 11, colour);
    m.c(x, y, 0.6, 2, z + 9.8, z + 10.4, colour);
  }
}

function draughtsMan(m: Builder, letter: string, x: number, y: number, z: number): void {
  const colour = letter.toLowerCase() === 'd' ? WALNUT : CREAM;
  const king = letter === letter.toUpperCase();
  m.cylinder(x, y, z, z + 1.6, 2.4, 2.3, colour, {
    segments: 10,
    top: mix(colour, 0xffffff, 0.12),
  });
  if (king)
    m.cylinder(x, y, z + 1.7, z + 3.3, 2.3, 2.2, colour, {
      segments: 10,
      top: mix(colour, 0xffffff, 0.12),
    });
}

const IDLE_GAME = { rules: 'chess', id: '', moves: [], at: 0 } as BoardGame;

function chessTable(m: Builder, c: ModelContext): void {
  const H = KIND_HEIGHT['chess-table']!;
  // The table sits between its two seats, centred on them (ctx.seats, where each sitter's feet go).
  const seats =
    c.seats.length === 2
      ? c.seats
      : [
          { x: -60, y: 14 },
          { x: 60, y: 14 },
        ];
  const cy = (seats[0]!.y + seats[1]!.y) / 2 - 6;
  const cx = (seats[0]!.x + seats[1]!.x) / 2;
  const hw = 32;
  const hd = 30;
  m.legs(cx - hw + 3, cy - hd + 3, cx + hw - 3, cy + hd - 3, H - 3, 3, WOOD_DEEP);
  m.rounded(cx - hw, cy - hd, H - 3, cx + hw, cy + hd, H, WOOD, 0.8);
  // The inlaid board, a hair proud of the top.
  const top = H + 0.2;
  for (let sq = 0; sq < 64; sq++) {
    const at = squareAt(sq, cx, cy);
    const dark = (Math.floor(sq / 8) + (sq % 8)) % 2 === 0;
    m.c(at.x, at.y, CHESS_SQUARE, CHESS_SQUARE, H, top, dark ? SQUARE_DARK : SQUARE_LIGHT, {
      bare: true,
    });
  }
  // A stool under each seat.
  for (const s of seats) {
    m.cylinder(s.x, s.y, 0, SEAT_Z - 3, 1.6, 1.6, WOOD_DEEP, { segments: 8 });
    m.cylinder(s.x, s.y, 0, 1, 6, 6, WOOD_DEEP, { segments: 12 });
    m.cylinder(s.x, s.y, SEAT_Z - 3, SEAT_Z, 8, 8, STOOL, { segments: 16 });
  }
  // The game's position.
  const play = playOf(c, 'chess-table');
  const game = play?.piece === 'board' ? play.game : IDLE_GAME;
  const squares = boardSquares(game);
  for (let sq = 0; sq < 64; sq++) {
    const letter = squares[sq];
    if (!letter) continue;
    const at = squareAt(sq, cx, cy);
    if (game.rules === 'chess') chessMan(m, letter, at.x, at.y, top);
    else draughtsMan(m, letter, at.x, at.y, top);
  }
}

// --- Balloons -----------------------------------------------------------------------------------------------------

/** Each balloon's middle in the model's frame (from the weight's middle) and height, for the burst's confetti too. */
export const BALLOON_SPOTS: readonly { dx: number; dy: number; z: number }[] = [
  { dx: -10, dy: -2, z: 78 },
  { dx: 11, dy: 1, z: 80 },
  { dx: -5, dy: 4, z: 96 },
  { dx: 7, dy: -4, z: 98 },
  { dx: 0, dy: 0, z: 88 },
];
export const BALLOON_R = 7;

/** The weight's middle in the model's frame: the footprint's. */
export function balloonsWeight(c: Pick<ModelContext, 'f'>): { x: number; y: number } {
  const { x0, x1, y0, y1 } = c.f.foot;
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
}

function balloons(m: Builder, c: ModelContext, withBalloons = true): void {
  const w = balloonsWeight(c);
  // The gift-wrapped weight and its ribbon band.
  m.rounded(w.x - 6, w.y - 6, 0, w.x + 6, w.y + 6, 10, GIFT, 1.2);
  m.b(w.x - 1, w.y - 6.2, 0, w.x + 1, w.y + 6.2, 10.2, GIFT_BAND, { bare: true });
  m.b(w.x - 6.2, w.y - 1, 0, w.x + 6.2, w.y + 1, 10.2, GIFT_BAND, { bare: true });
  if (!withBalloons) return;
  BALLOON_SPOTS.forEach((b, i) => {
    const colour = BALLOON_COLOURS[i % BALLOON_COLOURS.length]!;
    const x = w.x + b.dx;
    const y = w.y + b.dy;
    m.tube([w.x, w.y, 10], [x, y, b.z - BALLOON_R * 1.15], 0.3, RIBBON, { segments: 4 });
    m.sphere(x, y, b.z, BALLOON_R * 0.85, BALLOON_R * 0.85, BALLOON_R, colour, {
      segments: 12,
      rings: 8,
    });
    // The knot.
    m.cylinder(x, y, b.z - BALLOON_R - 1.2, b.z - BALLOON_R + 0.3, 0.6, 1.2, colour, {
      segments: 6,
    });
  });
}

// --- Karaoke Mic ---------------------------------------------------------------------------------------------------

function karaokeMic(m: Builder, c: ModelContext): void {
  const { x0, x1, y0, y1 } = c.f.foot;
  const x = (x0 + x1) / 2;
  const y = (y0 + y1) / 2;
  const top = KIND_HEIGHT['karaoke-mic']!;
  m.cylinder(x, y, 0, 1.4, 8, 7, CHROME_DEEP, { segments: 16, top: CHROME });
  m.cylinder(x, y, 1.4, top - 6, 0.9, 0.9, CHROME, { segments: 8 });
  // The boom leans back toward the singer (up the canvas, -y), the mic at its end.
  const head: [number, number, number] = [x, y - 8, top];
  m.tube([x, y, top - 6], head, 0.7, CHROME, { segments: 6 });
  m.sphere(head[0], head[1] - 1.5, head[2] + 1, 2.2, 2.2, 2.4, GRILLE, { segments: 10, rings: 6 });
  m.cylinder(head[0], head[1] + 0.5, head[2] - 4, head[2], 1.1, 1.4, 0x111827, { segments: 8 });
  // Its red cable coiled on the floor.
  m.tube([x + 3, y + 1, 0.6], [x + 9, y + 4, 0.6], 0.5, CABLE, { segments: 4 });
  m.tube([x + 9, y + 4, 0.6], [x + 6, y + 8, 0.6], 0.5, CABLE, { segments: 4 });
}

// --- Team Garden ---------------------------------------------------------------------------------------------------

/** Where the garden's six plants stand (x across, in the model's frame), and the bed's soil height. */
export function gardenSpots(c: Pick<ModelContext, 'f'>): { xs: number[]; y: number; soil: number } {
  const { x0, x1, y0, y1 } = c.f.foot;
  const step = (x1 - x0) / 6;
  return {
    xs: Array.from({ length: 6 }, (_, i) => x0 + step * (i + 0.5)),
    y: (y0 + y1) / 2,
    soil: KIND_HEIGHT['garden-bed']!,
  };
}

function plant(
  m: Builder,
  x: number,
  y: number,
  z: number,
  stage: number,
  i: number,
  wilted: boolean,
): void {
  const leaf = wilted ? WILTED : LEAF;
  const deep = wilted ? mix(WILTED, 0x000000, 0.2) : LEAF_DEEP;
  if (stage === 0) {
    // A seed marker on a stick, a mound of soil.
    m.cylinder(x, y, z, z + 1, 2.4, 1.4, mix(SOIL, 0xffffff, 0.12), { segments: 8 });
    if (i % 2 === 0) {
      m.c(x + 3, y, 0.6, 0.6, z, z + 7, WOOD, { bare: true });
      m.c(x + 3, y, 3, 0.6, z + 5, z + 8, 0xf8fafc);
    }
    return;
  }
  // The stem, leaning when wilted.
  const tall = [0, 4, 10, 16, 20][stage]! * (wilted ? 0.7 : 1);
  const lean = wilted ? 3 : 0;
  m.tube([x, y, z], [x + lean, y, z + tall], 0.6, deep, { segments: 5 });
  // Leaves in pairs up the stem, more as it grows; drooping when wilted.
  const pairs = Math.min(3, stage);
  for (let k = 0; k < pairs; k++) {
    const h = z + tall * ((k + 1) / (pairs + 1));
    const droop = wilted ? -2.5 : 1.5;
    for (const s of [-1, 1])
      m.tube([x + (lean * (h - z)) / tall, y, h], [x + s * 4 + lean, y + s, h + droop], 1, leaf, {
        segments: 5,
        r1: 0.4,
      });
  }
  if (stage === 3)
    m.sphere(x + lean, y, z + tall + 1, 1.6, 1.6, 2, wilted ? WILTED : LEAF_DEEP, {
      segments: 8,
      rings: 5,
    });
  if (stage === 4) {
    const petal = wilted ? WILTED : PETALS[i % PETALS.length]!;
    const cz = z + tall + (wilted ? -1 : 1);
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      m.sphere(x + lean + Math.cos(a) * 2, y + Math.sin(a) * 2, cz, 1.6, 1.6, 0.9, petal, {
        segments: 6,
        rings: 4,
      });
    }
    m.sphere(x + lean, y, cz + 0.4, 1.1, 1.1, 0.9, 0xfde047, { segments: 6, rings: 4 });
  }
}

function gardenBed(m: Builder, c: ModelContext): void {
  const { x0, x1, y0, y1 } = c.f.foot;
  const H = KIND_HEIGHT['garden-bed']!;
  // The raised bed: planks round a box of soil.
  m.rounded(x0, y0, 0, x1, y1, H, WOOD, 1);
  m.b(x0 + 3, y0 + 3, H - 2, x1 - 3, y1 - 3, H + 0.3, SOIL, { bare: true });
  for (const z of [H / 3, (2 * H) / 3])
    m.b(x0 - 0.2, y1 - 0.4, z - 0.4, x1 + 0.2, y1 + 0.2, z + 0.4, WOOD_DEEP, { bare: true });
  const play = playOf(c, 'garden-bed');
  const minutes = play?.piece === 'garden' ? play.minutes : 0;
  const stage = gardenStage(minutes);
  const spots = gardenSpots(c);
  spots.xs.forEach((x, i) => plant(m, x, spots.y, H + 0.3, stage, i, c.wilted === true));
  // A little watering can by its right end.
  const cx = x1 + 6;
  const cy = y1 - 4;
  m.cylinder(cx, cy, 0, 7, 3.4, 3, CAN, { segments: 12, top: mix(CAN, 0xffffff, 0.2) });
  m.tube([cx - 2, cy, 4], [cx - 7, cy, 9], 0.6, CAN, { segments: 5 });
  m.tube([cx + 2.5, cy, 6], [cx + 2.5, cy, 9], 0.5, CAN, { segments: 4 });
}

/** The stage thresholds, kept with the models for the sheet's labels. */
export const GARDEN_STAGE_MINUTES = GARDEN_STAGES;

export const GATHERING_MODELS: ModelTable = {
  'chess-table': chessTable,
  balloons: (m, c) => balloons(m, c),
  'karaoke-mic': karaokeMic,
  'garden-bed': gardenBed,
};

/** The Balloons without their balloons: what stays while a burst's confetti plays (moment-acts-gathering.ts). */
export const balloonsWeightOnly = (m: Builder, c: ModelContext) => balloons(m, c, false);
