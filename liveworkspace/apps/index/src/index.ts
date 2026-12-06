// liveworkspace's index (liveworkspace/docs/specs/004-index/index-service.md): one Worker on liveworkspace.app/api/index
// holding where every Canvas, Plan, Document and Design is and who can reach it, for the One Explorer in
// every app. Browsers reach it through their own app's router; apps' servers push summaries and comments
// with their key; grants it signs let an app's item open without asking again.

import { serviceKeysHandler, serviceKeysObject } from '@liveworkspace/api-kit/service-keys';
import { continuePurges, FREQUENT_CRON, handlePersonPurge } from './account-purge';
import { handleApp } from './app-routes';
import { drainAssistantNotices, handleAssistantRevoked } from './assistant-notices';
import { handleAccessRequests } from './access-requests';
import { handleApproval } from './approvals';
import { handleNewPlanForSend, handlePlanSends } from './plan-sends';
import { handlePlanDiagramRoutes } from './plan-diagrams';
import { handleDiagramSends, readDiagramSends } from './diagram-sends';
import { handleKnowledgeSends, readKnowledgeSends } from './knowledge-sends';
import { handleItemCalls, handleSpaceCall } from './item-calls';
import { handleWriteUp } from './write-up';
import { callerOf, isGrantRoute } from './auth';
import { sendDriveSignals, type DriveTouched } from './drive';
import { API_PATH, JWKS_MAX_AGE_S } from './config';
import { sweepUnconfirmedConnections } from './connection-doors';
import { settleConnectedTabs } from './connection-trash';
import { makeBeside } from './beside';
import { handleConnection, makeConnection } from './connections';
import { handleLinkedTabs } from './linked-tabs';
import type { PersonContext, RouteContext } from './context';
import { indexEnabled, type Env } from './env';
import { handleFolders } from './folders';
import { publicKeys } from './grants';
import { warnIfLocalDatabaseStale } from './local-db-hint';
import { fail, forbidden, json, notFound, unauthorized } from './http';
import { handleInbox } from './inbox';
import { handleCalendarFeed } from './calendar-feeds';
import { createItem, handleItem, handleItemList, handleTrash } from './items';
import { handleItemLookup } from './lookup';
import { handleMerge } from './merge';
import { drainPersonMerges } from './person-merges';
import { handlePlacementDefaults, handleRecentHidden } from './personal';
import { handleHomeLayout, handlePins } from './pins';
import { sweep } from './purge';
import { handleItemTeams } from './item-teams';
import { handleWorkbenchClose } from './workbench-close';
import { handleAccountEvents } from './event-push';
import { sweepEvents } from './events';
import { sweepUpdates } from './updates';
import { sweepTeamAudit } from './team-audit';
import { kickWebhooks, queuedCount } from './webhooks/outbox';
import { sweepMadeSpaces } from './item-call-sweep';
import { handleItemWebhooks, handleWebhooks } from './webhooks/routes';
import { handleKits } from './kits';
import { handleTeamAudit } from './team-audit-read';
import { handleItemShare, handleShareCode, handleShared } from './sharing';
import { handleSpacePreviews } from './space-previews';
import { handleSheetList, handleSheetRange } from './sheet-sources';
import { handlePlanData } from './live-data';
import { under } from '@liveworkspace/index-app/worker-http';
import { guardRequest } from '@liveworkspace/api-kit/request-failure';
import { createApiRouteLabel } from '@liveworkspace/telemetry/error-tokens';

function splitPath(path: string): string[] | null {
  try {
    return path.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return null;
  }
}

// The lists an app acting for a person sees filtered to that app.
const LISTS = new Set(['items', 'trash', 'shared', 'inbox']);

// What the Drive mirror acting for a person may reach: their items, Trash and folders (liveworkspace/docs/specs/005-drive/drive.md).
const DRIVE_ROUTES = new Set(['items', 'trash', 'folders']);

