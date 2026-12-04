// POST /api/community/bug-reports (liveworkspace/docs/specs/007-community/bug-reports.md "Sending"; blueprint
// bug-reports.md "Testing"): who may send, the budgets, the caps, the email that stands, and the card it writes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../env';

const account = vi.hoisted(() => ({
  current: null as { userId: string; email: string | null } | null,
}));
vi.mock('../forum/account', () => ({ accountOf: async () => account.current }));

const { handleBugReport } = await import('./route');
const { forgetCardShapes, cardCreate, fieldValue, BUG_REPORT_OUTLINE_TTL_MS, cardShape } =
  await import('./work-tracker');
const { bugReportConfig } = await import('./config');

// A PNG's first bytes: the signature and the IHDR's width (2) and height (1), enough for the sniffer and the size.
const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 2,
  0, 0, 0, 1,
]);
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

const OUTLINE = {
  statuses: [
    { status: 's-review', name: 'Under Review' },
    { status: 's-done', name: 'Done' },
  ],
  types: [
    {
      id: 't-bug',
      label: 'Bug Report',
      custom: [
        { id: 'f-mail', label: 'Reporter Email', kind: 'email' },
        { id: 'f-app', label: 'App', kind: 'choice', options: ['livediagram', 'liveplanner'] },
        { id: 'f-page', label: 'Page URL', kind: 'link' },
        { id: 'f-browser', label: 'Browser', kind: 'text' },
        { id: 'f-shot', label: 'Screenshot', kind: 'image' },
      ],
    },
  ],
};

type Call = { url: string; method: string; auth: string | null; body: unknown; headers: Headers };
let calls: Call[];
let answers: Record<string, () => Response>;

function stubFetch() {
  calls = [];
  answers = {
    plan: () => Response.json(OUTLINE),
    images: () => Response.json({ image: { id: 'img-1' } }, { status: 201 }),
    items: () => Response.json({ item: { id: 'c1' } }, { status: 201 }),
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      const body =
        typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : (init.body ?? null);
      calls.push({
        url,
        method: init.method ?? 'GET',
        auth: headers.get('Authorization'),
        body,
        headers,
      });
      const key = url.endsWith('/plan') ? 'plan' : url.includes('/api/images') ? 'images' : 'items';
      return answers[key]!();
    }),
  );
}

const limiter = (allowed: (key: string) => boolean) => {
  const keys: string[] = [];
  return {
    keys,
    limit: async ({ key }: { key: string }) => {
      keys.push(key);
      return { success: allowed(key) };
    },
  };
};

const ENV = (extra: Partial<Env> = {}): Env =>
  ({
    ENVIRONMENT: 'production',
    LIVEPLANNER_API_URL: 'https://planner.test/',
    BUG_REPORT_PLAN: 'plan-1',
    BUG_REPORT_KEY: 'lwt_secret',
    ...extra,
  }) as unknown as Env;

const REPORT = {
  app: 'livediagram',
  title: 'Arrows vanish',
  description: 'They go when I zoom.',
  email: 'Guest@Example.com',
  pageUrl: 'https://www.livediagram.app/live/d/abc',
  browser: 'Chrome 131 on macOS',
  appVersion: 'b123',
};

const post = (
  body: unknown,
  { origin = 'https://www.livediagram.app', raw }: { origin?: string | null; raw?: string } = {},
) =>
  new Request('https://www.liveworkspace.app/api/community/bug-reports', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'CF-Connecting-IP': '203.0.113.9',
      ...(origin ? { Origin: origin } : {}),
    },
    body: raw ?? JSON.stringify(body),
  });

const cardBody = () =>
  calls.find((c) => c.url.endsWith('/items'))!.body as {
    type: string;
    fields: Record<string, unknown>;
  };

