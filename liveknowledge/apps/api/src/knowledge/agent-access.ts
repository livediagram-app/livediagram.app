// What an API token may do in this knowledgebase (docs/specs/024-agents/knowledgebase-for-agents.md "Share roles";
// @liveknowledge/api-schema agent-scopes.ts): its token's kind and the role of the person it acts for, nothing else.
// Nothing is granted per agent (Work Tracker 1542): how far an Editor's agent writes pages is the knowledgebase's AI
// Editing (routes/agent-write-gate.ts). The rows an Editor once granted (`agent_grants`) are left in the room unread.
//
// The token's kind is settled once a request, before the document's routes run, and narrows the role the token's
// person holds (routes/context.ts grantOn): every gate then reads the narrowed role, so no route checks a scope of
// its own.
import { type AccessLevel, type AgentScope } from '@liveknowledge/api-schema';
import { json } from '../responses';
import { grantOn, type DocumentRouteContext } from '../routes/context';

/** The level a token's socket joins the room at (docs/specs/024-agents/knowledgebase-for-agents.md "Share roles"):
 *  an Editor's, as it is; anyone else's watches. A Participant's token changes no page over REST, so it changes none
 *  live either. A person's socket keeps its own role. */
export function tokenRoomRole(
  role: AccessLevel | undefined,
  tokenId: string | null | undefined,
): AccessLevel | undefined {
  if (!tokenId || !role || role === 'edit') return role;
  return 'view';
}

/** The request with its token's kind settled, for grantOn: no read. A person's request is left as it is. */
export function withAgentAccess(ctx: DocumentRouteContext): DocumentRouteContext {
  if (!ctx.token || ctx.agent !== undefined || ctx.segments.length < 3) return ctx;
  return { ...ctx, agent: { readOnly: ctx.token.readOnly === true } };
}

const READ_ONLY_WORDS =
  'This connection’s token is read-only, so it reads the knowledgebase and changes nothing here. Connect again without Read-only access to suggest or change pages.';

/**
 * A refusal an agent can act on. With scopes from the role alone, a token is held below its person's role only when it
 * is read-only: a route that answered it a bare 403 is answered `scope_needed` instead (the code clients already key
 * on), in words about the read-only token, never a scope. Any other answer goes out as it is.
 */
export async function scopeRefusalOf(ctx: DocumentRouteContext, res: Response): Promise<Response> {
  if (res.status !== 403 || !ctx.agent) return res;
  const access = grantOn(ctx, ctx.segments[2] ?? '');
  if (!access?.scopes || access.role === access.personRole) return res;
  const body = (await res
    .clone()
    .json()
    .catch(() => null)) as { error?: unknown } | null;
  // The rules' own `read_only_token` already says it in the engine's words (routes/automation-routes.ts).
  if (body?.error !== 'forbidden') return res;
  // A read-only token of a Participant could have suggested; of an Editor, written (as far as AI Editing allows).
  const needs: AgentScope = access.personRole === 'edit' ? 'write' : 'suggest';
  console.info('[knowledge] scope needed', {
    documentId: ctx.segments[2],
    tokenId: ctx.token?.id,
    needs,
  });
  return json(
    { error: 'scope_needed', needs, scopes: access.scopes, message: READ_ONLY_WORDS },
    { status: 403 },
  );
}
