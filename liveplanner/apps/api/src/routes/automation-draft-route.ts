// Describe a Rule, `POST /api/projects/:id/automations/draft` (docs/specs/026-plan/automations.md "Describe a Rule";
// blueprint automations.md "Describe a Rule"), behind the Automations gate (an Editor of the whole plan, signed in or
// their token, never read-only). The person's words and the plan's names go to the AI actions' model; its reply is
// read by @liveplanner/items readAiDraft into a rule body, unsaved and off, or asked once more with the check's words.
// Nothing is saved or run: the route writes only its count of asks, which share the day's AI steps and cap the drafts
// a day. Every refusal's message is fixed words, never the model's; the request and the reply are never logged.
import {
  AI_CAPPED,
  AI_CREDITS_UNCHECKED,
  AI_CREDITS_USED,
  AI_DRAFT_CAPPED,
  AI_DRAFT_CEILING,
  AI_DRAFT_OFF_TOPIC,
  AI_DRAFT_PER_DAY,
  AI_DRAFT_PROMPT_MAX,
  AI_DRAFT_FAILED,
  AI_DRAFT_UNREADABLE,
  AI_NOT_SET_UP,
  aiDraftPlan,
  aiDraftRequest,
  isRuleTimeZone,
  planLabels,
  readAiDraft,
  readAiReply,
} from '@liveplanner/items';
import type {
  AutomationDraftResponse,
  AutomationError,
  AutomationErrorBody,
} from '@liveplanner/api-schema';
import { AI_CREDIT_COSTS, itemTierMeters, refusedByService } from '@liveworkspace/subscription';
import { automationAiPerDay } from '@liveworkspace/automations/room';
import { listItems } from '../db/items';
import { getProjectMeta } from '../db/projects';
import { json } from '../responses';
import { reportServerEvent } from '../server-telemetry';
import { aiToday, ask, countDraftAsk, draftsToday } from '../plan-room/automations/automation-ai';
import { readAutomationPlan } from '../plan-room/automations/automation-plan';
import type { Gated } from './automation-routes';
import { readBody, type PlanRouteContext } from './context';
import { draftAi, keyFailedResponse, keyFailureOf } from './draft-ai';

// The asks one draft may make: the first, and one more with the check's words.
const DRAFT_ASKS_MAX = 2;

const refuse = (status: number, error: AutomationError, message: string, path?: string) =>
  json({ error, message, ...(path ? { path } : {}) } satisfies AutomationErrorBody, { status });

type Answer = 'drafted' | 'off_topic' | 'unreadable' | 'failed' | 'key_failed';

