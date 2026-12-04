// The report's one check (liveworkspace/docs/specs/007-community/blueprints/bug-reports.md "Interfaces and contracts").
import { describe, expect, it } from 'vitest';
import {
  BUG_REPORT_SCREENSHOT_BYTES_MAX,
  browserOf,
  isReportEmail,
  readBugReport,
  reportDescription,
  reportDetails,
  reportPageUrl,
  screenshotBytes,
  type BugReport,
} from './index';

const GOOD = {
  app: 'livediagram',
  title: '  Arrows vanish  ',
  pageUrl: 'https://www.livediagram.app/live/d/abc',
};

describe('readBugReport', () => {
  it('keeps a report trimmed, the address lower case, absent parts empty', () => {
    expect(readBugReport({ ...GOOD, email: ' Ana@Example.COM ' })).toEqual({
      ok: true,
      report: {
        app: 'livediagram',
        title: 'Arrows vanish',
        description: '',
        email: 'ana@example.com',
        pageUrl: 'https://www.livediagram.app/live/d/abc',
        browser: '',
        appVersion: '',
        screenshot: null,
      },
    });
  });

  it.each([
    ['a body that is no object', [], 'body'],
    ['an unknown app', { ...GOOD, app: 'livesheets' }, 'app'],
    ['no title', { ...GOOD, title: '  ' }, 'title'],
    ['a title too long', { ...GOOD, title: 'x'.repeat(121) }, 'title'],
    ['a description too long', { ...GOOD, description: 'x'.repeat(4001) }, 'description'],
    ['a description not text', { ...GOOD, description: 3 }, 'description'],
    ['an address that is not one', { ...GOOD, email: 'ana' }, 'email'],
    ['a page with a query', { ...GOOD, pageUrl: 'https://x.app/d?share=s' }, 'pageUrl'],
    ['a page with a fragment', { ...GOOD, pageUrl: 'https://x.app/d#k' }, 'pageUrl'],
    ['a page not on the web', { ...GOOD, pageUrl: 'javascript:alert(1)' }, 'pageUrl'],
    ['a page that is no address', { ...GOOD, pageUrl: 'nope' }, 'pageUrl'],
    ['a browser too long', { ...GOOD, browser: 'x'.repeat(121) }, 'browser'],
    ['a version too long', { ...GOOD, appVersion: 'x'.repeat(65) }, 'appVersion'],
    [
      'a screenshot of another type',
      { ...GOOD, screenshot: { type: 'image/svg+xml', data: 'AAAA' } },
      'screenshot',
    ],
    [
      'a screenshot not base64',
      { ...GOOD, screenshot: { type: 'image/png', data: 'AA*A' } },
      'screenshot',
    ],
    [
      'a screenshot misshapen',
      { ...GOOD, screenshot: { type: 'image/png', data: 'AAA' } },
      'screenshot',
    ],
    ['padding mid-way', { ...GOOD, screenshot: { type: 'image/png', data: 'A=AA' } }, 'screenshot'],
    ['a screenshot not an object', { ...GOOD, screenshot: 'AAAA' }, 'screenshot'],
    [
      'screenshot data not text',
      { ...GOOD, screenshot: { type: 'image/png', data: 1 } },
      'screenshot',
    ],
  ])('refuses %s', (_, raw, field) => {
    expect(readBugReport(raw)).toEqual({ ok: false, field });
  });

  it('marks a screenshot over the cap as too large', () => {
    const data = 'A'.repeat(Math.ceil(BUG_REPORT_SCREENSHOT_BYTES_MAX / 3) * 4 + 4);
    expect(readBugReport({ ...GOOD, screenshot: { type: 'image/png', data } })).toEqual({
      ok: false,
      field: 'screenshot',
      tooLarge: true,
    });
  });

  it('keeps a screenshot, padding and all, and gives its bytes back', () => {
    const read = readBugReport({ ...GOOD, screenshot: { type: 'image/webp', data: 'AAE=' } });
    expect(read.ok && read.report.screenshot).toEqual({ type: 'image/webp', data: 'AAE=' });
    expect(Array.from(screenshotBytes({ type: 'image/webp', data: 'AAE=' }))).toEqual([0, 1]);
  });
});

describe('isReportEmail', () => {
  it.each(['ana@example.com', 'a.b+c@mail.example.co.uk'])('takes %s', (v) => {
    expect(isReportEmail(v)).toBe(true);
  });
  it.each([
    '',
    '@example.com',
    'ana@example',
    'ana@.example.com',
    'ana@example.com.',
    'ana@example..com',
    'a@b@example.com',
    'ana <ana@example.com>',
    'ana@exa\nmple.com',
    `${'a'.repeat(65)}@example.com`,
    `a@${'b'.repeat(250)}.com`,
  ])('refuses %j', (v) => {
    expect(isReportEmail(v)).toBe(false);
  });

  it('reads a long hostile input in one pass', () => {
    const start = Date.now();
    for (let i = 0; i < 1_000; i += 1) isReportEmail(`${'@.'.repeat(126)}`);
    expect(Date.now() - start).toBeLessThan(250);
  });
});

describe('the page context', () => {
  it.each([
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Chrome 131 on macOS',
    ],
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      'Edge 131 on Windows',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
      'Safari 17 on iOS',
    ],
    [
      'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
      'Firefox 133 on Linux',
    ],
    ['Mozilla/5.0 (Linux; Android 14)', 'A browser on Android'],
    ['curl/8', 'Unknown'],
    ['Chrome/', 'Chrome'],
  ])('names %s as %s', (ua, name) => {
    expect(browserOf(ua)).toBe(name);
  });

  it("keeps the page's origin and path, never its query or fragment", () => {
    expect(reportPageUrl('https://www.livediagram.app/live/d/abc?share=secret#k=v')).toBe(
      'https://www.livediagram.app/live/d/abc',
    );
    expect(reportPageUrl('not a url')).toBe('');
  });
});

describe('the details', () => {
  const report: BugReport = {
    app: 'liveplanner',
    title: 't',
    description: 'It broke.',
    email: null,
    pageUrl: 'https://www.liveplanner.app/live/p/1',
    browser: 'Firefox 133 on Linux',
    appVersion: '',
    screenshot: null,
  };

  it('names each part with a value, empty ones left out', () => {
    expect(reportDetails(report)).toEqual({
      App: 'liveplanner',
      'Page URL': 'https://www.liveplanner.app/live/p/1',
      Browser: 'Firefox 133 on Linux',
    });
  });

  it('writes the parts without a field under Details, after the words', () => {
    expect(reportDescription(report, {})).toBe('It broke.');
    expect(reportDescription(report, { App: 'liveplanner', Browser: 'Firefox' })).toBe(
      'It broke.\n\nDetails\nApp: liveplanner\nBrowser: Firefox',
    );
    expect(reportDescription({ ...report, description: '' }, { App: 'liveplanner' })).toBe(
      'Details\nApp: liveplanner',
    );
  });
});
