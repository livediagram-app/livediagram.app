// The page's context a report carries beside the person's words (liveworkspace/docs/specs/007-community/
// bug-reports.md "What a report holds"): the browser and system in a few words, and the page's address without
// anything that could hold a secret (a share link's code, a grant, a password in its query or fragment).
import { BUG_REPORT_BROWSER_MAX, BUG_REPORT_PAGE_URL_MAX } from './limits';

// Browsers in the order their tokens must be tested: Edge and Opera carry "Chrome" too, Chrome carries "Safari".
const BROWSERS: readonly (readonly [token: string, name: string])[] = [
  ['Edg/', 'Edge'],
  ['OPR/', 'Opera'],
  ['SamsungBrowser/', 'Samsung Internet'],
  ['Firefox/', 'Firefox'],
  ['FxiOS/', 'Firefox'],
  ['CriOS/', 'Chrome'],
  ['Chrome/', 'Chrome'],
  ['Version/', 'Safari'],
];

const SYSTEMS: readonly (readonly [token: string, name: string])[] = [
  ['iPhone', 'iOS'],
  ['iPad', 'iPadOS'],
  ['Android', 'Android'],
  ['CrOS', 'ChromeOS'],
  ['Mac OS X', 'macOS'],
  ['Macintosh', 'macOS'],
  ['Windows', 'Windows'],
  ['Linux', 'Linux'],
];

// The major version after `token`: its digits up to the first non-digit.
function majorAfter(ua: string, token: string): string {
  const start = ua.indexOf(token) + token.length;
  let end = start;
  while (end < ua.length && ua.charCodeAt(end) >= 48 && ua.charCodeAt(end) <= 57) end += 1;
  return ua.slice(start, end);
}

/** "Chrome 131 on macOS": the browser, its major version and the system, from a user agent; "Unknown" when none. */
export function browserOf(userAgent: string): string {
  const ua = userAgent.slice(0, 1_000);
  const browser = BROWSERS.find(([token]) => ua.includes(token));
  const system = SYSTEMS.find(([token]) => ua.includes(token))?.[1];
  if (!browser) return system ? `A browser on ${system}` : 'Unknown';
  const version = majorAfter(ua, browser[0]);
  const named = version ? `${browser[1]} ${version}` : browser[1];
  return (system ? `${named} on ${system}` : named).slice(0, BUG_REPORT_BROWSER_MAX);
}

/** The page's origin and path alone: its query and fragment dropped, cut to BUG_REPORT_PAGE_URL_MAX. */
export function reportPageUrl(href: string): string {
  try {
    const url = new URL(href);
    return `${url.origin}${url.pathname}`.slice(0, BUG_REPORT_PAGE_URL_MAX);
  } catch {
    return '';
  }
}
