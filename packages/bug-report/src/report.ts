// A bug report as it travels (liveworkspace/docs/specs/007-community/bug-reports.md "What a report holds"; blueprint
// bug-reports.md "Interfaces and contracts"): the shape the dialog sends and the browser's queue keeps, and the one
// check every door runs on it. Pure: the Community route and the dialog share it.
import {
  BUG_REPORT_BROWSER_MAX,
  BUG_REPORT_DESCRIPTION_MAX,
  BUG_REPORT_EMAIL_MAX,
  BUG_REPORT_PAGE_URL_MAX,
  BUG_REPORT_SCREENSHOT_BYTES_MAX,
  BUG_REPORT_TITLE_MAX,
  BUG_REPORT_VERSION_MAX,
} from './limits';

/** The apps whose footers send reports, by the names the Work Tracker's App field uses. */
export const BUG_REPORT_APPS = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'livehuddle',
  'liveknowledge',
] as const;
export type BugReportApp = (typeof BUG_REPORT_APPS)[number];

export const isBugReportApp = (v: unknown): v is BugReportApp =>
  typeof v === 'string' && (BUG_REPORT_APPS as readonly string[]).includes(v);

/** The picture types a screenshot may be: what the media service takes, never SVG or GIF. */
export const BUG_REPORT_SCREENSHOT_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type BugReportScreenshotType = (typeof BUG_REPORT_SCREENSHOT_TYPES)[number];

export type BugReportScreenshot = { type: BugReportScreenshotType; data: string };

/** What the dialog sends: the person's words, the page's context and, when kept, the redacted screenshot as base64. */
export type BugReportInput = {
  app: BugReportApp;
  title: string;
  description?: string;
  /** A guest's address. An account's comes from its access token, never from here. */
  email?: string;
  pageUrl: string;
  browser?: string;
  appVersion?: string;
  screenshot?: BugReportScreenshot;
};

/** A report once checked: trimmed, the address lower case, absent parts empty. */
export type BugReport = {
  app: BugReportApp;
  title: string;
  description: string;
  email: string | null;
  pageUrl: string;
  browser: string;
  appVersion: string;
  screenshot: BugReportScreenshot | null;
};

/** The part a refused report names (`invalid_bug_report`'s `field`). */
export type BugReportField =
  | 'body'
  | 'app'
  | 'title'
  | 'description'
  | 'email'
  | 'pageUrl'
  | 'browser'
  | 'appVersion'
  | 'screenshot';

export type BugReportRead =
  | { ok: true; report: BugReport }
  // `tooLarge`: the screenshot is over BUG_REPORT_SCREENSHOT_BYTES_MAX (the route answers 413, not 400).
  | { ok: false; field: BugReportField; tooLarge?: true };

// The characters a mail header could misread, or that never belong in an address typed into a form.
const NOT_IN_ADDRESS = new Set([' ', '<', '>', ',', ';', '"', "'", '(', ')', '[', ']', '\\', ':']);

/**
 * Whether `value` is an address a report may carry: one `@` with something before it, a domain with a dot that
 * neither starts nor ends it, nothing a mail header could misread, no control character, at most 254 characters. A
 * single left-to-right pass, so a long input costs its length and no more.
 */
export function isReportEmail(value: string): boolean {
  if (value.length === 0 || value.length > BUG_REPORT_EMAIL_MAX) return false;
  let at = -1;
  for (let i = 0; i < value.length; i += 1) {
    const c = value[i]!;
    if (c.charCodeAt(0) <= 0x20 || c.charCodeAt(0) === 0x7f || NOT_IN_ADDRESS.has(c)) return false;
    if (c === '@') {
      if (at !== -1) return false;
      at = i;
    }
  }
  if (at < 1 || at > 64) return false;
  const domain = value.slice(at + 1);
  const dot = domain.indexOf('.');
  return dot > 0 && !domain.endsWith('.') && !domain.includes('..');
}

// The longest base64 a screenshot of BUG_REPORT_SCREENSHOT_BYTES_MAX bytes is.
const SCREENSHOT_BASE64_MAX = Math.ceil(BUG_REPORT_SCREENSHOT_BYTES_MAX / 3) * 4;

// Base64's alphabet, its padding only at the end: checked a character at a time.
function isBase64(data: string): boolean {
  if (data.length === 0 || data.length % 4 !== 0) return false;
  for (let i = 0; i < data.length; i += 1) {
    const c = data.charCodeAt(i);
    const alnum = (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
    if (alnum || c === 43 || c === 47) continue;
    if (c === 61 && i >= data.length - 2 && (i === data.length - 1 || data[i + 1] === '='))
      continue;
    return false;
  }
  return true;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

// An optional text part: absent or a string of at most `max` once trimmed.
function optionalText(v: unknown, max: number): string | null {
  if (v === undefined || v === null) return '';
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length > max ? null : t;
}

function readScreenshot(v: unknown): BugReportScreenshot | null | false | 'too_large' {
  if (v === undefined || v === null) return null;
  if (!isObj(v)) return false;
  const { type, data } = v;
  if (!(BUG_REPORT_SCREENSHOT_TYPES as readonly unknown[]).includes(type)) return false;
  if (typeof data !== 'string') return false;
  if (data.length > SCREENSHOT_BASE64_MAX) return 'too_large';
  if (!isBase64(data)) return false;
  return { type: type as BugReportScreenshotType, data };
}

/** The one check every door runs (blueprint bug-reports.md "Interfaces and contracts"); a refusal names the part. */
export function readBugReport(raw: unknown): BugReportRead {
  if (!isObj(raw)) return { ok: false, field: 'body' };
  if (!isBugReportApp(raw.app)) return { ok: false, field: 'app' };
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (title.length === 0 || title.length > BUG_REPORT_TITLE_MAX)
    return { ok: false, field: 'title' };
  const description = optionalText(raw.description, BUG_REPORT_DESCRIPTION_MAX);
  if (description === null) return { ok: false, field: 'description' };
  const typed = optionalText(raw.email, BUG_REPORT_EMAIL_MAX);
  if (typed === null || (typed !== '' && !isReportEmail(typed)))
    return { ok: false, field: 'email' };
  const pageUrl = typeof raw.pageUrl === 'string' ? raw.pageUrl.trim() : '';
  if (!isPageUrl(pageUrl)) return { ok: false, field: 'pageUrl' };
  const browser = optionalText(raw.browser, BUG_REPORT_BROWSER_MAX);
  if (browser === null) return { ok: false, field: 'browser' };
  const appVersion = optionalText(raw.appVersion, BUG_REPORT_VERSION_MAX);
  if (appVersion === null) return { ok: false, field: 'appVersion' };
  const screenshot = readScreenshot(raw.screenshot);
  if (screenshot === 'too_large') return { ok: false, field: 'screenshot', tooLarge: true };
  if (screenshot === false) return { ok: false, field: 'screenshot' };
  return {
    ok: true,
    report: {
      app: raw.app,
      title,
      description,
      email: typed === '' ? null : typed.toLowerCase(),
      pageUrl,
      browser,
      appVersion,
      screenshot,
    },
  };
}

// A page's address as a report keeps it: http(s), no query, no fragment, at most BUG_REPORT_PAGE_URL_MAX characters.
function isPageUrl(value: string): boolean {
  if (value.length === 0 || value.length > BUG_REPORT_PAGE_URL_MAX) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (url.protocol === 'https:' || url.protocol === 'http:') && !url.search && !url.hash;
}

/** The screenshot's bytes from its base64. */
export function screenshotBytes(shot: BugReportScreenshot): Uint8Array {
  const raw = atob(shot.data);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}
