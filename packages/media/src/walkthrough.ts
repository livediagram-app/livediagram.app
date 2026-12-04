// Walkthroughs (liveworkspace/docs/specs/006-media/walkthroughs.md): the narrated recordings the canvas apps keep in
// the media service. What one may be, the timeline it carries, and the rules the recorder, each app's door and the
// service all apply, so none of them can drift. Pure: no DOM, no Worker globals.

import { MEDIA_ID_MAX } from './limits';

// Ten minutes: a walkthrough explains a canvas; past ten minutes it is a meeting.
export const WALKTHROUGH_MAX_MS = 10 * 60 * 1000;
// The recorder's bit rates: a screen recording keeps a canvas's lines and text sharp at 1080p (mostly still frames), and
// Opus speech is clear from 32 kbit/s.
export const WALKTHROUGH_VIDEO_BPS = 1_000_000;
export const WALKTHROUGH_AUDIO_BPS = 48_000;
// Ten minutes at both rates is 78.6 MB; 90 MiB (94.4 MB) leaves a fifth for an encoder that overshoots and stays under the
// 100 MB a Worker request may carry.
export const WALKTHROUGH_MEDIA_MAX_BYTES = 90 * 1024 * 1024;
export const WALKTHROUGH_MEDIA_MAX_MB = WALKTHROUGH_MEDIA_MAX_BYTES / (1024 * 1024);

/**
 * The video bit rate a recording allowed `maxMs` is made at (walkthroughs.md "Thirty minutes in one upload"). The
 * media goes up in one request, so a longer limit spreads the bytes ten minutes makes at the full rates over its own
 * length: thirty minutes records video at 301,333 bits/s, and with the sound's 48,000 comes to the same 78.6 MB, under
 * WALKTHROUGH_MEDIA_MAX_BYTES with the same room to spare. Ten minutes or less records at the full rate.
 */
export function walkthroughVideoBps(maxMs: number): number {
  if (!(maxMs > WALKTHROUGH_MAX_MS)) return WALKTHROUGH_VIDEO_BPS;
  const budgetBits = (WALKTHROUGH_VIDEO_BPS + WALKTHROUGH_AUDIO_BPS) * (WALKTHROUGH_MAX_MS / 1000);
  return Math.floor(budgetBits / (maxMs / 1000)) - WALKTHROUGH_AUDIO_BPS;
}

/**
 * The most bytes a recording allowed `maxMs` may be (walkthroughs.md "Length, checked by size"). The service cannot
 * time a recording: `durationMs` is the browser's word. What it can weigh is the media itself, so a limit under ten
 * minutes takes that share of the cap (five minutes: 45 MiB, its 39.3 MB at the full rates with the same fifth to
 * spare). Ten minutes or more takes the whole cap: a longer limit is recorded at a lower rate to the same bytes.
 */
export function walkthroughMediaMaxBytes(maxMs: number): number {
  if (!(maxMs < WALKTHROUGH_MAX_MS)) return WALKTHROUGH_MEDIA_MAX_BYTES;
  return Math.ceil(WALKTHROUGH_MEDIA_MAX_BYTES * (Math.max(0, maxMs) / WALKTHROUGH_MAX_MS));
}
// The view and the pointer are sampled at most ten times a second each: ten minutes is about 12,000 events (0.7 MB).
export const WALKTHROUGH_EVENTS_MAX_BYTES = 2 * 1024 * 1024;
export const WALKTHROUGH_EVENTS_MAX = 20_000;
// A start's body: the events and a little more for the title and the numbers.
export const WALKTHROUGH_START_MAX_BYTES = WALKTHROUGH_EVENTS_MAX_BYTES + 16 * 1024;
export const WALKTHROUGH_HIDDEN_MAX = 2_000;
export const WALKTHROUGH_TITLE_MAX = 120;
export const WALKTHROUGH_AUTHOR_MAX = 80;
export const WALKTHROUGH_FINGERPRINT_MAX = 128;
export const WALKTHROUGH_TABS_MAX = 500;
export const WALKTHROUGHS_PER_ITEM_MAX = 50;
// The Explorer's Walkthroughs library: a person's own, newest first, in one app.
export const WALKTHROUGHS_PER_OWNER_LIST_MAX = 200;
// A space's Walkthroughs page (walkthroughs.md "The Explorer's Walkthroughs"): the items of the space looked at, most
// recently changed first, and the ids one service call takes.
export const WALKTHROUGH_SPACE_ITEMS_MAX = 1_000;
export const WALKTHROUGH_ITEMS_PER_CALL_MAX = 500;
// A start whose media never arrives is swept after an hour.
export const WALKTHROUGH_PENDING_MS = 60 * 60 * 1000;
export const WALKTHROUGH_DEFAULT_TITLE = 'Walkthrough';
// A public link's code: 22 URL-safe characters, 132 bits from the CSPRNG.
export const WALKTHROUGH_SHARE_CODE_LENGTH = 22;

