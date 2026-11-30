import { objectOrEmpty, type WorkbenchRole } from '@liveknowledge/api-schema';
// Shared per-request context for the route handlers. The worker's
// `fetch` entry (src/index.ts) builds one of these after resolving the
// caller's identity + running the cross-cutting gates (CORS, write
// rate-limit), then dispatches on `segments[1]` to the matching
// `routes/<resource>.ts` handler. Each handler owns every request for
// its segment and returns `notFound()` for sub-paths / methods it
// doesn't recognise (preserving the original fall-through-to-404).

import {
  agentScopesFor,
  capWorkbenchRole,
  levelAtLeast,
  lowerLevel,
  type AccessLevel,
  type AgentScope,
} from '@liveknowledge/api-schema';
import type { TeamClaim } from '@liveworkspace/auth-client';
import type { WorkbenchReach } from '../auth/workbench-session';
import type { GrantCaller, DocumentGrant } from '../index-service';
import { badRequest, forbidden, missingAuth, notFound } from '../responses';
import type { Env, DocumentEnv, ShareRole } from '../types';

// A workbench session as the choke point resolved it (blueprint "A request bearing lvw_", "The choke point by
// scope"): one document in the document scope, the workspace (from an optional folder) in the workspace scope.
export type WorkbenchContext = {
  sessionId: string;
  ownerId: string;
  tokenId: string;
  pairingId: string;
  tabId: string | null;
  origin: string;
  level: WorkbenchRole;
  expiresAt: number;
  // The teams the session's token had joined when it was opened, so the api can ask the index for a team document's
  // grant on the owner's behalf. Absent: none.
  teams?: TeamClaim[] | null;
} & WorkbenchReach;

export type RouteContext = {
  request: Request;
  env: Env;
  url: URL;
  // Path split on '/', leading slash stripped: `['api', '<resource>', ...]`.
  segments: string[];
  // The verified account id, or null. Routes that must be
  // signed-in only (account deletion, guest->authed migration, teams)
  // read this directly rather than through `resolveOwner` so there's
  // no X-Owner-Id fallback.
  accountUserId: string | null;
  // The server-verified account id from EITHER credential: an account
  // access token, or an `lwt_` API token (whose owner is always an
  // account, docs/specs/015-api/public-api-and-tokens.md §3.3). This is the identity for team-membership
  // CONTENT access — gateRead/gateEdit and the teams-surface reads — so a
  // token reaches the same documents the app does (docs/specs/015-api/public-api-and-tokens.md §3.4). Account
  // and team ADMINISTRATION (team mutations, token management, account
  // deletion, migration) keeps requiring `accountUserId`: a leaked token
  // must not be able to manage membership or mint further credentials.
  verifiedUserId: string | null;
  // The verified `email` claim from the account access token (docs/specs/013-workspace/teams.md), or null
  // when sign-in is off, the caller is a guest, or the address is not
  // verified. Never read from a header — it
  // drives teams' invite auto-connection so it must be unforgeable.
  accountEmail: string | null;
  // The caller's id (docs/specs/014-identity/auth-and-guest-access.md): the verified account id, else a verified
  // guest token's `guest_…` id, else null (a link visitor with no identity). Resolved once in `fetch`.
  resolveOwner: () => string | null;
  // The API token the request presented, or null for a signed-in session or a guest. Only a token
  // makes a changeset an agent's, and a token may never do a whole-tab save
  // (docs/specs/024-agents/agent-changesets.md). Optional so unit tests can leave it out.
  // Its name and expiry are liveworkspace's answer when it was checked (the CLI's auth status, the workbench).
  token?: { id: string; readOnly?: boolean; name?: string | null; expiresAt?: number } | null;
  // A rule's step from another app writing here as its author (document-room/automations/cross-app-door.ts): the rule
  // and the item it came from. Only the room sets it. Optional so unit tests can leave it out.
  automation?: { rule: string; from: string } | null;
  // The presenting workbench session (docs/specs/013-workspace/workbench-embeds.md), or null for every other
  // caller. Under one, `accountUserId` and `token` are null and `resolveOwner()` is the owner: a person's editor on
  // one document, never a token and never an administrator. Optional so unit tests can leave it out.
  workbench?: WorkbenchContext | null;
  // The caller's joined teams, from its token (null for a guest or a token minted before teams were in it).
  teams?: TeamClaim[] | null;
  // The browser's own bearer (an access or guest token), passed to the index as it is; null for an API token,
  // a workbench session and a link visitor with no identity.
  bearer?: string | null;
  // The index's grant on the document this request is about (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"):
  // the X-Index-Grant the request carried, checked, or one the worker fetched for it (routes/documents.ts). It is
  // the whole of who may do what to a document; null or for another document, nothing.
  grant?: DocumentGrant | null;
  // An API token's kind (knowledge/agent-access.ts), settled inside the document's room before its routes run: with
  // its person's role it gives the token's scopes, which cap that role (grantOn). Nothing is granted per token.
  // Unset for a person and outside a document's own routes.
  agent?: { readOnly: boolean } | null;
  // The document's Community post's link as the document's room holds it (document-room/community-post.ts): a grant
  // through `code` is a content-only pass while the post is `open`, and no pass at all otherwise (grantOn). Unset
  // outside a document's own routes, and null for a document with no post.
  community?: { code: string; open: boolean } | null;
  // Schedule background work that may outlive the response (docs/specs/014-identity/transactional-email.md email
  // sends). Forwards to the fetch handler's ExecutionContext.waitUntil.
  // Optional so unit tests can build a RouteContext without a real
  // ExecutionContext; the production `fetch` always provides it. Call sites
  // guard with `ctx.waitUntil?.(...)`.
  waitUntil?: (promise: Promise<unknown>) => void;
};

