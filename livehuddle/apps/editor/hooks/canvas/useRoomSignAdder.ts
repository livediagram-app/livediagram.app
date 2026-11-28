// A Room's Add Room Sign (docs/specs/009-elements/office.md "The name"): rooms carry no name plate of their own, so the
// room's element menu adds a Room Sign on its wall, showing its name, and selects it to drag along any wall. One change,
// one undo. An Editor's alone: the menu offers it only where the room's name is the session's to write.

//
// Add Signs to Every Room (screen-and-room-sign.md "A sign on every room") hangs one in every Room that has none, each
// where Add Room Sign would, in one change and one undo.

import { createShape, roomSignFor, roomsWithoutSign, type Element } from '@livehuddle/document';
import { track } from '@/lib/telemetry';

/** The board with a new Room Sign hung on `roomId`'s wall, and the sign, or null when there is no such room. */
export function withRoomSign(
  elements: readonly Element[],
  roomId: string,
  // The sign's id, made once by the caller: a commit's mapper may run more than once.
  signId: string,
): { elements: Element[]; signId: string } | null {
  const room = elements.find((el) => el.id === roomId);
  if (!room || room.type !== 'shape' || room.shape !== 'room') return null;
  const sign = { ...roomSignFor(room, elements), id: signId };
  return { elements: [...elements, sign], signId };
}

/**
 * The board with a Room Sign hung in every Room `signIds` names (room id to the new sign's id, made once by the
 * caller), each placed against the board as it grows, so two signs never take one spot. Rooms gone or named by a
 * sign since are passed over. Returns the board unchanged when there is nothing to hang.
 */
export function withSignsOnEveryRoom(
  elements: readonly Element[],
  signIds: ReadonlyMap<string, string>,
): Element[] {
  const missing = new Set(roomsWithoutSign(elements).map((r) => r.id));
  let out: Element[] = [...elements];
  for (const [roomId, signId] of signIds) {
    if (!missing.has(roomId)) continue;
    out = withRoomSign(out, roomId, signId)?.elements ?? out;
  }
  return out;
}

export function useRoomSignAdder({
  elements,
  commit,
  setSelectedId,
}: {
  // The active tab's elements now: the handler decides against them before it commits.
  elements: () => readonly Element[];
  commit: (mapElements: (els: Element[]) => Element[]) => void;
  setSelectedId: (id: string | null) => void;
}) {
  const addRoomSign = (roomId: string) => {
    const signId = createShape('room-sign', 0, 0).id;
    if (!withRoomSign(elements(), roomId, signId)) return;
    commit((els) => withRoomSign(els, roomId, signId)?.elements ?? els);
    // Selected: the thing you now want to drag to where its name should read.
    setSelectedId(signId);
    track('Element', 'Added', 'Room-sign');
  };
  const addSignsToEveryRoom = () => {
    const rooms = roomsWithoutSign(elements());
    if (rooms.length === 0) return;
    const signIds = new Map(rooms.map((r) => [r.id, createShape('room-sign', 0, 0).id] as const));
    commit((els) => withSignsOnEveryRoom(els, signIds));
    // One count per press, however many it hangs (screen-and-room-sign.md "Telemetry").
    track('Element', 'Added', 'Room-sign');
  };
  return { addRoomSign, addSignsToEveryRoom };
}
