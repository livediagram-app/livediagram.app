// A Room's Add Room Sign (docs/specs/009-elements/office.md "The name"): rooms carry no name plate of their own, so the
// room's element menu adds a Room Sign on its wall, showing its name, and selects it to drag along any wall. One change,
// one undo. An Editor's alone: the menu offers it only where the room's name is the session's to write.

import { createShape, roomSignFor, type Element } from '@livehuddle/document';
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
  return { addRoomSign };
}
