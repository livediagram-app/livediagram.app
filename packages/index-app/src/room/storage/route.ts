// The route an API request takes into a room (liveworkspace/docs/specs/002-architecture/architecture.md "One room,
// five products"; each product's docs/specs/015-api/api.md "Storage"). The worker resolves who is calling and the
// index's grant on the item, runs the cross-cutting gates, then hands the request and that identity to the item's
// room (`route` RPC) as plain data; the room rebuilds the route context from it and runs the product's handlers
// against its own SQLite.

/** The caller as a worker's route context holds it. A product without workbench sessions has no `workbench`. */
export type RoomRouteCaller = {
  accountUserId: string | null;
  verifiedUserId: string | null;
  accountEmail: string | null;
  resolveOwner: () => string | null;
  token?: unknown;
  workbench?: unknown;
  bearer?: string | null;
  teams?: unknown;
  grant?: unknown;
};

/** The caller as it crosses the RPC boundary: plain data, `owner` the context's resolveOwner() answer. */
export type RoomRouteIdentityOf<C extends RoomRouteCaller> = {
  accountUserId: string | null;
  verifiedUserId: string | null;
  accountEmail: string | null;
  owner: string | null;
  token: NonNullable<C['token']> | null;
  workbench: NonNullable<C['workbench']> | null;
  bearer: string | null;
  teams: NonNullable<C['teams']> | null;
  grant: NonNullable<C['grant']> | null;
};

/** The worker's side: the caller as the room will rebuild it. */
export function roomRouteIdentity<C extends RoomRouteCaller>(ctx: C): RoomRouteIdentityOf<C> {
  return {
    accountUserId: ctx.accountUserId,
    verifiedUserId: ctx.verifiedUserId,
    accountEmail: ctx.accountEmail,
    owner: ctx.resolveOwner(),
    token: ctx.token ?? null,
    workbench: ctx.workbench ?? null,
    bearer: ctx.bearer ?? null,
    teams: ctx.teams ?? null,
    grant: ctx.grant ?? null,
  };
}

/** The room's side: the route context rebuilt from the identity, as the worker would have held it. `community` is
 *  the item's Community post's link, as the room holds it. */
export function roomRouteContext<I extends { owner: string | null }, Env>(
  env: Env,
  request: Request,
  identity: I,
  waitUntil: (promise: Promise<unknown>) => void,
  community: { code: string; open: boolean } | null,
): Omit<I, 'owner'> & {
  request: Request;
  env: Env;
  url: URL;
  segments: string[];
  resolveOwner: () => string | null;
  community: { code: string; open: boolean } | null;
  waitUntil: (promise: Promise<unknown>) => void;
} {
  const { owner, ...caller } = identity;
  const url = new URL(request.url);
  return {
    ...caller,
    request,
    env,
    url,
    segments: url.pathname.replace(/^\//, '').split('/'),
    resolveOwner: () => owner,
    community,
    waitUntil,
  };
}

/** An item's create (`POST <collection>`, a re-commit of its own id too) is its making, not an edit: whether making it
 *  is a use is the create's `markUsed`, so the room records no editor for it, which would count a use day for every
 *  item of a bulk import. */
export const isItemCreate = (request: Request, collection: string): boolean =>
  request.method === 'POST' && new URL(request.url).pathname === collection;
