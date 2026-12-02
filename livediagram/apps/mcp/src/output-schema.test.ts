import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts). The
// stub keeps the structured result, which is what this suite checks.
vi.mock('./image-result', () => ({
  imageResult: (value: Record<string, unknown>) => ({
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value,
  }),
  tabSvg: async () => ({ svg: '<svg viewBox="-10 -10 120 80"></svg>', leftOut: 0 }),
  tabPicture: async () => ({
    svg: '<svg width="120" height="80"></svg>',
    png: 'iVBORw0=',
    leftOut: 0,
  }),
}));

import { connectTestClient } from './mcp-test-client';
import * as outputs from '@livediagram/agent-verbs/mcp';

// Structured output and described parameters (docs/specs/015-api/mcp-server.md §4.17), end to end
// through a real SDK client and server: the server validates each success's
// structuredContent against the tool's outputSchema, the client validates it
// again after listTools, and the strict parse below catches the one drift
// neither SDK side does, a result field the schema never declared.

// One box, so the view's element schema is exercised and view_edit has something to rename.
const TAB = {
  id: 't1',
  name: 'Tab 1',
  rev: 3,
  elements: [{ id: 'e1', type: 'shape', shape: 'rectangle', x: 0, y: 0, width: 10, height: 10 }],
};
// What the changeset route answers (docs/specs/024-agents/agent-changesets.md).
const CHANGESET = {
  dryRun: false,
  changeset: { id: 'cs_0000000001', tabId: 't1', rev: 4, previousRev: 3, rebasedOver: 0 },
  results: [],
  text: 'rev 3→4 · cs_0000000001',
  warnings: [],
  lint: null,
};
// One entry of the history route, and what its revert route answers (docs/specs/024-agents/mcp-export-history-import.md).
const SUMMARY = {
  id: 'cs_0000000001',
  tabId: 't1',
  rev: 4,
  author: { name: 'Ana', color: '#000' },
  agent: true,
  tokenId: 'tok1',
  summary: 'add payment service',
  counts: { added: 1, changed: 0, removed: 0 },
  revertOf: null,
  createdAt: 1_700_000_000_000,
};
const REVERT = {
  changeset: CHANGESET.changeset,
  reverted: 1,
  kept: [{ id: 'e2', reason: 'changed' }],
  lint: null,
};
const LIVE_DOC = {
  id: 'd1',
  name: 'Roadmap',
  tabs: [{ id: 't1', name: 'Tab 1', orderIndex: 0 }],
};
// A time rule that paused and needs attention, an Incoming Webhook rule, and a run, for the rule tools
// (docs/specs/013-workspace/automations.md "Agents").
const BY = { id: 'u1', name: 'Ana', color: '#000' };
const RULE = {
  id: 'r1',
  name: 'Friday snapshot',
  enabled: false,
  trigger: { kind: 'scheduled', every: 'week', days: [5], at: '17:00' },
  conditions: [],
  steps: [{ kind: 'take_snapshot', name: 'Week of {{now.date}}' }],
  chain: false,
  timeZone: 'UTC',
  paused: { reason: 'Failed 10 times in a row', at: 1 },
  made: { by: BY, at: 1 },
  edited: { by: BY, at: 2, ai: true },
  stats: { lastRunAt: 1, nextAt: 3, runsThisWeek: 2, failuresInARow: 10 },
  needs: ['Tab t9 is gone'],
  attention: [{ kind: 'tab', id: 't9' }],
};
const HOOK_RULE = {
  ...RULE,
  id: 'r2',
  name: 'From the shop',
  enabled: true,
  trigger: { kind: 'incoming_webhook' },
  paused: undefined,
  needs: [],
  attention: [],
  hook: { url: 'https://api.example/hooks/r2', secret: null },
};
const RULE_RUN = {
  id: 'run1',
  ruleId: 'r1',
  ruleName: 'Friday snapshot',
  at: 1,
  result: 'failed',
  reason: 'The tab is gone',
  tookMs: 3,
  subject: { id: 't1', title: 'Tab 1' },
  steps: [
    { kind: 'trigger', text: 'Friday at 17:00' },
    { kind: 'action', ok: false, text: 'Took no snapshot' },
  ],
};
// A plausible api with non-empty lists, so the array item schemas are exercised.
async function api(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, '');
  if (request.method === 'DELETE') return new Response(null, { status: 204 });
  const json = (body: unknown) => Response.json(body);
  if (path.includes('/automations')) {
    if (path.endsWith('/runs')) return json({ runs: [RULE_RUN] });
    if (path.endsWith('/test') || path.endsWith('/run')) return json({ run: RULE_RUN });
    if (request.method === 'GET')
      return json({
        rules: [RULE, HOOK_RULE],
        runsToday: 1,
        runsPerDay: 1000,
        tabs: [{ id: 't1', name: 'Tab 1' }],
        people: [{ id: 'u1', name: 'Ana' }],
      });
    return json({ rule: RULE });
  }
  // A document view: text with the tab revision as its ETag, as the api answers it.
  if (url.searchParams.has('view')) {
    return new Response('tab t1 "Tab 1" · 0 elements · rev 3', { headers: { ETag: 'W/"3"' } });
  }
  if (path === '/documents' && request.method === 'GET') {
    return json({ documents: [{ id: 'd1', name: 'Roadmap', savedAt: 1_700_000_000_000 }] });
  }
  if (path === '/teams') return json({ teams: [] });
  if (path === '/images' && request.method === 'POST') {
    const image = {
      id: 'img2',
      contentType: 'image/png',
      byteSize: 33,
      width: 64,
      height: 48,
      createdAt: 1,
    };
    return json({ image: { ...image, originalName: 'Chart.png' }, deduped: false });
  }
  if (path === '/images/usage') {
    return json({ usage: { img1: [{ id: 'd1', name: 'Roadmap', app: 'livedocuments' }] } });
  }
  if (path === '/images') {
    return json({
      images: [
        {
          id: 'img1',
          contentType: 'image/png',
          byteSize: 2048,
          width: 1280,
          height: 800,
          originalName: 'Shot.png',
          createdAt: 1,
        },
      ],
    });
  }
  if (path === '/trash') {
    return json({
      trash: [{ id: 'd2', name: 'Old', teamId: null, trashedAt: 1, purgeAt: 2, reason: 'empty' }],
    });
  }
  if (path.endsWith('/comments') && request.method === 'GET')
    return json({
      threads: [
        {
          tabId: 't1',
          tabName: 'Tab 1',
          elementId: 'e1',
          ref: 'e1',
          label: 'Pay',
          resolved: false,
          comments: [
            {
              id: 'c1',
              text: 'hi',
              createdAt: 1,
              authorName: 'Ana',
              authorColor: '#000',
              ai: true,
              editedAt: 2,
            },
          ],
        },
      ],
    });
  if (path.endsWith('/room-ticket') && url.searchParams.get('cap') === 'view')
    return json({ ticket: 'rt2~sealed', expiresAt: 1_800_000_000_000, level: 'edit' });
  if (path.endsWith('/restore')) return json({ document: LIVE_DOC });
  if (path.endsWith('/archive') || path.endsWith('/unarchive')) return json({ document: LIVE_DOC });
  if (path.endsWith('/share'))
    return json({ link: { code: 'abc', role: 'view', expiresAt: null } });
  if (path.endsWith('/revert')) return json(REVERT);
  if (path.endsWith('/changesets'))
    return json(request.method === 'GET' ? { changesets: [SUMMARY] } : CHANGESET);
  if (path.endsWith('/name')) return json({ tab: { id: 't1', name: 'Renamed', orderIndex: 0 } });
  if (/\/tabs\/[^/]+$/.test(path)) return json({ tab: TAB });
  return json({ document: LIVE_DOC });
}