beforeEach(() => {
  forgetCardShapes();
  account.current = null;
  stubFetch();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('who may send', () => {
  it('answers 405 to anything but a POST', async () => {
    const res = await handleBugReport(new Request('https://x/api/community/bug-reports'), ENV());
    expect(res.status).toBe(405);
  });

  it('answers 503 when the deployment has no plan, key or liveplanner address', async () => {
    for (const missing of ['BUG_REPORT_PLAN', 'BUG_REPORT_KEY', 'LIVEPLANNER_API_URL'] as const) {
      const res = await handleBugReport(post(REPORT), ENV({ [missing]: '' }));
      expect(res.status, missing).toBe(503);
    }
    expect(calls).toEqual([]);
  });

  it("refuses a page that isn't one of the apps' own", async () => {
    for (const origin of [null, 'https://evil.example', 'http://localhost:3100']) {
      const res = await handleBugReport(post(REPORT, { origin }), ENV());
      expect(res.status, String(origin)).toBe(403);
    }
    expect(calls).toEqual([]);
  });

  it('takes a localhost page in development, for the app it names', async () => {
    const res = await handleBugReport(
      post({ ...REPORT, app: 'liveplanner' }, { origin: 'http://localhost:3200' }),
      ENV({ ENVIRONMENT: 'development' }),
    );
    expect(res.status).toBe(201);
    expect(cardBody().fields['f-app']).toBe('liveplanner');
  });

  it("records the app of the page's own site, whatever the body says", async () => {
    const res = await handleBugReport(
      post({ ...REPORT, app: 'liveplanner' }, { origin: 'https://staging.livedesign.app' }),
      ENV(),
    );
    expect(res.status).toBe(201);
    // livedesign is no option of this plan's App field, so it goes to Details.
    expect(cardBody().fields['f-app']).toBeUndefined();
    expect(cardBody().fields['description']).toContain('App: livedesign');
  });
});

describe('the budgets', () => {
  it('refuses a network over its budget before reading the body', async () => {
    const rate = limiter(() => false);
    const res = await handleBugReport(
      post(REPORT),
      ENV({ BUG_REPORT_RATE_LIMITER: rate } as Partial<Env>),
    );
    expect(res.status).toBe(429);
    expect(rate.keys).toEqual(['net:203.0.113.0/24']);
    expect(calls).toEqual([]);
  });

  it('refuses an account over its budget, keyed by its id', async () => {
    account.current = { userId: 'u1', email: 'ana@example.com' };
    const rate = limiter((key) => key.startsWith('net:'));
    const res = await handleBugReport(
      post(REPORT),
      ENV({ BUG_REPORT_RATE_LIMITER: rate } as Partial<Env>),
    );
    expect(res.status).toBe(429);
    expect(rate.keys).toEqual(['net:203.0.113.0/24', 'acct:u1']);
    expect(calls).toEqual([]);
  });
});

describe('the body', () => {
  it('refuses a body over the cap with 413', async () => {
    const res = await handleBugReport(post(null, { raw: 'x'.repeat(2_200_001) }), ENV());
    expect(res.status).toBe(413);
  });

  it('refuses a body that is not JSON, and names a bad part', async () => {
    expect((await handleBugReport(post(null, { raw: '{' }), ENV())).status).toBe(400);
    const res = await handleBugReport(post({ ...REPORT, title: '  ' }), ENV());
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid_bug_report', field: 'title' });
  });

  it('refuses a screenshot whose bytes are not the picture its type says', async () => {
    const res = await handleBugReport(
      post({ ...REPORT, screenshot: { type: 'image/webp', data: b64(PNG) } }),
      ENV(),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid_bug_report', field: 'screenshot' });
  });

  it('refuses a screenshot whose header gives no size, which the media service would refuse', async () => {
    const res = await handleBugReport(
      post({ ...REPORT, screenshot: { type: 'image/png', data: b64(PNG.subarray(0, 12)) } }),
      ENV(),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid_bug_report', field: 'screenshot' });
    expect(calls).toHaveLength(0);
  });

  it('refuses a screenshot over its cap with 413', async () => {
    const big = new Uint8Array(1_500_001);
    big.set(PNG);
    let binary = '';
    for (let i = 0; i < big.length; i += 0x8000)
      binary += String.fromCharCode(...big.subarray(i, i + 0x8000));
    const res = await handleBugReport(
      post({ ...REPORT, screenshot: { type: 'image/png', data: btoa(binary) } }),
      ENV(),
    );
    expect(res.status).toBe(413);
  });
});

describe('the card it writes', () => {
  it("files a guest's report with their typed address, through the deployment's token", async () => {
    const res = await handleBugReport(post(REPORT), ENV());
    expect(res.status).toBe(201);
    expect(calls.map((c) => [c.method, c.url, c.auth])).toEqual([
      ['GET', 'https://planner.test/api/projects/plan-1/plan', 'Bearer lwt_secret'],
      ['POST', 'https://planner.test/api/projects/plan-1/items', 'Bearer lwt_secret'],
    ]);
    expect(cardBody()).toEqual({
      type: 't-bug',
      fields: {
        title: 'Arrows vanish',
        status: 's-review',
        'f-mail': 'guest@example.com',
        'f-app': 'livediagram',
        'f-page': 'https://www.livediagram.app/live/d/abc',
        'f-browser': 'Chrome 131 on macOS',
        description: expect.stringContaining('They go when I zoom.'),
      },
    });
    // App Version has no field here: it goes to Details.
    expect(cardBody().fields['description']).toContain('App Version: b123');
  });

  it("puts the account's verified address on the card, never the one in the body", async () => {
    account.current = { userId: 'u1', email: 'ana@example.com' };
    await handleBugReport(post(REPORT), ENV());
    expect(cardBody().fields['f-mail']).toBe('ana@example.com');
  });

  it('leaves the address off when an account has no verified one', async () => {
    account.current = { userId: 'u1', email: null };
    await handleBugReport(post(REPORT), ENV());
    expect(cardBody().fields['f-mail']).toBeUndefined();
  });

  it("uploads the screenshot as the plan's picture and puts it in the Screenshot field", async () => {
    const res = await handleBugReport(
      post({ ...REPORT, screenshot: { type: 'image/png', data: b64(PNG) } }),
      ENV(),
    );
    expect(res.status).toBe(201);
    const upload = calls.find((c) => c.url.includes('/api/images'))!;
    expect(upload.url).toBe('https://planner.test/api/images?p=plan-1');
    expect(upload.body).toEqual(PNG);
    // The media service refuses a picture without its size.
    expect(upload.headers.get('X-Image-Width')).toBe('2');
    expect(upload.headers.get('X-Image-Height')).toBe('1');
    expect(cardBody().fields['f-shot']).toBe('img-1');
  });

  it('answers 503 when the plan refuses the token or lacks the type', async () => {
    answers['plan'] = () => new Response('no', { status: 403 });
    expect((await handleBugReport(post(REPORT), ENV())).status).toBe(503);
    forgetCardShapes();
    answers['plan'] = () => Response.json({ ...OUTLINE, types: [] });
    expect((await handleBugReport(post(REPORT), ENV())).status).toBe(503);
  });

  it('answers 502 when liveplanner fails, and reads the outline again once on a 400', async () => {
    answers['items'] = () => new Response('bad', { status: 400 });
    const res = await handleBugReport(post(REPORT), ENV());
    expect(res.status).toBe(502);
    expect(calls.filter((c) => c.url.endsWith('/plan'))).toHaveLength(2);
    expect(calls.filter((c) => c.url.endsWith('/items'))).toHaveLength(2);
  });

  it('answers 502 when the picture upload or the outline fails', async () => {
    answers['images'] = () => new Response('x', { status: 500 });
    const shot = { ...REPORT, screenshot: { type: 'image/png', data: b64(PNG) } };
    expect((await handleBugReport(post(shot), ENV())).status).toBe(502);
    forgetCardShapes();
    answers['plan'] = () => new Response('x', { status: 500 });
    expect((await handleBugReport(post(REPORT), ENV())).status).toBe(502);
  });

  it('answers 502 when liveplanner cannot be reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('offline');
      }),
    );
    expect((await handleBugReport(post(REPORT), ENV())).status).toBe(502);
  });
});

