// Model AI, `POST /api/model-ai` (docs/specs/032-model/model-ai.md; blueprint model-ai.md "The api"): one model page's
// model as the editor holds it and the person's instruction go to the model as data
// (@livedesign/edit-operations/model-ai modelAiRequest), and its reply is read into words and at most one `model`
// change by the reader agents' `change_pages` goes through (readModelAi), asked once more with the reader's words when
// it doesn't read. Which AI answers is Ask's rule (@liveworkspace/ask/server openAiDraft): the person's or the team's
// key unless built-in AI was picked, else built-in AI on Ask's daily count and, with Pro on, an AI credit once the
// answer is in hand. The role is the design's grant: only an Editor's change is answered. Nothing is made here: the
// editor makes the change as the person's own edit. Every refusal is fixed words; the instruction, the model and the
// reply are never logged.
import {
  ASK_CREDITS_WORDS,
  ASK_WORDS,
  askCreditsOf,
  openAiDraft,
  spendAsk,
  type AiDraftCodes,
  type AiDraftSharedCode,
} from '@liveworkspace/ask/server';
import { personAiKey } from '@liveworkspace/auth-client/ai-key';
import { AUTOMATION_KEYED_TIMEOUT_MS } from '@liveworkspace/automations/room';
import { AI_CREDIT_COSTS } from '@liveworkspace/subscription';
import { isRecord } from '@livedesign/design';
import { MODEL_MAX_PARTS, PLATES, SURFACES } from '@livedesign/model-engine';
import {
  MODEL_AI_BODY_MAX,
  MODEL_AI_BUILT_IN_TIMEOUT_MS,
  MODEL_AI_INSTRUCTION_MAX,
  MODEL_AI_MODEL_MAX,
  MODEL_AI_TURNS_MAX,
  MODEL_AI_WORDS,
  type ModelAiError,
  type ModelAiModel,
  type ModelAiResponse,
  type ModelAiRole,
  type ModelAiTurn,
} from '@livedesign/api-schema';
import { modelAiRequest, readModelAi, type ModelAiAsk } from '@livedesign/edit-operations/model-ai';
import { accountCredentials } from '../auth/accounts';
import { json, methodNotAllowed, notFound, signInRequired } from '../responses';
import { reportServerEvent } from '../server-telemetry';
import type { RouteContext } from './context';
import { resolveDesignGrant } from './design-grant';

const ID_MAX = 200;
// The asks one turn may make: the first, and one more with the reader's words.
const MODEL_AI_ASKS_MAX = 2;

const CODES: AiDraftCodes<Exclude<ModelAiError, AiDraftSharedCode>> = {
  unavailable: 'model_ai_unavailable',
  limit: 'model_ai_built_in_limit',
  failed: 'model_ai_failed',
};

const DRAFT_WORDS = {
  notSetUp: MODEL_AI_WORDS.notSetUp,
  limit: ASK_WORDS.limit,
  countFailed: ASK_WORDS.countFailed,
  used: ASK_CREDITS_WORDS.used,
};

const refuse = (
  status: number,
  error: ModelAiError,
  message: string,
  more: Record<string, unknown> = {},
) => json({ error, message, ...more }, { status });

const idOf = (v: unknown): string | null =>
  typeof v === 'string' && v !== '' && v.length <= ID_MAX ? v : null;

// The body, read whole only within its bound.
async function bodyOf(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const raw = await request.text();
    if (raw.length > MODEL_AI_BODY_MAX) return null;
    const body: unknown = JSON.parse(raw);
    return isRecord(body) ? body : null;
  } catch {
    return null;
  }
}

/** The model as sent: a plate there is, a surface there is (or none), and a list of part objects within the cap.
 *  Its parts are data for the model, read strictly only when the AI sends them back. */
export function readSentModel(v: unknown): ModelAiModel | null {
  if (!isRecord(v) || typeof v.plate !== 'string' || !(v.plate in PLATES)) return null;
  if (v.surface !== undefined && (typeof v.surface !== 'string' || !(v.surface in SURFACES)))
    return null;
  if (!Array.isArray(v.parts) || v.parts.length > MODEL_MAX_PARTS || !v.parts.every(isRecord))
    return null;
  return v as ModelAiModel;
}

// The earlier turns as sent: the last few, each a pair of strings; anything else is left out.
function turnsOf(v: unknown): ModelAiTurn[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(-MODEL_AI_TURNS_MAX)
    .filter(
      (t): t is ModelAiTurn =>
        isRecord(t) && typeof t.instruction === 'string' && typeof t.reply === 'string',
    )
    .map((t) => ({ instruction: t.instruction, reply: t.reply }));
}

