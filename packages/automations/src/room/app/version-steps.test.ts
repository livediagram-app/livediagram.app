import { describe, expect, it, vi } from 'vitest';
import type { ItemActionContext, ItemActionRunner } from '../item/kit';

const queued = vi.hoisted(() => [] as unknown[]);
vi.mock('./host', async (original) => ({
  ...(await original<typeof import('./host')>()),
  queueEvent: (_host: unknown, event: unknown) => {
    queued.push(event);
    return true;
  },
}));

const {
  VERSION_GONE,
  namedVersionsOf,
  namesFullWords,
  personWho,
  queueVersionEvent,
  ruleWho,
  versionStepRunners,
} = await import('./version-steps');

const KINDS = {
  named: 'version_named',
  restored: 'version_restored',
  nameData: 'version.name',
  nameStep: 'name_version',
  restoreStep: 'restore_version',
  refField: 'version',
};

const ctx = (over: Partial<ItemActionContext> = {}): ItemActionContext =>
  ({
    rule: { name: 'Weekly' },
    source: { role: 'automation', rule: 'r1', chain: 2 },
    outline: { tabs: [{ id: 't1', name: 'Letter' }] },
    tab: { id: 't1', name: 'Letter', url: '' },
    fill: (text: string) => text.replace('{{x}}', 'filled'),
    ...over,
  }) as unknown as ItemActionContext;

type Doc = { tabs: { id: string }[] };
type Version = { name: string | null };

function runners(over: Partial<Parameters<typeof versionStepRunners<Doc, Version>>[0]> = {}) {
  const asked: unknown[] = [];
  const input = {
    kinds: KINDS,
    namedMax: 50,
    truncateName: (name: string) => name.slice(0, 10),
    nameCurrent: vi.fn(async (i: { author: () => unknown; who: () => unknown }) => {
      asked.push({ author: i.author(), who: i.who() });
      return { ok: true as const };
    }),
    readDocument: async (): Promise<Doc | null> => ({ tabs: [{ id: 't1' }] }),
    readVersion: async (_tab: string, id: string): Promise<Version | null> =>
      id === 'v1' ? { name: 'First' } : id === 'u1' ? { name: null } : null,
    versionName: (v: Version) => v.name,
    restore: vi.fn(async () => ({ status: 200 as const, body: { restored: { rev: 2 } } })),
    ...over,
  };
  const run = versionStepRunners<Doc, Version>(input);
  return {
    input,
    asked,
    name: run['name_version'] as ItemActionRunner,
    restore: run['restore_version'] as ItemActionRunner,
  };
}

describe('the version events', () => {
  it('queues Version Named and Version Restored with the name, and who did it', () => {
    queued.length = 0;
    const who = ruleWho(ctx());
    queueVersionEvent({}, KINDS, 'named', { tab: 't1', version: 'v1', name: 'First', who });
    queueVersionEvent({}, KINDS, 'restored', { tab: 't1', version: 'v2', name: null, who });
    expect(queued).toMatchObject([
      { kind: 'version_named', tab: 't1', data: { 'version.name': 'First' }, rule: 'r1', chain: 2 },
      { kind: 'version_restored', data: { 'version.name': '' } },
    ]);
    expect((queued[0] as { id: string }).id).toMatch(/^version_named:v1:\d+$/);
    expect(who.by.name).toContain('Weekly');
  });

  it("names a person as an editor and a token's write as an agent", () => {
    const ana = { id: 'a', name: 'Ana', color: '#111' };
    expect(personWho(ana, null)).toEqual({ by: ana, role: 'editor' });
    expect(personWho(ana, { name: 'Bot' })).toMatchObject({ by: { name: 'Bot' }, role: 'agent' });
  });
});