// Each tool, with both result branches of rename and delete.
const CALLS: { tool: string; output: keyof typeof outputs; args: Record<string, unknown> }[] = [
  { tool: 'find_documents', output: 'findDocumentsOutput', args: {} },
  { tool: 'read_document', output: 'readDocumentOutput', args: { documentId: 'd1' } },
  {
    tool: 'read_document',
    output: 'readDocumentOutput',
    args: { documentId: 'd1', format: 'json' },
  },
  { tool: 'list_templates', output: 'listTemplatesOutput', args: {} },
  { tool: 'search_icons', output: 'searchIconsOutput', args: { query: 'database' } },
  {
    tool: 'create_document',
    output: 'createDocumentOutput',
    args: { name: 'New', tabs: [{ name: 'Tab', elements: [] }] },
  },
  {
    tool: 'add_tab',
    output: 'addTabOutput',
    args: { documentId: 'd1', name: 'Detail', elements: [] },
  },
  {
    tool: 'update_document',
    output: 'updateDocumentOutput',
    args: { documentId: 'd1', mode: 'replace', elements: [] },
  },
  { tool: 'share_document', output: 'shareDocumentOutput', args: { documentId: 'd1' } },
  {
    tool: 'rename_document',
    output: 'renameDocumentOutput',
    args: { documentId: 'd1', name: 'Renamed' },
  },
  {
    tool: 'rename_document',
    output: 'renameDocumentOutput',
    args: { documentId: 'd1', tabId: 't1', name: 'Renamed' },
  },
  {
    tool: 'style_document',
    output: 'styleDocumentOutput',
    args: { documentId: 'd1', theme: 'forest', finish: 'sketch' },
  },
  {
    tool: 'change_tabs',
    output: 'changeTabsOutput',
    args: { documentId: 'd1', changes: [{ op: 'move', tab: 't1', folder: 'Plans' }] },
  },
  { tool: 'delete_document', output: 'deleteDocumentOutput', args: { documentId: 'd1' } },
  {
    tool: 'delete_document',
    output: 'deleteDocumentOutput',
    args: { documentId: 'd1', tabId: 't1' },
  },
  { tool: 'list_trash', output: 'listTrashOutput', args: {} },
  { tool: 'list_images', output: 'listImagesOutput', args: { query: 'shot' } },
  {
    tool: 'upload_image',
    output: 'uploadImageOutput',
    args: { data: 'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAYAAAA=', name: 'Chart.png' },
  },
  { tool: 'delete_image', output: 'deleteImageOutput', args: { imageIds: ['img1', 'gone'] } },
  {
    tool: 'delete_image',
    output: 'deleteImageOutput',
    args: { imageIds: ['img1'], force: true },
  },
  { tool: 'restore_document', output: 'restoreDocumentOutput', args: { documentId: 'd2' } },
  { tool: 'archive_document', output: 'archiveDocumentOutput', args: { documentId: 'd1' } },
  {
    tool: 'unarchive_document',
    output: 'unarchiveDocumentOutput',
    args: { documentId: 'd1', teamId: 't1' },
  },
  { tool: 'list_threads', output: 'listThreadsOutput', args: { documentId: 'd1', status: 'all' } },
  {
    tool: 'change_threads',
    output: 'changeThreadsOutput',
    args: { documentId: 'd1', changes: [{ op: 'resolve', ref: 'e1' }] },
  },
  { tool: 'list_rules', output: 'listRulesOutput', args: { documentId: 'd1' } },
  {
    tool: 'list_rules',
    output: 'listRulesOutput',
    args: { documentId: 'd1', rule: 'Friday snapshot', runs: true, limit: 5 },
  },
  {
    tool: 'change_rules',
    output: 'changeRulesOutput',
    args: {
      documentId: 'd1',
      changes: [
        { op: 'add', rule: { name: 'New', trigger: { kind: 'manual' } } },
        { op: 'set', rule: 'r1', steps: [] },
        { op: 'off', rule: 'r1' },
        { op: 'on', rule: 'r1' },
        { op: 'duplicate', rule: 'r1' },
        { op: 'test', rule: 'r1', tab: 'Tab 1' },
        { op: 'run', rule: 'From the shop' },
        { op: 'delete', rule: 'r1' },
      ],
    },
  },
  {
    tool: 'change_rules',
    output: 'changeRulesOutput',
    args: { documentId: 'd1', changes: [{ op: 'off', rule: 'r1' }] },
  },
  {
    tool: 'export_document',
    output: 'exportDocumentOutput',
    args: { documentId: 'd1', format: 'svg' },
  },
  {
    tool: 'export_document',
    output: 'exportDocumentOutput',
    args: { documentId: 'd1', format: 'png' },
  },
  {
    tool: 'export_document',
    output: 'exportDocumentOutput',
    args: { documentId: 'd1', format: 'mermaid' },
  },
  { tool: 'list_changes', output: 'listChangesOutput', args: { documentId: 'd1', tabId: 'Tab 1' } },
  {
    tool: 'revert_change',
    output: 'revertChangeOutput',
    args: { documentId: 'd1', changesetId: 'cs_0000000001' },
  },
  {
    tool: 'import_document',
    output: 'importDocumentOutput',
    args: { text: 'flowchart LR\n  A[Idea] --> B[Plan]' },
  },
  { tool: 'view_tab', output: 'viewTabOutput', args: { documentId: 'd1' } },
  { tool: 'view_live', output: 'viewLiveOutput', args: { documentId: 'd1' } },
  {
    tool: 'view_edit',
    output: 'viewEditOutput',
    args: { documentId: 'd1', tabId: 't1', edits: [{ elementId: 'e1', label: 'Renamed', dx: 8 }] },
  },
];

