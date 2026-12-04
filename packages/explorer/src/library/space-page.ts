'use client';

// What a space's Assets kind needs (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): the space's
// hosts, and whether the person is in it (a team they are not in shows the team's not-found card). The space's page
// around it names the space.

import { useExplorer } from '../explorer/context';
import { useSpaceHosts } from './context';
import type { SpaceLibraryHosts } from './types';

export type SpacePage = { member: boolean; hosts: SpaceLibraryHosts };

export function useSpacePage(team: string | null): SpacePage {
  const { teams } = useExplorer();
  const hosts = useSpaceHosts(team);
  return { member: team === null || teams.some((t) => t.id === team), hosts };
}
