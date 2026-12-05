// One trigger against the rules that hear it (docs/specs/026-plan/automations.md "Runs, limits and loops"; blueprint
// automations.md "The run"). A run's id is a hash of the trigger and the rule, claimed in the Audit Trail before anything
// is done, so a retry or a second wake never runs a rule twice for one trigger. Then the day's budget, the chain
// (never its own changes; a rule that keeps its changes to itself starts nothing; five rules at most), the card,
// the conditions, with Pro on one of the owner's Automation Runs (none once the month is used: the claim dropped and
// one Skipped line a rule a day), the planned steps (@liveplanner/items planActions) and the writes (automation-writes.ts); the row
// is settled with its result and the rule's failures counted, ten in a row pausing it. A run never throws: anything
// unexpected is a failed run. The wake drains the queue a bounded batch at a time; Test on a Card and Run Rule run
// one at once, a test changing nothing. Phase 2: a time trigger's event runs its one rule (the scan matched it; the
// conditions are checked again); a branch's related cards are written one patch each, a card failing alone; Assign in
// Turn's place moves on only after a done run; the run's messages go after its card writes (automation-sends.ts).
// Phase 3: the writes split at each AI step, each AI step asked in its place; one that fails leaves the card steps
// after it unwritten (automation-ai.ts heldCardSteps).
// Phase 3: an Incoming Webhook call's event runs its one rule on its card, or with no card when it named none and
// the rule's steps need none (a blank card, `card.…` values reading nothing, no card on the run or its messages).
import { AI_CREDIT_COSTS, itemTierMeters } from '@liveworkspace/subscription';
import {
  AUTOMATION_CHAIN_MAX,
  AUTOMATION_DERIVED_CARDS_MAX,
  NO_CARDS_NAMED,
  allHold,
  cardlessCard,
  fieldName,
  githubTriggerWords,
  incomingTriggerWords,
  isTimeTrigger,
  isTrashed,
  itemTitle,
  planActions,
  replanAfter,
  runsWithoutCard,
  sha256,
  statusName,
  timeTriggerWords,
  triggerMatches,
  derivedMoments,
  derivedFound,
  isDerivedTrigger,
  type DerivedTrigger,
  waitWords,
  type AutomationEvent,
  type AutomationGone,
  type AutomationResult,
  type AutomationRule,
  type AutomationRun,
  type AutomationStepLine,
  type LivePlan,
  type PlannedAi,
  type PlannedSegment,
  cardRefOrKey,
  prefixedCardRef,
  type ItemTypeDef,
} from '@liveplanner/items';
import { getItemsRev, listItems, readItem } from '../../db/items';
import type { Item } from '@liveplanner/items';
import { appBaseUrl } from '../../email/client';
import { cardUrl, readAutomationPlan, type AutomationPlan } from './automation-plan';
import {
  burstLineId,
  derivedLineId,
  claimRun,
  dropRun,
  monthLineId,
  noteLineOnce,
  runsToday,
  settleRun,
  settleWaiting,
  trimRuns,
} from './automation-log';
import { WAIT_CONDITIONS, WAIT_FULL, WAIT_RULE_CHANGED, holdRun } from './automation-waits';
import type { AutomationSchedule } from './automation-queue';
import type { AutomationStore, Sql } from './automation-store';
import { applyPlannedRun, type WriteDeps } from './automation-writes';
import { heldSends, sendMessages, sendsClient } from './automation-sends';
import { runPlanCrossSteps } from './automation-cross';
import { runPlanSnapshotSteps } from './automation-snapshots';
import { aiClient, heldCardSteps, runAiSteps } from './automation-ai';
import { tallyRun, type AutomationTally } from './automation-telemetry';
import type { PlanTier } from '../tier/plan-tier';
import { RUNS_USED, runsOfMonthUsed } from '@liveworkspace/automations/room';

// Triggers one wake runs; the rest wait AUTOMATION_MORE_MS for the next.
export const AUTOMATION_EVENTS_PER_WAKE = 25;
const AUTOMATION_MORE_MS = 1000;
// The most a wake spends before leaving the rest to the next (AI steps make a run slow: up to 15 s each).
const AUTOMATION_WAKE_MS = 60_000;