// The routes that need a person: anything listing or changing a person's own things.
const PERSON_ROUTES: Record<string, (ctx: PersonContext) => Promise<Response>> = {
  folders: handleFolders,
  // Home's old Spaces panel: no page asks any more, but a page loaded before the dashboard shipped still does, until
  // it reloads. Goes in a later release.
  spaces: handleSpacePreviews,
  'recent-hidden': handleRecentHidden,
  // Home's pins and layout (pins.ts).
  pins: handlePins,
  'home-layout': handleHomeLayout,
  'placement-defaults': handlePlacementDefaults,
  shared: handleShared,
  inbox: handleInbox,
  // A person's calendar feed in the app acting for them, and its cards (calendar-feeds.ts).
  'calendar-feed': handleCalendarFeed,
  trash: handleTrash,
  webhooks: (ctx) => handleWebhooks(ctx),
  'team-audit': (ctx) => handleTeamAudit(ctx),
  // A project kit, started, finished or removed (kits.ts).
  kits: handleKits,
  // Send to Plan's New Plan (plan-sends.ts).
  'plan-sends': handleNewPlanForSend,
  // Send to Diagram's new diagram (diagram-sends.ts).
  'diagram-sends': handleDiagramSends,
  // Send to Knowledge Base's section (knowledge-sends.ts).
  'knowledge-sends': handleKnowledgeSends,
};

async function route(ctx: RouteContext): Promise<Response> {
  const { request, segments } = ctx;
  const head = segments[0];
  const method = request.method;

  if (head === 'share' && segments.length >= 2) return handleShareCode(ctx);
  // A connected tab, with its host's grant (connections.ts).
  if (head === 'connections') {
    return segments.length === 2 ? handleConnection(ctx, segments[1]!) : notFound();
  }

  if (head === 'items') {
    const id = segments[1];
    if (!id) {
      const person = ctx.caller.person;
      if (!person) return unauthorized();
      if (method === 'GET') return handleItemList({ ...ctx, person });
      if (method === 'POST') return createItem({ ...ctx, person });
      return notFound();
    }
    // Many items at once, each as `GET /items/:id` would answer it (lookup.ts).
    if (id === 'lookup' && segments.length === 2 && method === 'POST') {
      const person = ctx.caller.person;
      if (!person) return unauthorized();
      return handleItemLookup({ ...ctx, person });
    }
    if (
      segments[2] === 'share' ||
      segments[2] === 'share-password' ||
      segments[2] === 'share-sign-in'
    ) {
      return segments.length === 3 ? handleItemShare(ctx, id) : notFound();
    }
    if (segments[2] === 'connections') {
      return segments.length === 3 ? makeConnection(ctx, id) : notFound();
    }
    // Connect as tabs after a Send to (linked-tabs.ts): how two files stand, and each given a tab for the other.
    if (segments[2] === 'linked-tabs') {
      return segments.length === 3 ? handleLinkedTabs(ctx, id) : notFound();
    }
    // A file made beside the item from a template's offer, then connected (beside.ts).
    if (segments[2] === 'beside') {
      return segments.length === 3 ? makeBeside(ctx, id) : notFound();
    }
    // A chart's range read on the person's own access, and the plan's Sheets for its picker (sheet-sources.ts).
    if (segments[2] === 'sheets' && segments.length === 3) return handleSheetList(ctx, id);
    if (segments[2] === 'sheet-range' && segments.length === 3) return handleSheetRange(ctx, id);
    // Send to Plan (plan-sends.ts): a send to this plan, or this source's sends for its chips.
    if (segments[2] === 'plan-sends' && segments.length === 3) return handlePlanSends(ctx, id);
    // Diagrams and Plans (plan-diagrams.ts): Make Plan Cards, View As Diagram and a drawn diagram's changes.
    if (
      (segments[2] === 'plan-makes' ||
        segments[2] === 'plan-views' ||
        segments[2] === 'plan-edits') &&
      segments.length === 3
    )
      return handlePlanDiagramRoutes(ctx, id, segments[2]);
    if (segments[2] === 'diagram-sends' && segments.length === 3) return readDiagramSends(ctx, id);
    // Send to Knowledge Base (knowledge-sends.ts): a source's sends, a knowledgebase's received sends, a page's headings.
    if (segments[2] === 'knowledge-sends') return readKnowledgeSends(ctx, id, segments.slice(3));
    // Start a Call Here (item-calls.ts): the item's calls, and a Space's call with its summary and invites.
    if (segments[2] === 'calls' && segments.length === 3) return handleItemCalls(ctx, id);
    if (segments[2] === 'call') return handleSpaceCall(ctx, id, segments.slice(3));
    // Write It Up (write-up.ts): something from the item written as a knowledgebase page, as the person.
    if (segments[2] === 'write-up' && segments.length === 3) return handleWriteUp(ctx, id);
    // A board's counts or a metric's rows on the person's own access, and the plan's boards for its picker (live-data.ts).
    if (segments[2] === 'plan-data' && segments.length === 3) return handlePlanData(ctx, id);
    // Approvals (approvals.ts): asked, decided, cancelled and read, a person in person only.
    if (segments[2] === 'approval') return handleApproval(ctx, id, segments.slice(3));
    // Request Access (access-requests.ts): asked, granted and declined, an account in person only.
    if (segments[2] === 'access-requests') return handleAccessRequests(ctx, id, segments.slice(3));
    // The document's own webhooks (webhooks/routes.ts): an account's session only.
    if (segments[2] === 'webhooks') {
      const person = ctx.caller.person;
      if (!person) return unauthorized();
      return segments.length === 3 ? handleItemWebhooks({ ...ctx, person }, id) : notFound();
    }
    return handleItem(ctx, id);
  }

  const handler = head ? PERSON_ROUTES[head] : undefined;
  if (handler) {
    const person = ctx.caller.person;
    if (!person) return unauthorized();
    return handler({ ...ctx, person });
  }
  return notFound();
}

