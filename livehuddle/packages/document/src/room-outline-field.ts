// A custom room's `roomOutline` (and a drawn Wall's `wallEnds`, room-builder.md "Wall") as stored (docs/specs/009-elements/room-builder.md "The custom room"): three or more
// corners, each a 0..1 fraction of the room's box. A leaf module so validation reads it without the model's factories.

/** Fewest and most corners a stored outline may have. */
export const ROOM_OUTLINE_MIN = 3;
export const ROOM_OUTLINE_MAX = 200;

/** Whether a value is a valid stored room outline. */
export function isRoomOutline(value: unknown): value is { x: number; y: number }[] {
  if (!Array.isArray(value) || value.length < ROOM_OUTLINE_MIN || value.length > ROOM_OUTLINE_MAX)
    return false;
  return value.every((p: unknown) => {
    if (typeof p !== 'object' || p === null) return false;
    const { x, y } = p as { x?: unknown; y?: unknown };
    return (
      typeof x === 'number' &&
      typeof y === 'number' &&
      Number.isFinite(x) &&
      Number.isFinite(y) &&
      x >= 0 &&
      x <= 1 &&
      y >= 0 &&
      y <= 1
    );
  });
}

/** How many ends a drawn Wall's `wallEnds` holds (docs/specs/009-elements/room-builder.md "Wall"): its two. */
export const WALL_ENDS_COUNT = 2;

/** Whether a value is a valid stored Wall's `wallEnds`: exactly two points, each x and y a 0..1 fraction of its box. */
export function isWallEnds(value: unknown): value is { x: number; y: number }[] {
  return (
    Array.isArray(value) &&
    value.length === WALL_ENDS_COUNT &&
    value.every((p: unknown) => {
      if (typeof p !== 'object' || p === null) return false;
      const { x, y } = p as { x?: unknown; y?: unknown };
      return (
        typeof x === 'number' &&
        typeof y === 'number' &&
        Number.isFinite(x) &&
        Number.isFinite(y) &&
        x >= 0 &&
        x <= 1 &&
        y >= 0 &&
        y <= 1
      );
    })
  );
}
