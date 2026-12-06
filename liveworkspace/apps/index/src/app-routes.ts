// What an item pushes (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item pushes"), from its app's
// server with the app's key: the summary derived from its content, each tab's comment threads and
// actions for the Inbox, and its events (event-push.ts). Only the item's own app may push for it.

import { isKnowledgeSourceApp, SUMMARY_MAX_BYTES, type App } from '@liveworkspace/index-client';
import { callerApp } from './auth';
import { handleCommunityStates } from './community-states';
import { handleItemScopes } from './item-scopes';
import { calendarFeedByToken } from './calendar-feeds';
import { handleAppConnection } from './connection-doors';
import { handleSheetChanged } from './sheet-sources';
import { handleKnowledgeSources, signalKnowledgeSources } from './knowledge-sources';
import { formByCode, formSeen, pushCollab, pushForm, pushFormSeen } from './collab-push';
import { pushUpdates } from './updates';
import { isId, isPartId } from './codec';
import { handleDriveFlag, sendDriveSignals } from './drive';
import type { Env } from './env';
import { badRequest, fail, noContent, notFound, readObject, unauthorized } from './http';
import { handleMigrationHandoff } from './migration-handoff';
import { handleAppPeople } from './notices';
import { pushAppEvents } from './event-push';
import { FUTURE_SLACK_MS } from './events';
import { pushAutomationSends } from './webhooks/automation-sends';
import { pushAutomationStep } from './automation-steps';
import { handleAgentPlanSends, handlePlanCards } from './plan-sends';
import { handleAgentKnowledgeSends } from './knowledge-sends';
import { handlePlanDiagrams } from './plan-diagrams';
import { handleCallPeople } from './item-call-people';

const isTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

