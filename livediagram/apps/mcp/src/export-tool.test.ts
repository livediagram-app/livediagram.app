import { describe, expect, it, vi } from 'vitest';

// export_document (docs/specs/024-agents/mcp-export-history-import.md "export_document"), through a real MCP client.
// The resvg renderer cannot load in plain node, so the SVG comes from the shared renderer itself and the PNG is a
// stand-in; `leftOut` is set per test to stand for pictures the preview budget kept out.
const preview = vi.hoisted(() => ({ leftOut: 0, svg: null as string | null }));
vi.mock('./image-result', async () => {
  const { renderElementsToSvg } = await import('@livediagram/document');
  const svgOf = (tab: Parameters<typeof renderElementsToSvg>[0]) =>
    preview.svg ?? renderElementsToSvg(tab);
  return {
    imageResult: (value: Record<string, unknown>) => ({
      content: [{ type: 'text', text: JSON.stringify(value) }],
      structuredContent: value,
    }),
    tabSvg: async (tab: Parameters<typeof renderElementsToSvg>[0]) => ({
      svg: svgOf(tab),
      leftOut: preview.leftOut,
    }),
    tabPicture: async (tab: Parameters<typeof renderElementsToSvg>[0]) => ({
      svg: svgOf(tab),
      png: 'iVBORw0KGgo=',
      leftOut: preview.leftOut,
    }),
  };
});

import { EXPORT_SVG_MAX_BYTES } from '@livediagram/agent-verbs/mcp';
import { connectTestClient } from './mcp-test-client';
import { base64Bytes, EMPTY_EXPORT, svgTooLarge } from './export-tool';

const box = (id: string, label: string, x: number) => ({
  id,
  type: 'shape',
  shape: 'square',
  label,
  x,
  y: 0,
  width: 120,
  height: 60,
});
const FLOW = {
  id: 't1',
  name: 'Flow',
  rev: 2,
  elements: [
    box('a', 'Idea', 0),
    box('b', 'Plan', 200),
    {
      id: 'ab',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'b', anchor: 'w' },
    },
  ],
};
const EMPTY = { id: 't2', name: 'Blank', rev: 1, elements: [] };
const DOC = {
  id: 'd1',
  name: 'Roadmap',
  tabs: [
    { id: 't1', name: 'Flow', orderIndex: 0 },
    { id: 't2', name: 'Blank', orderIndex: 1 },
  ],
};

async function call(args: Record<string, unknown>, doc: unknown = DOC) {
  const client = await connectTestClient(async (request) => {
    const path = new URL(request.url).pathname;
    if (path.endsWith('/tabs/t1')) return Response.json({ tab: FLOW });
    if (path.endsWith('/tabs/t2')) return Response.json({ tab: EMPTY });
    return Response.json({ document: doc });
  });
  await client.listTools();
  return (await client.callTool({ name: 'export_document', arguments: args })) as {
    isError?: boolean;
    structuredContent?: Record<string, unknown>;
    content: { type: string; text?: string; data?: string; mimeType?: string }[];
  };
}

describe('export_document', () => {
  it('answers the tab as SVG text with its size', async () => {
    preview.leftOut = 0;
    preview.svg = null;
    const result = await call({ documentId: 'd1', format: 'svg' });
    expect(result.isError).toBeFalsy();
    const out = result.structuredContent!;
    expect(out).toMatchObject({
      documentId: 'd1',
      tabId: 't1',
      name: 'Flow',
      format: 'svg',
      mimeType: 'image/svg+xml',
    });
    expect(out.text).toMatch(/^<svg/);
    expect(out.bytes).toBe(new TextEncoder().encode(out.text as string).length);
    expect(out.width).toBeGreaterThan(0);
    expect(out.height).toBeGreaterThan(0);
    expect(out.notes).toBeUndefined();
  });

  it('says when pictures were drawn as placeholders', async () => {
    preview.leftOut = 2;
    preview.svg = null;
    const out = (await call({ documentId: 'd1', format: 'svg' })).structuredContent!;
    expect(out.notes).toEqual([expect.stringContaining('2 pictures')]);
    const png = (await call({ documentId: 'd1', format: 'png' })).structuredContent!;
    expect(png.notes).toEqual([expect.stringContaining('2 pictures')]);
    preview.leftOut = 0;
  });

  it('refuses an SVG past its cap rather than cutting it', async () => {
    preview.svg = `<svg width="10" height="10">${'x'.repeat(EXPORT_SVG_MAX_BYTES)}</svg>`;
    const result = await call({ documentId: 'd1', format: 'svg' });
    preview.svg = null;
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('format "png"');
    expect(svgTooLarge(1_200_000)).toContain('1,200,000 bytes, over the 1,000,000');
  });

  it('answers a PNG as image content, sized as the preview draws it', async () => {
    preview.svg = '<svg width="4096" height="1024"></svg>';
    const result = await call({ documentId: 'd1', format: 'png' });
    preview.svg = null;
    expect(result.structuredContent).toMatchObject({
      format: 'png',
      mimeType: 'image/png',
      width: 2048,
      height: 512,
      bytes: base64Bytes('iVBORw0KGgo='),
    });
    expect(result.structuredContent!.text).toBeUndefined();
    expect(result.content.at(-1)).toEqual({
      type: 'image',
      data: 'iVBORw0KGgo=',
      mimeType: 'image/png',
    });
  });

  it('keeps a small drawing’s own size, and leaves the size out when the SVG states none', async () => {
    preview.svg = '<svg width="300" height="100"></svg>';
    expect((await call({ documentId: 'd1', format: 'png' })).structuredContent).toMatchObject({
      width: 300,
      height: 100,
    });
    preview.svg = '<svg viewBox="0 0 10 10"></svg>';
    const unsized = (await call({ documentId: 'd1', format: 'png' })).structuredContent!;
    preview.svg = null;
    expect(unsized.width).toBeUndefined();
  });

  it('answers Mermaid text, the tab picked by its name', async () => {
    const out = (await call({ documentId: 'd1', tabId: 'flow', format: 'mermaid' }))
      .structuredContent!;
    expect(out).toMatchObject({ tabId: 't1', format: 'mermaid', mimeType: 'text/vnd.mermaid' });
    expect(out.text).toMatch(/^flowchart/);
    expect(out.text).toContain('Idea');
    expect(out.text).toContain('-->');
  });

  it('refuses an empty tab, and a document with no tab to read, naming read_document', async () => {
    const empty = await call({ documentId: 'd1', tabId: 't2', format: 'svg' });
    expect(empty.isError).toBe(true);
    expect(empty.content[0]!.text).toBe(EMPTY_EXPORT);
    const none = await call({ documentId: 'd1', format: 'svg' }, { ...DOC, tabs: [] });
    expect(none.content[0]!.text).toBe(EMPTY_EXPORT);
  });

  it('names the tabs for a tab the document lacks', async () => {
    const result = await call({ documentId: 'd1', tabId: 'Nope', format: 'svg' });
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('Flow (t1)');
  });
});

describe('base64Bytes', () => {
  it('reads the decoded size from the length and padding', () => {
    expect(base64Bytes('AAAA')).toBe(3);
    expect(base64Bytes('AAA=')).toBe(2);
    expect(base64Bytes('AA==')).toBe(1);
  });
});
