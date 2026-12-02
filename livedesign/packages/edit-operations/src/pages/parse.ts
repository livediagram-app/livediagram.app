// A Pages request read from the wire (docs/specs/024-agents/blueprints/pages-for-agents.md
// "Interfaces and contracts"): strictly, so a misspelt field is refused by name rather than ignored.
// Answers the request, or the refusal that says what was wrong and where.
import {
  PAGES_REF_MAX,
  PAGE_CHANGES_MAX,
  PAGE_CHANGE_OPS,
  readLayoutText,
  type PagesRefusal,
  type PagesRequest,
  type PageBackgroundInput,
  type PageChange,
} from '@livedesign/api-schema';
import {
  FINISHES,
  FONTS,
  isFinish,
  isRecord,
  isTabThemeId,
  PAGE_NAME_MAX,
  PAGE_ORIENTATIONS,
  PAGE_PATTERNS,
  PAGE_SIZE_IDS,
  WIREFRAME_DEVICE_IDS,
  THEMES,
  WIREFRAME_FRAME_LOOKS,
  type Finish,
} from '@livedesign/design';
import { PHOTO_MAX_AREA, PHOTO_PIXEL_CAP } from '@livedesign/photo-engine';
import { PLATES, SURFACES } from '@livedesign/model-engine';
import { readModelParts } from './model-parts';

const PAGE_KINDS = ['logo', 'wireframe', 'photo', 'model'] as const;
const WIREFRAME_KEYS = ['device', 'frameLook', 'systemBars'];

/** A photo page's picture side, px. */
const photoSide = (v: unknown, field: string, change: number): number => {
  if (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= PHOTO_PIXEL_CAP) return v;
  return bad(
    `"${field}" is a photo's size in px: a whole number from 1 to ${PHOTO_PIXEL_CAP}.`,
    change,
  );
};

type Raw = Record<string, unknown>;

class Refused extends Error {
  readonly code: PagesRefusal['code'];
  readonly change: number | undefined;
  constructor(code: PagesRefusal['code'], message: string, change?: number) {
    super(message);
    this.code = code;
    this.change = change;
  }
}

const bad = (message: string, change?: number): never => {
  throw new Refused('invalid_value', message, change);
};

function onlyKeys(raw: Raw, allowed: readonly string[], where: string, change?: number): void {
  for (const key of Object.keys(raw))
    if (!allowed.includes(key))
      bad(`${where} takes no "${key}" (it takes ${allowed.join(', ')}).`, change);
}

const oneOf = <T extends string>(
  list: readonly T[],
  v: unknown,
  field: string,
  change?: number,
): T => {
  if (typeof v === 'string' && list.includes(v as T)) return v as T;
  return bad(`"${field}" is one of ${list.join(', ')}.`, change);
};

const text = (v: unknown, field: string, max: number, change?: number): string => {
  if (typeof v !== 'string') bad(`"${field}" is text.`, change);
  if ((v as string).length > max) bad(`"${field}" is at most ${max} characters.`, change);
  return v as string;
};

const place = (v: unknown, field: string, change?: number): number => {
  if (typeof v === 'number' && Number.isInteger(v) && v >= 1) return v;
  return bad(`"${field}" is a page place: a whole number from 1.`, change);
};

function pageRef(v: unknown, change: number): string | number {
  if (typeof v === 'number') return place(v, 'page', change);
  if (typeof v === 'string' && v.trim() && v.length <= PAGES_REF_MAX) return v;
  return bad(
    `"page" names a page: its id, its place (1 is the first) or its name, up to ${PAGES_REF_MAX} characters.`,
    change,
  );
}

// A colour as an agent may write it: #rgb or #rrggbb.
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

const hex = (v: unknown, field: string, change?: number): string => {
  if (typeof v === 'string' && HEX.test(v)) return v;
  return bad(`"${field}" is a hex colour such as #0f172a.`, change);
};

