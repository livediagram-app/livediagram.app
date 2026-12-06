// openAiDraft's per-ask wait (livedesign/docs/specs/032-model/model-ai.md "Limits and cost"): an ask given a
// `timeoutMs` is given up after it, as a failure in the operation's own code; without one it waits on the request
// alone.
import { describe, expect, it, vi } from 'vitest';
import type { ModelRequest } from '@liveworkspace/ai';
import { BUILT_IN_CEILING_PER_PERSON_PER_DAY } from '@liveworkspace/subscription';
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

describe('openAiDraft on AI credits (019 "Credits first, ceilings behind")', () => {
  const credits = (spent: { ok: boolean; used: number; limit: number }) => ({
    client: { spend: vi.fn(async () => ({ ...spent, tier: 'pro' as const })) },
    teams: [],
    grant: async () => ({ level: 'edit', owner: 'user_owner', team: null }),
    byOthers: async () => true as const,
  });
  type Over = {
    spend?: (who: string, now: number, cap: number) => Promise<boolean | 'unavailable'>;
    credits?: ReturnType<typeof credits> | null;
    ceiling?: string;
    keyed?: boolean;
  };
  const open = (over: Over = {}) =>
    openAiDraft(
      {
        request: new Request('https://app.test/x', { method: 'POST' }),
        accountId: 'acc_1',
        itemId: 'D',
        aiKey: async () =>
          over.keyed
            ? {
                status: 'key',
                source: 'account',
                provider: 'anthropic',
                model: 'claude-fable-5-2',
                key: 'sk-ant-x',
              }
            : { status: 'none' },
        builtIn: { run: vi.fn(async () => ({ response: 'Hi.' })) },
        spend: over.spend ?? (async () => true),
        credits: over.credits ?? null,
        now: () => 0,
      },
      {
        accountId: 'acc_1',
        teamId: null,
        builtInChosen: false,
        codes: { unavailable: 'op_unavailable', limit: 'op_limit', failed: 'op_failed' },
        words: {
          notSetUp: 'No AI.',
          limit: 'Used.',
          countFailed: 'No count.',
          used: 'No credits.',
          ...(over.ceiling ? { ceiling: over.ceiling } : {}),
        },
        refuse,
        log: 'op',
      },
    );
  const refusalOf = async (ai: Awaited<ReturnType<typeof open>>) =>
    'refused' in ai ? ((await ai.refused.json()) as { error: string; message: string }) : null;

  it('with Pro off counts the day against the 30, refused in the operation’s words', async () => {
    const spend = vi.fn(async () => false as const);
    expect(await refusalOf(await open({ spend }))).toEqual({ error: 'op_limit', message: 'Used.' });
    expect(spend).toHaveBeenCalledWith('acc_1', 0, 30);
  });

  it('with Pro on, where credits pay, counts against the ceiling and says it with no figure', async () => {
    const spend = vi.fn(async () => false as const);
    const paid = credits({ ok: true, used: 1, limit: 1000 });
    expect(await refusalOf(await open({ spend, credits: paid }))).toEqual({
      error: 'op_limit',
      message:
        'Built-in AI has done all it can for you today. Try again tomorrow, or use your own AI key.',
    });
    expect(spend).toHaveBeenCalledWith('acc_1', 0, BUILT_IN_CEILING_PER_PERSON_PER_DAY);
    expect((await refusalOf(await open({ spend, credits: paid, ceiling: 'Own.' })))?.message).toBe(
      'Own.',
    );
  });

  it('charges the payer read before the count once the answer is in hand, and refuses a used month', async () => {
    const paid = credits({ ok: true, used: 2, limit: 1000 });
    const ai = await open({ credits: paid });
    if ('refused' in ai) throw new Error('refused');
    expect(await ai.charge(1)).toBeNull();
    expect(paid.client.spend).toHaveBeenCalledWith('p:user_owner', 'aiCredits', 1);
    const used = await open({ credits: credits({ ok: false, used: 1000, limit: 1000 }) });
    if ('refused' in used) throw new Error('refused');
    const refused = await used.charge(1);
    expect(refused?.status).toBe(429);
    expect(((await refused!.json()) as { error: string }).error).toBe('ai_credits_used');
  });

  it('on a key counts nothing and charges nothing', async () => {
    const spend = vi.fn(async () => true as const);
    const paid = credits({ ok: true, used: 2, limit: 1000 });
    const ai = await open({ spend, credits: paid, keyed: true });
    if ('refused' in ai) throw new Error('refused');
    expect(await ai.charge(1)).toBeNull();
    expect(spend).not.toHaveBeenCalled();
    expect(paid.client.spend).not.toHaveBeenCalled();
  });
});
