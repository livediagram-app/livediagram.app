import { describe, expect, it, vi } from 'vitest';
import { MAX_ELEMENTS_PER_TAB, type Tab } from '@livediagram/document';
import {
  excalidrawBuilder,
  excalidrawFile,
  excalidrawText,
} from '@livediagram/board-scene/excalidraw/fixtures';
import { drawioFile } from '@livediagram/drawio-import/build-test-file';
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { join } from 'node:path';

// import_document (docs/specs/024-agents/mcp-export-history-import.md "import_document"), through a real MCP client:
// the format read from the text, the editor's own importers, and the new document as create_document makes one.
vi.mock('./image-result', () => ({
  imageResult: (value: Record<string, unknown>) => ({
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value,
  }),
}));

import { connectTestClient } from './mcp-test-client';
import {
  DRAWIO_TOO_LARGE,
  IMPORT_DRAWIO_MAX_INFLATED_BYTES,
  importedTabs,
  sniffImportFormat,
} from './import-tab';

// The draw.io importer's own corpus: real files as draw.io saves them.
const drawioFixture = (name: string) =>
  readFileSync(join(__dirname, '../../../packages/drawio-import/src/__fixtures__', name), 'utf8');

type Created = { id: string; name: string; tabs: Tab[]; source: string; intent: { mode: string } };

async function call(args: Record<string, unknown>) {
  const created: Created[] = [];
  const client = await connectTestClient(async (request) => {
    const url = new URL(request.url);
    if (url.pathname === '/api/documents' && request.method === 'POST') {
      created.push(await request.json<Created>());
      return Response.json({ document: { id: 'x', folderId: null } });
    }
    return Response.json({});
  });
  await client.listTools();
  const result = (await client.callTool({ name: 'import_document', arguments: args })) as {
    isError?: boolean;
    structuredContent?: Record<string, unknown>;
    content: { text: string }[];
  };
  return { result, created };
}

describe('sniffImportFormat', () => {
  it('reads the format from how the text opens', () => {
    expect(sniffImportFormat('  {"type":"excalidraw","elements":[]}')).toBe('excalidraw');
    expect(sniffImportFormat('<?xml version="1.0"?>\n<!-- x -->\n<mxfile host="x">')).toBe(
      'drawio',
    );
    expect(sniffImportFormat('<mxGraphModel><root/></mxGraphModel>')).toBe('drawio');
    expect(sniffImportFormat('<svg content="&lt;mxfile&gt;"/>')).toBe('drawio');
    expect(sniffImportFormat('{"version":"24.0.0","pages":[]}')).toBe('drawio');
    expect(sniffImportFormat('@startuml\nA -> B\n@enduml')).toBe('plantuml');
    expect(sniffImportFormat('flowchart LR\n  A --> B')).toBe('mermaid');
    expect(sniffImportFormat('<svg/>')).toBe('mermaid');
  });
});