/** Whether a value is a public link's code in shape (not whether one is on). */
export function isWalkthroughShareCode(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length === WALKTHROUGH_SHARE_CODE_LENGTH &&
    /^[A-Za-z0-9_-]+$/.test(value)
  );
}

// Chrome, Edge and Firefox record WebM; Safari records MP4. Video when the camera was on, audio when it was off.
export const ACCEPTED_WALKTHROUGH_TYPES = [
  'video/webm',
  'video/mp4',
  'audio/webm',
  'audio/mp4',
] as const;
export type WalkthroughMediaType = (typeof ACCEPTED_WALKTHROUGH_TYPES)[number];

export const WALKTHROUGH_CORNERS = [
  'bottom-left',
  'bottom-right',
  'top-left',
  'top-right',
] as const;
export type WalkthroughCorner = (typeof WALKTHROUGH_CORNERS)[number];

export type WalkthroughEvent =
  // The canvas point at the screen's centre, the zoom, and the canvas's size on screen then.
  | { t: number; k: 'view'; cx: number; cy: number; zoom: number; w: number; h: number }
  // The pointer, in canvas coordinates.
  | { t: number; k: 'cursor'; x: number; y: number }
  // The pointer left the canvas, or went over a hidden element.
  | { t: number; k: 'cursor-out' }
  // A press on an element: the player rings it.
  | { t: number; k: 'point'; id: string }
  | { t: number; k: 'tab'; tab: string }
  // A deck's slide, or null when the deck ends.
  | { t: number; k: 'slide'; slide: string | null; label?: string };

export type WalkthroughEvents = {
  v: 1;
  // A screen recording (owner, 2026-11-17): the media is a video of the tab, and there is nothing to replay.
  screen?: true;
  durationMs: number;
  camera: boolean;
  corner: WalkthroughCorner;
  startTab: string;
  hidden: string[];
  fingerprints: Record<string, string>;
  events: WalkthroughEvent[];
};

/** One walkthrough as the service keeps it. The owner travels beside it, never in it. */
export type Walkthrough = {
  id: string;
  item: string;
  title: string;
  author: string | null;
  durationMs: number;
  mediaType: WalkthroughMediaType;
  mediaBytes: number;
  camera: boolean;
  // A video of the screen; false for a replay recorded before.
  screen: boolean;
  // Its public link's code while the link is on, else null.
  shareCode: string | null;
  createdAt: number;
  ready: boolean;
};

/** What a public link shows: the video's name and maker, and nothing of the document. */
export type WalkthroughShared = {
  title: string;
  author: string | null;
  app: string;
  durationMs: number;
  mediaType: WalkthroughMediaType;
  createdAt: number;
};

/** One walkthrough as an app's door tells its editor. `canDelete` also says who may rename and share it. */
export type WalkthroughSummary = Omit<Walkthrough, 'item' | 'ready'> & {
  mine: boolean;
  canDelete: boolean;
};

/**
 * What the caller may record on an item, with Pro on (walkthroughs.md "With Pro on"): the longest recording, how many
 * walkthroughs they have stored, how many they may (null is no limit), and the scope whose tier set them, for the
 * offer (null for a guest). The service answers it; the recorder never works a limit out.
 */
export type WalkthroughLimits = {
  maxMs: number;
  stored: number;
  storedLimit: number | null;
  /** The scope whose tier set `maxMs`: the recorder's own, or the item's owner's when that is the better one. */
  owner: string | null;
  /** The scope whose tier set `storedLimit`: always the recorder's own. Absent from a service older than it. */
  storedOwner?: string | null;
};

/** One of the caller's own walkthroughs in the Explorer's library: which item it is on, too. */
export type WalkthroughLibraryEntry = WalkthroughSummary & { item: string };

/** What a recorder sends to start one. */
export type WalkthroughStart = {
  item: string;
  title: string;
  author: string | null;
  mediaType: WalkthroughMediaType;
  mediaBytes: number;
  events: WalkthroughEvents;
};

/** A refusal, as each layer answers it: the status and the body. */
export type WalkthroughRefusal = {
  status: number;
  body: { error: string } & Record<string, unknown>;
};

/** The base type of a recorder's MIME type (`video/webm;codecs=vp8,opus` is `video/webm`), or null when not accepted. */
export function walkthroughMediaType(value: unknown): WalkthroughMediaType | null {
  if (typeof value !== 'string') return null;
  const base = value.split(';')[0]!.trim().toLowerCase();
  return (ACCEPTED_WALKTHROUGH_TYPES as readonly string[]).includes(base)
    ? (base as WalkthroughMediaType)
    : null;
}

