// openAiDraft's per-ask wait (livedesign/docs/specs/032-model/model-ai.md "Limits and cost"): an ask given a
// `timeoutMs` is given up after it, as a failure in the operation's own code; without one it waits on the request
// alone.
import { describe, expect, it, vi } from 'vitest';
import type { ModelRequest } from '@liveworkspace/ai';
import { openAiDraft } from './ai-draft';

const REQUEST: ModelRequest = {
  system: 'Answer.',
  messages: [{ role: 'user', content: 'Hello' }],
  maxTokens: 100,
  effort: 'low',
};

const refuse = (status: number, error: string, message: string) =>
  new Response(JSON.stringify({ error, message }), { status });

async function opened(run: (model: string, input: object, options?: object) => Promise<unknown>) {
  const ai = await openAiDraft(
    {
      request: new Request('https://app.test/x', { method: 'POST' }),
      accountId: 'acc_1',
      itemId: 'D',
      aiKey: async () => ({ status: 'none' }),
      builtIn: { run: vi.fn(run) },
      spend: async () => true,
      now: () => 0,
    },
    {
      accountId: 'acc_1',
      teamId: null,
      builtInChosen: false,
      codes: { unavailable: 'op_unavailable', limit: 'op_limit', failed: 'op_failed' },
      words: { notSetUp: 'No AI.', limit: 'Used.', countFailed: 'No count.', used: 'No credits.' },
      refuse,
      log: 'op',
    },
  );
  if ('refused' in ai) throw new Error('refused');
  return ai;
}

describe('openAiDraft ask', () => {
  it('answers within the wait', async () => {
    const ai = await opened(async () => ({ response: 'Hi.' }));
    const got = await ai.ask(REQUEST, { timeoutMs: 1_000 });
    expect(got).toMatchObject({ text: 'Hi.' });
  });

  it('gives an ask up after its wait, as the operation’s failure', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // A model that never answers.
    const ai = await opened(() => new Promise(() => {}));
    const got = await ai.ask(REQUEST, { timeoutMs: 5 });
    expect('refused' in got && got.refused.status).toBe(502);
    expect('refused' in got && ((await got.refused.json()) as { error: string }).error).toBe(
      'op_failed',
    );
    warn.mockRestore();
  });

  it('waits on the request alone without a timeout', async () => {
    const ai = await opened(async () => ({ response: 'Hi.' }));
    expect(await ai.ask(REQUEST)).toMatchObject({ text: 'Hi.' });
  });
});
