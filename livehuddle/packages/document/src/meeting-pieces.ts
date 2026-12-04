// The meeting pieces (docs/specs/009-elements/screen-and-room-sign.md): a Screen that shows a share from someone in
// its room, and a Room Sign that says whether its room is free. What both stand for, the room each belongs to, the
// Screen's video link and the Sign's words. Pure: no React, no DOM. Who is inside a room and who is sharing are
// presence and the call, read by the editor; nothing here is stored about them.

import {
  isLiveItem,
  isLiveName,
  type LiveItem,
  type LiveTab,
} from '@liveworkspace/element-model/live-item';
import { embedTargetFor, type EmbedTarget } from './youtube';
import type { CallZone } from './call-geometry';
import { APP_BOARD_APP, APP_BOARD_MAX, APP_BOARD_MIN, isAppBoardShape } from './team-utility-kinds';

export type MeetingPieceKind = 'screen' | 'room-sign';
export const MEETING_PIECE_KINDS: readonly MeetingPieceKind[] = ['screen', 'room-sign'];

export function isMeetingPieceShape(kind: string): kind is MeetingPieceKind {
  return kind === 'screen' || kind === 'room-sign';
}

/** Each piece's design box, the size a new one is placed at; both are aspect locked. */
export const MEETING_PIECE_SIZE: Readonly<
  Record<MeetingPieceKind, { width: number; height: number }>
> = {
  screen: { width: 192, height: 120 },
  'room-sign': { width: 136, height: 72 },
};

/** A piece outside every room belongs to the nearest one whose floor is within this many canvas px of its centre. */
export const MEETING_PIECE_REACH_PX = 64;

type Box = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

// How far a point is from a zone's box: 0 inside it.
function gapTo(x: number, y: number, z: CallZone): number {
  const dx = Math.max(z.x0 - x, 0, x - z.x1);
  const dy = Math.max(z.y0 - y, 0, y - z.y1);
  return Math.hypot(dx, dy);
}

/**
 * The room (or Office Pod) a Screen or Room Sign belongs to (the spec's "A piece's room"): the innermost zone its
 * centre is inside, else the nearest within MEETING_PIECE_REACH_PX (ties to the smaller, then the lower id), else null.
 */
export function meetingPieceRoom(el: Box, zones: readonly CallZone[]): string | null {
  const x = el.x + el.width / 2;
  const y = el.y + el.height / 2;
  let best: CallZone | null = null;
  let bestGap = Infinity;
  for (const z of zones) {
    let gap = gapTo(x, y, z);
    // A Room Builder room's box can hold corners outside its outline; the box is close enough for "beside it".
    if (gap > MEETING_PIECE_REACH_PX) continue;
    // Inside counts as 0, and among those inside the innermost (smallest) wins.
    gap = gap === 0 ? -1 / z.area : gap;
    if (
      !best ||
      gap < bestGap ||
      (gap === bestGap && (z.area < best.area || (z.area === best.area && z.id < best.id)))
    ) {
      best = z;
      bestGap = gap;
    }
  }
  return best?.id ?? null;
}

// --- The Screen ----------------------------------------------------------------

/** The longest Video Link a Screen keeps. */
export const SCREEN_URL_MAX = 2048;

/** What `screenUrl` may hold: an http(s) address of at most SCREEN_URL_MAX characters. */
export function isScreenUrl(v: unknown): v is string {
  return typeof v === 'string' && v.length <= SCREEN_URL_MAX && /^https?:\/\/\S+$/i.test(v);
}

const SCREEN_PROVIDERS: ReadonlySet<string> = new Set(['youtube', 'vimeo', 'loom']);

/** A Screen's video: the embed for a YouTube, Vimeo or Loom link (the embeds' own parser), or null for anything else. */
export function screenVideoTarget(url: string | undefined): EmbedTarget | null {
  if (!url) return null;
  const target = embedTargetFor(url);
  return target && SCREEN_PROVIDERS.has(target.provider) ? target : null;
}

/**
 * The Screen's drawing on its 192 × 120 design box: the bezel, the panel inside it and the status light on the
 * bezel's lower edge, shared by the canvas and the export so both draw the same screen.
 */
export const SCREEN_ART = {
  bezel: { x: 0, y: 0, w: 192, h: 120, rx: 8 },
  panel: { x: 6, y: 6, w: 180, h: 104, rx: 3 },
  light: { cx: 96, cy: 115, r: 1.8 },
  // A soft shadow on the wall behind, offset down and right.
  shadow: { dx: 3, dy: 5, opacity: 0.18 },
  tones: {
    bezel: '#1f2937',
    bezelEdge: '#4b5563',
    panel: '#0f172a',
    panelLit: '#111827',
    ink: '#94a3b8',
  },
} as const;

