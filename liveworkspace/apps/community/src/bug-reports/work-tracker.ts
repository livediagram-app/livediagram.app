// A bug report filed as a card (liveworkspace/docs/specs/007-community/bug-reports.md "Sending": Where it lands;
// blueprint bug-reports.md "Interfaces and contracts"): liveplanner's own API, with the deployment's API token, so the
// card goes through every check a card made by its owner does. Three calls at most: the plan's outline (kept a few
// minutes), the screenshot as a picture for the plan, and the card.
import {
  BUG_REPORT_FIELDS,
  BUG_REPORT_SCREENSHOT_FIELD,
  reportDescription,
  reportDetails,
  screenshotBytes,
  type BugReport,
  type BugReportFieldName,
} from '@liveworkspace/bug-report';
import { imageDimensions } from '@liveworkspace/media';
import type { BugReportConfig } from './config';

export const BUG_REPORT_OUTLINE_TTL_MS = 5 * 60_000;
const PLANNER_TIMEOUT_MS = 10_000;

type FieldDef = { id: string; label: string; kind: string; options?: readonly string[] };
type TypeDef = { id: string; label: string; custom?: readonly FieldDef[] };
type PlanOutline = { statuses?: { status: string; name: string }[]; types?: TypeDef[] };

/** What the card is made of in this plan: its type, its status, and its fields by name. */
export type CardShape = { type: string; status: string; fields: Map<string, FieldDef> };

export type FileOutcome =
  | { ok: true }
  // The plan has no such type or status, or the deployment's token is refused: nothing a retry fixes.
  | { ok: false; reason: 'unavailable' }
  // liveplanner refused the write or could not be reached.
  | { ok: false; reason: 'not_saved'; step: 'outline' | 'picture' | 'card'; status: number };

// Names compared as people read them: case and runs of spaces ignored.
const nameKey = (name: string) => name.trim().toLowerCase().split(/\s+/).join(' ');

const shapes = new Map<string, { at: number; shape: CardShape }>();

/** Forget the kept outlines (tests, and a card refused for a type or field that changed). */
export function forgetCardShapes(): void {
  shapes.clear();
}

