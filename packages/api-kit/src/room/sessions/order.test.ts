import { describe, expect, it } from 'vitest';
import {
  broadcastSystemOp,
  OP_LOG_LIMIT,
  ORDER_STATE_KEY,
  restoreOrder,
  sendCatchup,
  sequenceMutation,
  type OrderedRoom,
} from './order';
import type { FrameRules } from './sockets';
import { fakeRoom, framesOf } from './testing';

function ordered(saved?: unknown) {
  const store = new Map<string, unknown>(saved ? [[ORDER_STATE_KEY, saved]] : []);
  const room = fakeRoom<{ verifiedRole?: string; tabScope?: string | null }>();
  const recorded: [unknown, number][] = [];
  const order: OrderedRoom = {
    epoch: 'e0',
    seq: 0,
    opLog: [],
    state: {
      storage: {
        get: async <T>(key: string) => store.get(key) as T | undefined,
        put: async (key: string, value: unknown) => void store.set(key, value),
      },
    },
    broadcast: room.broadcast,
    ledger: { record: (op, seq) => void recorded.push([op, seq]) },
  };
  return { room, order, store, recorded };
}

describe('the ordered stream', () => {
  it('sequences a mutation into the store, the log, the relay and the ledger', () => {
    const { room, order, store, recorded } = ordered();
    const except = room.join({});
    expect(sequenceMutation(order, 'p', { a: 1 }, except)).toBe(1);
    expect(store.get(ORDER_STATE_KEY)).toEqual({ epoch: 'e0', seq: 1 });
    expect(order.opLog).toEqual([{ seq: 1, from: 'p', op: { a: 1 } }]);
    expect(room.broadcasts).toEqual([
      { payload: { kind: 'op', from: 'p', op: { a: 1 }, seq: 1, epoch: 'e0' }, except },
    ]);
    expect(recorded).toEqual([[{ a: 1 }, 1]]);
  });

  it('keeps at most OP_LOG_LIMIT ops', () => {
    const { order } = ordered();
    for (let i = 0; i <= OP_LOG_LIMIT; i++) sequenceMutation(order, 'p', i);
    expect(order.opLog).toHaveLength(OP_LOG_LIMIT);
    expect(order.opLog[0]!.seq).toBe(2);
  });

  it('sends a system op to everyone, unsequenced', () => {
    const { room, order } = ordered();
    broadcastSystemOp(order, { kind: 'x' });
    expect(room.broadcasts).toEqual([
      { payload: { kind: 'op', from: 'system', op: { kind: 'x' } } },
    ]);
    expect(order.seq).toBe(0);
  });

  it('restores a saved epoch and seq, and saves a first one', async () => {
    const woke = ordered({ epoch: 'e9', seq: 7 });
    await restoreOrder(woke.order);
    expect([woke.order.epoch, woke.order.seq]).toEqual(['e9', 7]);
    const first = ordered();
    await restoreOrder(first.order);
    expect(first.store.get(ORDER_STATE_KEY)).toEqual({ epoch: 'e0', seq: 0 });
  });

  it('sends a catch-up framed for the socket', () => {
    const { room } = ordered();
    const rules: FrameRules = {
      opForScope: (op, scope) =>
        (op as { tabId: string }).tabId === scope ? { ...(op as object), s: 1 } : null,
    };
    const ws = room.join({ verifiedRole: 'edit', tabScope: 't1' });
    const host = Object.assign(room, { epoch: 'e1', seq: 3 });
    const ops = [
      { seq: 1, from: 'a', op: { tabId: 't1' } },
      { seq: 2, from: 'a', op: { tabId: 't2' } },
    ];
    sendCatchup(host, rules, ws, { ops, resync: false });
    expect(framesOf(ws)).toEqual([
      {
        kind: 'catchup',
        epoch: 'e1',
        seq: 3,
        ops: [{ seq: 1, from: 'a', op: { tabId: 't1', s: 1 } }],
        resync: false,
      },
    ]);
    const editor = room.join({ verifiedRole: 'edit' });
    sendCatchup(host, rules, editor, { ops, resync: true });
    expect(framesOf(editor)[0]).toMatchObject({ ops, resync: true });
  });
});