// A RouteContext inside a document's Durable Object (document-room/document-route.ts): its env reaches the document's content.
export type DocumentRouteContext = RouteContext & { env: DocumentEnv };

// A link visitor's share code (X-Share-Code) and its password (X-Share-Password), as @liveworkspace/index-app
// reads them.
export { shareAccessOf, shareCodeOf } from '@liveworkspace/index-app';

// Who the index is asked for on this request's behalf (index-service.ts): an API token's or a workbench session's
// account, vouched for with this app's key, or the browser's own bearer (none for a link visitor).
export function grantCallerOf(ctx: RouteContext): GrantCaller {
  if (ctx.token || ctx.workbench) {
    const personId = ctx.verifiedUserId ?? ctx.resolveOwner() ?? '';
    return { kind: 'delegate', personId, teams: (ctx.teams ?? []).map((t) => t.id) };
  }
  return { kind: 'bearer', token: ctx.bearer ?? null };
}

// What a caller holds on a document (docs/specs/013-workspace/share-roles.md): a level, the one tab it is confined to
// (docs/specs/013-workspace/tab-scoped-share-links.md), and the share code that granted it. All of it is the
// index's grant, read here; a workbench session holds no more than its own level.
//
// `community` marks a grant through the document's Community post's link (docs/specs/025-community/community.md
// "Viewing a post's document"): read-only like any view link, and a content-only pass: no realtime room and no
// comments.
//
// An API token holds its person's level narrowed by its scopes, which come from its kind and that level alone
// (docs/specs/024-agents/knowledgebase-for-agents.md "Share roles"): `role` is the narrowed one every gate reads, `personRole` the person's own, and `scopes` what the
// token holds here (null for a person).
export type DocumentAccess = {
  role: ShareRole;
  personRole: ShareRole;
  scopes: AgentScope[] | null;
  tabScope: string | null;
  shareCode: string | null;
  community: boolean;
};

/** The level a token acts at: its person's with `write`, a Participant's at most with `suggest`, a Viewer's with
 *  `read` alone. */