export async function draftRule(ctx: PlanRouteContext, g: Gated): Promise<Response> {
  const raw = await readBody(ctx);
  if (raw instanceof Response) return raw;
  const prompt = typeof raw['prompt'] === 'string' ? raw['prompt'].trim() : '';
  if (!prompt || prompt.length > AI_DRAFT_PROMPT_MAX)
    return refuse(
      400,
      'automation_draft_invalid',
      `prompt must be 1 to ${AI_DRAFT_PROMPT_MAX} characters`,
      'prompt',
    );
  const timeZone = raw['timeZone'];
  if (!isRuleTimeZone(timeZone))
    return refuse(400, 'automation_draft_invalid', 'timeZone must name a time zone', 'timeZone');
  // The person's own key, or the plan's team's, else built-in AI (ai-keys.md "Every AI feature honours the choice").
  // On a key nothing of the plan's AI allowance is read or spent.
  const teamId = (await getProjectMeta(ctx.env, g.projectId))?.teamId ?? null;
  const ai = await draftAi(ctx, teamId, (message) =>
    refuse(503, 'automation_ai_unavailable', message),
  );
  if ('refused' in ai) return ai.refused;
  const { client } = ai;
  if (!client) return refuse(503, 'automation_ai_unavailable', AI_NOT_SET_UP);
  const sql = g.hook.sql();
  const started = Date.now();
  // With Pro on, where the plan's owner's credits pay, they are the limit and the day's counts only abuse ceilings.
  const metered = !ai.keyed && itemTierMeters(g.tier);
  const aiPerDay = automationAiPerDay(metered);
  const capped = metered ? AI_DRAFT_CEILING : AI_CAPPED;
  // On a key nothing of the plan's or its owner's is spent: no daily caps, no AI credit.
  if (!ai.keyed) {
    if (aiToday(sql, started) >= aiPerDay) return refuse(429, 'automation_ai_capped', capped);
    // The day's drafts count toward its AI asks too, so with Pro on the asks' ceiling bounds them as well.
    if (!metered && draftsToday(sql, started) >= AI_DRAFT_PER_DAY)
      return refuse(429, 'automation_ai_capped', AI_DRAFT_CAPPED);
    // One of the plan's owner's AI credits for the draft (spec "Tiers", Pro on only), before the model is asked: its
    // second ask rides it, and it is never given back.
    const credit = await g.tier?.spend('aiCredits', AI_CREDIT_COSTS.automationRuleDraft);
    // The service refused the plan's request (its key, never the owner's month): not asked, and no offer to upgrade.
    if (credit && refusedByService(credit))
      return refuse(503, 'automation_ai_unavailable', AI_CREDITS_UNCHECKED);
    if (credit && !credit.ok)
      return json(
        {
          error: 'automation_ai_credits_used',
          message: AI_CREDITS_USED,
          limit: 'aiCreditsPerMonth',
          used: credit.used,
          max: credit.limit ?? 0,
        } satisfies AutomationErrorBody,
        { status: 429 },
      );
  }

  const [plan, items] = await Promise.all([
    readAutomationPlan(ctx.env, g.projectId),
    listItems(ctx.env, g.projectId),
  ]);
  const draftPlan = aiDraftPlan(plan.outline, planLabels(items));
  const context = {
    prompt,
    names: {
      statuses: plan.outline.statuses,
      types: plan.outline.types,
      people: plan.outline.people,
      tabs: [],
    },
    timeZone,
    rules: g.hook.store.list(),
  };
  const env = ctx.env;
  const defer = (p: Promise<unknown>) => ctx.waitUntil?.(p);
  let previous: { path: string; message: string } | undefined;
  // The refused path (a step's place, never the request's words) says which check a draft that didn't read failed.
  const done = (answer: Answer, asks: number, response: Response) => {
    const refused = answer === 'unreadable' ? previous?.path : undefined;
    console.info('[automations] draft', { answer, asks, tookMs: Date.now() - started, refused });
    return response;
  };

  let asks = 0;
  for (let n = 0; n < DRAFT_ASKS_MAX; n++) {
    // The day's AI steps read again before each ask, with no await before it is counted: a rule's call made while the
    // plan was read counts. A first ask past them is refused as the check above; a second is not made, the draft
    // didn't read.
    if (!ai.keyed) {
      if (aiToday(sql, Date.now()) >= aiPerDay) {
        if (n === 0) return refuse(429, 'automation_ai_capped', capped);
        break;
      }
      countDraftAsk(sql, Date.now(), n > 0);
      g.hook.store.aiAsks += 1;
    }
    asks += 1;
    defer(reportServerEvent(env, 'Plan', 'Ran', 'AutomationAiDraft'));
    const request = aiDraftRequest(prompt, draftPlan, previous);
    const asked = ai.keyed
      ? await ask(client, request, undefined, ai.timeoutMs)
      : await ask(client, request, ctx.env.AI_GATEWAY);
    if (!asked.ok) {
      const failure = keyFailureOf(ai, asked.keyFailure);
      if (failure) return done('key_failed', asks, keyFailedResponse(failure, asked.reason));
      const words = ai.keyed ? asked.reason : AI_DRAFT_FAILED;
      return done('failed', asks, refuse(503, 'automation_ai_unavailable', words));
    }
    const reply = readAiReply(asked.raw);
    if (!reply) {
      previous = { path: 'reply', message: 'the reply must be one JSON object' };
      continue;
    }
    const out = readAiDraft(reply, context);
    if ('off' in out) {
      defer(reportServerEvent(env, 'Plan', 'Ran', 'AutomationAiOffTopic'));
      return done('off_topic', asks, refuse(422, 'automation_draft_off_topic', AI_DRAFT_OFF_TOPIC));
    }
    if ('body' in out) {
      const answer: AutomationDraftResponse = { rule: out.body, picks: out.picks };
      return done('drafted', asks, json(answer));
    }
    previous = out.refused;
  }
  return done('unreadable', asks, refuse(422, 'automation_draft_unreadable', AI_DRAFT_UNREADABLE));
}
