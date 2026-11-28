// The social pieces' own element fields (docs/specs/009-elements/social-pieces.md): the notes a Notice Board or a
// Calendar Wall holds, the zones the old world clock kept (accepted and ignored) and a jukebox's source, each bounded
// and checked here. Their drawings are office-social.ts's, which re-exports this module. Pure: no React, no DOM.

import { JUKEBOX_TUNE_PREFIX, jukeboxTuneOf } from './jukebox-tunes';

// --- Notes, zones and a source ---------------------------------------------------------------------------------

export type NoteColor = 'yellow' | 'pink' | 'blue' | 'green' | 'purple';
export const NOTE_COLORS: readonly NoteColor[] = ['yellow', 'pink', 'blue', 'green', 'purple'];
export const DEFAULT_NOTE_COLOR: NoteColor = 'yellow';
/** A note card's paper, by colour. */
export const NOTE_PAPER: Record<NoteColor, string> = {
  yellow: '#eee49a',
  pink: '#fbcfe8',
  blue: '#bfdbfe',
  green: '#bbf7d0',
  purple: '#ddd6fe',
};
export const NOTE_COLOR_LABELS: Record<NoteColor, string> = {
  yellow: 'Yellow',
  pink: 'Pink',
  blue: 'Blue',
  green: 'Green',
  purple: 'Purple',
};

/** One note pinned on a notice board (docs/specs/009-elements/social-pieces.md "Notice Board"). */
export type NoticeNote = {
  id: string;
  title?: string;
  text: string;
  author: string;
  // The pinner's adder key (or an Editor's participant key): who may unpin it.
  by: string;
  // When it was pinned, epoch ms.
  at: number;
  color?: NoteColor;
  // The day it is pinned to, on a Calendar Wall (docs/specs/009-elements/team-pieces.md "Calendar Wall"): `YYYY-MM-DD`.
  day?: string;
};

/** The pieces whose notes are `noticeNotes`, changed by the `notice-pin` and `notice-unpin` deltas. */
export const NOTE_PIECE_KINDS: readonly string[] = ['notice-board', 'calendar-wall'];
export function holdsNotes(kind: string): boolean {
  return NOTE_PIECE_KINDS.includes(kind);
}

const pad2 = (v: number) => String(v).padStart(2, '0');

/** The first and last years a note's day may fall in: the Calendar Wall's ‹ and › stop at them. */
export const NOTE_DAY_YEAR_MIN = 2000;
export const NOTE_DAY_YEAR_MAX = 2100;

