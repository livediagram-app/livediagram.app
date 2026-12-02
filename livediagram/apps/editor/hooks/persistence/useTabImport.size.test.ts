// @vitest-environment jsdom

// Every Import format's picked file has a cap, and a file past it is refused before it is read
// (docs/specs/020-import-export/README.md "File types"): reading a huge file would hang the tab first.

import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livediagram/document';
import { EXCALIDRAW_MAX_SCENE_CHARS } from '@livediagram/board-scene/excalidraw/envelope';
import { IMPORT_FILE_MAX_BYTES, type ImportFileFormat } from '@/lib/import-file-types';
import { useTabImport } from './useTabImport';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

function setup() {
  let tabs: Tab[] = [{ id: 't1', name: 'Plan', elements: [] }];
  const deps = {
    tabs,
    ownerId: 'owner-1',
    documentId: 'doc-1',
    createTab: (name: string): Tab => ({ id: crypto.randomUUID(), name, elements: [] }),
    markTabLoaded: vi.fn(),
    activeId: 't1',
    commitTabs: vi.fn((f: (ts: Tab[]) => Tab[]) => void (tabs = f(tabs))),
    setSelectedId: vi.fn(),
    setEditingId: vi.fn(),
    setFormatSourceId: vi.fn(),
    setImportError: vi.fn(),
    requestFit: vi.fn(),
    importScene: vi.fn(),
  };
  const { result } = renderHook(() => useTabImport(deps));
  return { api: result.current, deps };
}

// A file that claims `size` bytes, and counts every read of it.
function fileOf(name: string, size: number) {
  const file = new File([''], name);
  Object.defineProperty(file, 'size', { value: size });
  const text = vi.spyOn(file, 'text');
  const bytes = vi.spyOn(file, 'arrayBuffer');
  return { file, reads: () => text.mock.calls.length + bytes.mock.calls.length };
}

// Pick `file` in the next file input the picker opens.
function choose(file: File) {
  const create = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    const el = create(tag);
    if (tag === 'input') {
      el.click = () => {
        Object.defineProperty(el, 'files', { value: [file] });
        void (el as HTMLInputElement).onchange?.(new Event('change'));
      };
    }
    return el;
  });
}

afterEach(() => vi.restoreAllMocks());

const CASES: [ImportFileFormat, string, string][] = [
  ['json', 'tab.json', '50 MB'],
  ['markdown', 'notes.md', '5 MB'],
  ['mermaid', 'flow.mmd', '5 MB'],
  ['excalidraw', 'scene.excalidraw', '64 MB'],
  ['drawio', 'big.drawio', '50 MB'],
  ['visio', 'big.vsdx', '50 MB'],
  ['bpmn', 'big.bpmn', '5 MB'],
];

describe('a picked import file past its cap', () => {
  it.each(CASES)('%s: refused unread, the tab left as it was', async (format, name, limit) => {
    const { api, deps } = setup();
    const big = fileOf(name, IMPORT_FILE_MAX_BYTES[format] + 1);
    choose(big.file);
    expect(await api.importIntoActiveTab(format)).toEqual({
      status: 'error',
      error: `This file is too large to import (the limit is ${limit}).`,
    });
    expect(big.reads()).toBe(0);
    expect(deps.commitTabs).not.toHaveBeenCalled();
  });

  it('infrastructure says so in its own words', async () => {
    const { api } = setup();
    const big = fileOf('wrangler.toml', IMPORT_FILE_MAX_BYTES.infra + 1);
    choose(big.file);
    const outcome = await api.importIntoActiveTab('infra');
    expect(outcome.status === 'error' && outcome.error).toMatch(/over 1 MB/);
    expect(big.reads()).toBe(0);
  });

  it("Excalidraw's file cap is its scene cap", () => {
    expect(IMPORT_FILE_MAX_BYTES.excalidraw).toBe(EXCALIDRAW_MAX_SCENE_CHARS);
  });
});

describe('a picked import file within its cap', () => {
  it('a Markdown file is read and lands', async () => {
    const { api, deps } = setup();
    choose(new File(['# Plan\n- One\n- Two\n'], 'plan.md'));
    expect((await api.importIntoActiveTab('markdown')).status).not.toBe('error');
    expect(deps.commitTabs).toHaveBeenCalledOnce();
  });

  it('a draw.io file is read once, as bytes, not as text first', async () => {
    const { api, deps } = setup();
    const xml =
      '<mxfile><diagram name="P"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
      '<mxCell id="a" value="A" vertex="1" parent="1"><mxGeometry x="0" y="0" width="80" height="40" as="geometry"/></mxCell>' +
      '</root></mxGraphModel></diagram></mxfile>';
    const file = new File([xml], 'p.drawio');
    const text = vi.spyOn(file, 'text');
    choose(file);
    expect((await api.importIntoActiveTab('drawio')).status).not.toBe('error');
    expect(text).not.toHaveBeenCalled();
    expect(deps.commitTabs).toHaveBeenCalledOnce();
  });
});