describe('the outline and the fields', () => {
  const config = bugReportConfig(ENV())!;

  it("keeps the plan's outline for a few minutes", async () => {
    await cardShape(config, 0);
    await cardShape(config, BUG_REPORT_OUTLINE_TTL_MS - 1);
    expect(calls).toHaveLength(1);
    await cardShape(config, BUG_REPORT_OUTLINE_TTL_MS);
    expect(calls).toHaveLength(2);
  });

  it('stores a value as its field kind does, and nothing in a field that cannot hold it', () => {
    expect(fieldValue({ id: 'a', label: 'A', kind: 'longtext' }, 'x')).toBe('x');
    expect(
      fieldValue(
        { id: 'a', label: 'A', kind: 'multichoice', options: ['LiveDiagram'] },
        'livediagram',
      ),
    ).toEqual(['LiveDiagram']);
    expect(fieldValue({ id: 'a', label: 'A', kind: 'choice', options: [] }, 'x')).toBeUndefined();
    expect(fieldValue({ id: 'a', label: 'A', kind: 'number' }, '1')).toBeUndefined();
  });

  it("attaches the picture as the card's cover when the type has no Image field", () => {
    const shape = { type: 't', status: 's', fields: new Map() };
    const body = cardCreate(
      shape,
      { ...REPORT, app: 'livediagram', email: null, screenshot: null } as never,
      { id: 'img', size: 10, type: 'image/png' },
    );
    expect(body.fields['attachments']).toEqual([
      { id: 'img', name: 'Screenshot', size: 10, type: 'image/png', cover: true },
    ]);
  });

  it('defaults the type and status names, and trims the address', () => {
    expect(bugReportConfig(ENV())).toEqual({
      plannerUrl: 'https://planner.test',
      plan: 'plan-1',
      key: 'lwt_secret',
      type: 'Bug Report',
      status: 'Under Review',
    });
  });
});