/** The container a file's first bytes say it is: WebM's EBML header, or MP4's `ftyp` box. */
export function sniffWalkthroughContainer(bytes: Uint8Array): 'webm' | 'mp4' | null {
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3)
    return 'webm';
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70)
    return 'mp4';
  return null;
}

export function containerOf(type: WalkthroughMediaType): 'webm' | 'mp4' {
  return type.endsWith('webm') ? 'webm' : 'mp4';
}

const collapse = (value: string) => value.replace(/\s+/g, ' ').trim();
const cut = (value: string, max: number) => Array.from(value).slice(0, max).join('');

/** A title as stored: collapsed, cut to WALKTHROUGH_TITLE_MAX, "Walkthrough" when empty. */
export function normaliseWalkthroughTitle(value: unknown): string {
  const title = typeof value === 'string' ? cut(collapse(value), WALKTHROUGH_TITLE_MAX) : '';
  return title || WALKTHROUGH_DEFAULT_TITLE;
}

/** The recorder's name as stored, or null. */
export function normaliseWalkthroughAuthor(value: unknown): string | null {
  const author = typeof value === 'string' ? cut(collapse(value), WALKTHROUGH_AUTHOR_MAX) : '';
  return author || null;
}

const isId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= MEDIA_ID_MAX;
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isSize = (value: unknown): value is number => isNumber(value) && value > 0 && value < 1e6;

// One event, checked; null when it is not one.
function parseEvent(value: unknown): WalkthroughEvent | null {
  if (typeof value !== 'object' || value === null) return null;
  const e = value as Record<string, unknown>;
  if (!isNumber(e.t)) return null;
  const t = e.t;
  switch (e.k) {
    case 'view':
      return isNumber(e.cx) && isNumber(e.cy) && isSize(e.zoom) && isSize(e.w) && isSize(e.h)
        ? { t, k: 'view', cx: e.cx, cy: e.cy, zoom: e.zoom, w: e.w, h: e.h }
        : null;
    case 'cursor':
      return isNumber(e.x) && isNumber(e.y) ? { t, k: 'cursor', x: e.x, y: e.y } : null;
    case 'cursor-out':
      return { t, k: 'cursor-out' };
    case 'point':
      return isId(e.id) ? { t, k: 'point', id: e.id } : null;
    case 'tab':
      return isId(e.tab) ? { t, k: 'tab', tab: e.tab } : null;
    case 'slide': {
      if (e.slide !== null && !isId(e.slide)) return null;
      const label = typeof e.label === 'string' ? cut(e.label, WALKTHROUGH_TITLE_MAX) : undefined;
      return label === undefined
        ? { t, k: 'slide', slide: e.slide }
        : { t, k: 'slide', slide: e.slide, label };
    }
    default:
      return null;
  }
}

/**
 * The events as they may be stored: in time order, inside the recording, and with nothing naming a hidden element.
 * Run by the recorder before the upload and by the service when the events arrive, so a hidden element stays out of
 * what is stored whoever sent it.
 */
export function sealWalkthroughEvents(
  input: WalkthroughEvents,
  maxMs: number = WALKTHROUGH_MAX_MS,
): WalkthroughEvents {
  const hidden = [...new Set(input.hidden)].slice(0, WALKTHROUGH_HIDDEN_MAX);
  const hiddenSet = new Set(hidden);
  const durationMs = Math.max(0, Math.min(Math.round(input.durationMs), maxMs));
  const events = input.events
    .filter((e) => !(e.k === 'point' && hiddenSet.has(e.id)))
    .map((e) => ({ ...e, t: Math.max(0, Math.min(Math.round(e.t), durationMs)) }))
    // A stable sort: two events at the same moment keep the order they were made in.
    .sort((a, b) => a.t - b.t)
    .slice(0, WALKTHROUGH_EVENTS_MAX);
  return { ...input, v: 1, durationMs, hidden, events };
}