export function roleUnderScopes(role: ShareRole, scopes: readonly AgentScope[]): ShareRole {
  if (scopes.includes('write')) return role;
  return scopes.includes('suggest') ? lowerLevel(role, 'participate') : 'view';
}

// A Community post's link is refused unless the door passes `COMMUNITY_CONTENT` (docs/specs/025-community/
// community.md "Viewing a post's document"): the link is a content-only pass, so the document and its tabs serve it,
// and comments, history and any door added later do not. Fail closed, like the tab scope.
export const COMMUNITY_CONTENT = { community: true } as const;
type GateOptions = { community?: boolean };

export function grantOn(
  ctx: RouteContext,
  documentId: string,
  opts: GateOptions = {},
): DocumentAccess | null {
  const grant = ctx.grant;
  if (!grant || grant.item !== documentId) return null;
  const post = ctx.community ?? null;
  const community = grant.shareCode !== null && post !== null && grant.shareCode === post.code;
  // A post hidden after reports, off the Community, or no longer its author's own opens nothing through its link.
  if (community && (!post.open || !opts.community)) return null;
  const held = ctx.workbench ? capWorkbenchRole(grant.level, ctx.workbench.level) : grant.level;
  // A Community post's link opens to view, whatever the index's link says.
  const personRole = community ? 'view' : held;
  const scopes = ctx.agent
    ? agentScopesFor({ readOnly: ctx.agent.readOnly, role: personRole })
    : null;
  return {
    role: scopes ? roleUnderScopes(personRole, scopes) : personRole,
    personRole,
    scopes,
    tabScope: grant.tab,
    shareCode: grant.shareCode,
    community,
  };
}

// The ladder (docs/specs/013-workspace/share-roles.md): every level holds everything below it. `tabId` names the
// tab the request touches; left off, the request is document-level and a tab-scoped grant reaches nothing there
// (fail closed, docs/specs/013-workspace/tab-scoped-share-links.md).
function holds(
  ctx: RouteContext,
  documentId: string,
  needs: AccessLevel,
  tabId: string | undefined,
): boolean {
  const grant = grantOn(ctx, documentId);
  if (!grant || !levelAtLeast(grant.role, needs)) return false;
  return grant.tabScope === null || grant.tabScope === tabId;
}

// The gates every document route runs. The grant carries the whole decision; the owner and team arguments are
// accepted and unused.
export async function gateRead(
  ctx: RouteContext,
  documentId: string,
  _documentOwnerId?: string,
  _documentTeamId?: string | null,
  tabId?: string,
): Promise<boolean> {
  return holds(ctx, documentId, 'view', tabId);
}

// The Participant gate (docs/specs/013-workspace/share-roles.md): every write a Participant may make beside an
// Editor (comments, agent presence, Plan cards and upvotes, Sheet cells). A Viewer only looks, so it is refused.
export async function gateParticipate(
  ctx: RouteContext,
  documentId: string,
  _documentOwnerId?: string,
  _documentTeamId?: string | null,
  tabId?: string,
): Promise<boolean> {
  return holds(ctx, documentId, 'participate', tabId);
}

/** Whether a grant writes a knowledgebase's pages (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "Share
 *  roles"): an Editor, or a Participant in person, who is an Editor minus the Review Period, the Knowledgebase
 *  Style and automations. A token keeps its scopes' bound (docs/specs/024-agents/knowledgebase-for-agents.md): a
 *  Participant's token acts at `participate` and writes nothing; an Editor's writes as far as AI Editing allows. */
export function writesPages(grant: Pick<DocumentAccess, 'role' | 'scopes'>): boolean {
  return grant.role === 'edit' || (grant.role === 'participate' && grant.scopes === null);
}