describe('Name This Version', () => {
  it("names the run's tab, as Automation, with the name filled and kept to the app's length", async () => {
    const r = runners();
    expect(
      await r.name({ kind: 'name_version', tab: 'run', name: ' {{x}} and more ' }, ctx()),
    ).toEqual({
      ok: true,
      text: 'Named the current version of Letter “filled and”',
    });
    expect(r.input.nameCurrent).toHaveBeenCalledWith(
      expect.objectContaining({ tabId: 't1', name: 'filled and' }),
    );
    expect(r.asked[0]).toMatchObject({ who: { rule: 'r1', chain: 2 } });
  });

  it('refuses no run tab, a tab that is gone and a name that comes out empty', async () => {
    const r = runners();
    expect(await r.name({ tab: 'run', name: 'x' } as never, ctx({ tab: null }))).toEqual({
      ok: false,
      text: 'This run has no tab to name',
    });
    expect(await r.name({ tab: 'gone', name: 'x' } as never, ctx())).toMatchObject({
      ok: false,
      gone: { kind: 'tab', id: 'gone' },
    });
    expect(await r.name({ tab: 't1', name: '   ' } as never, ctx())).toMatchObject({ ok: false });
    expect(r.input.nameCurrent).not.toHaveBeenCalled();
  });

  it("says why the route refused: full, busy, or the tab gone; a tab outside the outline is 'the tab'", async () => {
    for (const [reason, text] of [
      ['too_many_names', namesFullWords(50)],
      ['tab_busy', 'The tab kept changing'],
      ['not_found', 'The tab is gone'],
    ] as const) {
      const r = runners({ nameCurrent: vi.fn(async () => ({ ok: false as const, reason })) });
      expect(await r.name({ tab: 't1', name: 'x' } as never, ctx())).toMatchObject({
        ok: false,
        text,
      });
    }
    const r = runners();
    const outline = { tabs: [{ id: 't2', name: 'Other' }] };
    expect(
      await r.name({ tab: 't2', name: 'x' } as never, ctx({ outline } as never)),
    ).toMatchObject({ ok: true });
    expect(
      await r.name(
        { tab: 't9', name: 'x' } as never,
        ctx({ outline: { tabs: [{ id: 't9' }] } } as never),
      ),
    ).toEqual({ ok: true, text: 'Named the current version of the tab “x”' });
  });
});

describe('Restore a Version', () => {
  const step = (version: string, tab = 't1') =>
    ({ kind: 'restore_version', tab, version }) as never;

  it('restores a named version, or says the tab already matched it', async () => {
    expect(await runners().restore(step('v1'), ctx())).toEqual({
      ok: true,
      text: 'Restored Letter to “First”',
    });
    const same = runners({
      restore: vi.fn(async () => ({ status: 200 as const, body: { restored: null } })),
    });
    expect(await same.restore(step('v1'), ctx())).toEqual({
      ok: true,
      text: 'Letter already matched “First”',
    });
  });

  it('refuses an item or tab that is gone, and a version gone, unnamed or never named', async () => {
    expect(
      await runners({ readDocument: async () => null }).restore(step('v1'), ctx()),
    ).toMatchObject({
      gone: { kind: 'tab', id: 't1' },
    });
    const r = runners();
    expect(await r.restore(step('v1', 'gone'), ctx())).toMatchObject({ gone: { kind: 'tab' } });
    for (const id of ['', 'u1', 'nope'])
      expect(await r.restore(step(id), ctx())).toMatchObject({
        ok: false,
        text: VERSION_GONE,
        gone: { kind: 'version', id },
      });
    expect(r.input.restore).not.toHaveBeenCalled();
  });

  it('says why the route refused: gone, too large, or busy', async () => {
    for (const [status, text] of [
      [404, VERSION_GONE],
      [413, 'That version no longer fits a tab'],
      [409, 'The tab kept changing'],
    ] as const) {
      const r = runners({ restore: vi.fn(async () => ({ status, body: {} })) });
      expect(await r.restore(step('v1'), ctx())).toMatchObject({ ok: false, text });
    }
  });
});

describe('namedVersionsOf', () => {
  it('asks in chunks, both lists bound, and keeps what comes back', async () => {
    const bound: unknown[][] = [];
    const db = {
      prepare: () => ({
        bind: (...values: unknown[]) => {
          bound.push(values);
          return {
            all: async <T>() =>
              ({ results: values.slice(0, 1).map((id) => ({ id })) }) as unknown as {
                results?: T[];
              },
          };
        },
      }),
    };
    const ids = Array.from({ length: 45 }, (_, i) => `v${i}`);
    const held = await namedVersionsOf(db, ids);
    expect(bound.map((b) => b.length)).toEqual([80, 10]);
    expect([...held]).toEqual(['v0', 'v40']);
    const none = { prepare: () => ({ bind: () => ({ all: async () => ({}) }) }) };
    expect((await namedVersionsOf(none, ['a'])).size).toBe(0);
    expect((await namedVersionsOf(none, [])).size).toBe(0);
  });
});