async function planner(
  config: BugReportConfig,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${config.plannerUrl}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${config.key}`, ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(PLANNER_TIMEOUT_MS),
  });
}

/** The plan's Bug Report type, its status and fields, from GET /plan, kept BUG_REPORT_OUTLINE_TTL_MS per isolate. */
export async function cardShape(
  config: BugReportConfig,
  now: number,
): Promise<CardShape | Extract<FileOutcome, { ok: false }>> {
  const cacheKey = `${config.plannerUrl} ${config.plan} ${config.type} ${config.status}`;
  const kept = shapes.get(cacheKey);
  if (kept && now - kept.at < BUG_REPORT_OUTLINE_TTL_MS) return kept.shape;
  let res: Response;
  try {
    res = await planner(config, `/api/projects/${encodeURIComponent(config.plan)}/plan`);
  } catch {
    return { ok: false, reason: 'not_saved', step: 'outline', status: 0 };
  }
  if (res.status === 401 || res.status === 403 || res.status === 404)
    return { ok: false, reason: 'unavailable' };
  if (!res.ok) return { ok: false, reason: 'not_saved', step: 'outline', status: res.status };
  const outline = (await res.json().catch(() => null)) as PlanOutline | null;
  const type = outline?.types?.find((t) => nameKey(t.label) === nameKey(config.type));
  const status = outline?.statuses?.find((s) => nameKey(s.name) === nameKey(config.status));
  if (!type || !status) return { ok: false, reason: 'unavailable' };
  const fields = new Map<string, FieldDef>();
  for (const f of type.custom ?? []) {
    const key = nameKey(f.label);
    if (!fields.has(key)) fields.set(key, f);
  }
  const shape: CardShape = { type: type.id, status: status.status, fields };
  shapes.set(cacheKey, { at: now, shape });
  return shape;
}

/** A part's value as its field's kind stores it, or undefined when the field cannot hold it (it goes to Details). */
export function fieldValue(field: FieldDef, value: string): unknown {
  switch (field.kind) {
    case 'text':
    case 'longtext':
    case 'link':
    case 'email':
      return value;
    case 'choice':
    case 'multichoice': {
      const option = field.options?.find((o) => nameKey(o) === nameKey(value));
      if (!option) return undefined;
      return field.kind === 'choice' ? option : [option];
    }
    default:
      return undefined;
  }
}

// The screenshot as a picture for the plan (liveplanner's POST /api/images?p=): its id, or a failure. The media
// service refuses a picture without its size (`invalid_dimensions`), so the size is read from the image's own header
// (the route has already refused one whose header can't be read).
async function uploadScreenshot(
  config: BugReportConfig,
  report: BugReport,
): Promise<string | Extract<FileOutcome, { ok: false }>> {
  const shot = report.screenshot!;
  const bytes = screenshotBytes(shot);
  const size = imageDimensions(bytes, shot.type);
  let res: Response;
  try {
    res = await planner(config, `/api/images?p=${encodeURIComponent(config.plan)}`, {
      method: 'POST',
      headers: {
        'Content-Type': shot.type,
        'Content-Length': String(bytes.byteLength),
        ...(size
          ? { 'X-Image-Width': String(size.width), 'X-Image-Height': String(size.height) }
          : {}),
      },
      body: bytes,
    });
  } catch {
    return { ok: false, reason: 'not_saved', step: 'picture', status: 0 };
  }
  const body = res.ok
    ? ((await res.json().catch(() => null)) as { image?: { id?: unknown } } | null)
    : null;
  const id = body?.image?.id;
  if (typeof id !== 'string' || !id)
    return { ok: false, reason: 'not_saved', step: 'picture', status: res.status };
  return id;
}

/** The card's create body: its type, title, description (with Details), status and each part in its field. */
export function cardCreate(
  shape: CardShape,
  report: BugReport,
  picture: { id: string; size: number; type: string } | null,
): { type: string; fields: Record<string, unknown> } {
  const fields: Record<string, unknown> = { title: report.title, status: shape.status };
  const unfiled: Partial<Record<BugReportFieldName, string>> = {};
  const details = reportDetails(report);
  for (const name of BUG_REPORT_FIELDS) {
    const value = details[name];
    if (!value) continue;
    const field = shape.fields.get(nameKey(name));
    const stored = field ? fieldValue(field, value) : undefined;
    if (stored === undefined) unfiled[name] = value;
    else fields[field!.id] = stored;
  }
  if (picture) {
    // The type's Screenshot field when it has an Image one; else the card's own Attachments, as its cover.
    const field = shape.fields.get(nameKey(BUG_REPORT_SCREENSHOT_FIELD));
    if (field?.kind === 'image') fields[field.id] = picture.id;
    else
      fields['attachments'] = [
        { id: picture.id, name: 'Screenshot', size: picture.size, type: picture.type, cover: true },
      ];
  }
  const description = reportDescription(report, unfiled);
  if (description) fields['description'] = description;
  return { type: shape.type, fields };
}

/** Files the report as one card in the configured plan. */
export async function fileBugReport(
  config: BugReportConfig,
  report: BugReport,
  now: number,
): Promise<FileOutcome> {
  return fileOnce(config, report, now, true);
}

async function fileOnce(
  config: BugReportConfig,
  report: BugReport,
  now: number,
  retry: boolean,
): Promise<FileOutcome> {
  const shape = await cardShape(config, now);
  if ('ok' in shape) return shape;
  let picture: { id: string; size: number; type: string } | null = null;
  if (report.screenshot) {
    const id = await uploadScreenshot(config, report);
    if (typeof id !== 'string') return id;
    picture = {
      id,
      size: screenshotBytes(report.screenshot).byteLength,
      type: report.screenshot.type,
    };
  }
  let res: Response;
  try {
    res = await planner(config, `/api/projects/${encodeURIComponent(config.plan)}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cardCreate(shape, report, picture)),
    });
  } catch {
    return { ok: false, reason: 'not_saved', step: 'card', status: 0 };
  }
  if (res.ok) return { ok: true };
  // The type or a field changed since the outline was kept (COM6): read it again and try once more. The media
  // service dedupes the picture by its hash, so uploading it again stores nothing twice.
  if (retry && (res.status === 400 || res.status === 404)) {
    forgetCardShapes();
    return fileOnce(config, report, now, false);
  }
  return { ok: false, reason: 'not_saved', step: 'card', status: res.status };
}