// The route words a failure is logged under (`Get.Index.Items.Share`), never an id or a share code.
const routeLabel = createApiRouteLabel(
  new Set(['index']),
  new Set([
    'app',
    'internal',
    'merge',
    'purge-person',
    'assistant-revoked',
    'workbench-close',
    'jwks',
    'items',
    'share',
    'share-password',
    'share-sign-in',
    'folders',
    'spaces',
    'pins',
    'home-layout',
    'recent-hidden',
    'placement-defaults',
    'shared',
    'inbox',
    'calendar-feed',
    'calendar-feeds',
    'cards',
    'trash',
    'kits',
    'remove',
    'restore',
    'archive',
    'archived',
    'copy',
    'open',
    'seen',
    'history',
    'extend',
    'all',
    'recent',
    'unsorted',
    'search',
    'summary',
    'previews',
    'lookup',
    'collab',
    'forms',
    'grant',
    'events',
    'people',
    'drive',
    'migration',
    'handoff',
    'webhooks',
    'team-audit',
    'test',
    'deliveries',
    'card-moves',
    'automation-sends',
    'connections',
    'linked-tabs',
    'beside',
    'sheets',
    'sheet-range',
    'sheet-changed',
    'plan-data',
    'approval',
    'decision',
    'access-requests',
    'decline',
    'plan-sends',
    'knowledge-sends',
    'sections',
    'outline',
    'plan-cards',
    'plans',
    'plan-makes',
    'plan-views',
    'plan-edits',
    'plan-diagrams',
    'calls',
    'call',
    'call-people',
    'invite',
    'write-up',
  ]),
);

