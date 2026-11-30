// What an agent may do in a knowledgebase (docs/specs/024-agents/knowledgebase-for-agents.md "Share roles"), over the
// platform's API tokens, which are read-only or full and nothing between (public-api-and-tokens.md). The scopes follow
// from the token and the role of the person it acts for alone; nothing grants them (Work Tracker 1542):
//   - a read-only token, or a Viewer's, holds `read`;
//   - a Participant's full token holds `read` and `suggest`;
//   - an Editor's full token holds all three. How far its `write` reaches is the knowledgebase's AI Editing
//     (docs/specs/030-knowledgebase/ai-editing.md), the one control of what agents may change.
import type { AgentScope } from './knowledge';

export const AGENT_SCOPES: readonly AgentScope[] = ['read', 'suggest', 'write'];

export const isAgentScope = (v: unknown): v is AgentScope =>
  typeof v === 'string' && (AGENT_SCOPES as readonly string[]).includes(v);

/** The scopes an agent holds: its token's kind and the role of the person it acts for. */
export function agentScopesFor(caller: {
  readOnly: boolean;
  role: 'edit' | 'participate' | 'view';
}): AgentScope[] {
  if (caller.readOnly || caller.role === 'view') return ['read'];
  return caller.role === 'edit' ? ['read', 'suggest', 'write'] : ['read', 'suggest'];
}