// The page-writing gate: every write to a page, the page tree and the page's knowledge. An Editor's alone are the
// knowledgebase's settings and style, and sharing, which keep `gateEdit` or read `role === 'edit'`.
export async function gateWrite(
  ctx: RouteContext,
  documentId: string,
  _documentOwnerId?: string,
  _documentTeamId?: string | null,
  tabId?: string,
): Promise<boolean> {
  const grant = grantOn(ctx, documentId);
  if (!grant || !writesPages(grant)) return false;
  return grant.tabScope === null || grant.tabScope === tabId;
}

export async function gateEdit(
  ctx: RouteContext,
  documentId: string,
  _documentOwnerId?: string,
  _documentTeamId?: string | null,
  tabId?: string,
): Promise<boolean> {
  return holds(ctx, documentId, 'edit', tabId);
}

// The caller's grant on a document, scope included, for the doors that narrow
// what they return to a scoped visitor's tab rather than refuse them
// (docs/specs/013-workspace/tab-scoped-share-links.md). Null = no access. A Community post's link answers null
// unless the door passes `COMMUNITY_CONTENT`.
export async function gateGrant(
  ctx: RouteContext,
  documentId: string,
  _documentOwnerId?: string | null,
  _documentTeamId?: string | null,
  opts: GateOptions = {},
): Promise<DocumentAccess | null> {
  return grantOn(ctx, documentId, opts);
}

// Is `ctx` the document's owner, as the document knows it? Only the doors that show the owner more (publishing to
// the Community) ask; who may change or share the document is the index's.
export async function ownsDocument(
  ctx: RouteContext,
  liveDoc: { id: string; ownerId: string },
): Promise<boolean> {
  const caller = ctx.resolveOwner();
  return caller !== null && caller === liveDoc.ownerId && grantOn(ctx, liveDoc.id) !== null;
}

// The resolved caller id, or the 400 to return when no token identifies the caller.
export function requireOwner(ctx: RouteContext): string | Response {
  return ctx.resolveOwner() ?? missingAuth();
}

// The answer for a document id no started document holds: the 404 a never-existing id gets. The Trash is the index's, so
// a trashed document never gets a grant and never reaches here with one.
export async function missingDocument(_ctx: RouteContext, _documentId: string): Promise<Response> {
  return notFound();
}

// A refused request on a tab: 404 when the caller's grant is confined to another tab, 403 otherwise.
export async function deniedOnTab(
  ctx: RouteContext,
  liveDoc: { id: string; ownerId: string; teamId: string | null },
): Promise<Response> {
  return grantOn(ctx, liveDoc.id) ? notFound() : forbidden();
}

// The refusal for a Participant door (docs/specs/013-workspace/share-roles.md): no grant, 403; a grant confined
// to another tab, 404, as deniedOnTab; a grant whose level is below Participant (a Viewer), 403.
export async function deniedParticipate(
  ctx: RouteContext,
  liveDoc: { id: string; ownerId: string; teamId: string | null },
  tabId?: string,
): Promise<Response> {
  const grant = grantOn(ctx, liveDoc.id);
  if (grant && grant.tabScope !== null && grant.tabScope !== tabId) return notFound();
  if (grant)
    console.info('[access-levels] participation refused', { documentId: liveDoc.id, tabId });
  return forbidden();
}

// A body whose every field is optional: the JSON object, or `{}` for an empty, unparseable or non-object body
// (`null`, a string, an array), so reading a field off it never throws. An absent body is the documented
// default on these routes, so anything that is not an object reads the same way.
export async function readOptionalBody(request: Request): Promise<Record<string, unknown>> {
  return objectOrEmpty(await request.json().catch(() => null));
}

// The request's JSON body as an object, or the 400 to return: `invalid json` when it doesn't
// parse, `expected a JSON object` when it parses to anything but a plain object.
export async function readBody(ctx: RouteContext): Promise<Record<string, unknown> | Response> {
  try {
    const body: unknown = await ctx.request.json();
    return typeof body === 'object' && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : badRequest('expected a JSON object');
  } catch {
    return badRequest('invalid json');
  }
}
