// export_document (docs/specs/024-agents/mcp-export-history-import.md "export_document"): one tab as SVG text, a PNG
// or Mermaid text. No renderer of its own: the SVG and the PNG are the inline preview's (image-result.ts, the shared
// renderElementsToSvg with the preview's icons, emoji and pictures), the Mermaid the editor's export (mermaidFromTab).
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { PREVIEW_MAX_SIDE_PX, previewLeftOutNote } from '@liveworkspace/mcp-kit/preview-budget';
import { statedSize } from '@liveworkspace/render-png/stated-size';
import { mermaidFromTab, type Tab } from '@livediagram/document';
import {
  EXPORT_SVG_MAX_BYTES,
  mcpExportDocument,
  type ExportFormat,
} from '@livediagram/agent-verbs/mcp';
import { tabPicture, tabSvg } from './image-result';
import { registerTool } from './tool-annotations';
import { deepLink, errorResult, loadTab, requireToken, textResult } from './tool-helpers';

const MIME: Readonly<Record<ExportFormat, string>> = {
  svg: 'image/svg+xml',
  png: 'image/png',
  mermaid: 'text/vnd.mermaid',
};

export const EMPTY_EXPORT =
  'The tab has nothing on it to export. read_document lists the document’s tabs; export one that has a drawing.';
export const svgTooLarge = (bytes: number) =>
  `The SVG is ${bytes.toLocaleString('en-GB')} bytes, over the ${EXPORT_SVG_MAX_BYTES.toLocaleString('en-GB')} ` +
  'an export answers (its pictures are inlined). Export it with format "png", or export a tab with fewer pictures.';

const byteLength = (text: string) => new TextEncoder().encode(text).length;

// A base64 string's decoded size, from its length and padding.
export const base64Bytes = (b64: string) =>
  Math.floor((b64.length * 3) / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0);

// The PNG's size: the SVG's own, shrunk to fit the preview's longest side as the renderer shrinks it.
function pngSize(size: { width: number; height: number }) {
  const longest = Math.max(size.width, size.height);
  const zoom = longest > PREVIEW_MAX_SIDE_PX ? PREVIEW_MAX_SIDE_PX / longest : 1;
  return { width: Math.round(size.width * zoom), height: Math.round(size.height * zoom) };
}

export function registerExportTool(server: McpServer, env: Env): void {
  registerTool(server, env, mcpExportDocument, async (args, extra) => {
    const token = requireToken(extra);
    const loaded = await loadTab(env, token, args.documentId, args.tabId);
    if (!loaded) return errorResult(EMPTY_EXPORT);
    const tab: Tab = loaded.tab;
    if (tab.elements.length === 0) return errorResult(EMPTY_EXPORT);
    const base = {
      documentId: args.documentId,
      tabId: tab.id,
      name: tab.name,
      format: args.format,
      mimeType: MIME[args.format],
      url: deepLink(env, args.documentId),
    };
    if (args.format === 'mermaid') {
      const text = mermaidFromTab(tab);
      return textResult({ ...base, bytes: byteLength(text), text });
    }
    const auth = { env, token };
    if (args.format === 'svg') {
      const { svg, leftOut } = await tabSvg(tab, auth);
      const bytes = byteLength(svg);
      if (bytes > EXPORT_SVG_MAX_BYTES) return errorResult(svgTooLarge(bytes));
      return textResult({
        ...base,
        bytes,
        text: svg,
        ...statedSize(svg),
        ...(leftOut > 0 ? { notes: [previewLeftOutNote(leftOut, 'document')] } : {}),
      });
    }
    // The PNG is the inline preview's own render: the same SVG, rasterised once.
    const { svg, png, leftOut } = await tabPicture(tab, auth);
    const size = statedSize(svg);
    const result = textResult({
      ...base,
      bytes: base64Bytes(png),
      ...(size ? pngSize(size) : {}),
      ...(leftOut > 0 ? { notes: [previewLeftOutNote(leftOut, 'document')] } : {}),
    });
    return {
      ...result,
      content: [...result.content, { type: 'image' as const, data: png, mimeType: 'image/png' }],
    };
  });
}