/** A calendar day (`YYYY-MM-DD`, years 2000 to 2100), checked against its month's length. Parsed by position. */
export function isNoteDay(v: unknown): v is string {
  if (typeof v !== 'string' || v.length !== 10 || v[4] !== '-' || v[7] !== '-') return false;
  const digits = v.slice(0, 4) + v.slice(5, 7) + v.slice(8, 10);
  for (const c of digits) if (c < '0' || c > '9') return false;
  const year = Number(v.slice(0, 4));
  const month = Number(v.slice(5, 7));
  const day = Number(v.slice(8, 10));
  if (year < NOTE_DAY_YEAR_MIN || year > NOTE_DAY_YEAR_MAX || month < 1 || month > 12 || day < 1)
    return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The `YYYY-MM-DD` of a moment on this screen's clock. */
export function localDay(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** The day a note counts on: its own, else the day it was pinned, on this screen's clock. */
export function noteDay(note: NoticeNote): string {
  return note.day ?? localDay(note.at);
}

/** The latest time a JavaScript date holds (8.64e15 ms, about the year 275760). */
const DATE_MS_MAX = 8.64e15;

export const NOTE_TITLE_MAX = 60;
export const NOTE_TEXT_MAX = 280;
export const NOTE_AUTHOR_MAX = 60;
export const NOTES_MAX = 50;
/** How many notes the board's face shows. */
export const NOTES_ON_FACE = 4;

const isStrUpTo =
  (max: number) =>
  (v: unknown): v is string =>
    typeof v === 'string' && v.length <= max;

export function isNoteColor(v: unknown): v is NoteColor {
  return (NOTE_COLORS as readonly unknown[]).includes(v);
}

export function isNoticeNote(v: unknown): v is NoticeNote {
  if (typeof v !== 'object' || v === null) return false;
  const n = v as Record<string, unknown>;
  return (
    typeof n.id === 'string' &&
    n.id.length > 0 &&
    n.id.length <= 64 &&
    (n.title === undefined || isStrUpTo(NOTE_TITLE_MAX)(n.title)) &&
    typeof n.text === 'string' &&
    n.text.trim().length > 0 &&
    n.text.length <= NOTE_TEXT_MAX &&
    isStrUpTo(NOTE_AUTHOR_MAX)(n.author) &&
    typeof n.by === 'string' &&
    n.by.length > 0 &&
    n.by.length <= 128 &&
    // A time a date can show: the face prints the day it was pinned, which throws past Date's range.
    typeof n.at === 'number' &&
    Number.isInteger(n.at) &&
    n.at >= 0 &&
    n.at <= DATE_MS_MAX &&
    (n.color === undefined || isNoteColor(n.color)) &&
    (n.day === undefined || isNoteDay(n.day))
  );
}

/** The note's own fields alone, so a field the wire does not define is never stored on the board. */
export function noteFields(n: NoticeNote): NoticeNote {
  return {
    id: n.id,
    ...(n.title === undefined ? {} : { title: n.title }),
    text: n.text,
    author: n.author,
    by: n.by,
    at: n.at,
    ...(n.color === undefined ? {} : { color: n.color }),
    ...(n.day === undefined ? {} : { day: n.day }),
  };
}

export function isNoticeNotes(v: unknown): v is NoticeNote[] {
  if (!Array.isArray(v) || v.length > NOTES_MAX || !v.every(isNoticeNote)) return false;
  return new Set(v.map((n) => n.id)).size === v.length;
}

/** The notes newest first, for the face and the popover. */
export function notesNewestFirst(notes: readonly NoticeNote[] | undefined): NoticeNote[] {
  return [...(notes ?? [])].sort((a, b) => b.at - a.at);
}

/**
 * What a Participant's update leaves on a notice board (docs/specs/013-workspace/share-roles.md): every stored note
 * it did not sign, its own stored notes the incoming list still holds, and the notes the incoming list adds that it
 * signed. Anything else the incoming list says is ignored. Answers the stored array itself when nothing changes.
 */
export function mergeNoticeNotes(
  stored: readonly NoticeNote[] | undefined,
  incoming: unknown,
  adderKey: string | null,
): NoticeNote[] | undefined {
  if (!adderKey || !Array.isArray(incoming)) return stored ? [...stored] : undefined;
  const before = stored ?? [];
  const incomingIds = new Set(
    incoming.filter((n): n is NoticeNote => isNoticeNote(n)).map((n) => n.id),
  );
  const storedIds = new Set(before.map((n) => n.id));
  const kept = before.filter((n) => n.by !== adderKey || incomingIds.has(n.id));
  const added = incoming
    .filter((n): n is NoticeNote => isNoticeNote(n) && n.by === adderKey && !storedIds.has(n.id))
    .map(noteFields);
  const next = [...kept, ...added].slice(0, NOTES_MAX);
  if (next.length === before.length && next.every((n, i) => n === before[i]))
    return stored ? [...stored] : undefined;
  return next.length > 0 ? next : undefined;
}

/**
 * One time zone on the old World Clock: an IANA zone and its label. The Clock (social-pieces.md "Clock") shows each
 * viewer's own time and reads no zones; a stored `clockZones` is still validated so old documents load, and ignored.
 */
export type ClockZone = { zone: string; label: string };
export const CLOCK_ZONES_MAX = 6;
export const CLOCK_LABEL_MAX = 24;
// An IANA name's shape ("Europe/London", "America/Argentina/Buenos_Aires", "UTC", "Etc/GMT+5").
const ZONE_PATTERN = /^[A-Za-z][A-Za-z0-9_+-]{0,30}(?:\/[A-Za-z0-9_+-]{1,30}){0,2}$/;

export function isClockZone(v: unknown): v is ClockZone {
  if (typeof v !== 'object' || v === null) return false;
  const z = v as Record<string, unknown>;
  return (
    typeof z.zone === 'string' && ZONE_PATTERN.test(z.zone) && isStrUpTo(CLOCK_LABEL_MAX)(z.label)
  );
}

export function isClockZones(v: unknown): v is ClockZone[] {
  return Array.isArray(v) && v.length <= CLOCK_ZONES_MAX && v.every(isClockZone);
}

export const JUKEBOX_SOURCE_MAX = 500;

/**
 * Whether a value is a jukebox source: a built-in tune (`tune:<id>`, jukebox-tunes.ts) or an https address of at
 * most JUKEBOX_SOURCE_MAX characters.
 */
export function isJukeboxSource(v: unknown): v is string {
  if (typeof v !== 'string' || v.length === 0 || v.length > JUKEBOX_SOURCE_MAX) return false;
  if (v.startsWith(JUKEBOX_TUNE_PREFIX)) return jukeboxTuneOf(v) !== null;
  try {
    const url = new URL(v);
    return url.protocol === 'https:' && url.hostname.length > 0;
  } catch {
    return false;
  }
}
