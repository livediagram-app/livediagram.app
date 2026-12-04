// @vitest-environment jsdom
// Sending and the offline queue (liveworkspace/docs/specs/007-community/bug-reports.md "Sending", "Offline").
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BUG_REPORT_QUEUE_KEY, type BugReportInput } from '../index';
import { flushQueue, queueReport, readQueue, sendBugReport } from './send';

const BASE = 'https://www.liveworkspace.app/api/community';
const INPUT: BugReportInput = { app: 'livediagram', title: 'Broke', pageUrl: 'https://x.app/d' };

let online = true;
let answers: (() => Response | Promise<Response>)[];
const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => {
  const next = answers.shift();
  if (!next) throw new Error('no answer');
  return next();
});

beforeEach(() => {
  online = true;
  answers = [];
  fetchMock.mockClear();
  localStorage.clear();
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const status = (s: number) => () => new Response(null, { status: s });
const unreachable = () => Promise.reject(new TypeError('Failed to fetch'));

describe('sendBugReport', () => {
  it('posts the report with the token, and reads 201 as sent', async () => {
    answers.push(status(201));
    expect(await sendBugReport(BASE, INPUT, 'tok')).toBe('sent');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${BASE}/bug-reports`);
    expect(init!.method).toBe('POST');
    expect(new Headers(init!.headers).get('Authorization')).toBe('Bearer tok');
    expect(JSON.parse(init!.body as string)).toEqual(INPUT);
  });

  it('sends no Authorization for a guest', async () => {
    answers.push(status(201));
    await sendBugReport(BASE, INPUT, null);
    expect(new Headers(fetchMock.mock.calls[0]![1]!.headers).has('Authorization')).toBe(false);
  });

  it.each([
    [429, 'rate_limited'],
    [503, 'unavailable'],
    [502, 'not_saved'],
    [500, 'not_saved'],
    [400, 'invalid'],
    [413, 'invalid'],
  ])('reads %i as %s, and keeps nothing', async (code, outcome) => {
    answers.push(status(code));
    expect(await sendBugReport(BASE, INPUT, null)).toBe(outcome);
    expect(readQueue()).toEqual([]);
  });

  it('keeps the report when offline, without trying', async () => {
    online = false;
    expect(await sendBugReport(BASE, INPUT, null)).toBe('queued');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(readQueue()).toEqual([{ base: BASE, input: INPUT }]);
  });

  it('keeps the report when the service cannot be reached', async () => {
    answers.push(unreachable);
    expect(await sendBugReport(BASE, INPUT, null)).toBe('queued');
    expect(readQueue()).toHaveLength(1);
  });

  it('keeps at most three, then says it could not', async () => {
    online = false;
    for (let i = 0; i < 3; i += 1) expect(await sendBugReport(BASE, INPUT, null)).toBe('queued');
    expect(await sendBugReport(BASE, INPUT, null)).toBe('unsaved');
    expect(readQueue()).toHaveLength(3);
  });

  it('says it could not when the browser storage is full', async () => {
    online = false;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(await sendBugReport(BASE, INPUT, null)).toBe('unsaved');
  });
});

describe('readQueue', () => {
  it('reads a broken or foreign list as none', () => {
    localStorage.setItem(BUG_REPORT_QUEUE_KEY, '{');
    expect(readQueue()).toEqual([]);
    localStorage.setItem(BUG_REPORT_QUEUE_KEY, '{"a":1}');
    expect(readQueue()).toEqual([]);
    localStorage.setItem(
      BUG_REPORT_QUEUE_KEY,
      JSON.stringify([null, { base: 1 }, { base: BASE, input: INPUT }]),
    );
    expect(readQueue()).toEqual([{ base: BASE, input: INPUT }]);
  });
});

describe('flushQueue', () => {
  const token = async () => 'tok';

  it('sends what was kept, oldest first, and empties the list', async () => {
    queueReport(BASE, { ...INPUT, title: 'one' });
    queueReport(BASE, { ...INPUT, title: 'two' });
    answers.push(status(201), status(201));
    await flushQueue(token);
    expect(fetchMock.mock.calls.map(([, init]) => JSON.parse(init!.body as string).title)).toEqual([
      'one',
      'two',
    ]);
    expect(localStorage.getItem(BUG_REPORT_QUEUE_KEY)).toBeNull();
  });

  it('drops a report refused for good, and stops at one refused for now', async () => {
    queueReport(BASE, { ...INPUT, title: 'bad' });
    queueReport(BASE, { ...INPUT, title: 'later' });
    queueReport(BASE, { ...INPUT, title: 'last' });
    answers.push(status(400), status(429));
    await flushQueue(token);
    expect(readQueue().map((q) => q.input.title)).toEqual(['later', 'last']);
  });

  it('stops when the service still cannot be reached, and when offline', async () => {
    queueReport(BASE, INPUT);
    answers.push(unreachable);
    await flushQueue(token);
    expect(readQueue()).toHaveLength(1);
    online = false;
    await flushQueue(token);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('runs one flush at a time, and sends as a guest when the token fails', async () => {
    queueReport(BASE, INPUT);
    answers.push(status(201));
    const failing = () => Promise.reject(new Error('signed out'));
    const a = flushQueue(failing);
    const b = flushQueue(failing);
    expect(b).toBe(a);
    await a;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(new Headers(fetchMock.mock.calls[0]![1]!.headers).has('Authorization')).toBe(false);
  });
});
