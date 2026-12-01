// The panel's sections as Explorer views and back (one-explorer.md "The editor's panel"): each space's Library and
// Trash open in that space's pane.
import { describe, expect, it } from 'vitest';
import { paneView, sectionOfView } from './panel-view';

describe('paneView', () => {
  it('is the space’s place, or the Library page open in its pane', () => {
    expect(paneView({ kind: 'mine' }, null)).toEqual({ kind: 'all' });
    expect(paneView({ kind: 'mine' }, 'f1')).toEqual({ kind: 'folder', id: 'f1' });
    expect(paneView({ kind: 'team', id: 't1' }, 'f2')).toEqual({
      kind: 'team',
      id: 't1',
      folderId: 'f2',
    });
    expect(paneView({ kind: 'mine' }, 'f1', 'trash')).toEqual({ kind: 'trash' });
    expect(paneView({ kind: 'team', id: 't1' }, null, 'gallery')).toEqual({
      kind: 'gallery',
      team: 't1',
    });
    expect(paneView({ kind: 'offline' }, null, 'trash')).toEqual({ kind: 'trash', offline: true });
    // Only a space has a Library.
    expect(paneView({ kind: 'archived' }, null, 'trash')).toEqual({ kind: 'archived' });
  });
});

describe('sectionOfView', () => {
  it('opens a space’s Library on its tab for its pages and its Trash', () => {
    expect(sectionOfView({ kind: 'trash' })).toEqual({
      section: { kind: 'mine' },
      folderId: null,
      libraryTab: 'trash',
    });
    expect(sectionOfView({ kind: 'trash', team: 't1' })).toEqual({
      section: { kind: 'team', id: 't1' },
      folderId: null,
      libraryTab: 'trash',
    });
    expect(sectionOfView({ kind: 'trash', offline: true })).toEqual({
      section: { kind: 'offline' },
      folderId: null,
      libraryTab: 'trash',
    });
    expect(sectionOfView({ kind: 'shape-libraries', team: 't1' })).toEqual({
      section: { kind: 'team', id: 't1' },
      folderId: null,
      libraryTab: 'shape-libraries',
    });
  });

  it('round-trips each place, and has none for a page-only view', () => {
    expect(sectionOfView({ kind: 'all' })).toEqual({ section: { kind: 'mine' }, folderId: null });
    expect(sectionOfView({ kind: 'folder', id: 'f1' })).toEqual({
      section: { kind: 'mine' },
      folderId: 'f1',
    });
    expect(sectionOfView({ kind: 'team', id: 't1' })).toEqual({
      section: { kind: 'team', id: 't1' },
      folderId: null,
    });
    expect(sectionOfView({ kind: 'archived' })).toEqual({
      section: { kind: 'archived' },
      folderId: null,
    });
    expect(sectionOfView({ kind: 'recent' })).toBeNull();
  });
});
