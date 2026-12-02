// import_document (docs/specs/024-agents/mcp-export-history-import.md "import_document"): a new document from Mermaid,
// Excalidraw or draw.io text, through the editor's own importers (import-tab.ts), filed and tagged as create_document
// files and tags one, answered with its link and a PNG of its first tab.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { createdFolderLabel } from '@liveworkspace/mcp-kit/created-folder';
import { creationIntentOf, type LiveDoc } from '@livediagram/api-schema';
import { truncateName } from '@livediagram/document';
import { IMPORT_DEFAULT_NAME, mcpImportDocument } from '@livediagram/agent-verbs/mcp';
import { apiJson, clientFor } from './api';
import { imageResult } from './image-result';
import { importedTabs, sniffImportFormat } from './import-tab';
import { registerTool } from './tool-annotations';
import { deepLink, errorResult, requireToken } from './tool-helpers';

export function registerImportTool(server: McpServer, env: Env): void {
  registerTool(server, env, mcpImportDocument, async (args, extra) => {
    const token = requireToken(extra);
    if (args.text.trim() === '') return errorResult('The text is empty: pass the diagram as text.');
    const format = args.format ?? sniffImportFormat(args.text);
    const tabId = crypto.randomUUID();
    const read = await importedTabs(args.text, format, tabId);
    if (!read.ok) return errorResult(read.error);
    const name = args.name ?? truncateName(read.title ?? IMPORT_DEFAULT_NAME);
    // One tab takes the document's name; a draw.io file's tabs keep their pages' names.
    const [first, ...rest] = read.tabs;
    const tab = rest.length === 0 ? { ...first!, name } : first!;
    const tabs = [tab, ...rest];
    const id = crypto.randomUUID();
    const { document: created } = await apiJson<{ document?: LiveDoc }>(env, token, '/documents', {
      method: 'POST',
      body: JSON.stringify({
        id,
        name,
        tabs,
        source: 'mcp',
        intent: creationIntentOf(tab, null),
      }),
    });
    return imageResult(
      {
        id,
        documentId: id,
        tabId,
        tabCount: tabs.length,
        name,
        format,
        elementCount: tabs.reduce((n, t) => n + t.elements.length, 0),
        folder: await createdFolderLabel(clientFor(env, token), created, 'import_document'),
        url: deepLink(env, id),
        ...(read.notes.length ? { notes: read.notes } : {}),
      },
      tab,
      { env, token },
    );
  });
}
