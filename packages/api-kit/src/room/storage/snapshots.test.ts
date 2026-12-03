import { describe, expect, it, vi } from 'vitest';
import {
  isSnapshotTaken,
  revertedTabsOf,
  snapshotCallerOf,
  snapshotRouteOf,
  snapshotTextOf,
} from './snapshots';

describe('snapshotRouteOf', () => {
  it("answers the item's id and the path after it, or null for another path", () => {
    expect(snapshotRouteOf(['api', 'documents', 'doc', 'snapshots'], 'documents')).toEqual({
      itemId: 'doc',
      rest: ['snapshots'],
    });
    expect(snapshotRouteOf(['api', 'designs', 'doc'], 'documents')).toBeNull();
    expect(snapshotRouteOf(['api', 'documents'], 'documents')).toBeNull();
    expect(snapshotRouteOf(['web', 'documents', 'doc'], 'documents')).toBeNull();
  });
});

describe('snapshotCallerOf', () => {
  const base = {
    token: false,
    owner: 'u1',
    workbench: false,
    person: async (o: string) => ({ id: o }),
  };

  it('lets an Editor of the whole item use them, naming them', async () => {
    expect(await snapshotCallerOf({ ...base, mayEdit: async () => true })).toEqual({
      token: false,
      mayUse: true,
      person: { id: 'u1' },
    });
  });

  it('refuses nobody, a workbench session and a caller who may not edit, without asking who they are', async () => {
    const mayEdit = vi.fn(async () => true);
    expect(await snapshotCallerOf({ ...base, owner: null, mayEdit })).toMatchObject({
      mayUse: false,
      person: null,
    });
    expect(await snapshotCallerOf({ ...base, workbench: true, mayEdit })).toMatchObject({
      mayUse: false,
    });
    expect(mayEdit).not.toHaveBeenCalled();
    expect(await snapshotCallerOf({ ...base, token: true, mayEdit: async () => false })).toEqual({
      token: true,
      mayUse: false,
      person: null,
    });
  });
});

describe('isSnapshotTaken', () => {
  const post = new Request('https://example.com/', { method: 'post' });
  it('is a POST to the snapshots answered 201, and nothing else', () => {
    expect(isSnapshotTaken(['snapshots'], post, { status: 201 })).toBe(true);
    expect(isSnapshotTaken(['snapshots'], post, { status: 403 })).toBe(false);
    expect(isSnapshotTaken(['snapshots', 's1'], post, { status: 201 })).toBe(false);
    expect(isSnapshotTaken(['tabs'], post, { status: 201 })).toBe(false);
    expect(
      isSnapshotTaken(['snapshots'], new Request('https://example.com/'), { status: 201 }),
    ).toBe(false);
  });
});

describe('snapshotTextOf', () => {
  it("answers the file's text, decoding bytes, and null for an item not started", () => {
    expect(snapshotTextOf({ status: 'ok', body: 'text' })).toBe('text');
    expect(snapshotTextOf({ status: 'ok', body: new TextEncoder().encode('bytes') })).toBe('bytes');
    expect(snapshotTextOf({ status: 'not_found' })).toBeNull();
  });
});

describe('revertedTabsOf', () => {
  it("keeps each tab's id, and its folder hue only where the product's tabs carry one", () => {
    const tab = { id: 't1', name: 'One', data: '{"elements":[]}', folder: 'F', connection: null };
    expect(revertedTabsOf([{ ...tab, folderColor: undefined }])).toEqual([
      {
        tab: { elements: [], id: 't1', name: 'One' },
        folder: 'F',
        folderColor: null,
        connection: null,
      },
    ]);
    expect(revertedTabsOf([tab])).toEqual([
      { tab: { elements: [], id: 't1', name: 'One' }, folder: 'F', connection: null },
    ]);
  });
});
