import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askCountName, spendAskIn } from '@liveworkspace/ask/server';
import { fakeSubscription } from '@liveworkspace/subscription/testing';
import { MODEL_MAX_PARTS } from '@livedesign/model-engine';
import {
  MODEL_AI_BODY_MAX,
  MODEL_AI_INSTRUCTION_MAX,
  MODEL_AI_WORDS,
  type ModelAiResponse,
} from '@livedesign/api-schema';
import type { Env } from '../types';
import { handleModelAi, readSentModel } from './model-ai';
import { makeTestRouteContext } from './test-route-context';

// Whose key applies (ai-keys.md "Every AI feature honours the choice"): built-in AI unless a test says otherwise.
const keyFor = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => null));
vi.mock('@liveworkspace/auth-client/ai-key', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/auth-client/ai-key')>()),
  personAiKey: keyFor,
}));

// The index's grant on the design: the role, never the request (docs/specs/032-model/model-ai.md "Roles").
const granted = vi.hoisted(() => ({
  grant: { level: 'edit', tab: null, trashed: false } as Record<string, unknown> | null,
  refusal: null as Response | null,
}));
vi.mock('./design-grant', () => ({
  resolveDesignGrant: vi.fn(
    async (_ctx: unknown, itemId: string) =>
      granted.refusal ??
      (granted.grant ? { item: itemId, owner: 'user_owner', team: null, ...granted.grant } : null),
  ),
}));

// docs/specs/032-model/model-ai.md: who may ask, the role from the grant, the reply read as an agent's model change,
// one more ask with the reader's words, Ask's day, the credit once the answer is in hand, every refusal in fixed
// words, and nothing of the person's logged. No network.
let replies: string[];
let asked: { messages: { role: string; content: string }[] }[];
let stores: Map<string, Map<string, unknown>>;
let logged: unknown[][];
let env: Env;
beforeEach(() => {
  keyFor.mockReset();
  keyFor.mockResolvedValue(null);
  granted.grant = { level: 'edit', tab: null, trashed: false };
  granted.refusal = null;
  logged = [];
  vi.spyOn(console, 'info').mockImplementation((...args: unknown[]) => void logged.push(args));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  replies = [];
  asked = [];
  stores = new Map();
  const rooms = {
    idFromName: (name: string) => name,
    get: (name: string) => {
      const map = stores.get(name) ?? new Map<string, unknown>();
      stores.set(name, map);
      const storage = {
        get: async <T>(k: string) => map.get(k) as T | undefined,
        put: async <T>(k: string, v: T) => void map.set(k, v),
      };
      return { spendAsk: (day: string, cap: number) => spendAskIn(storage, day, cap) };
    },
  };
  env = {
    AI: {
      run: async (_model: string, input: { messages: { role: string; content: string }[] }) => {
        asked.push(input);
        const next = replies.shift();
        if (next === undefined) throw new Error('model down');
        return { response: next };
      },
    },
    DESIGN_ROOM: rooms,
  } as unknown as Env;
});
afterEach(() => vi.restoreAllMocks());

const MODEL = {
  plate: 'bambu',
  parts: [{ id: 'base', shape: 'box', size: [60, 40, 4], at: [0, 0, 0], colour: '#3b82f6' }],
};
type Who = 'account' | 'guest' | 'nobody';
const body = (over: Record<string, unknown> = {}) => ({
  designId: 'design_1',
  instruction: 'Add a hook on top',
  model: MODEL,
  ...over,
});
const call = (
  over: Record<string, unknown> = {},
  {
    who = 'account',
    path = '/api/model-ai',
    method = 'POST',
    extra = {},
    rawBody,
    waitUntil,
  }: {
    who?: Who;
    path?: string;
    method?: string;
    extra?: Partial<Env>;
    rawBody?: string;
    waitUntil?: (p: Promise<unknown>) => void;
  } = {},
) =>
  handleModelAi(
    makeTestRouteContext(method, path, {
      ...(who === 'account'
        ? { owner: 'user_a', accountUserId: 'user_a' }
        : who === 'guest'
          ? { owner: 'guest_1' }
          : {}),
      ...(method === 'POST' ? (rawBody ? { rawBody } : { body: body(over) }) : {}),
      env: { ...env, ...extra },
      ...(waitUntil ? { waitUntil } : {}),
    }),
  );

const hook = JSON.stringify({
  reply: 'Added a hook on top.',
  model: {
    parts: [
      { id: 'base', shape: 'box', size: [60, 40, 4], at: [0, 0, 0], colour: '#3b82f6' },
      { shape: 'torus', size: [20, 20, 4], at: [0, 0, 4], colour: '#22c55e' },
    ],
  },
});