export async function handleApp(
  request: Request,
  env: Env,
  segments: string[],
  waitUntil: (promise: Promise<unknown>) => void = (p) => void p,
): Promise<Response> {
  // /app/people/:id/drive: the Drive mirror's flag, with its own key and no app's (drive.ts).
  if (segments[1] === 'people' && segments[3] === 'drive' && segments.length === 4) {
    return handleDriveFlag(request, env, segments[2] ?? '');
  }
  const app = await callerApp(request, env);
  if (!app) return unauthorized();
  // /app/migration/handoff: a browser's Local only part, made in another app (migration-handoff.ts).
  if (segments[1] === 'migration' && segments[2] === 'handoff' && segments.length === 3) {
    return handleMigrationHandoff(request, env, app, waitUntil);
  }
  // /app/community/states: where Community posts' items stand, for the Community's sweep (community-states.ts).
  if (segments[1] === 'community' && segments[2] === 'states' && segments.length === 3) {
    if (request.method !== 'POST') return notFound();
    return handleCommunityStates(request, env, app);
  }
  // /app/item-scopes: the team and owner of some of the app's items, for a shared tab's drain (item-scopes.ts).
  if (segments[1] === 'item-scopes' && segments.length === 2) {
    if (request.method !== 'POST') return notFound();
    return handleItemScopes(request, env, app);
  }
  // /app/people/:id/count (notices.ts).
  if (segments[1] === 'people') return handleAppPeople(request, env, app, segments);
  // /app/forms/:code: the item and tab a live form's code names (collab-push.ts).
  if (segments[1] === 'forms' && segments.length === 3 && request.method === 'GET') {
    return formByCode(env, app, segments[2] ?? '');
  }
  // /app/calendar-feeds/:tokenHash: whose calendar feed in this app a token is (calendar-feeds.ts).
  if (segments[1] === 'calendar-feeds' && segments.length === 3 && request.method === 'GET') {
    return calendarFeedByToken(env, app, segments[2] ?? '');
  }
  // /app/items/:id/forms/:tabId/seen/:personId: how far a person has read a form (the app's unseen count).
  const seenRead =
    request.method === 'GET' &&
    segments.length === 7 &&
    segments[3] === 'forms' &&
    segments[5] === 'seen' &&
    isPartId(segments[4]) &&
    isId(segments[6]);
  // /app/items/:id/automation-sends: an automation rule's messages through the item's own connections (a POST).
  const automationSends =
    request.method === 'POST' && segments.length === 4 && segments[3] === 'automation-sends';
  // /app/items/:id/automation-steps: one step of a rule acting on another app's item as its author (a POST).
  const automationSteps =
    request.method === 'POST' && segments.length === 4 && segments[3] === 'automation-steps';
  // /app/items/:id/summary, /app/items/:id/collab/:tabId, /app/items/:id/events, /app/items/:id/card-moves,
  // /app/items/:id/forms/:tabId
  if (segments[1] !== 'items' || !isId(segments[2])) return notFound();
  // /app/items/:id/connections/:connectionId?tab=: a connected tab in its host, or gone from it (connection-doors.ts).
  if (segments.length === 5 && segments[3] === 'connections') {
    return handleAppConnection(request, env, app, segments[2], segments[4]!, waitUntil);
  }
  // /app/items/:kb/knowledge-sends: an agent's write with a source (knowledge-sends.ts), before the sources' prefix.
  if (segments.length === 4 && segments[3] === 'knowledge-sends') {
    return handleAgentKnowledgeSends(request, env, app, segments[2]);
  }
  // /app/items/:kb/knowledge-sources, -text, -reach, -likely: a knowledgebase's sources (knowledge-sources.ts).
  if (segments.length === 4 && segments[3]?.startsWith('knowledge-')) {
    return handleKnowledgeSources(request, env, app, segments[2], segments[3]);
  }
  // /app/items/:id/sheet-changed: watched sheets changed, told to each watcher's app (sheet-sources.ts).
  if (segments.length === 4 && segments[3] === 'sheet-changed') {
    return handleSheetChanged(request, env, app, segments[2]);
  }
  // /app/items/:id/plan-cards and /plan-sends: a plan's sent cards changed, an agent's cards with a source (plan-sends.ts).
  if (segments.length === 4 && segments[3] === 'plan-cards') {
    return handlePlanCards(request, env, app, segments[2]);
  }
  // /app/items/:space/call-people: who is in a call's Space now, from its room (item-call-people.ts).
  if (segments.length === 4 && segments[3] === 'call-people') {
    return handleCallPeople(request, env, app, segments[2], waitUntil);
  }
  if (segments.length === 4 && segments[3] === 'plan-sends') {
    return handleAgentPlanSends(request, env, app, segments[2]);
  }
  // /app/items/:id/plan-diagrams: liveplanner's live diagrams whose graph changed (plan-diagrams.ts).
  if (segments.length === 4 && segments[3] === 'plan-diagrams') {
    return handlePlanDiagrams(request, env, app, segments[2]);
  }
  if (request.method !== 'PUT' && !seenRead && !automationSends && !automationSteps)
    return notFound();
  const itemId = segments[2];
  const item = await env.INDEX_DB.prepare(
    'SELECT app, owner_id, team_id, updated_at, scope FROM items WHERE id = ?',
  )
    .bind(itemId)
    .first<{
      app: App;
      owner_id: string;
      team_id: string | null;
      updated_at: number;
      scope: string;
    }>();
  if (!item) return notFound();
  if (item.app !== app) return fail(403, 'wrong_app');
  if (seenRead) return formSeen(env, itemId, segments[4]!, segments[6]!);
  if (automationSends) return pushAutomationSends(env, itemId, app, request);
  if (automationSteps) return pushAutomationStep(env, itemId, app, request);

  if (segments.length === 4 && segments[3] === 'summary') {
    const body = await readObject(request);
    if (!body) return badRequest();
    const summary = body.summary;
    if (
      !summary ||
      typeof summary !== 'object' ||
      Array.isArray(summary) ||
      !isTime(body.updatedAt)
    ) {
      return badRequest('invalid_summary');
    }
    const text = JSON.stringify(summary);
    if (new TextEncoder().encode(text).length > SUMMARY_MAX_BYTES)
      return badRequest('invalid_summary');
    // A push that arrives late never moves updatedAt back, so one from a clock running fast is taken as now: past
    // it, no later push could bring the item down from the top of every list.
    const updatedAt = Math.min(Math.floor(body.updatedAt), Date.now() + FUTURE_SLACK_MS);
    await env.INDEX_DB.prepare(
      // `content_at`: the item's revision, its newest content save, for an approval's Changed Since Approval
      // (approvals.md). Only forward, and written by nothing else.
      `UPDATE items SET summary = ?1, updated_at = MAX(updated_at, ?2),
         content_at = MAX(COALESCE(content_at, 0), ?2) WHERE id = ?3`,
    )
      .bind(text, updatedAt, itemId)
      .run();
    // A content save: the Drive mirror rewrites a personal item's file when its updatedAt moved on.
    if (item.team_id === null && updatedAt > item.updated_at && env.DRIVE) {
      waitUntil(sendDriveSignals(env, [item.owner_id]));
    }
    // A content save of a source app's item: the knowledgebases reading it read it again (knowledge-sources.ts).
    if (updatedAt > item.updated_at && isKnowledgeSourceApp(item.app)) {
      waitUntil(signalKnowledgeSources(env, itemId));
    }
    return noContent();
  }

  if (segments.length === 4 && segments[3] === 'events') {
    const body = await readObject(request);
    if (!body) return badRequest();
    return pushAppEvents(env, itemId, body);
  }

  // A plan's card moves, once sent to its webhooks: connections hear no events (webhooks.md "No event
  // subscriptions"), so the push is taken and dropped until liveplanner stops sending it.
  if (segments.length === 4 && segments[3] === 'card-moves') return noContent();

  // The item's whole set of updates, on pages someone watches (updates.ts).
  if (segments.length === 4 && segments[3] === 'updates') {
    return pushUpdates(request, env, app, itemId, item.scope);
  }

  if (segments.length === 5 && segments[3] === 'collab' && isPartId(segments[4])) {
    return pushCollab(request, env, app, itemId, segments[4]);
  }
  // /app/items/:id/forms/:tabId and .../seen: the Inbox's Form Responses (collab-push.ts).
  if (segments[3] === 'forms' && isPartId(segments[4])) {
    if (segments.length === 5) return pushForm(request, env, app, itemId, segments[4]);
    if (segments.length === 6 && segments[5] === 'seen') {
      return pushFormSeen(request, env, itemId, segments[4]);
    }
  }
  return notFound();
}
