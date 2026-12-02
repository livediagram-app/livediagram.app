import { describe, expect, it, vi } from 'vitest';
import type { Env } from '@liveworkspace/mcp-kit/env';

vi.mock('./image-result', () => ({
  imageResult: (data: unknown) => ({ content: [], structuredContent: data }),
}));

import { inputMistake } from './input-mistakes';
import { buildServer } from './server';

// Wrong shapes, named (docs/specs/015-api/mcp-server.md §4.3): each mistake names the field, the type it takes and
// a one-line example.
const graph = { nodes: [{ id: 'a', label: 'Web' }], edges: [] };
const create = (args: Record<string, unknown>) =>
  inputMistake('create_document', { name: 'X', ...args });

describe('create_document mistakes', () => {
  it('a graph sent as a string', () => {
    expect(create({ tabs: [{ name: 'A', graph: JSON.stringify(graph) }] })).toMatch(
      /^tabs\[0\]\.graph is a string; send it as an object, .* Example: "graph": \{ "nodes"/,
    );
  });

  it('a graph of the wrong type, or with nodes missing', () => {
    expect(create({ tabs: [{ graph: [graph] }] })).toMatch(
      /^tabs\[0\]\.graph is an array; it takes an object \{ nodes, edges \}\. Example: /,
    );
    expect(create({ tabs: [{ graph: { edges: [] } }] })).toMatch(
      /^tabs\[0\]\.graph\.nodes is missing; it takes an array of \{ id, label \}\. Example: /,
    );
    expect(create({ tabs: [{ graph: { nodes: [], edges: 'a->b' } }] })).toMatch(
      /^tabs\[0\]\.graph\.edges is a string; it takes an array of \{ from, to \}/,
    );
  });

  it('elements sent as a string or an object', () => {
    expect(create({ tabs: [{ elements: '[]' }] })).toMatch(
      /^tabs\[0\]\.elements is a string; send it as an array of objects, not JSON text\. Example: "elements": \[/,
    );
    expect(create({ tabs: [{ elements: { id: 'a' } }] })).toMatch(
      /^tabs\[0\]\.elements is an object; it takes an array of element objects\./,
    );
  });

  it('mermaid sent as an object', () => {
    expect(create({ tabs: [{ mermaid: graph }] })).toMatch(
      /^tabs\[0\]\.mermaid is an object; it takes a string of Mermaid text .* Example: "mermaid": "flowchart LR/,
    );
  });

  it('a graph, nodes or elements at the top level', () => {
    for (const loose of [{ graph }, { elements: [] }, { mermaid: 'graph TD' }, { nodes: [] }])
      expect(create(loose)).toMatch(
        /^"(graph|elements|mermaid|nodes)" goes inside a tab, not at the top level of create_document: .* Example: "tabs": \[/,
      );
  });

  it('nodes and edges beside the graph rather than in it', () => {
    expect(create({ tabs: [{ name: 'A', nodes: [], edges: [] }] })).toMatch(
      /^tabs\[0\]\.nodes and edges go inside "graph", not beside it\. Example: "graph":/,
    );
  });

  it('tabs as a string, one object, or something else', () => {
    expect(create({ tabs: JSON.stringify([{ graph }]) })).toMatch(
      /^tabs is a string; send it as an array of tab objects, not JSON text\. Example: "tabs": \[/,
    );
    expect(create({ tabs: { name: 'A', graph } })).toMatch(
      /^tabs is one object; it takes an array, so wrap the tab in \[ \]\./,
    );
    expect(create({ tabs: 3 })).toMatch(/^tabs is a number; it takes an array of tab objects\./);
    expect(create({ tabs: ['A'] })).toMatch(/^tabs\[0\] is a string; each tab is an object/);
  });

  it('misspelt keys, at the top, on a tab and in a graph', () => {
    expect(create({ tabz: [{ graph }] })).toMatch(/^"tabz" is not a field; did you mean "tabs"\?/);
    expect(create({ tabs: [{ grpah: graph }] })).toMatch(
      /^tabs\[0\]\."grpah" is not a field; did you mean "graph"\?/,
    );
    expect(create({ tabs: [{ graph: { nodes: [], links: [] } }] })).toMatch(
      /^tabs\[0\]\.graph\."links" is not a field; did you mean "edges"\?/,
    );
    expect(create({ title: 'Doc', tabs: [{ graph }] })).toMatch(/did you mean "name"\?/);
  });

  it('says nothing of a well-formed call, or a key far from any', () => {
    expect(create({ tabs: [{ name: 'A', graph }], theme: 'ocean', tidy: true })).toBeNull();
    expect(create({ tab: { name: 'A', mermaid: 'graph TD\n a-->b' } })).toBeNull();
    expect(create({ tabs: [{ name: 'A', graph }], somethingElse: 1 })).toBeNull();
    expect(inputMistake('read_document', { graph: 'x' })).toBeNull();
    expect(inputMistake('create_document', 'nope')).toBeNull();
  });
});

describe('add_tab and update_document mistakes', () => {
  it('a graph or elements as a string', () => {
    expect(inputMistake('add_tab', { documentId: 'd', name: 'A', graph: '{}' })).toMatch(
      /^graph is a string; send it as an object/,
    );
    expect(
      inputMistake('update_document', { documentId: 'd', mode: 'replace', elements: '[]' }),
    ).toMatch(/^elements is a string; send it as an array of objects/);
  });

  it('a misspelt key', () => {
    expect(
      inputMistake('update_document', { documentId: 'd', mode: 'edits', edit: 'rm a' }),
    ).toMatch(/^"edit" is not a field; did you mean "edits"\?/);
    expect(inputMistake('add_tab', { documentId: 'd', name: 'A', template: 'swot' })).toBeNull();
  });
});

describe('the server says the mistake before the schema check', () => {
  type Checking = {
    validateToolInput: (tool: unknown, args: unknown, name: string) => Promise<unknown>;
    _registeredTools: Record<string, unknown>;
  };
  const server = buildServer({} as Env) as unknown as Checking;
  const tool = server._registeredTools['create_document'];

  it('rejects with the named mistake', async () => {
    await expect(
      server.validateToolInput(tool, { name: 'X', tabs: 'one tab' }, 'create_document'),
    ).rejects.toThrow(/^tabs is a string; send it as an array of tab objects/);
  });

  it('leaves a well-formed call to the schema, which still parses it', async () => {
    await expect(
      server.validateToolInput(
        tool,
        { name: 'X', tabs: [{ name: 'A', graph }] },
        'create_document',
      ),
    ).resolves.toMatchObject({ name: 'X' });
  });
});
