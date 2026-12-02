'use client';

// Where a space's tabs go (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): the hooks the space's
// page and the team page read up front, apart from the tab bar (SpaceTabs), which loads from its own chunk.

import { useMemo } from 'react';
import type { TrashSpace } from '../../drag/drag';
import { useLibraryHost } from '../../library/context';
import { useExplorer } from '../context';
import {
  assetKindsOf,
  assetsViewOf,
  filesViewOf,
  teamOfSpace,
  trashViewOf,
  type AssetKind,
  type SpaceTab,
} from './space';

/** The Assets kinds a space offers (none: no Assets tab). */
export function useAssetKinds(space: TrashSpace): AssetKind[] {
  const host = useLibraryHost();
  const key = 'offline' in space ? 'offline' : (space.team ?? '');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `space`, a fresh object each render.
  return useMemo(() => assetKindsOf(host, space), [host, key]);
}

/** Goes to one of a space's own tabs (Files, Assets, Trash); false for a tab it doesn't own (a team's others). */
export function useSpaceTabNav(space: TrashSpace): (tab: SpaceTab) => boolean {
  const { navigate } = useExplorer();
  const kinds = useAssetKinds(space);
  return (tab) => {
    if (tab === 'files') navigate(filesViewOf(space));
    else if (tab === 'trash') navigate(trashViewOf(space));
    else if (tab === 'assets') {
      const to = assetsViewOf(kinds, teamOfSpace(space));
      if (to) navigate(to);
    } else return false;
    return true;
  };
}
