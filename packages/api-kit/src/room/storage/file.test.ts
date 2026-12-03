import { describe, expect, it, vi } from 'vitest';
import { copiedRulesOf, envelopeTabOfRow, exportRoomFile, readFileTabs } from './file';

const row = (over: Record<string, unknown> = {}) => ({
  id: 't1',
  name: 'One',
  folder: null as string | null,
  folder_color: null as string | null,
  data: JSON.stringify({ elements: [{ id: 'e' }], folder: 'stale', folderColor: 'red' }),
  connection: null as string | null,
  ...over,
});

describe('envelopeTabOfRow', () => {
  const opts = { migrate: (body: object) => body, folderColour: true, connection: () => null };

  it('carries the body with its id and name, the stale folder fields left behind', () => {
    expect(envelopeTabOfRow(row(), opts)).toEqual({
      elements: [{ id: 'e' }],
      id: 't1',
      name: 'One',
    });
  });

  it("carries the folder and its hue, the elements as the file freezes them, and the tab's connection", () => {
    const tab = envelopeTabOfRow(row({ folder: 'F', folder_color: 'blue', connection: 'c' }), {
      ...opts,
      elements: (elements) => elements.map(() => ({ id: 'frozen' })),
      connection: (stored) => (stored ? { id: stored } : null),
    });
    expect(tab).toEqual({
      elements: [{ id: 'frozen' }],
      id: 't1',
      name: 'One',
      folder: 'F',
      folderColor: 'blue',
      connection: { id: 'c' },
    });
  });

  it('carries no hue for a hue it does not know, nor where the product has none', () => {
    expect(envelopeTabOfRow(row({ folder: 'F', folder_color: 'nope' }), opts)).not.toHaveProperty(
      'folderColor',
    );
    // A product without folder hues leaves the body as it was.
    expect(
      envelopeTabOfRow(row({ folder: 'F', folder_color: 'blue' }), {
        ...opts,
        folderColour: false,
      }),
    ).toMatchObject({ folder: 'F', folderColor: 'red' });
  });
});

describe('exportRoomFile', () => {
  const opts = {
    ifVersion: null,
    rows: async () => [row()],
    tab: (r: ReturnType<typeof row>) => r.id,
    body: (meta: { name: string }, tabs: string[], head: { savedAt: number }) =>
      `${meta.name}:${tabs.join(',')}:${head.savedAt}`,
    contentType: 'application/json',
  };

  it('answers the file, unchanged for the last save the caller holds, and not_found for an item not started', async () => {
    const head = async () => ({ meta: { name: 'Doc' }, savedAt: 9 });
    expect(await exportRoomFile({ ...opts, head })).toEqual({
      status: 'ok',
      body: 'Doc:t1:9',
      contentType: 'application/json',
      version: 9,
    });
    const rows = vi.fn(opts.rows);
    expect(await exportRoomFile({ ...opts, head, rows, ifVersion: 9 })).toEqual({
      status: 'unchanged',
      version: 9,
    });
    expect(rows).not.toHaveBeenCalled();
    expect(
      await exportRoomFile({ ...opts, head: async () => ({ meta: null, savedAt: 0 }) }),
    ).toEqual({
      status: 'not_found',
    });
  });
});

type T = { id: string; name: string; elements: { id: string }[]; rev?: number };
const isTab = (t: unknown): t is T => typeof t === 'object' && t !== null && 'elements' in t;
const read = (tabs: object[], over: Record<string, unknown> = {}) =>
  readFileTabs<{ folder?: unknown; folderColor?: unknown }, T, { id: string }>(tabs, {
    migrate: (incoming) => incoming,
    isValid: isTab,
    rowFields: ['rev', 'folder', 'folderColor', 'connection'],
    folderColour: true,
    maxTabBytes: 200,
    byteLength: (text) => text.length,
    refused: vi.fn(),
    name: (name) => name.trim(),
    elementCount: (tab) => tab.elements.length,
    connection: (incoming) => (incoming as { connection?: { id: string } }).connection,
    ...over,
  });

describe('readFileTabs', () => {
  it("lands each tab in order, its body without the row's fields, its folder trimmed and its hue known", () => {
    const answer = read([
      {
        id: 'a',
        name: ' A ',
        elements: [{ id: 'e' }],
        rev: 3,
        folder: ' F ',
        folderColor: 'blue',
        connection: { id: 'c' },
      },
      { id: 'b', name: '', elements: [], folder: '  ', folderColor: 'blue' },
    ]);
    expect(answer).toEqual({
      ok: true,
      tabs: [
        {
          id: 'a',
          name: 'A',
          orderIndex: 0,
          folder: 'F',
          folderColor: 'blue',
          data: '{"elements":[{"id":"e"}]}',
          elementCount: 1,
          connection: { id: 'c' },
        },
        {
          id: 'b',
          name: 'Untitled',
          orderIndex: 1,
          folder: null,
          folderColor: null,
          data: '{"elements":[]}',
          elementCount: 0,
          connection: null,
        },
      ],
    });
  });

  it("stores the elements as the product does, and no hue where the product's tabs have none", () => {
    const answer = read(
      [{ id: 'a', name: 'A', elements: [{ id: 'e' }], folder: 'F', folderColor: 'pink' }],
      {
        elements: () => [],
        folderColour: false,
      },
    );
    expect(answer.ok && answer.tabs[0]).toMatchObject({ data: '{"elements":[]}' });
    expect(answer.ok && answer.tabs[0]).not.toHaveProperty('folderColor');
  });

  it('refuses a malformed tab, and one past the tab cap with its log line', () => {
    expect(read([{ id: 'a' }])).toEqual({ ok: false, failure: 'invalid_file' });
    const refused = vi.fn();
    const big = { id: 'a', name: 'A', elements: [{ id: 'x'.repeat(300) }] };
    expect(read([big], { refused })).toEqual({ ok: false, failure: 'too_large' });
    expect(refused).toHaveBeenCalledWith('a', expect.any(Number));
  });
});

describe('copiedRulesOf', () => {
  it("carries a copy's rules with its tabs' ids, and none for a revert or a file without rules", () => {
    const ids = new Map([['old', 'new']]);
    expect(copiedRulesOf(ids, [{ id: 'r' }])).toEqual({
      rules: [{ id: 'r' }],
      tabs: [['old', 'new']],
    });
    expect(copiedRulesOf(null, [{ id: 'r' }])).toBeNull();
    expect(copiedRulesOf(ids, [])).toBeNull();
    expect(copiedRulesOf(ids, undefined)).toBeNull();
  });
});
