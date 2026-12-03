// What the shared session code needs of a product's room (liveworkspace/docs/specs/002-architecture/architecture.md
// "One room, five products"): its sockets, how it reads a socket's session, its per-socket rate windows, and how it
// fans a frame out. Structural, so a product's room class passes itself and keeps its own session and frame types.

/** The part of a Durable Object's state the session code reads: its hibernating sockets. */
export type RoomSocketState = {
  getWebSockets(tag?: string): WebSocket[];
  acceptWebSocket(ws: WebSocket, tags?: string[]): void;
};

/**
 * A product's room as the shared session code sees it. `S` is the product's session attachment, `M` the frames it
 * sends. `broadcast` is the product's own: it redacts a frame per socket as that product does (sockets.ts
 * `broadcastFramed` is the shared way to write it).
 */
export interface RoomHost<S = unknown, M = unknown> {
  readonly state: RoomSocketState;
  /** A socket's session attachment, or null for a socket with none. */
  readSession(ws: WebSocket): S | null;
  /** The per-socket op-rate windows: a socket closed or found dead sheds its entry. */
  readonly opRates: { delete(ws: WebSocket): unknown };
  broadcast(payload: M, except?: WebSocket): void;
}
