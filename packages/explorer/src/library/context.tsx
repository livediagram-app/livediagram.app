'use client';

// The host's Library and imports (./types), read by the sidebar, the panes, the menus and the panel. Apart from the
// core context so a host without any of it costs nothing: the defaults are empty.

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { LibraryHostProps, SpaceLibraryHosts } from './types';

export type LibraryHost = LibraryHostProps & { history: boolean };

const NONE: LibraryHost = { history: true };
const Ctx = createContext<LibraryHost>(NONE);

export function useLibraryHost(): LibraryHost {
  return useContext(Ctx);
}

export function LibraryHostProvider({
  gallery,
  shapeLibraries,
  walkthroughs,
  imports,
  itemMenu,
  spaces,
  history = true,
  children,
}: LibraryHostProps & { children: ReactNode }) {
  const value = useMemo<LibraryHost>(
    () => ({ gallery, shapeLibraries, walkthroughs, imports, itemMenu, spaces, history }),
    [gallery, shapeLibraries, walkthroughs, imports, itemMenu, spaces, history],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** One space's Library pages (team null: My Work's): the host's `spaces`, or, without it, My Work's are the host's
 *  own and a team has none. */
export function spaceHostsOf(host: LibraryHostProps, team: string | null): SpaceLibraryHosts {
  if (host.spaces) return host.spaces(team);
  if (team !== null) return {};
  return {
    ...(host.gallery ? { gallery: host.gallery } : {}),
    ...(host.walkthroughs ? { walkthroughs: host.walkthroughs } : {}),
    ...(host.shapeLibraries ? { shapeLibraries: host.shapeLibraries } : {}),
  };
}

/** The open space's Library pages, for a page drawn inside it. */
export function useSpaceHosts(team: string | null): SpaceLibraryHosts {
  const host = useLibraryHost();
  return useMemo(() => spaceHostsOf(host, team), [host, team]);
}
