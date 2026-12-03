// A stand-in room for the session code's tests: sockets that record what they are sent and how they close, and a host
// over them. Not for production code.
import type { IsOwnId } from '@liveworkspace/api-kit/hidden-people';
import type { RoomHost } from './room-host';

export type FakeSocket = {
  sent: string[];
  attachment: unknown;
  closed: [code: number, reason: string] | null;
  accepted: boolean;
  tags: string[];
  // 1 open, 2 closing: as the runtime's, a socket the room closed stays listed until its peer answers.
  readyState: number;
  /** Make every send (or attachment write) throw, as a socket that died does. */
  dead: boolean;
  send(data: string): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
  close(code: number, reason: string): void;
  accept(): void;
};

export function fakeSocket(attachment: unknown = null): FakeSocket {
  const ws: FakeSocket = {
    sent: [],
    attachment,
    closed: null,
    accepted: false,
    tags: [],
    readyState: 1,
    dead: false,
    send: (data) => {
      if (ws.dead) throw new Error('dead');
      ws.sent.push(data);
    },
    serializeAttachment: (value) => {
      if (ws.dead) throw new Error('dead');
      ws.attachment = value;
    },
    deserializeAttachment: () => ws.attachment,
    close: (code, reason) => {
      if (ws.dead) throw new Error('dead');
      ws.closed = [code, reason];
      ws.readyState = 2;
    },
    accept: () => void (ws.accepted = true),
  };
  return ws;
}

export type FakeRoom<S> = RoomHost<S, unknown> & {
  sockets: FakeSocket[];
  broadcasts: { payload: unknown; except?: WebSocket }[];
  opRates: Map<WebSocket, unknown>;
  scopes: WeakMap<WebSocket, string | null>;
  viewers: WeakMap<WebSocket, IsOwnId | null>;
  /** Add a socket as the runtime would after an accept. */
  join(attachment: S | null): WebSocket;
};

export function fakeRoom<S>(): FakeRoom<S> {
  const sockets: FakeSocket[] = [];
  const broadcasts: { payload: unknown; except?: WebSocket }[] = [];
  const asWs = (s: FakeSocket) => s as unknown as WebSocket;
  const room: FakeRoom<S> = {
    sockets,
    broadcasts,
    opRates: new Map(),
    scopes: new WeakMap(),
    viewers: new WeakMap(),
    state: {
      getWebSockets: (tag?: string) =>
        sockets.filter((s) => tag === undefined || s.tags.includes(tag)).map(asWs),
      acceptWebSocket: (ws: WebSocket, tags: string[] = []) => {
        const s = ws as unknown as FakeSocket;
        s.tags = tags;
        sockets.push(s);
      },
    },
    readSession: (ws) =>
      ((ws as unknown as FakeSocket).deserializeAttachment() as S | null) ?? null,
    broadcast: (payload, except) => void broadcasts.push({ payload, except }),
    join: (attachment) => {
      const s = fakeSocket(attachment);
      sockets.push(s);
      room.opRates.set(asWs(s), { count: 0 });
      return asWs(s);
    },
  };
  return room;
}

/** The socket behind a WebSocket the fake room handed out. */
export const fake = (ws: WebSocket): FakeSocket => ws as unknown as FakeSocket;

/** The frames a socket was sent, parsed. */
export const framesOf = (ws: WebSocket): { kind: string; [k: string]: unknown }[] =>
  fake(ws).sent.map((raw) => JSON.parse(raw) as { kind: string });
