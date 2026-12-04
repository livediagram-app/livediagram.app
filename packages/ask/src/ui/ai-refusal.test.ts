import { describe, expect, it } from 'vitest';
import { AiRefusal, aiRefusalOf } from './ai-refusal';

const CODES = ['x_failed', 'ai_key_failed'] as const;
const res = (status: number, body: unknown) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

describe('aiRefusalOf', () => {
  it('reads a named refusal with its words, and a failed key', async () => {
    const r = await aiRefusalOf(res(502, { error: 'x_failed', message: 'No.' }), CODES);
    expect(r).toBeInstanceOf(AiRefusal);
    expect(r).toMatchObject({ status: 502, code: 'x_failed', message: 'No.', aiKey: null });
    const key = await aiRefusalOf(
      res(502, {
        error: 'ai_key_failed',
        message: 'Key.',
        aiKey: { source: 'account', provider: 'anthropic', kind: 'bad-key' },
      }),
      CODES,
    );
    expect(key!.aiKey).toEqual({ source: 'account', provider: 'anthropic', kind: 'bad-key' });
  });

  it('reads anything else as null, and leaves the response readable', async () => {
    expect(await aiRefusalOf(res(500, 'oops'), CODES)).toBeNull();
    expect(await aiRefusalOf(res(500, null), CODES)).toBeNull();
    expect(await aiRefusalOf(res(500, { error: 'other', message: 'x' }), CODES)).toBeNull();
    expect(await aiRefusalOf(res(500, { error: 'x_failed' }), CODES)).toBeNull();
    expect(await aiRefusalOf(res(500, { error: 3, message: 'x' }), CODES)).toBeNull();
    const kept = res(500, { error: 'x_failed', message: 'No.' });
    await aiRefusalOf(kept, CODES);
    expect(await kept.json()).toMatchObject({ error: 'x_failed' });
  });
});
