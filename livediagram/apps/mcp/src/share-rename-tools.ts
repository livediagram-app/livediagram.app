// share_document and rename_document (docs/specs/015-api/mcp-server.md §4.9), registered from tools.ts.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { DocumentResponse, ShareLinkResponse } from '@livediagram/api-schema';
import { DEFAULT_MCP_SHARE_LEVEL } from '@livediagram/api-schema';
import { mcpRenameDocument, mcpShareDocument } from '@livediagram/agent-verbs/mcp';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { refuseUnknownTab } from '@liveworkspace/mcp-kit/tab-named';
import { ApiError, apiJson } from './api';
import { registerTool } from './tool-annotations';
import { deepLink, requireToken, shareUrl, textResult } from './tool-helpers';

export function registerShareRenameTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpShareDocument, async (args, extra) => {
    const token = requireToken(extra);
    // Default to Participant (docs/specs/013-workspace/share-roles.md): people take part without reshaping the
    // board, and an automated share never silently grants edit. The api's own default is edit, so the role is
    // always sent.
    const role = args.role ?? DEFAULT_MCP_SHARE_LEVEL;
    const { link, signIn } = await apiJson<
      ShareLinkResponse & { signIn?: { requireAccount: boolean; domains: string[] } }
    >(env, token, `/documents/${encodeURIComponent(args.documentId)}/share`, {
      method: 'POST',
      body: JSON.stringify({
        role,
        expiry: args.expiry ?? 'never',
        // The item's sign-in rule, set before the link (only when asked: omitted leaves it as it is).
        ...(args.requireSignIn !== undefined ? { requireSignIn: args.requireSignIn } : {}),
        ...(args.domains !== undefined ? { domains: args.domains } : {}),
      }),
    });
    return textResult({
      url: shareUrl(env, link.code),
      role: link.role,
      expiresAt: link.expiresAt,
      ...(signIn ? { signIn } : {}),
      documentUrl: deepLink(env, args.documentId),
    });
  });

  registerTool(server, env, mcpRenameDocument, async (args, extra) => {
    const token = requireToken(extra);
    if (args.tabId) {
      // The tab name route: the name only, relayed to anyone with the document open
      // (docs/specs/024-agents/agent-changesets.md "Whole-tab saves and tab renames").
      let renamed: { tab: { name: string } };
      try {
        renamed = await apiJson<{ tab: { name: string } }>(
          env,
          token,
          `/documents/${encodeURIComponent(args.documentId)}/tabs/${encodeURIComponent(args.tabId)}/name`,
          { method: 'PUT', body: JSON.stringify({ name: args.name }) },
        );
      } catch (err) {
        // The route answers a bare 404 for a tab the document does not hold, which read as "no such document".
        if (err instanceof ApiError && err.status === 404)
          await refuseUnknownTab(
            async () =>
              (
                await apiJson<DocumentResponse>(
                  env,
                  token,
                  `/documents/${encodeURIComponent(args.documentId)}`,
                )
              ).document.tabs,
            args.tabId,
            'document',
          );
        throw err;
      }
      return textResult({ renamed: 'tab', tabId: args.tabId, name: renamed.tab.name });
    }
    const { document: liveDoc } = await apiJson<DocumentResponse>(
      env,
      token,
      `/documents/${encodeURIComponent(args.documentId)}`,
      { method: 'PUT', body: JSON.stringify({ name: args.name }) },
    );
    return textResult({
      renamed: 'document',
      id: liveDoc.id,
      name: liveDoc.name,
      url: deepLink(env, liveDoc.id),
    });
  });
}
