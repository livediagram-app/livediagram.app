'use client';

// What a space's Library page needs (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Library pages"):
// the space's hosts, whether the person is in it (a team they are not in shows the team's not-found card), and the
// back bar naming the space over the page ("Design Team" over "Image Gallery").

import { useExplorer } from '../explorer/context';
import type { Crumb } from '../explorer/PaneHeader';
import { SIDEBAR_LABELS } from '../views';
import { useSpaceHosts } from './context';
import type { SpaceLibraryHosts } from './types';

export type SpacePage = { member: boolean; hosts: SpaceLibraryHosts; crumbs: Crumb[] };

export function useSpacePage(team: string | null, title: string): SpacePage {
  const { teams, navigate } = useExplorer();
  const hosts = useSpaceHosts(team);
  const space = team === null ? null : teams.find((t) => t.id === team);
  return {
    member: team === null || space !== undefined,
    hosts,
    crumbs: [
      {
        name: space ? space.name : SIDEBAR_LABELS.myWork,
        onClick: () => navigate(team === null ? { kind: 'all' } : { kind: 'team', id: team }),
      },
      { name: title },
    ],
  };
}