const CHAIN_STOPPED = `Chain stopped after ${AUTOMATION_CHAIN_MAX} rules`;
const CHAIN_KEPT = "Started by another rule's change";
const QUEUE_FULL = 'Too many changes at once';
const BUDGET_SPENT = 'Daily limit reached: rules run again tomorrow';
const WENT_WRONG = 'Something went wrong';

export interface RunnerDeps extends WriteDeps {
  sql: () => Sql;
  store: AutomationStore;
  // The plan's tier (tier/plan-tier.ts): with Pro on, what a run, its messages and its AI steps spend from. The
  // day's runs are `store.runsPerDay`, the plan's own fixed bound.
  tier?: PlanTier;
}

// What one wake (or one request) reads once: the plan, the runs started today, and (once an AI step asks) the AI
// calls made today.
export type RunState = {
  plan: AutomationPlan | null;
  today: number;
  // The room's claims (AutomationStore.claims) when `today` was last right; absent, `today` is read at the claim.
  claims?: number;
  ai?: number;
  // The room's AI asks (AutomationStore.aiAsks) when `ai` was last right.
  aiAsks?: number;
  // The plan's cards as one event's derived triggers read them (runs between events change them).
  cards?: { event: string; items: Item[] };
  // The plan's cards as a branch or Link Cards last read them, at the store's rev then: read again only once a write
  // raised it, so a wake of 25 triggers past 50 such rules reads the plan's cards once, not 1,250 times.
  // `at`: each card's place in `items`, made at the first of the run's own writes put in (noteWrite).
  planCards?: { rev: number; items: Item[]; at?: Map<string, number> };
  // A wake's counts (automation-telemetry.ts); absent for Test on a Card and Run Rule, which the browser counts.
  tally?: AutomationTally;
};

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

const runIdOf = async (eventId: string, ruleId: string): Promise<string> =>
  hex(await sha256(new TextEncoder().encode(`${eventId}:${ruleId}`)));

// The Audit Trail's first line: who did what to the card, or a time trigger's "Automation · Every Weekday at 9:00".
function triggerLine(
  event: AutomationEvent,
  plan: AutomationPlan | null,
  rule: AutomationRule,
): AutomationStepLine {
  if (event.kind === 'time' && isTimeTrigger(rule.trigger))
    return { kind: 'trigger', text: `Automation · ${timeTriggerWords(rule.trigger)}` };
  // A run a Wait held, going on: "After waiting 2 days".
  if (event.kind === 'resume')
    return {
      kind: 'trigger',
      text: `After ${waitWords(event.waited ?? 1)
        .replace('Wait ', 'waiting ')
        .toLowerCase()}`,
    };
  // An Incoming Webhook call's: no person behind it.
  if (event.kind === 'incoming')
    return { kind: 'trigger', text: incomingTriggerWords(event.cards ?? 0) };
  // A GitHub delivery's: what the pull request did.
  if (event.kind === 'github' && event.github)
    return { kind: 'trigger', text: githubTriggerWords(event.github, event.pr), by: event.by };
  const who = event.by.name;
  const column = (s: string | undefined) =>
    s && plan ? statusName(plan.outline, s) : (s ?? 'no column');
  const text =
    event.kind === 'created'
      ? event.form
        ? `A form response made the card`
        : event.email
          ? `An email from ${event.email.from} made the card`
          : `${who} made the card`
      : event.kind === 'moved'
        ? `${who} moved it from ${column(event.from)} to ${column(event.to)}`
        : event.kind === 'changed'
          ? `${who} changed ${(event.fields ?? []).map((f) => (plan ? fieldName(plan.outline, f) : f)).join(', ')}`
          : event.kind === 'comment'
            ? `${who} commented`
            : `${who} ran the rule`;
  return { kind: 'trigger', text, by: event.by };
}

// Why a rule's change starts no further rule, or null when it may.
function chainStop(event: AutomationEvent, store: AutomationStore): string | null {
  if (event.role !== 'automation' || event.rule === undefined) return null;
  if (!store.get(event.rule)?.chain) return CHAIN_KEPT;
  return (event.chain ?? 0) >= AUTOMATION_CHAIN_MAX ? CHAIN_STOPPED : null;
}

// `turn`: a test's Assign in Turn place (the saved rule's, when it has one).
// A card as a run's notes name it: its number with its type's prefix ("T-12": item-types.md "Card number prefixes").
const refOf = (card: { key: number; type: string }, types: readonly ItemTypeDef[]) =>
  cardRefOrKey(card, types);