// --- A Screen's size (screen-and-room-sign.md "Any size up to a wall", Work Tracker 1427) -------------------------

/** The smallest Screen, and the largest: a wall-filling one. */
export const SCREEN_MIN = { width: 96, height: 60 } as const;
export const SCREEN_MAX = { width: 1600, height: 1000 } as const;

/**
 * A resized Screen's box kept between SCREEN_MIN and SCREEN_MAX, its top left where the resize put it. With its
 * proportions kept (`locked`) the whole box scales by one factor, so the ratio holds at either bound.
 */
export function clampScreenBox<B extends { width: number; height: number }>(
  box: B,
  locked: boolean,
): B {
  return clampBoxBetween(box, locked, SCREEN_MIN, SCREEN_MAX);
}

type Size = { readonly width: number; readonly height: number };

/** A resized box kept between `min` and `max`, its top left kept; locked, the whole box scales by one factor. */
export function clampBoxBetween<B extends { width: number; height: number }>(
  box: B,
  locked: boolean,
  min: Size,
  max: Size,
): B {
  const { width, height } = box;
  if (width <= 0 || height <= 0) return box;
  if (locked) {
    const up = Math.max(min.width / width, min.height / height, 1);
    const down = Math.min(max.width / width, max.height / height, 1);
    const k = up > 1 ? up : down;
    if (k === 1) return box;
    return { ...box, width: Math.round(width * k), height: Math.round(height * k) };
  }
  const w = Math.min(max.width, Math.max(min.width, width));
  const h = Math.min(max.height, Math.max(min.height, height));
  return w === width && h === height ? box : { ...box, width: w, height: h };
}

/**
 * A resized piece's box kept to its kind's bounds: a Screen's (screen-and-room-sign.md "Any size up to a wall") or an
 * app board's (app-boards.md "Sizes"); any other piece's box as it is.
 */
export function clampPieceBox<B extends { width: number; height: number }>(
  kind: string,
  box: B,
  locked: boolean,
): B {
  if (kind === 'screen') return clampScreenBox(box, locked);
  if (isAppBoardShape(kind)) return clampBoxBetween(box, locked, APP_BOARD_MIN, APP_BOARD_MAX);
  return box;
}

// --- A Screen's source (screen-and-room-sign.md "Choosing what it shows") ---------------------------------------

/** What an Editor puts on a Screen: a file (its link, its name, the tab it opens on), a video link, or nothing. */
export type ScreenSource =
  | { kind: 'file'; liveItem: LiveItem; liveName: string; liveTab?: LiveTab }
  | { kind: 'video'; url: string }
  | { kind: 'none' };

/** The fields a source writes on a Screen: one source at a time, so each clears the other's fields. */
export function screenSourcePatch(source: ScreenSource): {
  screenUrl: string | undefined;
  liveItem: LiveItem | undefined;
  liveName: string | undefined;
  liveTab: LiveTab | undefined;
} {
  if (source.kind === 'file')
    return {
      screenUrl: undefined,
      liveItem: source.liveItem,
      liveName: source.liveName,
      liveTab: source.liveTab,
    };
  return {
    screenUrl: source.kind === 'video' ? source.url : undefined,
    liveItem: undefined,
    liveName: undefined,
    liveTab: undefined,
  };
}

export type { LiveItem, LiveTab };

/**
 * An app board's source as stored (app-boards.md "The face"): the file's link alone, its name and its tab's name kept
 * empty so no title of the file is in the Space; anything but a file clears it. A board never plays a video.
 */
export function appBoardSourcePatch(source: ScreenSource): ReturnType<typeof screenSourcePatch> {
  return screenSourcePatch(
    source.kind === 'file'
      ? {
          kind: 'file',
          liveItem: source.liveItem,
          liveName: '',
          ...(source.liveTab ? { liveTab: { id: source.liveTab.id, name: '' } } : {}),
        }
      : { kind: 'none' },
  );
}

/**
 * The file an app board shows, or null: none chosen, or a link to another app than the board's own (the kind is the
 * app, app-boards.md "One kind per app"), which the board never shows.
 */
export function appBoardFile(el: {
  shape?: string;
  liveItem?: LiveItem;
  liveName?: string;
  liveTab?: LiveTab;
}): ScreenFile | null {
  if (!isAppBoardShape(el.shape) || el.liveItem?.app !== APP_BOARD_APP[el.shape]) return null;
  return screenFile(el);
}

/** The file a Screen shows: the link, its name as chosen, and the tab it opens on (none: the first). */
export type ScreenFile = { liveItem: LiveItem; liveName: string; liveTab?: LiveTab };