describe('import_document', () => {
  it('makes a document from Mermaid on the graph path, named by its title', async () => {
    const text =
      '---\ntitle: Checkout\n---\nflowchart LR\n  A[Cart] --> B{Paid?}\n  B -->|yes| C[Ship]';
    const { result, created } = await call({ text });
    expect(result.isError).toBeFalsy();
    const out = result.structuredContent!;
    expect(out).toMatchObject({ name: 'Checkout', format: 'mermaid', folder: 'My Work' });
    expect(out.id).toBe(out.documentId);
    expect(created).toHaveLength(1);
    const [doc] = created;
    expect(doc).toMatchObject({ name: 'Checkout', source: 'mcp', intent: { mode: 'diagram' } });
    expect(doc!.tabs[0]!.name).toBe('Checkout');
    expect(doc!.tabs[0]!.id).toBe(out.tabId);
    const labels = doc!.tabs[0]!.elements.map((e) => (e as { label?: string }).label);
    expect(labels).toEqual(expect.arrayContaining(['Cart', 'Paid?', 'Ship']));
    expect(out.elementCount).toBe(doc!.tabs[0]!.elements.length);
  });

  it('takes the name it is given over the text’s, and a default when neither names it', async () => {
    const named = await call({ text: '---\ntitle: T\n---\nflowchart LR\n A --> B', name: 'Mine' });
    expect(named.result.structuredContent!.name).toBe('Mine');
    const plain = await call({ text: 'flowchart LR\n A --> B' });
    expect(plain.result.structuredContent!.name).toBe('Imported diagram');
  });

  it('makes a whiteboard from Excalidraw that keeps its colours and opens in Draw', async () => {
    const b = excalidrawBuilder();
    const from = b.rectangle({ backgroundColor: '#ffc9c9', x: 0, y: 0 });
    const to = b.ellipse({ x: 300, y: 0 });
    const arrow = b.arrow(
      [
        [0, 0],
        [180, 0],
      ],
      { x: 110, y: 25 },
      { from, to },
    );
    const text = excalidrawText([from, to, arrow, b.label(from, 'Start')], { type: 'excalidraw' });
    const { result, created } = await call({ text, name: 'Sketch' });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ format: 'excalidraw', name: 'Sketch' });
    const tab = created[0]!.tabs[0]!;
    expect(tab).toMatchObject({ name: 'Sketch', opensIn: 'draw', templateChosen: true });
    expect(created[0]!.intent.mode).toBe('draw');
    expect(tab.elements.map((e) => e.type)).toEqual(expect.arrayContaining(['shape', 'arrow']));
    expect(JSON.stringify(tab.elements)).toContain('Start');
  });

  it('notes pictures as empty frames and what the landing left out', async () => {
    const b = excalidrawBuilder();
    const text = excalidrawText([b.image('f1'), b.text(''), b.rectangle({ groupIds: ['g1'] })], {
      type: 'excalidraw',
      files: excalidrawFile('f1'),
    });
    const out = (await call({ text })).result.structuredContent!;
    const notes = out.notes as string[];
    expect(notes[0]).toBe(
      '1 picture lands as an empty picture frame: upload the picture with upload_image, then set the frame’s imageId with update_document.',
    );
    expect(notes).toContain('Left out (1): Empty text boxes were skipped.');
    expect(notes.some((n) => n.startsWith('Changed (1):'))).toBe(true);
  });

  it('makes a document of a draw.io file, one tab per page, plain and compressed pages alike', async () => {
    for (const name of [
      'multi-page.drawio',
      'multi-page.compressed.drawio',
      'multi-page.mixed.drawio',
    ]) {
      const { result, created } = await call({ text: drawioFixture(name) });
      expect(result.isError).toBeFalsy();
      const out = result.structuredContent!;
      expect(out).toMatchObject({ format: 'drawio', tabCount: 3, elementCount: 17 });
      const doc = created[0]!;
      expect(doc.tabs.map((t) => [t.name, t.elements.length])).toEqual([
        ['Overview', 9],
        ['Detail', 8],
        ['Scratch', 0],
      ]);
      expect(doc.tabs[0]!.id).toBe(out.tabId);
      expect(new Set(doc.tabs.map((t) => t.id)).size).toBe(3);
      expect(doc.tabs.every((t) => t.templateChosen)).toBe(true);
      expect(doc.intent.mode).toBe('diagram');
      expect(out.notes).toEqual(
        expect.arrayContaining([
          'Each of the file’s 3 pages became a tab, in the file’s order.',
          expect.stringMatching(/^Changed \(2\): Shapes came in as the nearest livediagram shape/),
          expect.stringMatching(/^Left out \(\d+\): Hidden items were left out/),
        ]),
      );
    }
  });

  it('names a one-page draw.io document by the file, and its tab too', async () => {
    const { result, created } = await call({ text: drawioFile(12, true) });
    expect(result.structuredContent).toMatchObject({
      name: 'Pipeline',
      tabCount: 1,
      format: 'drawio',
    });
    expect(created[0]!.tabs[0]!.name).toBe('Pipeline');
    const labels = JSON.stringify(created[0]!.tabs[0]!.elements);
    expect(labels).toContain('Step 0');
    expect(labels).toContain('Check 9');
  });

  it('notes a draw.io file’s pictures as empty frames', async () => {
    const out = (await call({ text: drawioFixture('cloud-architecture.drawio') })).result
      .structuredContent!;
    expect(out.format).toBe('drawio');
    expect(out.notes).toContain(
      '1 picture lands as an empty picture frame: upload the picture with upload_image, then set the frame’s imageId with update_document.',
    );
  });

  it('says what is wrong with a draw.io file it cannot read, in the importer’s words', async () => {
    for (const [text, words] of [
      [
        '<mxfile><diagram name="Broken">not base64 at all</diagram></mxfile>',
        "Page 'Broken' couldn't be decoded.",
      ],
      ['<mxfile></mxfile>', 'This draw.io file has no pages.'],
      ['<mxfile><diagram>', "This isn't a draw.io file"],
      ['<!DOCTYPE mxfile [<!ENTITY a "aaaa">]><mxfile>&a;</mxfile>', "This isn't a draw.io file"],
      [`<mxfile>${'<a>'.repeat(300)}`, 'nests it deeper, than a draw.io diagram does'],
    ] as const) {
      const { result, created } = await call({ text, format: 'drawio' });
      expect(result.isError).toBe(true);
      expect(result.content[0]!.text).toContain('Could not read the draw.io file: ');
      expect(result.content[0]!.text).toContain(words);
      expect(created).toEqual([]);
    }
  });

  it('refuses a compressed draw.io page that inflates past the Worker’s budget', async () => {
    // A page of spaces one byte past the budget: deflate packs it into a few kilobytes of base64.
    const spaces = new Uint8Array(IMPORT_DRAWIO_MAX_INFLATED_BYTES + 1).fill(0x20);
    const packed = deflateRawSync(spaces).toString('base64');
    const bomb = drawioFile(1, false).replace(/<mxGraphModel[\s\S]*<\/mxGraphModel>/, packed);
    expect(bomb.length).toBeLessThan(100_000);
    const { result } = await call({ text: bomb });
    expect(result.content[0]!.text).toBe(DRAWIO_TOO_LARGE);
  });

  it('makes a document from PlantUML, named or sniffed, its skipped lines counted in notes', async () => {
    const text =
      '@startuml\ntitle Login\nactor User\nUser -> Api: sign in\n== later ==\nApi --> User: ok\n@enduml';
    for (const args of [{ text }, { text, format: 'plantuml' }]) {
      const { result, created } = await call(args);
      expect(result.isError).toBeFalsy();
      expect(result.structuredContent).toMatchObject({ format: 'plantuml', name: 'Login' });
      expect(result.structuredContent!.notes).toEqual([
        'Lines livediagram does not draw from PlantUML yet, skipped: “== later ==” (1 in all).',
      ]);
      expect(JSON.stringify(created[0]!.tabs[0]!.elements)).toContain('sign in');
    }
  });

  it('draws a PlantUML class, component and activity diagram', async () => {
    for (const [body, label] of [
      ['class Order {\n +id : UUID\n}\nOrder <|-- BigOrder', 'BigOrder'],
      ['[Web] --> [Api] : calls', 'calls'],
      ['start\n:Check stock;\nif (Ok?) then (yes)\n:Ship;\nendif\nstop', 'Check stock'],
    ]) {
      const { result, created } = await call({ text: `@startuml\n${body}\n@enduml` });
      expect(result.isError).toBeFalsy();
      expect(JSON.stringify(created[0]!.tabs[0]!.elements)).toContain(label);
    }
  });

  it('refuses PlantUML with nothing to draw, or a kind it does not read, and writes nothing', async () => {
    for (const [text, words] of [
      ['@startuml\n@enduml', 'Could not read the PlantUML: The PlantUML text holds no diagram.'],
      ['@startmindmap\n* root\n@endmindmap', 'Could not read the PlantUML: PlantUML @startmindmap'],
    ]) {
      const { result, created } = await call({ text });
      expect(result.isError).toBe(true);
      expect(result.content[0]!.text).toContain(words);
      expect(created).toEqual([]);
    }
  });

  it('says what is wrong with text it cannot read, and writes nothing', async () => {
    const bad = await call({ text: '{"type":"excalidraw","elements":[' });
    expect(bad.result.content[0]!.text).toBe(
      "Could not read the Excalidraw file: This Excalidraw scene isn't valid JSON.",
    );
    const mermaid = await call({ text: 'pie title Pets\n "Dogs" : 3' });
    expect(mermaid.result.isError).toBe(true);
    expect(mermaid.result.content[0]!.text).toMatch(/^Could not read the Mermaid/);
    const blank = await call({ text: '   ' });
    expect(blank.result.content[0]!.text).toBe('The text is empty: pass the diagram as text.');
    expect([...bad.created, ...mermaid.created, ...blank.created]).toEqual([]);
  });

  it('refuses a drawing past what a tab holds, in the landing’s words', async () => {
    const b = excalidrawBuilder();
    const many = Array.from({ length: MAX_ELEMENTS_PER_TAB + 1 }, (_, i) =>
      b.rectangle({ x: i, y: 0 }),
    );
    const read = await importedTabs(excalidrawText(many), 'excalidraw', 't');
    expect(read).toEqual({ ok: false, error: expect.stringContaining('elements a tab can hold') });
  });
});
