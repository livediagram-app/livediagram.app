// A room's ordered stream (docs/specs/012-collaboration/collab-race-hardening.md, resync-without-reload.md): each
// mutation gets the next seq under the room's epoch, goes into a bounded catch-up log, out to every socket but its
// sender's, and into the ledger. The epoch and seq survive a hibernation wake; the log does not, which only ever
// forces the safe path (a resync), never data loss.
import { replayFor, sendTo, type FrameRules, type FramingHost } from './sockets';

// DO storage key holding `{ epoch, seq }`, so the room keeps its ordering identity across a hibernation wake.
export const ORDER_STATE_KEY = 'order-state';

// How many recent mutation ops the room keeps for reconnect catch-up (docs/specs/012-collaboration/
// realtime-conflict-resolution.md, Level 1). A client within this many ops of the live tail replays the delta;
// further behind, it re-hydrates from the stored item. Bounded so an idle-but-connected room can't grow it without
// end.
export const OP_LOG_LIMIT = 256;

/** One logged mutation. */
export type LoggedOp = { seq: number; from: string; op: unknown };

/** An op frame on the ordered stream (or a system op, which has no seq). */
export type OpFrame = { kind: 'op'; from: string; op: unknown; seq?: number; epoch?: string };

/** A room's ordering state, and what a mutation reaches. */
export type OrderedRoom = {
  epoch: string;
  seq: number;
  opLog: LoggedOp[];
  readonly state: {
    storage: {
      get<T>(key: string): Promise<T | undefined>;
      put(key: string, value: unknown): Promise<unknown>;
    };
  };
  broadcast(payload: OpFrame, except?: WebSocket): void;
  readonly ledger: { record(op: unknown, seq: number): unknown };
};

// Put a mutation into the ordered stream: a seq, the catch-up log, every socket but the sender's, and the ledger. One
// path for a peer's op and for one the worker made, so the two can't drift. Returns the seq.
export function sequenceMutation(
  room: OrderedRoom,
  from: string,
  op: unknown,
  except?: WebSocket,
): number {
  const seq = ++room.seq;
  // Not awaited: the DO output gate holds outbound messages until pending writes land, so a peer can never see an op
  // whose seq failed to persist.
  void room.state.storage.put(ORDER_STATE_KEY, { epoch: room.epoch, seq: room.seq });
  room.opLog.push({ seq, from, op });
  if (room.opLog.length > OP_LOG_LIMIT) room.opLog.shift();
  room.broadcast({ kind: 'op', from, op, seq, epoch: room.epoch }, except);
  room.ledger.record(op, seq);
  return seq;
}

// A system op goes to ALL peers: the originator is the worker itself, not any connected session, so nobody is
// excluded. Not sequenced.
export function broadcastSystemOp(room: Pick<OrderedRoom, 'broadcast'>, op: unknown): void {
  room.broadcast({ kind: 'op', from: 'system', op });
}

// On every wake, before any request can observe `epoch` and `seq`: a wake re-runs the constructor, so without this a
// socket could be handed freshly minted values and defeat the ordering. A room's first instantiation adopts the
// random epoch its constructor drew.
export async function restoreOrder(room: OrderedRoom): Promise<void> {
  const { storage } = room.state;
  const saved = await storage.get<{ epoch: string; seq: number }>(ORDER_STATE_KEY);
  if (saved) {
    room.epoch = saved.epoch;
    room.seq = saved.seq;
  } else {
    await storage.put(ORDER_STATE_KEY, { epoch: room.epoch, seq: room.seq });
  }
}

/** What the product's catch-up rule resolved for a socket: the ops to replay, or a resync. */
export type ResolvedCatchup = { ops: LoggedOp[]; resync: boolean };

// Send a socket its catch-up: the resolved ops as this socket may see them (its tab scope, its role, a Viewer's
// hidden people), framed as the live relay framed them, then the room's epoch and seq.
export function sendCatchup(
  host: FramingHost & Pick<OrderedRoom, 'epoch' | 'seq'>,
  rules: FrameRules,
  ws: WebSocket,
  { ops, resync }: ResolvedCatchup,
): void {
  const visible = ops.flatMap((o) => {
    const op = replayFor(host, rules, ws, o.op);
    if (op === null) return [];
    return op === o.op ? [o] : [{ ...o, op }];
  });
  sendTo(host, ws, { kind: 'catchup', epoch: host.epoch, seq: host.seq, ops: visible, resync });
}
