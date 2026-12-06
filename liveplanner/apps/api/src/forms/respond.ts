// A response (docs/specs/030-forms/forms.md "What a response makes", blueprint §11 "The response write"): checked
// against the form as its tab holds it now, numbered, and made into one card (or sheet row) in the form's
// destination, which the room relays to everyone with it open. A response that makes nothing gives its number back.
import { pushFormInboxByCode } from './form-inbox';
import type { FormResponseAccepted, FormResponseRefusal } from '@liveplanner/api-schema';
import {
  answerValues,
  RESPONSE_BODY_MAX,
  checkResponse,
  chooseCardType,
  closedReason,
  destinationProblem,
  responseCard,
  type FormDefinition,
} from '@liveplanner/forms';
import { itemTitle, readItemCreate, typesOf, type ItemPerson } from '@liveplanner/items';
import {
  claimResponseNumber,
  formMonthFull,
  getProject,
  getFormLink,
  markFormMonthFull,
  releaseResponseNumber,
  type FormLinkRow,
  type FormMonth,
} from '../db';
import { monthKey, refusedByService } from '@liveworkspace/subscription';
import { tierOn } from '../plan-room/tier/plan-tier';
import { notifyFormResponse } from '../email/notifications';
import { json } from '../responses';
import { createMany } from '../routes/item-routes';
import { appendItemHistory } from '../db/item-history';
import { relay } from '../routes/item-route-kit';
import type { PlanRouteContext } from '../routes/context';
import { reportServerEvent } from '../server-telemetry';
import { destinationBoards, readFormTab } from './form-tab';
import { sheetThere, writeResponseRow } from './sheet-response';

// How many responses one form takes an hour from everyone (docs/specs/030-forms/forms.md "Abuse and limits").
// Safe range 100..2000.
export const FORM_RESPONSES_PER_HOUR = 500;

const refuse = (body: FormResponseRefusal, status: number) => json(body, { status });

// The brand blue a form's person is drawn in.
const FORM_PERSON_COLOR = '#0284c7';

// The person a response's card names as its maker: the form itself, never a respondent.
function formPerson(code: string, form: Pick<FormDefinition, 'heading'>): ItemPerson {
  return {
    id: `form:${code.slice(0, 8)}`,
    name: `${form.heading} form`.slice(0, 80),
    color: FORM_PERSON_COLOR,
  };
}

// The live link a public request names, with its project and form; null for anything that is not there now (an
// unknown, suspended or deleted code, a trashed project, a tab gone or no longer a Form tab), all answered alike.
export async function openFormLink(ctx: PlanRouteContext, code: string) {
  const link = await getFormLink(ctx.env, code);
  if (!link || link.suspended_at !== null || link.deleted_at !== null) return null;
  const doc = await getProject(ctx.env, link.project_id);
  if (!doc) return null;
  const formTab = await readFormTab(ctx.env, link.project_id, link.tab_id);
  if (!formTab) return null;
  return { link, doc, ...formTab };
}

// `monthly`: the owner's month of responses against their tier, with Pro on (forms.md "Abuse and limits → Tiers").
function isClosed(
  form: FormDefinition,
  link: FormLinkRow,
  now: number,
  monthly: FormMonth | null,
): boolean {
  return (
    closedReason(form, {
      open: link.open === 1,
      responses: link.responses,
      now,
      ...(monthly ? { monthFull: formMonthFull(link, monthly) } : {}),
    }) !== null
  );
}

// The plan's owner's month of responses as their tier allows it now, over every form they own: null with Pro off,
// for a guest's plan and for one that is nobody's yet, where nothing spends from it (the hourly cap and the form's own
// Response Limit are all it has). Reads the owner's limits again when they are over a minute old (once a request at
// most).
export async function formMonthOf(ctx: PlanRouteContext, now: number): Promise<FormMonth | null> {
  const tier = await tierOn(ctx.env);
  if (!tier?.owner) return null;
  return { key: monthKey(now), limit: tier.limit('formResponsesPerMonth', 0) };
}