// A branch's failed cards, named: "Failed on T-12, T-14: Column qa is gone".
const relatedFailure = (
  related: readonly { card: { key: number; type: string }; failed?: string }[],
  types: readonly ItemTypeDef[],
): string =>
  `Failed on ${related.map((r) => refOf(r.card, types)).join(', ')}: ${related[0]!.failed!}`;

type RunOptions = { dry?: boolean; turn?: number };

// The plan's cards as they are now: the ones `state` holds while the store's rev has not moved (every card write
// raises it, db/items.ts), else read afresh.
async function cardsNow(deps: RunnerDeps, state: RunState): Promise<Item[]> {
  const rev = await getItemsRev(deps.env, deps.planId);
  if (state.planCards?.rev !== rev)
    state.planCards = { rev, items: await listItems(deps.env, deps.planId) };
  return state.planCards.items;
}

// A run's own card write, landed at the store's `rev`, put into the cards `state` holds when it is the one write
// since they were read (the rev one past theirs): the next branch reads them without a read of every card. Any
// other write between (a person's, another request's run) leaves them at their rev, so `cardsNow` reads afresh.
export function noteWrite(state: RunState, written: readonly Item[], rev: number): void {
  const held = state.planCards;
  if (!held || held.rev !== rev - 1) return;
  held.at ??= new Map(held.items.map((item, i) => [item.id, i]));
  for (const item of written) {
    const i = held.at.get(item.id);
    if (i === undefined) {
      held.at.set(item.id, held.items.length);
      held.items.push(item);
    } else held.items[i] = item;
  }
  held.rev = rev;
}

// Whether a rule's steps read the plan's cards: a branch's related cards, or a Link Cards (the card it links, and a
// Blocked By loop).
const readsCards = (rule: AutomationRule): boolean =>
  rule.steps.some(
    (s) =>
      s.kind === 'for' ||
      s.kind === 'link_card' ||
      (s.kind === 'if' && [...s.then, ...s.else].some((a) => a.kind === 'link_card')),
  );