export async function handleModelAi(ctx: RouteContext): Promise<Response> {
  if (ctx.segments.length !== 2) return notFound();
  if (ctx.request.method !== 'POST') return methodNotAllowed();
  // Signed in, as Ask: a guest is told it needs an account; no identity at all is asked to sign in.
  const accountId = ctx.verifiedUserId;
  if (!accountId)
    return ctx.resolveOwner()
      ? refuse(403, 'model_ai_needs_account', MODEL_AI_WORDS.needsAccount)
      : signInRequired();
  const body = await bodyOf(ctx.request);
  if (!body) return refuse(400, 'model_ai_invalid', MODEL_AI_WORDS.invalid);
  const designId = idOf(body['designId']);
  const model = readSentModel(body['model']);
  if (!designId || !model) return refuse(400, 'model_ai_invalid', MODEL_AI_WORDS.invalid);
  const instruction = typeof body['instruction'] === 'string' ? body['instruction'].trim() : '';
  if (!instruction) return refuse(400, 'model_ai_invalid', MODEL_AI_WORDS.empty);
  if (instruction.length > MODEL_AI_INSTRUCTION_MAX)
    return refuse(400, 'model_ai_invalid', MODEL_AI_WORDS.tooLong);
  // The model is never cut (a cut model written back would lose the parts left out): one past the bound is refused.
  if (JSON.stringify(model).length > MODEL_AI_MODEL_MAX)
    return refuse(413, 'model_ai_too_big', MODEL_AI_WORDS.tooBig);

  // The role is the index's grant on the design, never the request: only an Editor's change is answered.
  const grant = await resolveDesignGrant(ctx, designId);
  if (grant instanceof Response) return grant;
  if (grant?.trashed) return refuse(403, 'model_ai_no_access', MODEL_AI_WORDS.noAccess);
  // No grant: a design kept in this browser only (never synced), which the index does not hold. It is the caller's own,
  // and the AI reads only the model the request sends and answers only the caller, so it answers as for an Editor.
  const role: ModelAiRole = !grant
    ? 'edit'
    : grant.level === 'edit'
      ? 'edit'
      : grant.level === 'participate'
        ? 'participate'
        : 'view';

  const { env } = ctx;
  const ai = await openAiDraft(
    {
      request: ctx.request,
      accountId,
      itemId: designId,
      aiKey: (teamId) => personAiKey(accountCredentials(env), ctx, teamId),
      builtIn: env.AI ?? null,
      spend: (who, now, cap) => spendAsk(env.DESIGN_ROOM, who, now, cap),
      // Null with Pro off: no grant is read and the subscription service is never asked.
      credits: askCreditsOf({
        env,
        app: 'livedesign.app',
        rooms: env.DESIGN_ROOM,
        teams: ctx.teams,
        grant: (itemId) => resolveDesignGrant(ctx, itemId),
      }),
    },
    {
      accountId,
      teamId: idOf(body['teamId']),
      builtInChosen: body['ai'] === 'built-in',
      codes: CODES,
      words: DRAFT_WORDS,
      refuse,
      log: 'model-ai',
    },
  );
  if ('refused' in ai) return ai.refused;

  const ask: ModelAiAsk = { model, role, instruction, turns: turnsOf(body['turns']) };
  const timeoutMs =
    ai.provider === 'built-in' ? MODEL_AI_BUILT_IN_TIMEOUT_MS : AUTOMATION_KEYED_TIMEOUT_MS;
  const started = Date.now();
  let asks = 0;
  // The answer, the role, how many parts were sent and answered, the asks and the time: never the words or the model.
  const done = (answer: string, response: Response, extra: Record<string, unknown> = {}) => {
    console.info('[model-ai] asked', {
      answer,
      role,
      parts: model.parts.length,
      asks,
      tookMs: Date.now() - started,
      ...extra,
    });
    return response;
  };
  let previous: string | undefined;
  for (let n = 0; n < MODEL_AI_ASKS_MAX; n++) {
    asks += 1;
    ctx.waitUntil?.(reportServerEvent(env, 'UI', 'Ran', 'ModelAi'));
    const asked = await ai.ask(modelAiRequest(ask, previous), { timeoutMs });
    if ('refused' in asked) return done('failed', asked.refused);
    const read = readModelAi(asked.text, ask);
    if ('refused' in read) {
      previous = read.refused;
      continue;
    }
    // The credit, now the answer is in hand (Pro on, built-in AI only).
    const unpaid = await ai.charge(AI_CREDIT_COSTS.ask);
    if (unpaid) return done('capped', unpaid);
    const { reply, change, dropped } = read.answer;
    const answer: ModelAiResponse = { reply, change, dropped, provider: ai.provider, role };
    return done('answered', json(answer), {
      answered: change?.parts?.length ?? null,
      dropped,
    });
  }
  return done('unreadable', refuse(422, 'model_ai_unreadable', MODEL_AI_WORDS.unreadable));
}
