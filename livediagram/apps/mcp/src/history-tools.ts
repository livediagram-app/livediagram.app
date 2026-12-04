// list_changes and revert_change (docs/specs/024-agents/mcp-export-history-import.md "list_changes", "revert_change";
// docs/specs/024-agents/agent-changesets.md "Revert"): a document's changesets over the api's history route, and one
// undone through its revert route. The api is the gate (anyone with a grant lists; only an Editor reverts); these
// turn its refusals into words that say who may do it and what to call next.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { ApiError, READ_ONLY_TOKEN_CODE } from '@liveworkspace/api-client';
import { tabIdNamed } from '@liveworkspace/mcp-kit/tab-named';
import {
  CHANGESET_RETENTION_DAYS,
  type ChangesetSummary,
  type DocumentResponse,
  type RevertResponse,
} from '@livediagram/api-schema';
import { lintFooterPart } from '@livediagram/diagram-lint';
import {
  CHANGES_DEFAULT_LIMIT,
  mcpListChanges,
  mcpRevertChange,
} from '@livediagram/agent-verbs/mcp';
import { apiJson } from './api';
import { registerTool } from './tool-annotations';
import { deepLink, errorResult, requireToken, textResult, ToolInputError } from './tool-helpers';

export const REVERT_NEEDS_EDITOR =
  'Only an Editor of this document can revert a change. Your access to it is Participant or Viewer (or it is ' +
  'limited to another tab), so nothing was changed. Ask its owner for edit access, or tell the person what to undo.';
export const NO_SUCH_CHANGE =
  `No such change in this document. list_changes lists its changes; a change can be reverted for ` +
  `${CHANGESET_RETENTION_DAYS} days after it was made.`;

const path = (documentId: string) => `/documents/${encodeURIComponent(documentId)}`;

// The change as the model reads it: the tab by name, the author by name, the time as ISO.
export function changeOf(c: ChangesetSummary, tabNames: ReadonlyMap<string, string>) {
  return {
    id: c.id,
    tabId: c.tabId,
    tab: tabNames.get(c.tabId) ?? c.tabId,
    rev: c.rev,
    author: c.credit ?? c.author.name,
    agent: c.agent,
    // The api names the token only to the change's own author (CS26).
    yours: c.tokenId !== undefined,
    summary: c.summary,
    counts: c.counts,
    revertOf: c.revertOf,
    createdAt: new Date(c.createdAt).toISOString(),
  };
}

// A revert the api refused, in words; null for anything else (the shared refusal words and errors take it).
export function revertRefusal(err: unknown): string | null {
  if (!(err instanceof ApiError) || err.code === READ_ONLY_TOKEN_CODE) return null;
  if (err.status === 403) return REVERT_NEEDS_EDITOR;
  if (err.status === 404) return NO_SUCH_CHANGE;
  return null;
}

export function registerHistoryTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpListChanges, async (args, extra) => {
    const token = requireToken(extra);
    const { document } = await apiJson<DocumentResponse>(env, token, path(args.documentId));
    const tabNames = new Map(document.tabs.map((t) => [t.id, t.name]));
    let tabId: string | undefined;
    if (args.tabId !== undefined) {
      tabId = tabIdNamed(document.tabs, args.tabId) ?? args.tabId;
      if (!tabNames.has(tabId))
        throw new ToolInputError(
          `No tab "${args.tabId}" in this document. Tabs: ${document.tabs.map((t) => `${t.name} (${t.id})`).join(', ')}.`,
        );
    }
    const query = new URLSearchParams({
      limit: String(args.limit ?? CHANGES_DEFAULT_LIMIT),
      ...(tabId ? { tab: tabId } : {}),
    });
    const { changesets } = await apiJson<{ changesets: ChangesetSummary[] }>(
      env,
      token,
      `${path(args.documentId)}/changesets?${query.toString()}`,
    );
    return textResult({
      documentId: args.documentId,
      changes: changesets.map((c) => changeOf(c, tabNames)),
      url: deepLink(env, args.documentId),
    });
  });

  registerTool(server, env, mcpRevertChange, async (args, extra) => {
    const token = requireToken(extra);
    let answer: RevertResponse;
    try {
      answer = await apiJson<RevertResponse>(
        env,
        token,
        `${path(args.documentId)}/changesets/${encodeURIComponent(args.changesetId)}/revert`,
        { method: 'POST' },
      );
    } catch (err) {
      const words = revertRefusal(err);
      if (words) return errorResult(words);
      throw err;
    }
    return textResult({
      documentId: args.documentId,
      tabId: answer.changeset?.tabId ?? null,
      reverted: answer.reverted,
      kept: answer.kept,
      changesetId: answer.changeset?.id ?? null,
      rev: answer.changeset?.rev ?? null,
      url: deepLink(env, args.documentId),
      lint: lintFooterPart(answer.lint),
    });
  });
}