describe('tool output schemas', () => {
  it('advertises an outputSchema on every tool', async () => {
    const client = await connectTestClient(api);
    const { tools } = await client.listTools();
    const missing = tools.filter((t) => !t.outputSchema).map((t) => t.name);
    expect(missing).toEqual([]);
  });

  it('covers every tool in this suite', async () => {
    // A new tool must be added to CALLS, or its schema is never exercised.
    const client = await connectTestClient(api);
    const { tools } = await client.listTools();
    // Deprecated aliases share their successor's output schema (tools.test.ts).
    const current = tools.filter((t) => !(t.description ?? '').startsWith('Deprecated'));
    expect(new Set(CALLS.map((c) => c.tool))).toEqual(new Set(current.map((t) => t.name)));
  });

  for (const { tool, args } of CALLS) {
    it(`${tool} ${JSON.stringify(args)} returns structured content matching its schema`, async () => {
      const client = await connectTestClient(api);
      // listTools primes the client's own outputSchema validation of callTool.
      await client.listTools();
      const result = await client.callTool({ name: tool, arguments: args });
      expect(result.isError, JSON.stringify(result.content)).toBeFalsy();
      const structured = result.structuredContent;
      // The output schema the tool's verb declares, which the server registered.
      z.object(outputs.MCP_TOOL_VERBS.find((v) => v.mcp.tool === tool)!.mcpShapes.output)
        .strict()
        .parse(structured);
      // The text block carries the same object for clients that ignore structuredContent; a view
      // carries its text, then one line naming the document, the tab and its revision (VW55).
      const [first] = result.content as { type: string; text: string }[];
      const view = z.object({ tab: z.object({ text: z.string() }) }).safeParse(structured);
      if (view.success) {
        const { tab, ...rest } = structured as { tab: { text: string; view: string } };
        const { text, view: _view, ...tabMeta } = tab;
        const [viewText, line, ...extra] = first!.text.split('\n');
        expect([viewText, extra]).toEqual([text, []]);
        expect(JSON.parse(line!)).toEqual({ ...rest, tab: tabMeta });
      } else if (tool === 'view_tab') {
        // The view's own tool says one line, not its SVG (docs/specs/015-api/mcp-server.md "Interactive view").
        expect(first!.text).toBe('Drew tab "Tab 1" for the interactive view.');
      } else if (tool === 'view_live') {
        // Its one line never carries the ticket (docs/specs/015-api/mcp-server.md "Live updates").
        expect(first!.text).toBe('Opened live updates for the interactive view.');
        expect(first!.text).not.toContain((structured as { ticket: string }).ticket);
      } else if (tool === 'view_edit') {
        // One line, not the SVG, as view_tab ("Edits in the view").
        expect(first!.text).toMatch(
          /^Saved 1 edit from the interactive view\. The diagram changed: call read_diagram/,
        );
      } else {
        expect(JSON.parse(first!.text)).toEqual(structured);
      }
    });
  }

  it('add_tab declares no field it never sends: only the tab folder, the graph notes and the picked look are conditional', async () => {
    const client = await connectTestClient(api);
    await client.listTools();
    const result = await client.callTool({
      name: 'add_tab',
      arguments: { documentId: 'd1', name: 'Risks', template: 'swot' },
    });
    expect(result.isError, JSON.stringify(result.content)).toBeFalsy();
    const sent = Object.keys(result.structuredContent as object);
    const declared = Object.keys(
      outputs.MCP_TOOL_VERBS.find((v) => v.mcp.tool === 'add_tab')!.mcpShapes.output,
    );
    expect(declared.filter((k) => !sent.includes(k))).toEqual(['folder', 'notes', 'look']);
  });

  it('sends no structuredContent on an error result', async () => {
    const client = await connectTestClient(api);
    const result = await client.callTool({
      name: 'create_document',
      arguments: { name: 'New', tabs: [{ name: 'Tab', template: 'no-such-template' }] },
    });
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toBeUndefined();
  });
});

