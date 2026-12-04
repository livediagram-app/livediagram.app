import { describe, expect, it } from 'vitest';
import { newModelPage, type Tab } from '@livedesign/design';
import type { Part } from '@livedesign/model-engine';
import { applyRoomOpToTabs } from './room-op-apply';
import { tabBroadcastOps } from './tab-broadcast-ops';

// docs/specs/032-model/model-pages.md "Collaboration".

const part = (id: string, over: Partial<Part> = {}): Part => ({
  id,
  shape: 'box',
  size: [20, 20, 20],
  at: [0, 0, 0],
  colour: '#3b82f6',
  ...over,
});
const tab = (over: Partial<Tab> = {}): Tab => ({
  id: 't1',
  name: 'Tab 1',
  elements: [],
  pages: [newModelPage('m')],
  ...over,
});

describe('model room ops', () => {
  it('applies a peer’s part changes, keeping parts it did not touch', () => {
    const mine = tab({ models: { m: { parts: [part('a'), part('b')] } } });
    const next = applyRoomOpToTabs([mine], {
      kind: 'model',
      tabId: 't1',
      pageId: 'm',
      ops: [
        { op: 'put', part: part('b', { hole: true }) },
        { op: 'plate', plate: 'h2d' },
      ],
    });
    expect(next[0]!.models!.m).toEqual({
      parts: [part('a'), part('b', { hole: true })],
      plate: 'h2d',
    });
  });

  it('starts a model for a page that has none, and removes one', () => {
    const next = applyRoomOpToTabs([tab()], {
      kind: 'model',
      tabId: 't1',
      pageId: 'm',
      ops: [{ op: 'put', part: part('a') }],
    });
    expect(next[0]!.models!.m!.parts).toHaveLength(1);
    const gone = applyRoomOpToTabs(next, {
      kind: 'model',
      tabId: 't1',
      pageId: 'm',
      removed: true,
    });
    expect(gone[0]!.models).toBeUndefined();
  });

  it('ignores malformed ops, a page that is not there, and another tab', () => {
    const tabs = [tab({ models: { m: { parts: [part('a')] } } })];
    const bad = { kind: 'model', tabId: 't1', pageId: 'm', ops: [{ op: 'nope' }] } as never;
    expect(applyRoomOpToTabs(tabs, bad)).toBe(tabs);
    expect(
      applyRoomOpToTabs(tabs, {
        kind: 'model',
        tabId: 't1',
        pageId: 'x',
        ops: [{ op: 'remove', id: 'a' }],
      }),
    ).toBe(tabs);
    expect(
      applyRoomOpToTabs(tabs, {
        kind: 'model',
        tabId: 't9',
        pageId: 'm',
        ops: [{ op: 'remove', id: 'a' }],
      }),
    ).toBe(tabs);
  });

  it('broadcasts a local model change as model ops, never in the tab meta', () => {
    const before = tab({ models: { m: { parts: [part('a')] } } });
    const after = tab({ models: { m: { parts: [part('a', { at: [5, 0, 0] })] } } });
    const ops = tabBroadcastOps(before, after);
    expect(ops.some((o) => o.kind === 'model')).toBe(true);
    for (const o of ops) expect(JSON.stringify(o)).not.toContain('"models"');
  });
});