/** The file a Screen shows, or null. */
export function screenFile(el: {
  liveItem?: LiveItem;
  liveName?: string;
  liveTab?: LiveTab;
}): ScreenFile | null {
  if (!el.liveItem) return null;
  return {
    liveItem: el.liveItem,
    liveName: el.liveName ?? '',
    ...(el.liveTab ? { liveTab: el.liveTab } : {}),
  };
}

/** A template door's `screen` (kits.md "The apps' door") as a Screen's file, checked as a live embed's link; else null. */
export function screenFileOfSeed(
  seed: { app: string; itemId: string; name: string } | undefined,
): { liveItem: LiveItem; liveName: string } | null {
  if (!seed) return null;
  const liveItem = { app: seed.app, itemId: seed.itemId };
  return isLiveItem(liveItem) && isLiveName(seed.name) ? { liveItem, liveName: seed.name } : null;
}

/**
 * Every Screen among `elements` with no source of its own, showing `file` (calls-from-items.md "The Space": a call's
 * Document Room opens with the call's item on its wall). Anything else is left as it is; no Screen, nothing changes.
 */
export function withScreenFile<
  E extends { type: string; shape?: string; screenUrl?: string; liveItem?: LiveItem },
>(elements: readonly E[], file: { liveItem: LiveItem; liveName: string }): E[] {
  return elements.map((el): E =>
    el.type === 'shape' && el.shape === 'screen' && !el.screenUrl && !el.liveItem
      ? { ...el, liveItem: file.liveItem, liveName: file.liveName }
      : el,
  );
}

/** The idle face's words. */
export const SCREEN_IDLE_TEXT = 'No one is sharing';

// --- The Room Sign -------------------------------------------------------------

export type RoomSignStatus = 'free' | 'in-use' | 'dnd';

/** The status lamp's colour, per status, the same on light and dark paper: natural tones, as every piece's palette. */
export const ROOM_SIGN_TONES: Readonly<Record<RoomSignStatus, string>> = {
  free: '#3f9d5a',
  'in-use': '#d4932f',
  dnd: '#c8503c',
};

/**
 * The Room Sign's drawing on its 136 × 72 design box (screen-and-room-sign.md "Room Sign"; furniture-art-style.md): a
 * walnut frame with a brass screw in each corner round a cream nameplate, an enamel strip in the status's colour down
 * the nameplate's left edge, the name on the first line, the status lamp and line on the second, and the brass Knock
 * button at the lower right. Shared by the canvas and the export; one sign on every paper, as a real one is.
 */
export const ROOM_SIGN_ART = {
  plaque: { w: 136, h: 72, rx: 9 },
  // The nameplate inside the frame.
  plate: { x: 6, y: 6, w: 124, h: 60, rx: 5 },
  // The enamel strip down the nameplate's left edge.
  stripe: { x: 6, w: 5 },
  screws: [
    { cx: 3.5, cy: 3.5 },
    { cx: 132.5, cy: 3.5 },
    { cx: 3.5, cy: 68.5 },
    { cx: 132.5, cy: 68.5 },
  ],
  name: { x: 18, y: 27, size: 14 },
  status: { dotX: 22, y: 46, size: 11 },
  knock: { x: 74, y: 49, w: 50, h: 14 },
  tones: {
    frame: '#7c4f2c',
    frameLit: '#9a6a3f',
    frameEdge: '#4d2f18',
    plate: '#f4efe4',
    plateShade: '#e6dccb',
    plateEdge: '#b9a88e',
    ink: '#2f241b',
    soft: '#6b5a48',
    screw: '#d9b56a',
    screwEdge: '#8a6a2a',
    brass: '#d9b56a',
    brassLit: '#f0d79a',
    brassEdge: '#8a6a2a',
  },
} as const;

/** How long a room has been in use, as the sign says it: "Just now", "5 min", "1 h 20 min". */
export function inUseFor(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** The sign's status line: "Free", "In Use · 3 · 12 min" or "Do Not Disturb". */
export function roomSignLine(status: RoomSignStatus, count: number, inUseMs: number): string {
  if (status === 'free') return 'Free';
  if (status === 'dnd') return 'Do Not Disturb';
  return `In Use · ${count} · ${inUseFor(inUseMs)}`;
}

/** The sign's name: its room's label, an Office Pod's label or "Office Pod", or "No Room". */
export function roomSignName(room: { shape?: string; label?: string } | null): string {
  if (!room) return 'No Room';
  const label = (room.label ?? '').trim();
  if (label) return label;
  return room.shape === 'office-pod' ? 'Office Pod' : 'Room';
}