describe('tool parameter descriptions', () => {
  type JsonSchema = {
    description?: string;
    properties?: Record<string, JsonSchema>;
    items?: JsonSchema;
    anyOf?: JsonSchema[];
  };

  // Every property path, nested objects and array items included, with no description.
  function undescribed(schema: JsonSchema | undefined, path: string): string[] {
    if (!schema) return [];
    const nested = [schema.items, ...(schema.anyOf ?? [])].flatMap((s) => undescribed(s, path));
    const own = Object.entries(schema.properties ?? {}).flatMap(([key, prop]) => [
      ...(prop.description ? [] : [`${path}.${key}`]),
      ...undescribed(prop, `${path}.${key}`),
    ]);
    return [...own, ...nested];
  }

  it('describes every input parameter', async () => {
    const client = await connectTestClient(api);
    const { tools } = await client.listTools();
    const missing = tools.flatMap((t) => undescribed(t.inputSchema as JsonSchema, t.name));
    expect(missing).toEqual([]);
  });

  it('describes every output field', async () => {
    const client = await connectTestClient(api);
    const { tools } = await client.listTools();
    const missing = tools.flatMap((t) => undescribed(t.outputSchema as JsonSchema, t.name));
    expect(missing).toEqual([]);
  });
});

// docs/specs/013-workspace/share-roles.md: an agent's link is a Participant link unless it names a level.
describe('share_document level', () => {
  it('asks the api for participate by default, and for what the agent names', async () => {
    const roles: unknown[] = [];
    const recording = async (request: Request) => {
      if (new URL(request.url).pathname.endsWith('/share'))
        roles.push((await request.clone().json<{ role: unknown }>()).role);
      return api(request);
    };
    const client = await connectTestClient(recording);
    await client.callTool({ name: 'share_document', arguments: { documentId: 'd1' } });
    await client.callTool({
      name: 'share_document',
      arguments: { documentId: 'd1', role: 'view' },
    });
    expect(roles).toEqual(['participate', 'view']);
  });
});

// liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Sharing and access": Require Sign In and email domains
// reach the api only when the agent names them, so a plain share leaves the document's rule alone.
describe('share_document sign-in', () => {
  it('sends requireSignIn and domains only when named', async () => {
    const bodies: Record<string, unknown>[] = [];
    const recording = async (request: Request) => {
      if (new URL(request.url).pathname.endsWith('/share'))
        bodies.push(await request.clone().json<Record<string, unknown>>());
      return api(request);
    };
    const client = await connectTestClient(recording);
    await client.callTool({ name: 'share_document', arguments: { documentId: 'd1' } });
    await client.callTool({
      name: 'share_document',
      arguments: { documentId: 'd1', requireSignIn: true, domains: ['acme.com'] },
    });
    expect(bodies[0]).not.toHaveProperty('requireSignIn');
    expect(bodies[0]).not.toHaveProperty('domains');
    expect(bodies[1]).toMatchObject({ requireSignIn: true, domains: ['acme.com'] });
  });
});
