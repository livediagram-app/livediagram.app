// The Whiteboard's kinds (docs/specs/009-elements/whiteboard.md "Where it lives"): the wall board and the easel. One
// list, read by every kind list that takes them (office.ts, shape-kinds.ts, the drawing and model tables). A LEAF
// module: no imports.

export type WhiteboardKind = 'whiteboard' | 'whiteboard-easel';

export const WHITEBOARD_KINDS: readonly WhiteboardKind[] = ['whiteboard', 'whiteboard-easel'];

export function isWhiteboardShape(kind: unknown): kind is WhiteboardKind {
  return typeof kind === 'string' && (WHITEBOARD_KINDS as readonly string[]).includes(kind);
}

/** Each kind's design box, the size a new one is placed at. */
export const WHITEBOARD_SIZE: Readonly<Record<WhiteboardKind, { width: number; height: number }>> =
  {
    whiteboard: { width: 200, height: 132 },
    'whiteboard-easel': { width: 128, height: 156 },
  };