async function serve(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  if (!under(url.pathname, API_PATH)) return new Response('Not found', { status: 404 });
  if (!indexEnabled(env)) return notFound();
  const segments = splitPath(url.pathname.slice(API_PATH.length));
  if (!segments) return notFound();
  const waitUntil = (promise: Promise<unknown>) => ctx.waitUntil(promise);
  // Server to server: an app's pushes, the Drive mirror's flag, and accounts' merge. No person, no browser.
  if (segments[0] === 'app') return handleApp(request, env, segments, waitUntil);
  if (segments[0] === 'internal' && segments[1] === 'merge' && segments.length === 2) {
    return handleMerge(request, env, waitUntil);
  }
  // Accounts' team events, for the event log and the team audit log (event-push.ts).
  if (segments[0] === 'internal' && segments[1] === 'events' && segments.length === 2) {
    return handleAccountEvents(request, env);
  }
  if (segments[0] === 'internal' && segments[1] === 'purge-person' && segments.length === 2) {
    return handlePersonPurge(request, env, waitUntil);
  }
  // Accounts telling the apps an AI tool's last token was revoked (assistant-notices.ts).
  if (segments[0] === 'internal' && segments[1] === 'assistant-revoked' && segments.length === 2) {
    return handleAssistantRevoked(request, env, waitUntil);
  }
  // The media service's one-off move of pictures from before team galleries (item-teams.ts).
  if (segments[0] === 'internal' && segments[1] === 'item-teams' && segments.length === 2) {
    return handleItemTeams(request, env);
  }
  // Accounts' workbench service closing the rooms a pairing's sessions joined.
  if (segments[0] === 'internal' && segments[1] === 'workbench-close' && segments.length === 2) {
    return handleWorkbenchClose(request, env);
  }
  // The grant keys are public: answered before any token is read, so a slow accounts never holds them.
  if (segments[0] === 'jwks' && segments.length === 1 && request.method === 'GET') {
    const keys = await publicKeys(env);
    if (!keys) return fail(503, 'grants_unavailable');
    return json(keys, { headers: { 'Cache-Control': `public, max-age=${JWKS_MAX_AGE_S}` } });
  }
  const caller = await callerOf(request, env);
  if (caller === 'guest') return forbidden();
  if (!caller) return unauthorized();
  // An app acting for a person reaches that app's items only: its lists are that app's. The Drive mirror's
  // lists are every app's (an `app` or `apps` filter it sends still applies), its reach narrowed instead.
  const delegate = caller.person?.app;
  if (delegate && LISTS.has(segments[0] ?? '') && segments.length === 1) {
    url.searchParams.set('app', delegate);
  }
  if (caller.person?.drive) {
    const share =
      segments[2] === 'share' ||
      segments[2] === 'share-password' ||
      segments[2] === 'share-sign-in';
    if (!DRIVE_ROUTES.has(segments[0] ?? '') || (segments[0] === 'items' && share)) {
      return notFound();
    }
  }
  // A guest's delegate asks for one item's grant, and nothing else (a live embed's ticket and session).
  if (caller.person?.grantOnly && !isGrantRoute(request.method, segments)) return notFound();
  // The data export lists, and nothing else: `GET /items`.
  if (caller.person?.export) {
    if (segments[0] !== 'items' || segments.length !== 1 || request.method !== 'GET')
      return notFound();
  }
  const drive: DriveTouched = new Set();
  const response = await route({ request, env, url, segments, caller, waitUntil, drive });
  // After the answer: the Drive mirror hears of its people's changes (nothing without its binding).
  if (drive.size > 0 && env.DRIVE) ctx.waitUntil(sendDriveSignals(env, drive));
  return response;
}