function background(v: unknown, change: number): PageBackgroundInput {
  if (!isRecord(v)) return bad('"background" is an object.', change);
  onlyKeys(v, ['color', 'gradient', 'angle', 'pattern', 'paper'], '"background"', change);
  const out: PageBackgroundInput = {};
  const fills = ['color', 'gradient', 'paper'].filter((k) => v[k] !== undefined);
  if (fills.length > 1) bad('"background" takes one of color, gradient or paper.', change);
  if (v.color !== undefined) out.color = hex(v.color, 'background.color', change);
  if (v.gradient !== undefined) {
    if (!Array.isArray(v.gradient) || v.gradient.length !== 2)
      bad('"background.gradient" is two hex colours, from and to.', change);
    const [from, to] = v.gradient as unknown[];
    out.gradient = [
      hex(from, 'background.gradient', change),
      hex(to, 'background.gradient', change),
    ];
  }
  if (v.angle !== undefined) {
    if (typeof v.angle !== 'number' || !Number.isFinite(v.angle) || v.gradient === undefined)
      bad('"background.angle" is a number of degrees, beside a gradient.', change);
    out.angle = ((Math.round(v.angle as number) % 360) + 360) % 360;
  }
  if (v.pattern !== undefined)
    out.pattern = oneOf(
      [...PAGE_PATTERNS, 'none'] as const,
      v.pattern,
      'background.pattern',
      change,
    );
  if (v.paper !== undefined) {
    if (v.paper !== true) bad('"background.paper" is true, for the plain paper.', change);
    out.paper = true;
  }
  if (Object.keys(out).length === 0)
    bad('"background" sets a color, gradient, pattern or paper.', change);
  return out;
}

const COMMON = ['op'];
function pageChange(v: unknown, i: number): PageChange {
  if (!isRecord(v)) return bad(`Change ${i + 1} is an object with an "op".`, i);
  const op = oneOf(PAGE_CHANGE_OPS, v.op, 'op', i);
  const name = () => (v.name === undefined ? {} : { name: text(v.name, 'name', PAGE_NAME_MAX, i) });
  const size = () =>
    v.size === undefined ? {} : { size: oneOf(PAGE_SIZE_IDS, v.size, 'size', i) };
  const orientation = () =>
    v.orientation === undefined
      ? {}
      : { orientation: oneOf(PAGE_ORIENTATIONS, v.orientation, 'orientation', i) };
  const bg = () => (v.background === undefined ? {} : { background: background(v.background, i) });
  // A wireframe page's device, frame look and system bars (docs/specs/007-editor/wireframe-pages.md).
  const wireframe = () => {
    if (v.systemBars !== undefined && typeof v.systemBars !== 'boolean')
      bad('"systemBars" is true or false.', i);
    return {
      ...(v.device === undefined
        ? {}
        : { device: oneOf(WIREFRAME_DEVICE_IDS, v.device, 'device', i) }),
      ...(v.frameLook === undefined
        ? {}
        : { frameLook: oneOf(WIREFRAME_FRAME_LOOKS, v.frameLook, 'frameLook', i) }),
      ...(v.systemBars === undefined ? {} : { systemBars: v.systemBars as boolean }),
    };
  };
  const layout = (required: boolean) =>
    v.layout === undefined && !required
      ? {}
      : { layout: text(v.layout, 'layout', PAGES_REF_MAX, i) };
  // A layout's words by slot (pages-for-agents.md "Text slots"), only beside a layout.
  const slots = () => {
    if (v.text === undefined) return {};
    if (v.layout === undefined)
      bad('"text" fills a layout\u2019s slots: give a layout with it.', i);
    const read = readLayoutText(v.text);
    return 'refused' in read ? bad(read.refused, i) : { text: read };
  };
  switch (op) {
    case 'add': {
      onlyKeys(
        v,
        [
          ...COMMON,
          'kind',
          'size',
          'orientation',
          'name',
          'background',
          'layout',
          'text',
          'at',
          ...WIREFRAME_KEYS,
          'width',
          'height',
        ],
        'add',
        i,
      );
      const kind = oneOf(PAGE_KINDS, v.kind, 'kind', i);
      if ((v.width !== undefined || v.height !== undefined) && kind !== 'photo')
        bad('"width" and "height" are a photo page\'s alone.', i);
      let sized: { width?: number; height?: number } = {};
      if (kind === 'photo' && (v.width !== undefined || v.height !== undefined)) {
        const width = photoSide(v.width, 'width', i);
        const height = photoSide(v.height, 'height', i);
        if (width * height > PHOTO_MAX_AREA)
          bad(`A photo holds at most ${PHOTO_MAX_AREA.toLocaleString('en')} pixels.`, i);
        sized = { width, height };
      }
      return {
        op,
        kind,
        ...sized,
        ...size(),
        ...orientation(),
        ...name(),
        ...bg(),
        ...layout(false),
        ...slots(),
        ...(v.at === undefined ? {} : { at: place(v.at, 'at', i) }),
        ...wireframe(),
      };
    }
    case 'set': {
      onlyKeys(
        v,
        [
          ...COMMON,
          'page',
          'name',
          'size',
          'orientation',
          'background',
          'locked',
          ...WIREFRAME_KEYS,
        ],
        'set',
        i,
      );
      if (v.locked !== undefined && typeof v.locked !== 'boolean')
        bad('"locked" is true or false.', i);
      // A wireframe page's device is chosen as it is added and never changes (wireframe-pages.md).
      if (v.device !== undefined)
        bad('"device" is chosen as a wireframe page is added and never changes.', i);
      const change: PageChange = {
        op,
        page: pageRef(v.page, i),
        ...name(),
        ...size(),
        ...orientation(),
        ...bg(),
        ...(v.locked === undefined ? {} : { locked: v.locked as boolean }),
        ...wireframe(),
      };
      if (Object.keys(change).length === 2)
        bad(
          '"set" changes at least one of name, size, orientation, background, locked, frameLook or systemBars.',
          i,
        );
      return change;
    }
    case 'layout':
      onlyKeys(v, [...COMMON, 'page', 'layout', 'text'], 'layout', i);
      return { op, page: pageRef(v.page, i), layout: layout(true).layout!, ...slots() };
    case 'move':
      onlyKeys(v, [...COMMON, 'page', 'to'], 'move', i);
      return { op, page: pageRef(v.page, i), to: place(v.to, 'to', i) };
    case 'tab_style':
      return tabStyle(v, i);
    case 'duplicate':
    case 'delete':
    case 'apply_background_to_all':
      onlyKeys(v, [...COMMON, 'page'], op, i);
      return { op, page: pageRef(v.page, i) };
    case 'model': {
      // A model page's parts and plate (docs/specs/032-model/model-pages.md "Agents").
      onlyKeys(v, [...COMMON, 'page', 'parts', 'plate', 'surface'], 'model', i);
      if (v.parts === undefined && v.plate === undefined && v.surface === undefined)
        bad('"model" sets "parts" (the whole list), "plate", "surface", or more than one.', i);
      return {
        op,
        page: pageRef(v.page, i),
        ...(v.parts === undefined ? {} : { parts: readModelParts(v.parts, (m) => bad(m, i)) }),
        ...(v.plate === undefined
          ? {}
          : { plate: oneOf(Object.keys(PLATES) as (keyof typeof PLATES)[], v.plate, 'plate', i) }),
        ...(v.surface === undefined
          ? {}
          : {
              surface: oneOf(
                Object.keys(SURFACES) as (keyof typeof SURFACES)[],
                v.surface,
                'surface',
                i,
              ),
            }),
      };
    }
  }
}