// One rule answering one trigger: the run, or null when it never started (its own change, the budget or the owner's
// month spent, ran already, or a chain stop whose conditions did not hold).
export async function runRule(
  deps: RunnerDeps,
  state: RunState,
  rule: AutomationRule,
  event: AutomationEvent,
  opts: RunOptions = {},
): Promise<AutomationRun | null> {
  if (event.rule === rule.id) return null;
  const sql = deps.sql();
  const id = await runIdOf(event.id, rule.id);
  const at = Date.now();
  if (!opts.dry) {
    // The day's count read again when another request claimed a run since this one last did (a Run Rule while this
    // wake waited on a card read or an AI call), with no await before the claim: runs at once never pass the day
    // between them, and a wake alone reads it once.
    if (state.claims !== deps.store.claims) state.today = runsToday(sql, at);
    if (state.today >= deps.store.runsPerDay) return null;
    if (!claimRun(sql, id, rule.id, at)) return null;
    deps.store.claims += 1;
    state.claims = deps.store.claims;
  }
  // The run's writes keep the cards `state` holds in step (noteWrite), so a branch after them reads none afresh.
  const writer: RunnerDeps = {
    ...deps,
    cards: () => cardsNow(deps, state),
    relay: (items, rev) => {
      deps.relay(items, rev);
      noteWrite(state, items, rev);
    },
  };
  const lines: AutomationStepLine[] = [];
  let card: AutomationRun['card'] = null;
  let turns = 0;
  // The turns this run took while under way (AutomationStore.take), given back as it settles.
  let taken = 0;
  let webhook: string | undefined;
  const resume = event.kind === 'resume';
  let waitsUntil: number | undefined;
  // `gone`: what the reason names that the plan lacks (the editor words it without the id).
  // Lines the writes add, appended to the plan's as the run settles (set once the plan is laid out).
  let tail: AutomationStepLine[] = [];
  const end = (result: AutomationResult, reason?: string, gone?: AutomationGone): AutomationRun => {
    lines.push(...tail);
    tail = [];
    const run: AutomationRun = {
      id,
      ruleId: rule.id,
      ruleName: rule.name,
      card,
      at,
      result,
      ...(reason ? { reason } : {}),
      ...(reason && gone ? { gone } : {}),
      tookMs: Date.now() - at,
      steps: lines,
      ...(waitsUntil !== undefined ? { waitsUntil } : {}),
      ...(resume && event.waited ? { afterWait: event.waited } : {}),
    };
    if (opts.dry) return run;
    deps.store.giveBack(rule.id, taken);
    taken = 0;
    settleRun(sql, run);
    // The run a Wait held went on: its own row is done (what it did before the Wait stays).
    if (resume && event.origin) settleWaiting(sql, event.origin, 'done');
    // The day's budget counts what ran: a No Match is logged but costs nothing.
    if (result !== 'no_match') state.today += 1;
    if (result === 'done' || result === 'skipped' || result === 'waiting')
      deps.store.advanceTurn(rule.id, turns);
    if (
      (result === 'done' || result === 'failed' || result === 'waiting') &&
      deps.store.settle(rule.id, result === 'waiting' ? 'done' : result, reason ?? '', at, {
        ...(webhook ? { webhook } : {}),
        ...(reason && gone ? { gone } : {}),
      })
    )
      state.tally?.track('Plan', 'Ran', 'AutomationPaused');
    if (state.tally && !opts.dry) tallyRun(state.tally, result, rule.trigger.kind);
    console.info('[automations] run', {
      result,
      trigger: rule.trigger.kind,
      tookMs: run.tookMs,
    });
    return run;
  };
  try {
    state.plan ??= await readAutomationPlan(deps.env, deps.planId);
    const plan = state.plan;
    lines.push(triggerLine(event, plan, rule));
    if (resume && rule.edited.at !== event.edited) return end('skipped', WAIT_RULE_CHANGED);
    const stop = chainStop(event, deps.store);
    // An Incoming Webhook call that named no card, or a Scheduled moment of a rule that runs for the plan: the rule runs
    // once with none, when its steps need none.
    const cardless = (event.kind === 'incoming' || event.kind === 'time') && !event.cardId;
    if (cardless && !runsWithoutCard(rule)) return end('skipped', NO_CARDS_NAMED);
    const item = cardless ? cardlessCard() : await readItem(deps.env, deps.planId, event.cardId);
    if (!item || isTrashed(item)) {
      if (stop) return (dropRun(sql, id), null);
      return resume ? end('skipped', 'The card is gone') : end('no_match', 'The card is gone');
    }
    if (!cardless) {
      // Its prefixed ref as it ran, so the Audit Trail and an agent's run listing still name it once it is gone.
      const ref = prefixedCardRef(item, plan.outline.types);
      card = { id: item.id, key: item.key, ...(ref ? { ref } : {}), title: itemTitle(item) };
    }
    const url = cardless
      ? `${appBaseUrl(deps.env)}/project/${encodeURIComponent(deps.planId)}`
      : cardUrl(deps.env, deps.planId, item.id);
    // A branch's related cards come from the plan as it is now (read before the turn, so no await falls between the
    // turn's read and its taking).
    const items = readsCards(rule) ? await cardsNow(deps, state) : null;
    const ctx = {
      card: item,
      outline: plan.outline,
      by: event.by,
      role: event.role,
      now: at,
      timeZone: rule.timeZone,
      rule: { name: rule.name },
      url,
      urlOf: (id: string) => cardUrl(deps.env, deps.planId, id),
      ...(event.webhook ? { webhook: event.webhook } : {}),
      ...(cardless ? { cardless: true } : {}),
      // A GitHub run's pull request, for its values (a Wait's held event keeps it).
      ...(event.pull ? { github: event.pull } : {}),
      // An Email Received run's sender, for {{from}} (a Wait's held event keeps it).
      ...(event.email ? { email: event.email.from } : {}),
      // A Form Response run's answers, for {{answer.<Question>}} (a Wait's held event keeps them).
      ...(event.answers ? { answers: event.answers } : {}),
      turn: opts.turn ?? (opts.dry ? 0 : deps.store.turn(rule.id)),
      ...(items ? { items } : {}),
    };
    const held = allHold(rule.conditions, ctx);
    for (const l of held.lines) lines.push({ kind: 'condition', ...l });
    if (stop) {
      if (!held.ok) return (dropRun(sql, id), null);
      return end('skipped', stop);
    }
    if (!held.ok) return resume ? end('no_match', WAIT_CONDITIONS) : end('no_match');
    // With Pro on, a run about to act spends one of the owner's month (a run going on after its Wait spent already).
    // Used: the run never started, said once a rule a UTC day; the rule stays on.
    if (!opts.dry && !resume && (await runsOfMonthUsed(deps.store, deps.tier, at))) {
      dropRun(sql, id);
      noteLineOnce(sql, {
        id: monthLineId(rule.id, at),
        ruleId: rule.id,
        ruleName: rule.name,
        card: null,
        at,
        result: 'skipped',
        reason: RUNS_USED,
        tookMs: 0,
        steps: [],
      } satisfies AutomationRun);
      return null;
    }
    // A test plans past every Wait; a held run goes on from the step after its Wait.
    const planned = planActions(
      rule.steps,
      ctx,
      opts.dry ? { through: true } : resume ? { from: event.step ?? 0 } : {},
    );
    const offset = lines.length;
    lines.push(...planned.lines);
    // A failed step stops the run; the steps before it stay done (spec "Actions").
    const writes = 'failed' in planned ? planned.done : planned;
    // The plan as the run goes: after each AI step the rest is planned again from the card it left (replanAfter), so
    // its lines, later AI steps, messages, Wait, failure and turns are read from here, never from `writes`.
    const live: LivePlan = {
      lines,
      offset,
      ai: [...(writes.ai ?? [])],
      sends: writes.sends,
      wait: 'wait' in writes ? writes.wait : undefined,
      failed: 'failed' in planned ? planned.failed : null,
      gone: 'failed' in planned ? planned.gone : undefined,
      turns: writes.turns,
    };
    // The turns this run holds as the plan changes.
    const holdTurns = (turns: number) => {
      if (opts.dry) return;
      if (turns > taken) deps.store.take(rule.id, turns - taken);
      else deps.store.giveBack(rule.id, taken - turns);
      taken = turns;
    };
    holdTurns(live.turns);
    // Lines the writes add (typed-in addresses' notes, a refused write), kept apart from the plan's so a re-plan's
    // splice never moves them; they follow the plan's as the run settles.
    const notes: AutomationStepLine[] = [];
    let failed: string | null = null;
    let gone: AutomationGone | undefined;
    // With Pro on, a real run's messages and AI steps spend the owner's month (spec "Tiers"); a test spends nothing.
    const tier = !opts.dry && deps.tier?.on ? deps.tier : null;
    const messages = {
      client: opts.dry ? null : sendsClient(deps.env),
      planId: deps.planId,
      runId: id,
      rule: rule.name,
      // Its prefixed ref, as the run keeps it, so a chat names the card "WI-48" too.
      card: cardless
        ? null
        : {
            key: item.key,
            ...(card?.ref ? { ref: card.ref } : {}),
            title: itemTitle(item),
            url: ctx.url,
          },
      at,
      dry: opts.dry === true,
      ...(tier ? { spend: (n: number) => tier.spend('automationRuns', n) } : {}),
    };
    const source = {
      role: 'automation' as const,
      rule: rule.id,
      chain: (event.chain ?? 0) + 1,
      // A GitHub delivery's run, and the rest of one going on after its Wait (the resume keeps what GitHub heard).
      ...(event.kind === 'github' || (resume && event.github) ? { via: 'github' as const } : {}),
    };
    const ai = (dry: boolean, after?: (p: PlannedAi) => Promise<boolean>) =>
      runAiSteps(
        writer,
        {
          client: aiClient(deps.env),
          sql,
          state,
          plan,
          rule,
          card: item,
          source,
          dry,
          runId: id,
          room: deps.store,
          ...(deps.env.AI_GATEWAY ? { gateway: deps.env.AI_GATEWAY } : {}),
          ...(tier && !dry
            ? {
                spend: () => tier.spend('aiCredits', AI_CREDIT_COSTS.automationSummary),
                metered: itemTierMeters(tier),
              }
            : {}),
        },
        live.ai,
        lines,
        offset,
        after,
      );
    // Steps in other apps (automation-cross.ts): sent as the rule's author after the card writes, in the run's chain.
    const crossRun = {
      env: deps.env,
      planId: deps.planId,
      sql,
      rule,
      plan,
      carried: event.cross,
      runId: id,
      url: ctx.url,
      dry: opts.dry === true,
      now: at,
      tally: state.tally,
    };
    // Take Snapshot and Revert to Snapshot (automation-snapshots.ts): after everything else, a revert last of all.
    const snapshotRun = {
      env: deps.env,
      planId: deps.planId,
      rule: { name: rule.name },
      dry: opts.dry === true,
      tally: state.tally,
    };
    if (opts.dry) {
      await ai(true);
      await sendMessages(messages, live.sends, lines, offset);
      await runPlanCrossSteps(crossRun, writes.cross ?? [], lines, offset);
      await runPlanSnapshotSteps(snapshotRun, writes.snapshots ?? [], lines, offset);
      const related = writes.related.filter((r) => r.failed);
      const reason = live.failed ?? (related.length ? relatedFailure(related, plan.types) : null);
      return end(
        reason === null ? 'done' : 'failed',
        reason ?? undefined,
        live.failed !== null ? live.gone : related[0]?.gone,
      );
    }
    tail = notes;
    let capped: string | undefined;
    const refused: string[] = [];
    // One segment's writes (the steps before the first AI step, or between two): the card's one patch and threads
    // planned from `from`, then each related card's. The reason when the card refused it (the run stops there).
    const writeSegment = async (segment: PlannedSegment, from: Item): Promise<string | null> => {
      const out = await applyPlannedRun(writer, plan, rule, from, segment, source, ctx.url);
      if (!out.ok) {
        notes.push({ kind: 'action', ok: false, text: out.reason });
        return out.reason;
      }
      // An email to typed-in addresses the day's limit held back (spec "Typed-in addresses"): Skipped once the rest
      // is done, as the AI cap's.
      if (out.notes) notes.push(...out.notes);
      capped ??= out.skipped;
      const bad = segment.related.filter((r) => r.failed);
      if (failed === null && bad.length) {
        failed = relatedFailure(bad, plan.types);
        gone = bad[0]!.gone;
      }
      for (const r of segment.related) {
        const writes_ = r.patch.set || r.patch.clear || r.patch.type;
        if (!writes_ && !r.comments.length && !r.emails.length && !r.mentions.length && !r.resolve)
          continue;
        const url = cardUrl(deps.env, deps.planId, r.card.id);
        const one = {
          patch: r.patch,
          comments: r.comments,
          created: [],
          emails: r.emails,
          mentions: r.mentions,
          resolve: r.resolve,
        };
        const wrote = await applyPlannedRun(writer, plan, rule, r.card, one, source, url);
        if (wrote.ok) {
          for (const note of wrote.notes ?? [])
            notes.push({ ...note, text: `${refOf(r.card, plan.types)} ${note.text}` });
          capped ??= wrote.skipped;
          continue;
        }
        notes.push({
          kind: 'action',
          ok: false,
          text: `${refOf(r.card, plan.types)} ${wrote.reason}`,
        });
        refused.push(refOf(r.card, plan.types));
        failed ??= `Failed on ${refused[0]}: ${wrote.reason}`;
      }
      return null;
    };
    const first = await writeSegment(writes, item);
    if (first !== null) return end('failed', first);
    // The AI steps, each in its place: one call, counted against the plan's day, then the steps after it planned
    // again from the card it left and written. One that fails stops the run there: the card steps and messages after
    // it are not written or sent (spec "How a step runs").
    // The lines of the AI steps and messages, which say "Not asked" and "Not sent" in their own words.
    const asideLines = () =>
      new Set([...live.ai.map((a) => a.line), ...live.sends.map((m) => m.line)]);
    let stoppedBy: string | null = null;
    let stoppedAt = 0;
    const asked = await ai(false, async (p) => {
      const read = cardless ? null : await readItem(deps.env, deps.planId, item.id);
      // A card moved to the Trash during the AI call counts as gone, as one deleted does: planned from what it was.
      const left = read && !isTrashed(read) ? read : null;
      const from = left ?? p.after?.from ?? item;
      const next = planActions(
        rule.steps,
        { ...ctx, card: from },
        { from: p.step + 1, carry: p.carry },
      );
      const segment = replanAfter(live, p, next);
      holdTurns(live.turns);
      stoppedBy = await writeSegment(segment, from);
      stoppedAt = p.line;
      return stoppedBy === null;
    });
    if (stoppedBy !== null) {
      // A write after an AI step refused: the steps from there are not done and no message goes (the AI steps' own
      // lines already say "Not asked").
      heldCardSteps(lines, offset, stoppedAt + 1, lines.length - offset, asideLines());
      heldSends(live.sends, 0, lines, offset);
      return end('failed', stoppedBy);
    }
    if (asked.failedLine !== undefined) {
      heldCardSteps(lines, offset, asked.failedLine + 1, lines.length - offset, asideLines());
      // The planning's failure lies past the failed AI step, never reached.
      failed ??= asked.failed ?? null;
    } else if (live.failed !== null) {
      failed = live.failed;
      gone = live.gone;
    }
    const sends = heldSends(live.sends, asked.failedStep, lines, offset);
    const sent = await sendMessages(messages, sends, lines, offset);
    if (failed === null && sent.failed !== undefined) {
      failed = sent.failed;
      webhook = sent.webhook;
    }
    if (failed === null) {
      const crossed = await runPlanCrossSteps(crossRun, writes.cross ?? [], lines, offset);
      // The author lost access: the rule stops now, whatever its failures so far (spec "Who a step acts as").
      if (crossed.pause) {
        if (deps.store.pauseNow(rule.id, crossed.pause, Date.now()))
          state.tally?.track('Plan', 'Ran', 'AutomationPaused');
        return end('failed', crossed.pause);
      }
      failed = crossed.failed ?? null;
      capped ??= crossed.skipped;
    }
    if (failed === null && writes.snapshots?.length) {
      const snapped = await runPlanSnapshotSteps(snapshotRun, writes.snapshots, lines, offset);
      // The plan was put back: what this wake read of it (its types, columns, cards) is read again.
      if (snapped.reverted) {
        state.plan = null;
        delete state.planCards;
        delete state.cards;
      }
      if (snapped.failed !== undefined) {
        failed = snapped.failed;
        gone = snapped.gone;
      }
    }
    if (failed !== null) return end('failed', failed, gone);
    turns = live.turns;
    // A step the day's AI cap skipped skips only itself: the run goes on, a Wait holding it as ever, and is Skipped
    // (not Failed: nothing is wrong with the rule) once the rest is done, as the addresses limit's (spec "The daily
    // cap").
    capped = asked.skipped ?? capped ?? sent.skipped;
    // A Wait reached: the rest goes on later, as a run of its own.
    if (live.wait) {
      const until = holdRun(sql, id, rule.id, event, rule.edited.at, live.wait, Date.now());
      if (until === null) {
        notes.push({ kind: 'action', ok: false, text: WAIT_FULL });
        return end('failed', WAIT_FULL);
      }
      waitsUntil = until;
      // The room's alarm asks again: this run may be the earliest to go on.
      deps.store.onSchedule();
      return end('waiting');
    }
    if (capped) return end('skipped', capped);
    return end('done');
  } catch (error) {
    console.warn('[automations] run.threw', { error: String(error) });
    state.tally?.track('Plan', 'Ran', 'AutomationCrashed');
    try {
      return end('failed', WENT_WRONG);
    } catch (settling) {
      console.warn('[automations] run.unsettled', { error: String(settling) });
      return null;
    }
  }
}

