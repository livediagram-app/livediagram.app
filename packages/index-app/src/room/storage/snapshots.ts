// A room's snapshots (liveworkspace/docs/specs/014-snapshots/snapshots.md; liveworkspace/docs/specs/002-architecture/
// architecture.md "One room, five products"): the parts of every room's door onto @liveworkspace/snapshots that are
// the same in each. Which requests are the item's, who may use them, what a revert writes back, and when a take is a
// person's (Snapshot Taken). The product wires them to the snapshots kit, its file and its tab writes.

/** `/api/<collection>/<itemId>/...`: the item's id and the path after it, or null for a request about no item. The
 *  segments are read by index and the rest as a slice: the API drift test's sweep follows which segments a request
 *  reads, and a rest pattern reads them all. */
export function snapshotRouteOf(
  segments: readonly string[],
  collection: string,
): { itemId: string; rest: string[] } | null {
  const itemId = segments[2];
  if (segments[0] !== 'api' || segments[1] !== collection || !itemId) return null;
  return { itemId, rest: segments.slice(3) };
}

/** Editors of the whole item: a tab-scoped link, a workbench embed and a Participant or Viewer see nothing, and an
 *  API token is refused before anything is read. */
export async function snapshotCallerOf<Person>(opts: {
  token: boolean;
  owner: string | null;
  // A workbench session (a product without them passes false).
  workbench: boolean;
  mayEdit: () => Promise<boolean>;
  person: (owner: string) => Promise<Person>;
}): Promise<{ token: boolean; mayUse: boolean; person: Person | null }> {
  const { owner } = opts;
  const mayUse = owner !== null && !opts.workbench && (await opts.mayEdit());
  return {
    token: opts.token,
    mayUse,
    person: mayUse && owner !== null ? await opts.person(owner) : null,
  };
}

/** Snapshot Taken: a person's take (`POST .../snapshots` answered 201), never a rule's own or a revert's safety
 *  snapshot. */
export const isSnapshotTaken = (
  rest: readonly string[],
  request: Request,
  answer: { status: number },
): boolean =>
  rest.length === 1 &&
  rest[0] === 'snapshots' &&
  request.method.toUpperCase() === 'POST' &&
  answer.status === 201;

/** The item's export as a snapshot's text, null for an item not started. */
export const snapshotTextOf = (
  file: { status: 'ok'; body: string | Uint8Array } | { status: string },
): string | null => {
  if (file.status !== 'ok' || !('body' in file)) return null;
  return typeof file.body === 'string' ? file.body : new TextDecoder().decode(file.body);
};

/** A snapshot's tabs as a revert writes them back in place: each tab's id kept, so links, comments and history still
 *  point at it. A product whose tabs have no folder hue carries none. */
export function revertedTabsOf<Body extends object, Conn>(
  tabs: readonly {
    id: string;
    name: string;
    data: string;
    folder: string | null;
    folderColor?: string | null;
    connection?: Conn | null;
  }[],
): {
  tab: Body & { id: string; name: string };
  folder: string | null;
  folderColor?: string | null;
  connection: Conn | null | undefined;
}[] {
  return tabs.map((t) => ({
    tab: { ...(JSON.parse(t.data) as Body), id: t.id, name: t.name },
    folder: t.folder,
    ...('folderColor' in t ? { folderColor: t.folderColor ?? null } : {}),
    connection: t.connection,
  }));
}
