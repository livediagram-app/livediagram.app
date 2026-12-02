import { describe, expect, it, vi } from 'vitest';
import type { Env } from '@liveworkspace/mcp-kit/env';

vi.mock('./image-result', () => ({
  imageResult: (data: unknown) => ({ content: [], structuredContent: data }),
}));

import { repairInput } from './input-repair';
import { buildServer } from './server';

// Shapes that can only mean one thing, taken (docs/specs/015-api/mcp-server.md §4.3).
const graph = { nodes: [{ id: 'a', label: 'Web' }], edges: [] };

describe('repairInput', () => {
  it('reads a graph, elements or tabs sent as JSON text as the value', () => {
    expect(
      repairInput('create_document', {
        name: 'X',
        tabs: [{ name: 'A', graph: JSON.stringify(graph) }],
      }),
    ).toEqual({ name: 'X', tabs: [{ name: 'A', graph }] });
    expect(repairInput('add_tab', { documentId: 'd', name: 'A', elements: '[]' })).toEqual({
      documentId: 'd',
      name: 'A',
      elements: [],
    });
    expect(
      repairInput('create_document', { name: 'X', tabs: JSON.stringify([{ name: 'A', graph }]) }),
    ).toEqual({ name: 'X', tabs: [{ name: 'A', graph }] });
  });

  it('makes a top-level drawing the one tab, named after the document; document fields stay put', () => {
    expect(
      repairInput('create_document', {
        name: 'Tea',
        style: 'everyday',
        graph: JSON.stringify(graph),
        layout: 'auto',
      }),
    ).toEqual({ name: 'Tea', style: 'everyday', layout: 'auto', tabs: [{ name: 'Tea', graph }] });
    expect(repairInput('create_document', { name: 'S', template: 'swot' })).toEqual({
      name: 'S',
      tabs: [{ name: 'S', template: 'swot' }],
    });
  });

  it('wraps one tab object in a list, and puts loose nodes and edges in a graph', () => {
    expect(repairInput('create_document', { name: 'X', tabs: { name: 'A', graph } })).toEqual({
      name: 'X',
      tabs: [{ name: 'A', graph }],
    });
    expect(repairInput('create_document', { name: 'X', nodes: graph.nodes })).toEqual({
      name: 'X',
      tabs: [{ name: 'X', graph: { nodes: graph.nodes, edges: [] } }],
    });
    expect(
      repairInput('update_document', { documentId: 'd', mode: 'replace', nodes: [], edges: [] }),
    ).toEqual({ documentId: 'd', mode: 'replace', graph: { nodes: [], edges: [] } });
  });

  it('leaves what cannot be read one way only, and other tools, as sent', () => {
    const mermaidish = { name: 'X', tabs: [{ name: 'A', graph: 'flowchart LR; a-->b' }] };
    expect(repairInput('create_document', mermaidish)).toEqual(mermaidish);
    const broken = { name: 'X', tabs: [{ name: 'A', graph: '{"nodes": [' }] };
    expect(repairInput('create_document', broken)).toEqual(broken);
    const both = { name: 'X', graph, tabs: [{ name: 'A', graph }] };
    expect(repairInput('create_document', both)).toEqual(both);
    expect(repairInput('read_document', { documentId: '{}' })).toEqual({ documentId: '{}' });
    expect(repairInput('create_document', 'x')).toBe('x');
  });
});

describe('the server takes a plain shape before its checks', () => {
  type Checking = {
    validateToolInput: (tool: unknown, args: unknown, name: string) => Promise<unknown>;
    _registeredTools: Record<string, unknown>;
  };
  const server = buildServer({} as Env) as unknown as Checking;

  it('parses a top-level graph written as JSON text into a tab', async () => {
    await expect(
      server.validateToolInput(
        server._registeredTools['create_document'],
        { name: 'Tea', graph: JSON.stringify(graph) },
        'create_document',
      ),
    ).resolves.toMatchObject({ name: 'Tea', tabs: [{ name: 'Tea', graph }] });
  });
});