/** The events from the wire, checked and sealed, or null when they are not a walkthrough's. */
export function parseWalkthroughEvents(
  value: unknown,
  maxMs: number = WALKTHROUGH_MAX_MS,
): WalkthroughEvents | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (v.v !== 1 || !isNumber(v.durationMs) || v.durationMs < 0) return null;
  if (typeof v.camera !== 'boolean') return null;
  if (!(WALKTHROUGH_CORNERS as readonly unknown[]).includes(v.corner)) return null;
  if (!isId(v.startTab)) return null;
  if (!Array.isArray(v.hidden) || v.hidden.length > WALKTHROUGH_HIDDEN_MAX) return null;
  if (!v.hidden.every(isId)) return null;
  if (typeof v.fingerprints !== 'object' || v.fingerprints === null) return null;
  const prints = Object.entries(v.fingerprints as Record<string, unknown>);
  if (prints.length > WALKTHROUGH_TABS_MAX) return null;
  const fingerprints: Record<string, string> = {};
  for (const [tab, print] of prints) {
    if (!isId(tab) || typeof print !== 'string' || print.length > WALKTHROUGH_FINGERPRINT_MAX) {
      return null;
    }
    fingerprints[tab] = print;
  }
  if (!Array.isArray(v.events) || v.events.length > WALKTHROUGH_EVENTS_MAX) return null;
  const events: WalkthroughEvent[] = [];
  for (const raw of v.events) {
    const event = parseEvent(raw);
    if (!event || event.t < 0 || event.t > v.durationMs) return null;
    events.push(event);
  }
  return sealWalkthroughEvents(
    {
      v: 1,
      ...(v.screen === true ? { screen: true as const } : {}),
      durationMs: v.durationMs,
      camera: v.camera,
      corner: v.corner as WalkthroughCorner,
      startTab: v.startTab,
      hidden: v.hidden as string[],
      fingerprints,
      events,
    },
    maxMs,
  );
}

const refuse = (status: number, error: string, extra: Record<string, unknown> = {}) =>
  ({ ok: false, refusal: { status, body: { error, ...extra } } }) as const;

/** A start's body, checked cheapest first, or the refusal to answer (the spec's "Refusals"). `maxMs` is the longest
 *  the recording may be: the legacy cap unless the caller holds a tier's (walkthroughs.md "With Pro on"). */
export function parseWalkthroughStart(
  value: unknown,
  maxMs: number = WALKTHROUGH_MAX_MS,
): { ok: true; start: WalkthroughStart } | { ok: false; refusal: WalkthroughRefusal } {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return refuse(400, 'invalid_body');
  }
  const body = value as Record<string, unknown>;
  if (!isId(body.item)) return refuse(400, 'invalid_item');
  const mediaType = walkthroughMediaType(body.mediaType);
  if (!mediaType)
    return refuse(415, 'unsupported_type', { acceptedTypes: ACCEPTED_WALKTHROUGH_TYPES });
  const mediaBytes = body.mediaBytes;
  if (!Number.isInteger(mediaBytes) || (mediaBytes as number) <= 0) {
    return refuse(400, 'invalid_size');
  }
  // The length limit, weighed: more bytes than `maxMs` makes at the recorder's rates is a longer recording, whatever
  // duration the body declares.
  const maxBytes = walkthroughMediaMaxBytes(maxMs);
  if ((mediaBytes as number) > maxBytes) {
    return refuse(413, 'file_too_large', { limitBytes: maxBytes });
  }
  const raw = body.events as { durationMs?: unknown } | null | undefined;
  if (isNumber(raw?.durationMs) && raw.durationMs > maxMs) {
    return refuse(413, 'too_long', { limitMs: maxMs });
  }
  const events = parseWalkthroughEvents(body.events, maxMs);
  if (!events) return refuse(400, 'invalid_events');
  return {
    ok: true,
    start: {
      item: body.item,
      title: normaliseWalkthroughTitle(body.title),
      author: normaliseWalkthroughAuthor(body.author),
      mediaType,
      mediaBytes: mediaBytes as number,
      events,
    },
  };
}

/** A refusal in words a person can act on, for the recorder's save card. */
export function walkthroughRefusalMessage(
  body: { error?: unknown } & Record<string, unknown>,
): string {
  switch (body.error) {
    case 'file_too_large':
      return `This walkthrough is over ${WALKTHROUGH_MEDIA_MAX_MB} MB, the most one may be.`;
    case 'too_long': {
      const minutes = isNumber(body.limitMs) ? Math.round(body.limitMs / 60_000) : 10;
      return `This walkthrough is over ${minutes} minutes, the longest one may be.`;
    }
    case 'item_full':
      return `This already has ${WALKTHROUGHS_PER_ITEM_MAX} walkthroughs. Delete one to save another.`;
    case 'walkthroughs_full':
      return body.reason === 'bytes'
        ? 'Your walkthroughs have used all the space you have for them. Delete one to save another.'
        : `You have ${String(body.limit)} walkthroughs already. Delete one to save another.`;
    case 'unsupported_type':
      return "This browser recorded in a format that can't be kept. Try Chrome, Edge, Firefox or Safari.";
    case 'forbidden':
      return 'Only an Editor can save a walkthrough here.';
    case 'walkthroughs_unavailable':
      return "Walkthroughs can't be saved right now. Try again in a moment.";
    default:
      return "The walkthrough couldn't be saved. Try again.";
  }
}
