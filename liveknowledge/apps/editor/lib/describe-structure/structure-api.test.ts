import { afterEach, describe, expect, it, vi } from 'vitest';

// Describe Structure's request (docs/specs/030-knowledgebase/describe-to-set-up.md "Describe Structure on a page";
// tiers.md "Built-in AI on AI credits", Work Tracker 1588): with Pro on, the month the answer carries is noted, and a
// used month is noted from the refusal.
const fetched = vi.hoisted(() => ({ res: null as Response | null, error: null as Error | null }));
vi.mock('@/lib/api/core', () => ({
  apiFetch: async () => {
    if (fetched.error) throw fetched.error;
    return fetched.res!;
  },
}));
vi.mock('@/lib/api/knowledge', () => ({
  knowledgeHeaders: async () => ({}),
  knowledgeUrl: (id: string, path: string) => `https://api.test/${id}/${path}`,
}));
const notes = vi.hoisted(() => ({ credits: vi.fn(), used: vi.fn() }));
vi.mock('@/lib/knowledge-credits', () => ({
  noteAiCredits: notes.credits,
  noteAiCreditsUsed: notes.used,
}));

const { apiDescribeStructure } = await import('./structure-api');

const BLOCKS = [{ kind: 'heading', level: 2, text: 'When We Ship' }];
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const draft = (signal = new AbortController().signal) =>
  apiDescribeStructure({ kind: 'anonymous' } as never, 'kb', 'tab 1', { purpose: 'x' }, signal);

afterEach(() => {
  fetched.res = null;
  fetched.error = null;
  vi.clearAllMocks();
});

describe('apiDescribeStructure', () => {
  it('answers the blocks, noting the month the answer carries', async () => {
    fetched.res = reply(200, {
      blocks: BLOCKS,
      provider: 'built-in',
      credits: { used: 3, limit: 50 },
    });
    expect(await draft()).toEqual({ ok: true, blocks: BLOCKS, provider: 'built-in' });
    expect(notes.credits).toHaveBeenCalledWith('kb', { used: 3, limit: 50 });
  });

  it('notes nothing without a month, and answers no structure for no blocks or no provider', async () => {
    fetched.res = reply(200, { blocks: BLOCKS, provider: 'anthropic' });
    expect(await draft()).toMatchObject({ ok: true, provider: 'anthropic' });
    fetched.res = reply(200, { blocks: [], provider: 'openai' });
    expect(await draft()).toEqual({ ok: false, kind: 'no-structure' });
    fetched.res = reply(200, { blocks: BLOCKS, provider: 'other' });
    expect(await draft()).toEqual({ ok: false, kind: 'no-structure' });
    expect(notes.credits).not.toHaveBeenCalled();
  });

  it('notes a used month from the refusal, and names the ceiling and the key’s provider', async () => {
    fetched.res = reply(429, { error: 'ai_credits_used', used: 50, max: 50 });
    expect(await draft()).toEqual({ ok: false, kind: 'ai_credits_used' });
    expect(notes.used).toHaveBeenCalledWith('kb', 50, 50);
    fetched.res = reply(429, { error: 'built-in-ceiling' });
    expect(await draft()).toEqual({ ok: false, kind: 'built-in-ceiling' });
    fetched.res = reply(502, { error: 'overloaded', provider: 'openai' });
    expect(await draft()).toEqual({ ok: false, kind: 'overloaded', provider: 'openai' });
    fetched.res = new Response('no', { status: 403 });
    expect(await draft()).toEqual({ ok: false, kind: 'forbidden' });
    expect(notes.used).toHaveBeenCalledTimes(1);
  });

  it('says the network failed, or that the person stopped it', async () => {
    fetched.error = new TypeError('offline');
    expect(await draft()).toEqual({ ok: false, kind: 'network' });
    const stop = new AbortController();
    stop.abort();
    expect(await draft(stop.signal)).toEqual({ ok: false, kind: 'aborted' });
  });
});