// A tab's style (pages-for-agents.md "tab_style"): each id checked against what the editor offers, an unknown one
// refused with the ids there are, so a typo never lands as the default.
function tabStyle(v: Raw, i: number): PageChange {
  onlyKeys(v, [...COMMON, 'theme', 'finish', 'font'], 'tab_style', i);
  if (v.theme === undefined && v.finish === undefined && v.font === undefined)
    bad('"tab_style" sets at least one of theme, finish or font.', i);
  if (v.theme !== undefined && (typeof v.theme !== 'string' || !isTabThemeId(v.theme)))
    bad(`"theme" is one of ${THEMES.map((t) => t.id).join(', ')}.`, i);
  if (v.finish !== undefined && !isFinish(v.finish))
    bad(`"finish" is one of ${FINISHES.join(', ')}.`, i);
  if (v.font !== undefined && !FONTS.some((f) => f.id === v.font))
    bad(`"font" is one of ${FONTS.map((f) => f.id).join(', ')}.`, i);
  return {
    op: 'tab_style',
    ...(v.theme === undefined ? {} : { theme: v.theme as string }),
    ...(v.finish === undefined ? {} : { finish: v.finish as Finish }),
    ...(v.font === undefined ? {} : { font: v.font as string }),
  };
}

/** The request, or why it was refused. */
export function parsePagesRequest(raw: unknown): PagesRequest | { refusal: PagesRefusal } {
  try {
    if (!isRecord(raw)) throw new Refused('invalid_body', 'The body is an object with "pages".');
    onlyKeys(raw, ['pages'], 'The body');
    const pages = raw.pages;
    if (!Array.isArray(pages) || pages.length === 0 || pages.length > PAGE_CHANGES_MAX)
      throw new Refused(
        'invalid_body',
        `"pages" is a list of 1 to ${PAGE_CHANGES_MAX} page changes.`,
      );
    return { pages: pages.map(pageChange) };
  } catch (err) {
    if (err instanceof Refused)
      return {
        refusal: {
          code: err.code,
          message: err.message,
          ...(err.change === undefined ? {} : { change: err.change }),
        },
      };
    throw err;
  }
}