const worker = {
  // One guard for the whole request (liveworkspace/docs/specs/002-architecture/architecture.md "When a request fails").
  // After the answer, a request whose writes may have queued webhook deliveries wakes their dispatcher
  // (webhooks/outbox.ts): never before, so no request waits on a delivery.
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const queued = queuedCount();
    const response = await guardRequest(
      () =>
        serve(request, env, ctx).catch((err: unknown) => {
          warnIfLocalDatabaseStale(env, err);
          throw err;
        }),
      () => ({ route: routeLabel(request.method, request.url), json }),
    );
    if (queuedCount() !== queued) ctx.waitUntil(kickWebhooks(env));
    return response;
  },

  // Every 15 minutes: carry on closed accounts' purges, tell the apps what was purged and which guests
  // became accounts, and move Spaces made by Call whose call ended to the Trash. Once a day: move empty, unchanged items to the Trash, purge items 30 days in it, retry apps that missed a purge, and
  // delete events past their 30 days (events.ts) and team audit rows past their year (team-audit.ts).
  async scheduled(event: ScheduledController, env: Env): Promise<void> {
    if (!indexEnabled(env)) return;
    if (event.cron === FREQUENT_CRON) {
      await step('purges', async () => {
        console.info('[index] purges', JSON.stringify(await continuePurges(env)));
      });
      // Connected tabs whose tab never reached their host (connection-doors.ts).
      await step('connections', async () => {
        console.info(
          '[index] unconfirmed connections swept',
          await sweepUnconfirmedConnections(env),
        );
      });
      // Connected tabs out of step with their target's Trash: a host a move missed, and dead tabs from before
      // (connection-trash.ts).
      await step('connected tabs', async () => {
        console.info(
          '[index] connected tabs settled',
          JSON.stringify(await settleConnectedTabs(env)),
        );
      });
      // Revoked AI tools the apps have not heard of yet (assistant-notices.ts).
      await step('assistant notices', async () => {
        console.info('[index] assistant notices', await drainAssistantNotices(env));
      });
      await step('person merges', async () => {
        console.info('[index] person merges', await drainPersonMerges(env));
      });
      // A wake a request lost (its isolate gone before waitUntil ran) is made up here.
      await step('webhooks', async () => {
        await kickWebhooks(env);
      });
      // Spaces made by Call whose call ended, to the Trash (item-call-sweep.ts, item-calls.md "When a call ends").
      await step('call spaces', async () => {
        console.info('[index] call spaces trashed', await sweepMadeSpaces(env));
      });
      return;
    }
    await step('sweep', async () => {
      const { emptied, purged, confirmed } = await sweep(env);
      console.info(
        `[index] sweep: ${emptied} empty items to the Trash, purged ${purged} items, apps confirmed ${confirmed}`,
      );
    });
    await step('events', async () => {
      const { deleted, more } = await sweepEvents(env);
      console.info(`[index] events swept: ${deleted}${more ? ', more left for tomorrow' : ''}`);
    });
    // Inbox updates past their 14 days (updates.ts).
    await step('updates', async () => {
      const { deleted, more } = await sweepUpdates(env);
      console.info(`[index] updates swept: ${deleted}${more ? ', more left for tomorrow' : ''}`);
    });
    // The team audit log's rows past the year (team-audit.ts).
    await step('team audit', async () => {
      const { deleted, more } = await sweepTeamAudit(env);
      console.info(`[index] team audit swept: ${deleted}${more ? ', more left for tomorrow' : ''}`);
    });
  },
};

// One cron step: a failure is logged and the run goes on to the next, so one broken step never starves the rest.
async function step(name: string, run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (err) {
    console.error(`[index] cron step failed: ${name}`, err);
  }
}

export default serviceKeysHandler(worker);

// The webhook dispatcher's class, which wrangler.toml binds as WEBHOOKS: a Durable Object class must be exported by
// the Worker's entry.
import { WebhookDispatcher as WebhookDispatcherObject } from './webhooks/durable-object';
// Through the service keys' wrapper (liveworkspace/docs/specs/001-platform-scope/service-keys.md): while a rotation
// switches this Worker's senders, its handlers and Durable Objects read each key's new value.
export const WebhookDispatcher = serviceKeysObject(WebhookDispatcherObject);
