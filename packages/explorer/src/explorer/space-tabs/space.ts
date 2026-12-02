// A space's tabs (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): which space a view is in, which
// tab it is, and where each tab goes. Files, Assets and Trash are every space's; a team's page adds People, Usage and
// Audit Log. Each tab is its own address, the Assets kinds and the Trash keeping the Library pages' old ones.

import type { TrashSpace } from '../../drag/drag';
import { spaceHostsOf } from '../../library/context';
import type { LibraryHostProps } from '../../library/types';
import type { ExplorerView } from '../../views';
import { LOCAL_ROW_KEY, MY_WORK, teamKey } from '../sidebar/expansion';

/** Every tab a space's page can show, in the order they are drawn. */
const SPACE_TABS = ['files', 'assets', 'trash', 'people', 'usage', 'audit'] as const;
export type SpaceTab = (typeof SPACE_TABS)[number];

export const SPACE_TAB_LABELS: Record<SpaceTab, string> = {
  files: 'Files',
  assets: 'Assets',
  trash: 'Trash',
  people: 'People',
  usage: 'Usage',
  audit: 'Audit Log',
};

/** The kinds the Assets tab switches between, in its order. */
export type AssetKind = 'gallery' | 'shape-libraries' | 'walkthroughs';

export const ASSET_LABELS: Record<AssetKind, string> = {
  gallery: 'Images',
  'shape-libraries': 'Shapes',
  walkthroughs: 'Walkthroughs',
};

const isOffline = (space: TrashSpace): space is { offline: true } => 'offline' in space;

/** The team a space is, or null for My Work and Offline. */
export function teamOfSpace(space: TrashSpace): string | null {
  return isOffline(space) ? null : space.team;
}

/** The sidebar key of a space's own row: My Work's, a team's or Offline's. */
export function spaceKeyOf(space: TrashSpace): string {
  if (isOffline(space)) return LOCAL_ROW_KEY;
  return space.team ? teamKey(space.team) : MY_WORK;
}

/** A space's Trash as a view. */
export function trashViewOf(space: TrashSpace): ExplorerView {
  if (isOffline(space)) return { kind: 'trash', offline: true };
  return space.team ? { kind: 'trash', team: space.team } : { kind: 'trash' };
}

/** A space's Files tab as a view: its root list. */
export function filesViewOf(space: TrashSpace): ExplorerView {
  if (isOffline(space)) return { kind: 'offline' };
  return space.team ? { kind: 'team', id: space.team } : { kind: 'all' };
}

/** The kinds a space's Assets tab offers: where the host keeps each one. Offline keeps none. */
export function assetKindsOf(host: LibraryHostProps, space: TrashSpace): AssetKind[] {
  if (isOffline(space)) return [];
  const hosts = spaceHostsOf(host, space.team);
  return [
    ...(hosts.gallery ? (['gallery'] as const) : []),
    ...(hosts.library || hosts.shapeLibraries ? (['shape-libraries'] as const) : []),
    ...(hosts.walkthroughs ? (['walkthroughs'] as const) : []),
  ];
}

/** An Assets kind of a space, as a view. */
export function assetViewOf(kind: AssetKind, team: string | null): ExplorerView {
  return team ? { kind, team } : { kind };
}

/** The space a view is the tab of, and which tab: a space's root list (Files), one of its Assets kinds or its Trash.
 *  Null for any other view, a folder's included (a folder's page has no tabs). A team's People, Usage and Audit Log
 *  are its team view's own tabs. */
export function spaceTabOfView(view: ExplorerView): { space: TrashSpace; tab: SpaceTab } | null {
  switch (view.kind) {
    case 'all':
      return { space: { team: null }, tab: 'files' };
    case 'team':
      return view.folderId ? null : { space: { team: view.id }, tab: view.tab ?? 'files' };
    case 'offline':
      return view.folder ? null : { space: { offline: true }, tab: 'files' };
    case 'gallery':
    case 'shape-libraries':
    case 'walkthroughs':
      return { space: { team: view.team ?? null }, tab: 'assets' };
    case 'trash':
      return {
        space: view.offline ? { offline: true } : { team: view.team ?? null },
        tab: 'trash',
      };
    default:
      return null;
  }
}

// The Assets kind last picked, in this browser (a convenience only): opening Assets from the tabs returns to it.
const ASSETS_KEY = 'liveworkspace:explorer-assets';

function readAssetKind(): AssetKind | null {
  try {
    const saved = localStorage.getItem(ASSETS_KEY);
    return saved === 'gallery' || saved === 'shape-libraries' || saved === 'walkthroughs'
      ? saved
      : null;
  } catch {
    return null;
  }
}

export function writeAssetKind(kind: AssetKind): void {
  try {
    localStorage.setItem(ASSETS_KEY, kind);
  } catch {
    // A convenience only.
  }
}

/** Where a space's Assets tab opens: the kind last picked, when this space offers it, else its first. */
export function assetsViewOf(
  kinds: readonly AssetKind[],
  team: string | null,
): ExplorerView | null {
  const saved = readAssetKind();
  const kind = saved && kinds.includes(saved) ? saved : kinds[0];
  return kind ? assetViewOf(kind, team) : null;
}

// How many a space's Files tab counts, kept for the page's life so the count stays while another tab is open (only
// the Files list reads it). Bounded by the spaces a person is in.
const filesCounts = new Map<string, number>();

/** The space's Files count: the one just read, else the last one read on this page. */
export function filesCountOf(space: TrashSpace, fresh: number | null | undefined): number | null {
  const key = spaceKeyOf(space);
  if (typeof fresh === 'number') {
    filesCounts.set(key, fresh);
    return fresh;
  }
  return filesCounts.get(key) ?? null;
}