describe('POST /api/model-ai', () => {
  it("answers an Editor's change, read as an agent's model change, counted once on built-in AI", async () => {
    replies = [hook];
    const waits: Promise<unknown>[] = [];
    const res = await call(
      { teamId: 'team_1', turns: [{ instruction: 'Hi', reply: 'Hello' }] },
      {
        waitUntil: (p) => void waits.push(p),
      },
    );
    expect(res.status).toBe(200);
    const answer = await res.json<ModelAiResponse>();
    expect(answer).toMatchObject({
      reply: 'Added a hook on top.',
      dropped: false,
      provider: 'built-in',
      role: 'edit',
    });
    expect(answer.change!.parts!.map((p) => p.shape)).toEqual(['box', 'torus']);
    expect(answer.change!.parts![0]!.id).toBe('base');
    expect(asked).toHaveLength(1);
    expect(asked[0]!.messages.at(-1)!.content).toContain('"instruction":"Add a hook on top"');
    expect(asked[0]!.messages.at(-1)!.content).toContain('"turns":[{"instruction":"Hi"');
    expect(keyFor.mock.calls[0]![2]).toBe('team_1');
    expect(stores.get(askCountName('user_a'))!.get('ask-ai')).toMatchObject({ count: 1 });
    expect(waits).toHaveLength(1);
    // The log names the answer and its sizes, never the words or the model.
    const line = logged.find((args) => args[0] === '[model-ai] asked')!;
    expect(line[1]).toMatchObject({
      answer: 'answered',
      role: 'edit',
      parts: 1,
      asks: 1,
      answered: 2,
    });
    expect(JSON.stringify(logged)).not.toContain('hook');
  });

  it('answers a question in words, and a Participant or Viewer with any change left out', async () => {
    replies = ['{"reply":"It is 60 mm wide.","model":null}'];
    expect(await (await call()).json()).toMatchObject({ change: null, dropped: false });
    for (const level of ['participate', 'view']) {
      granted.grant = { level, tab: null, trashed: false };
      replies = [hook];
      const res = await call();
      expect(await res.json()).toMatchObject({
        reply: 'Added a hook on top.',
        change: null,
        dropped: true,
        role: level,
      });
    }
    expect(asked.at(-1)!.messages[0]!.content).toContain('only an Editor can change the model');
  });

  it("asks once more with the reader's words, then says the answer couldn't be read", async () => {
    replies = ['{"reply":"Done.","model":{"parts":[{"shape":"blob","size":[1,1,1]}]}}', hook];
    expect((await call()).status).toBe(200);
    expect(asked).toHaveLength(2);
    expect(asked[1]!.messages.at(-1)!.content).toContain('"previous":{"refused":');
    replies = ['nonsense', 'still nonsense'];
    const res = await call();
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({
      error: 'model_ai_unreadable',
      message: MODEL_AI_WORDS.unreadable,
    });
    expect(logged.at(-1)![1]).toMatchObject({ answer: 'unreadable', asks: 2 });
  });

  it('says the AI failed when the model is down', async () => {
    const res = await call();
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ error: 'model_ai_failed' });
    expect(logged.at(-1)![1]).toMatchObject({ answer: 'failed' });
  });

  it('refuses a guest, and asks someone with no identity to sign in', async () => {
    const guest = await call({}, { who: 'guest' });
    expect(guest.status).toBe(403);
    expect(await guest.json()).toEqual({
      error: 'model_ai_needs_account',
      message: MODEL_AI_WORDS.needsAccount,
    });
    expect((await call({}, { who: 'nobody' })).status).toBe(401);
    expect(asked).toHaveLength(0);
  });

  it('is one path and one verb', async () => {
    expect((await call({}, { path: '/api/model-ai/more' })).status).toBe(404);
    expect((await call({}, { method: 'GET' })).status).toBe(405);
  });

  it('refuses what does not read, in fixed words, asking nothing', async () => {
    const refusal = async (over: Record<string, unknown>, rawBody?: string) => {
      const res = await call(over, rawBody ? { rawBody } : {});
      return [res.status, (await res.json<{ message: string }>()).message];
    };
    expect(await refusal({}, 'not json')).toEqual([400, MODEL_AI_WORDS.invalid]);
    expect(await refusal({}, '[1]')).toEqual([400, MODEL_AI_WORDS.invalid]);
    expect(await refusal({}, 'x'.repeat(MODEL_AI_BODY_MAX + 1))).toEqual([
      400,
      MODEL_AI_WORDS.invalid,
    ]);
    expect(await refusal({ designId: '' })).toEqual([400, MODEL_AI_WORDS.invalid]);
    expect(await refusal({ model: { plate: 'ender3', parts: [] } })).toEqual([
      400,
      MODEL_AI_WORDS.invalid,
    ]);
    expect(await refusal({ instruction: '  ' })).toEqual([400, MODEL_AI_WORDS.empty]);
    expect(await refusal({ instruction: 3 })).toEqual([400, MODEL_AI_WORDS.empty]);
    expect(await refusal({ instruction: 'x'.repeat(MODEL_AI_INSTRUCTION_MAX + 1) })).toEqual([
      400,
      MODEL_AI_WORDS.tooLong,
    ]);
    const big = Array.from({ length: 200 }, (_, i) => ({
      id: `p${i}`,
      shape: 'box',
      size: [1, 1, 1],
      at: [0, 0, 0],
      colour: '#3b82f6',
      name: 'n'.repeat(150),
    }));
    expect(await refusal({ model: { plate: 'bambu', parts: big } })).toEqual([
      413,
      MODEL_AI_WORDS.tooBig,
    ]);
    expect(asked).toHaveLength(0);
  });

  it('answers a design kept in this browser only (no grant) as an Editor', async () => {
    granted.grant = null;
    replies = [hook];
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ role: 'edit', dropped: false });
    expect(asked).toHaveLength(1);
  });

  it('refuses a trashed design, and passes the grant refusal on', async () => {
    granted.grant = { level: 'edit', tab: null, trashed: true };
    expect(await (await call()).json()).toEqual({
      error: 'model_ai_no_access',
      message: MODEL_AI_WORDS.noAccess,
    });
    expect((await call()).status).toBe(403);
    granted.refusal = new Response('down', { status: 503 });
    expect((await call()).status).toBe(503);
    expect(asked).toHaveLength(0);
  });

  it("on a key, asks it and counts nothing; with built-in AI chosen, asks built-in AI on Ask's day", async () => {
    keyFor.mockResolvedValue({
      status: 'key',
      source: 'personal',
      provider: 'anthropic',
      model: null,
      key: 'sk-test',
    });
    replies = [hook];
    const res = await call({ ai: 'built-in' });
    expect((await res.json<ModelAiResponse>()).provider).toBe('built-in');
    expect(stores.get(askCountName('user_a'))!.get('ask-ai')).toMatchObject({ count: 1 });
  });

  it("refuses past Ask's day, and where built-in AI is not set up", async () => {
    const none = await call({}, { extra: { AI: undefined } });
    expect(none.status).toBe(503);
    expect(await none.json()).toEqual({
      error: 'model_ai_unavailable',
      message: MODEL_AI_WORDS.notSetUp,
    });
    stores.set(askCountName('user_a'), new Map([['ask-ai', { day: today(), count: 10_000 }]]));
    const capped = await call();
    expect(capped.status).toBe(429);
    expect(await capped.json()).toMatchObject({ error: 'model_ai_built_in_limit' });
    expect(asked).toHaveLength(0);
  });

  it('with Pro on, spends 1 credit once the answer is in hand, and refuses a used month', async () => {
    const service = fakeSubscription();
    const pro = {
      PRO_ENABLED: 'true',
      SUBSCRIPTION_KEY: 'app-key',
      SUBSCRIPTION_URL: 'https://subscription.test/ask',
      SUBSCRIPTION: service.fetcher,
    } as Partial<Env>;
    replies = ['nonsense', 'nonsense'];
    expect((await call({}, { extra: pro })).status).toBe(422);
    expect(service.to('spend')).toHaveLength(0);
    replies = [hook];
    expect((await call({}, { extra: pro })).status).toBe(200);
    expect(service.to('spend').map((s) => [s.owner, s.meter, s.amount])).toEqual([
      ['p:user_owner', 'aiCredits', 1],
    ]);
    service.spent.set('p:user_owner:aiCredits', 50);
    replies = [hook];
    const used = await call({}, { extra: pro });
    expect(used.status).toBe(429);
    expect(await used.json()).toMatchObject({ error: 'ai_credits_used' });
    expect(logged.at(-1)![1]).toMatchObject({ answer: 'capped' });
  });
});