// One move's Card Unblocked or Related Cards Done past AUTOMATION_DERIVED_CARDS_MAX, on the Audit Trail.
export const derivedCapped = (ran: number, found: number): string =>
  `Ran on ${ran} of ${found} cards: at most ${AUTOMATION_DERIVED_CARDS_MAX} a move`;

// A derived trigger's events: one for each card it concerns, under the moment it reached (a hash of its related cards
// at their revs, with that card's id; or of the column's cards with when each entered it), so two events that reach
// the same moment run the rule once, in this wake or a later one (a queue read over two wakes).
async function derivedFor(
  deps: RunnerDeps,
  state: RunState,
  rule: AutomationRule,
  trigger: DerivedTrigger,
  event: AutomationEvent,
): Promise<AutomationEvent[]> {
  state.plan ??= await readAutomationPlan(deps.env, deps.planId);
  if (state.cards?.event !== event.id)
    state.cards = { event: event.id, items: await listItems(deps.env, deps.planId) };
  const { items } = state.cards;
  const { cards: targets, found } = derivedFound(
    trigger,
    event,
    items,
    state.plan.types,
    state.plan.isDone,
  );
  const moments = derivedMoments(trigger, targets, items, state.plan.types);
  // A column's going-over is one moment whichever card tipped it (two dropped in together): its id names no card.
  const events = await Promise.all(
    targets.map(async (card, i) => {
      const moment = hex(await sha256(new TextEncoder().encode(moments[i])));
      return {
        ...event,
        id: trigger.kind === 'column_limit' ? `d:column:${moment}` : `d:${card.id}:${moment}`,
        cardId: card.id,
      };
    }),
  );
  // Past the cap the rest are left out, said on the Audit Trail (its own line, spending none of the day) under the
  // runs' moments, so events that reach the same ones say it once, as they run the rule once.
  if (found > targets.length) {
    const moment = hex(await sha256(new TextEncoder().encode(events.map((e) => e.id).join(','))));
    settleRun(deps.sql(), {
      id: derivedLineId(rule.id, moment),
      ruleId: rule.id,
      ruleName: rule.name,
      card: null,
      at: Date.now(),
      result: 'skipped',
      reason: derivedCapped(targets.length, found),
      tookMs: 0,
      steps: [],
    });
  }
  return events;
}

