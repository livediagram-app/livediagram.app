// A live embed (liveworkspace/docs/specs/004-index/live-embeds.md): the Embed element showing another app's item live,
// read-only. The element keeps the link (`liveItem`, the item's app and index id, not secret and opening nothing by
// itself) and a snapshot beside it (`liveName`, `livePoster`), so it draws without the item: for a reader who cannot
// open it, an export and a Community copy. Pure, and free of the index client (its guards are restated here).
import { stringRule, type FieldCheck } from '@liveworkspace/model-core/validate-primitives';

// The apps that serve a workbench frame, so the ones a live embed can show: every app but livehuddle, which shows them
// on its Screen (Work Tracker 1427) and is never one (Work Tracker 1375 added liveknowledge, shown at its pages).
export const LIVE_EMBED_APPS = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'liveknowledge',
] as const;
export type LiveEmbedApp = (typeof LIVE_EMBED_APPS)[number];

export type LiveItem = { app: LiveEmbedApp; itemId: string };

// The target's tab (or page) a host keeps beside the link (live-embeds.md "Names"): the frame opens on it, the first
// when absent or gone. Its name is the tab's as the frame told the host, for showing which tab without a frame.
export type LiveTab = { id: string; name: string };

// The snapshot's caps: a name as the index keeps one, and a small raster picture.
export const LIVE_NAME_MAX = 200;
export const LIVE_POSTER_MAX_CHARS = 60_000;
export const LIVE_POSTER_MAX_EDGE = 480;

// The index's item id shape (@liveworkspace/index-client).
const ITEM_ID = /^[A-Za-z0-9_-]{1,64}$/;
// Only a raster picture, so a poster can never carry a script (an SVG can).
const POSTER_PREFIXES = [
  'data:image/webp;base64,',
  'data:image/jpeg;base64,',
  'data:image/png;base64,',
];
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

export const isLiveEmbedApp = (v: unknown): v is LiveEmbedApp =>
  (LIVE_EMBED_APPS as readonly unknown[]).includes(v);

export function isLiveItem(v: unknown): v is LiveItem {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const { app, itemId, ...rest } = v as Record<string, unknown>;
  return (
    Object.keys(rest).length === 0 &&
    isLiveEmbedApp(app) &&
    typeof itemId === 'string' &&
    ITEM_ID.test(itemId)
  );
}

export const isLiveName = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= LIVE_NAME_MAX;

/** A tab id as the apps mint them: the item id's shape (a UUID fits). */
export const isLiveTabId = (v: unknown): v is string => typeof v === 'string' && ITEM_ID.test(v);

export function isLiveTab(v: unknown): v is LiveTab {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const { id, name, ...rest } = v as Record<string, unknown>;
  return Object.keys(rest).length === 0 && isLiveTabId(id) && isLiveName(name);
}

export function isLivePoster(v: unknown): v is string {
  if (typeof v !== 'string' || v.length > LIVE_POSTER_MAX_CHARS) return false;
  const prefix = POSTER_PREFIXES.find((p) => v.startsWith(p));
  return prefix !== undefined && v.length > prefix.length && BASE64.test(v.slice(prefix.length));
}

// The Embed element's live fields, for each host's validator (its `case 'video'`).
export const LIVE_EMBED_CHECKS: readonly FieldCheck[] = [
  {
    field: 'liveItem',
    valid: isLiveItem,
    rule: `{ app, itemId }, app one of ${LIVE_EMBED_APPS.join(', ')}`,
  },
  { field: 'liveName', valid: isLiveName, rule: stringRule(LIVE_NAME_MAX) },
  {
    field: 'livePoster',
    valid: isLivePoster,
    rule: `a webp, jpeg or png data URL of at most ${LIVE_POSTER_MAX_CHARS} characters`,
  },
];

// A host's tab beside the link (livehuddle's Screen, Work Tracker 1427).
export const LIVE_TAB_CHECK: FieldCheck = {
  field: 'liveTab',
  valid: isLiveTab,
  rule: `{ id, name }, the name at most ${LIVE_NAME_MAX} characters`,
};

// An Embed element's tab is Fixed (live-embeds.md "Names"): only `true`, so an absent flag is the one way to say free.
export const isLiveTabFixed = (v: unknown): v is true => v === true;

export const LIVE_TAB_FIXED_CHECK: FieldCheck = {
  field: 'liveTabFixed',
  valid: isLiveTabFixed,
  rule: 'true, or absent',
};

// The Embed element's tab and its Fixed flag (live-embeds.md "Choosing a tab"), for the four Embed File hosts.
export const LIVE_EMBED_TAB_CHECKS: readonly FieldCheck[] = [LIVE_TAB_CHECK, LIVE_TAB_FIXED_CHECK];

// Every live field of their Embed element: the link, the snapshot, the tab and Fixed.
export const LIVE_EMBED_ELEMENT_CHECKS: readonly FieldCheck[] = [
  ...LIVE_EMBED_CHECKS,
  ...LIVE_EMBED_TAB_CHECKS,
];

// A Community copy keeps the snapshot and loses the link (live-embeds.md "Snapshots"), so a stranger is told of no
// other item and nothing can open it.
export function withoutLiveItem<T extends { liveItem?: unknown }>(el: T): T {
  if (el.liveItem === undefined) return el;
  const { liveItem: _drop, ...rest } = el;
  return rest as T;
}