describe('readSentModel', () => {
  it('reads a plate there is, a surface there is or none, and part objects within the cap', () => {
    expect(readSentModel(MODEL)).toEqual(MODEL);
    expect(readSentModel({ ...MODEL, surface: 'cool' })).toMatchObject({ surface: 'cool' });
    expect(readSentModel(null)).toBeNull();
    expect(readSentModel({ ...MODEL, plate: 3 })).toBeNull();
    expect(readSentModel({ ...MODEL, surface: 'glass' })).toBeNull();
    expect(readSentModel({ ...MODEL, surface: 3 })).toBeNull();
    expect(readSentModel({ ...MODEL, parts: 'box' })).toBeNull();
    expect(readSentModel({ ...MODEL, parts: [1] })).toBeNull();
    expect(
      readSentModel({ ...MODEL, parts: Array.from({ length: MODEL_MAX_PARTS + 1 }, () => ({})) }),
    ).toBeNull();
  });

  it('leaves out turns that are not pairs of strings', async () => {
    replies = ['{"reply":"Hi.","model":null}'];
    await call({ turns: [{ instruction: 1 }, { instruction: 'a', reply: 'b' }] });
    expect(asked[0]!.messages.at(-1)!.content).toContain(
      '"turns":[{"instruction":"a","reply":"b"}]',
    );
    replies = ['{"reply":"Hi.","model":null}'];
    await call({ turns: 'none' });
    expect(asked[1]!.messages.at(-1)!.content).not.toContain('"turns"');
  });
});

const today = () => new Date().toISOString().slice(0, 10);
