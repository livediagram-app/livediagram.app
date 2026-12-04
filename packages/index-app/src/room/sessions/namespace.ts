// A room's own namespace binding, answering the room's own id with the room itself: the code shared with the worker
// (an item read's outline, the room relays) then calls straight in rather than through a stub, and a room never
// waits on a call to itself.

export function localNamespace<T extends Rpc.DurableObjectBranded | undefined>(
  room: { readonly state: { readonly id: DurableObjectId } },
  real: DurableObjectNamespace<T> | undefined,
): DurableObjectNamespace<T> {
  const ns = (real ?? {}) as DurableObjectNamespace<T>;
  return new Proxy(ns, {
    get: (target, prop, receiver) => {
      if (prop === 'get') {
        return (id: DurableObjectId, opts?: DurableObjectNamespaceGetDurableObjectOptions) =>
          id.equals(room.state.id) ? room : target.get(id, opts);
      }
      const value: unknown = Reflect.get(target, prop, receiver);
      return typeof value === 'function'
        ? (value as (...a: unknown[]) => unknown).bind(target)
        : value;
    },
  });
}