// One wake: the oldest waiting triggers, each against every rule that is on and hears it, in the list's order; a
// burst the queue dropped logged once; the Audit Trail trimmed. Asks for the next wake while more wait. Never throws.
export async function runAutomationWake(
  deps: RunnerDeps,
  schedule: AutomationSchedule,
  now: number,
  tally?: AutomationTally,
): Promise<number> {
  const sql = deps.sql();
  const rows = schedule.next(AUTOMATION_EVENTS_PER_WAKE + 1);
  const rules = deps.store.enabled();
  const state: RunState = {
    plan: null,
    today: runsToday(sql, now),
    claims: deps.store.claims,
    ...(tally ? { tally } : {}),
  };
  let ran = 0;
  let left = false;
  const started = Date.now();
  for (const row of rows.slice(0, AUTOMATION_EVENTS_PER_WAKE)) {
    if (Date.now() - started > AUTOMATION_WAKE_MS) {
      left = true;
      break;
    }
    const event = row.event;
    for (const listed of event ? rules : []) {
      if (!triggerMatches(listed.trigger, event!, listed.id)) continue;
      // The rule as it is now: one this wake's own runs paused (ten failures), or a write turned off, deleted or
      // changed while the wake waited on the plan, runs as it now stands, or not at all.
      const rule = deps.store.get(listed.id);
      if (!rule?.enabled || !triggerMatches(rule.trigger, event!, rule.id)) continue;
      // Card Unblocked, Related Cards Done, Column Over Limit: the cards it concerns, worked out from the plan now. A
      // held run going on already names its card (the one the trigger found before the Wait).
      if (isDerivedTrigger(rule.trigger) && event!.kind !== 'resume') {
        for (const target of await derivedFor(deps, state, rule, rule.trigger, event!))
          if (await runRule(deps, state, rule, target)) ran += 1;
        continue;
      }
      if (await runRule(deps, state, rule, event!)) ran += 1;
    }
    // A held run that went no further (its rule off or gone since it was queued, the day spent) settles here, so it
    // never shows Waiting past its time; one that ran is settled already, and this changes nothing.
    if (event?.kind === 'resume' && event.origin)
      settleWaiting(
        sql,
        event.origin,
        'skipped',
        state.today >= deps.store.runsPerDay ? BUDGET_SPENT : WAIT_RULE_CHANGED,
      );
    schedule.done(row.id);
  }
  if (schedule.dropped > 0) {
    settleRun(sql, {
      id: burstLineId(now),
      ruleId: '',
      ruleName: '',
      card: null,
      at: now,
      result: 'skipped',
      reason: QUEUE_FULL,
      tookMs: 0,
      steps: [],
    });
    schedule.dropped = 0;
    tally?.track('Plan', 'Ran', 'AutomationQueueFull');
  }
  trimRuns(sql, now);
  // A full batch leaves the rest a moment; a trigger the wake's own runs queued goes on the next wake.
  const more = left || rows.length > AUTOMATION_EVENTS_PER_WAKE;
  schedule.at = schedule.waiting() ? (more ? now + AUTOMATION_MORE_MS : now) : null;
  return ran;
}
