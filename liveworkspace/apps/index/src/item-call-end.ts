// How a call in a Calls Space ends (liveworkspace/docs/specs/004-index/item-calls.md "Your Calls Space", Work Tracker
// 1544): by itself, once it has been live and has stood empty past ITEM_CALL_START_GRACE_MS, or on demand with End Call.
// Either way the meeting lets go of the Space (`space_id` null, as a purged Space leaves it), so the Space is a plain
// Space again, and its room drops the call's id. A Space made by Call never lets go: its row is the sweep's.
//
//   POST /items/:space/call/end   End Call, the host's or an Editor's of the Space   → 204

import { ITEM_CALL_APP, ITEM_CALL_START_GRACE_MS } from '@liveworkspace/index-client';
import { loadItem } from './access';
import { callApp } from './app-calls';
import type { Person } from './auth';
import type { RouteContext } from './context';
import type { Env } from './env';
import { fail, forbidden, noContent, notFound } from './http';
import { newestCallOfSpace, tellItemCalls, type CallRow } from './item-call-reads';
import { getItemRow } from './rows';

/** Whether a Calls Space's call is over for good: it was live once and has been empty past the start's grace. */
export const endedForGood = (
  call: Pick<CallRow, 'chosen' | 'live_at' | 'ended_at'>,
  now: number,
): boolean =>
  call.chosen === 1 &&
  call.live_at !== null &&
  call.ended_at !== null &&
  call.ended_at < now - ITEM_CALL_START_GRACE_MS;

/** The statement that lets a Calls Space's call go of its Space: ended (when it wasn't), nobody in it, no Space. The
 *  meeting keeps its link's code, its summary and its plan. Only a `chosen` row still on `spaceId` matches. */
export const letGo = (
  db: D1Database,
  callId: string,
  spaceId: string,
  now: number,
): D1PreparedStatement =>
  db
    .prepare(
      `UPDATE item_calls SET space_id = NULL, people = 0, ended_at = COALESCE(ended_at, ?1), updated_at = ?1
       WHERE id = ?2 AND space_id = ?3 AND chosen = 1`,
    )
    .bind(now, callId, spaceId);

/** The Space's room drops the call's id and tells its open sessions to read the call again. A failure is logged: the
 *  room drops it anyway the next time the index answers its count with 404. */
export async function clearRoomMark(env: Env, spaceId: string): Promise<void> {
  const res = await callApp(env, ITEM_CALL_APP, 'POST', `/items/${spaceId}/call`, { callId: null });
  if (!res.ok) console.warn('[index] call mark not cleared', { error: res.error });
}

/** Lets go of a call over for good and clears its room's mark, behind the answer. */
export async function letGoOfEnded(
  ctx: Pick<RouteContext, 'env' | 'waitUntil'>,
  call: Pick<CallRow, 'id'>,
  spaceId: string,
  now: number,
): Promise<void> {
  await letGo(ctx.env.INDEX_DB, call.id, spaceId, now).run();
  ctx.waitUntil(clearRoomMark(ctx.env, spaceId));
  console.info('[index] call let go', { why: 'ended' });
}

/** POST /items/:space/call/end: End Call, for `person` (an account in person). The call must be the Space's newest and
 *  held in a Calls Space; the host may end it, and so may an Editor of the Space. */
export async function endCall(
  ctx: RouteContext,
  spaceId: string,
  person: Person,
): Promise<Response> {
  const { env } = ctx;
  const call = await newestCallOfSpace(env, spaceId);
  if (!call) return notFound();
  // A reader first, so someone who can't open the Space learns nothing of its call.
  const space = await loadItem(env, spaceId, ctx.caller, 'view');
  if (space instanceof Response) return space;
  if (call.chosen !== 1) return fail(409, 'not_calls_space');
  const host = call.host_id === person.id;
  if (!host) {
    const editor = await loadItem(env, spaceId, ctx.caller, 'edit');
    if (editor instanceof Response) {
      await editor.body?.cancel();
      return forbidden();
    }
  }
  const now = Date.now();
  await letGo(env.INDEX_DB, call.id, spaceId, now).run();
  const item = await getItemRow(env, call.item_id);
  // The item's pill goes back to Call; the Space's card goes for everyone in it.
  ctx.waitUntil(
    Promise.all([item ? tellItemCalls(env, item, spaceId) : null, clearRoomMark(env, spaceId)]),
  );
  console.info('[index] call ended', { by: host ? 'host' : 'editor' });
  return noContent();
}