// The same, for a response about to be turned away because the link found the month used: the owner's limits are
// asked for once more first (plan-tier.ts `recheck`), so a form reopens on the response after an upgrade, not a
// minute later.
async function formMonthRechecked(
  ctx: PlanRouteContext,
  link: FormLinkRow,
  now: number,
  monthly: FormMonth | null,
): Promise<FormMonth | null> {
  if (!monthly || !formMonthFull(link, monthly)) return monthly;
  return (await ctx.env.TIER?.recheck()) ? formMonthOf(ctx, now) : monthly;
}

// `preview`: an Editor's Preview of the published form (docs/specs/030-forms/forms.md "Preview"), sent through the
// form-preview route: a counted response like any other, titled "Preview: …", taken even while the form is closed,
// with no hidden field to check and no email (the Editor made it).
type ResponseBodyRaw = { answers: object; other?: unknown; website?: unknown };

// The request's body: within RESPONSE_BODY_MAX, JSON with `answers`.
async function readResponseBody(ctx: PlanRouteContext): Promise<ResponseBodyRaw | Response> {
  const text = await ctx.request.text();
  if (text.length > RESPONSE_BODY_MAX) return refuse({ error: 'form_busy' }, 413);
  let body: { answers?: unknown; other?: unknown; website?: unknown };
  try {
    body = JSON.parse(text) as typeof body;
  } catch {
    return json({ error: 'invalid_json' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || !body.answers || typeof body.answers !== 'object')
    return json({ error: 'invalid_answers', errors: {} }, { status: 400 });
  return body as ResponseBodyRaw;
}

// An Editor's Preview of a form with no live link that sends its responses to a Sheet (docs/specs/030-forms/forms.md
// "Preview"): nothing counts it, so its row reads Preview; the editor makes a board's preview card itself.
export async function previewToSheet(
  ctx: PlanRouteContext,
  doc: { id: string },
  form: FormDefinition,
  by: ItemPerson,
): Promise<Response> {
  const body = await readResponseBody(ctx);
  if (body instanceof Response) return body;
  const checked = checkResponse(form, {
    answers: body.answers as Record<string, unknown>,
    other:
      body.other && typeof body.other === 'object' ? (body.other as Record<string, unknown>) : {},
  });
  if (!checked.ok) return refuse({ error: 'invalid_answers', errors: checked.errors }, 400);
  const wrote = await writeResponseRow(ctx, {
    projectId: doc.id,
    sheet: form.sheet!,
    form,
    answers: checked.answers,
    number: null,
    preview: true,
    by,
  });
  if (wrote !== 'written')
    return refuse(
      { error: wrote === 'missing' ? 'form_closed' : wrote === 'full' ? 'form_full' : 'form_busy' },
      wrote === 'missing' ? 409 : wrote === 'full' ? 413 : 429,
    );
  const { env } = ctx;
  ctx.waitUntil?.(reportServerEvent(env, 'Form', 'Sent', 'Preview'));
  const accepted: FormResponseAccepted = { number: 0 };
  return json(accepted, { status: 201 });
}

export async function respond(
  ctx: PlanRouteContext,
  code: string,
  { preview = false }: { preview?: boolean } = {},
): Promise<Response> {
  const { env } = ctx;
  const body = await readResponseBody(ctx);
  if (body instanceof Response) return body;

  const opened = await openFormLink(ctx, code);
  if (!opened) return refuse({ error: 'form_not_found' }, 404);
  const { link, doc, form, tab } = opened;
  // The hidden field: a person never fills it, so a bot learns nothing from the answer it gets.
  if (!preview && typeof body.website === 'string' && body.website.trim() !== '') {
    console.info('[forms] form.response.dropped', { projectId: doc.id });
    ctx.waitUntil?.(reportServerEvent(env, 'Form', 'Sent', 'Dropped'));
    const accepted: FormResponseAccepted = { number: 0 };
    return json(accepted, { status: 201 });
  }
  const now = Date.now();
  // A Preview never counts against the month, and is taken while the form is closed.
  const monthly = preview
    ? null
    : await formMonthRechecked(ctx, link, now, await formMonthOf(ctx, now));
  if (!preview && isClosed(form, link, now, monthly)) {
    console.info('[forms] form.response.refused', { error: 'form_closed' });
    return refuse({ error: 'form_closed' }, 409);
  }

  const checked = checkResponse(form, {
    answers: body.answers as Record<string, unknown>,
    other:
      body.other && typeof body.other === 'object' ? (body.other as Record<string, unknown>) : {},
  });
  if (!checked.ok) {
    console.info('[forms] form.response.refused', { error: 'invalid_answers' });
    return refuse({ error: 'invalid_answers', errors: checked.errors }, 400);
  }

  // To a Sheet: a row, no card (sheet-response.ts).
  if (form.sheet) {
    if (!(await sheetThere(ctx, doc.id, form.sheet))) {
      console.warn('[forms] form.destination.broken', {
        projectId: doc.id,
        problem: 'sheet_missing',
      });
      return refuse({ error: 'form_closed' }, 409);
    }
    const number = await claimNumber(ctx, code, form, now, preview, monthly);
    if (number instanceof Response) return number;
    const wrote = await writeResponseRow(ctx, {
      projectId: doc.id,
      sheet: form.sheet,
      form,
      answers: checked.answers,
      number,
      preview,
      by: formPerson(code, form),
    });
    if (wrote !== 'written') {
      // Nothing was made, so nothing is counted: the number goes back (forms.md "A counted response is never lost").
      await releaseResponseNumber(env, code, number);
      if (wrote === 'full') return refuse({ error: 'form_full' }, 413);
      return refuse(
        { error: wrote === 'missing' ? 'form_closed' : 'form_busy' },
        wrote === 'missing' ? 409 : 429,
      );
    }
    return accepted(ctx, {
      doc,
      form,
      code,
      number,
      preview,
      title: `${form.heading} #${number}`,
    });
  }

  const types = typesOf(doc.itemTypes);
  const boards = await destinationBoards(ctx.env, doc.id, form, types);
  const problem = destinationProblem(form.destination, boards, types);
  // The card type and column, by the form's card type rules over the checked answers (forms.md "Choosing the card
  // type by an answer"): never by anything the respondent sends. A broken rule is skipped, so the default type takes it.
  const chosen = problem ? null : chooseCardType(form, checked.answers, { types, boards });
  const type = chosen?.type;
  if (problem || !chosen || !type) {
    console.warn('[forms] form.destination.broken', { projectId: doc.id, problem });
    return refuse({ error: 'form_closed' }, 409);
  }

  // The card the item store would make, checked before a number is taken: a form whose answers make no valid card
  // (it should never happen: the answers were checked) refuses the response rather than burning a number.
  const cardFor = (n: number) => {
    const card = responseCard(
      form,
      tab.id,
      checked.answers,
      type,
      n,
      preview,
      undefined,
      chosen.rule ? { rule: chosen.rule, status: chosen.status } : undefined,
    );
    return readItemCreate({
      type: card.type,
      fields: card.fields,
      place: { status: chosen.status },
    });
  };
  const first = cardFor(1);
  if (typeof first === 'string') {
    console.error('[forms] form.response.unmade', { projectId: doc.id, rejection: first });
    return refuse({ error: 'invalid_answers', errors: {} }, 400);
  }

  const number = await claimNumber(ctx, code, form, now, preview, monthly);
  if (number instanceof Response) return number;
  const create = cardFor(number);
  // Only the title's number differs from the first, so the check holds.
  const made = await createMany(
    ctx,
    { projectId: doc.id, owner: formPerson(code, form).id },
    [typeof create === 'string' ? first : create],
    { by: formPerson(code, form) },
  );
  if (made instanceof Response) {
    // No card was made, so nothing is counted: the number goes back.
    await releaseResponseNumber(env, code, number);
    if (made.status === 413) return refuse({ error: 'form_full' }, 413);
    return refuse({ error: 'form_busy' }, 429);
  }
  relay(ctx, doc.id, made.items, [], made.rev);
  // The card's history starts with the response (docs/specs/026-plan/items.md "History").
  await appendItemHistory(
    ctx.env,
    doc.id,
    made.items.map((after) => ({ before: null, after })),
    'form',
    // The answers, for a Form Response rule's {{answer.<Question>}} (docs/specs/026-plan/automations.md "Values").
    { role: 'system', form: tab.id, answers: answerValues(form, checked.answers) },
  );
  return accepted(ctx, {
    doc,
    form,
    code,
    number,
    preview,
    title: made.items[0] ? itemTitle(made.items[0]) : '',
  });
}

// The next response number, or the refusal: the Response Limit reached meanwhile (another response took the last
// place since the form was read: closed, as the form now is), else the hourly cap (busy). A preview passes the limit,
// as it is taken while the form is closed. Then, with the owner's month counted (`monthly`), one response spent from
// it: refused at the limit, the number goes back and the link reads closed until the month turns or the limit grows;
// refused by the service (it cannot be checked), the number goes back and the respondent is asked to try again. An
// unreachable service lets it through, uncounted (019 "Out of reach is not refused").
async function claimNumber(
  ctx: PlanRouteContext,
  code: string,
  form: Pick<FormDefinition, 'limit'>,
  now: number,
  preview: boolean,
  monthly: FormMonth | null,
): Promise<number | Response> {
  const limit = preview ? null : (form.limit ?? null);
  const number = await claimResponseNumber(ctx.env, code, now, FORM_RESPONSES_PER_HOUR, limit);
  if (number === null) {
    const link = limit === null ? null : await getFormLink(ctx.env, code);
    if (link && limit !== null && link.responses >= limit) {
      console.info('[forms] form.response.refused', { error: 'form_closed' });
      return refuse({ error: 'form_closed' }, 409);
    }
    console.info('[forms] form.response.refused', { error: 'form_busy' });
    return refuse({ error: 'form_busy' }, 429);
  }
  const spent = monthly ? await ctx.env.TIER?.spend('formResponses') : null;
  if (!spent || spent.ok) return number;
  await releaseResponseNumber(ctx.env, code, number);
  if (refusedByService(spent)) {
    console.info('[forms] form.response.refused', { error: 'form_busy', unchecked: true });
    return refuse({ error: 'form_busy' }, 429);
  }
  await markFormMonthFull(ctx.env, code, {
    key: monthly!.key,
    limit: spent.limit ?? monthly!.limit,
  });
  console.info('[forms] form.response.refused', { error: 'form_closed', month: true });
  return refuse({ error: 'form_closed' }, 409);
}

// A response taken (a card or a sheet row): logged, counted, the owner emailed (not for a preview), and answered.
function accepted(
  ctx: PlanRouteContext,
  r: {
    doc: { id: string; ownerId: string; name: string; teamId?: string | null };
    form: Pick<FormDefinition, 'heading'>;
    code: string;
    number: number;
    preview: boolean;
    title: string;
  },
): Response {
  const { doc, form, code, number, preview } = r;
  const { env } = ctx;
  console.info('[forms] form.response.accepted', { projectId: doc.id, number, preview });
  ctx.waitUntil?.(reportServerEvent(env, 'Form', 'Sent', preview ? 'Preview' : 'Response'));
  // The Inbox's Form Responses: one more for every reader who hasn't seen it.
  ctx.waitUntil?.(pushFormInboxByCode(env, code));
  if (!preview)
    ctx.waitUntil?.(
      notifyFormResponse(
        env,
        { id: doc.id, ownerId: doc.ownerId, name: doc.name, teamId: doc.teamId ?? null },
        { code, heading: form.heading },
        r.title,
      ),
    );
  const body: FormResponseAccepted = { number };
  return json(body, { status: 201 });
}
