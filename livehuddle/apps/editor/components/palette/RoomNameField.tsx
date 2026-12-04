'use client';

// A Room's name field (docs/specs/009-elements/office.md "Room", "Room name field"): the room's name, which its Room
// Signs show on its walls (a room has no name plate of its own), typed here rather than on the canvas. In the room's
// settings dialog (the element menu's Room row) and at the top of the Quick Style panel while one room is selected.
// Under it, in the menu and the panel, Add Room Sign hangs a sign showing the name on one of the room's walls
// (office.md "The name").
//
// Typed locally and committed on blur or Enter, like the Portal's name: a commit per keystroke would push one history
// entry per letter. The commit is the canvas's own in-place rename (`commitLabel`), so it is one undoable step and
// trims as that does. An Editor's alone: the hosts pass `onRename` only where `roomNameEditable` holds.

import { useId } from 'react';
import {
  roomSignsOf,
  roomsWithoutSign,
  type Element,
  type ShapeElement,
} from '@livehuddle/document';
import { Button, isComposingKey, TextInput } from '@liveworkspace/ui';
import { MenuAccordionSection } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { TextGlyph } from '@liveworkspace/workbench/components/palette/context-menu-icons';
import { useFollowingDraft } from '@liveworkspace/workbench/hooks/ui/useFollowingDraft';
import type { EditorCapabilities } from '@/lib/editor-capabilities';

/** The longest name the field takes: one line on the plate, far past any real room's name. */
export const ROOM_NAME_MAX = 80;

/** Whether this session may rename this element as a Room: a room, and its words are the session's to write. */
export function roomNameEditable(can: Pick<EditorCapabilities, 'writeText'>, el: Element): boolean {
  return el.type === 'shape' && el.shape === 'room' && can.writeText(el);
}

export function RoomNameField({
  room,
  onRename,
}: {
  room: ShapeElement;
  onRename: (elementId: string, name: string) => void;
}) {
  const id = useId();
  const stored = room.label ?? '';
  // Replaced whenever the stored name changes (an undo, a peer's edit) or another room is shown.
  const [draft, setDraft] = useFollowingDraft(`${room.id}\u0000${stored}`, () => stored);
  const commit = () => {
    if (draft.trim() !== stored.trim()) onRename(room.id, draft);
  };
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className="select-none px-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300"
      >
        Room name
      </label>
      <TextInput
        id={id}
        compact
        value={draft}
        maxLength={ROOM_NAME_MAX}
        placeholder="Room"
        autoComplete="off"
        spellCheck={false}
        data-room-name-field=""
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          // An input method's Enter and Escape pick or drop its word (design-principles.md), never commit or undo
          // the name.
          if (isComposingKey(e)) {
            e.stopPropagation();
            return;
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            setDraft(stored);
          }
          // The menu, the dialog and the canvas listen for keys; typing a name must reach none of them.
          e.stopPropagation();
        }}
      />
    </div>
  );
}

/**
 * The field as the room's first settings section, titled Name, with Add Room Sign under it: a sign showing the name,
 * hung on the room's wall and selected, to drag where the name should read (office.md "The name").
 */
export function RoomNameMenuSection({
  room,
  sectionProps,
  onRename,
  onAddSign,
  onAddSignsEverywhere,
  elements = [],
}: {
  room: ShapeElement;
  sectionProps: (id: string) => { open: boolean; onToggle: () => void };
  onRename: (elementId: string, name: string) => void;
  onAddSign?: (roomId: string) => void;
  onAddSignsEverywhere?: () => void;
  elements?: readonly Element[];
}) {
  return (
    <MenuAccordionSection title="Name" icon={<TextGlyph />} {...sectionProps('room-name')}>
      <div className="flex flex-col gap-2 px-3 pb-2.5 pt-1">
        <RoomNameField room={room} onRename={onRename} />
        {onAddSign ? (
          <AddRoomSignButton room={room} elements={elements} onAddSign={onAddSign} />
        ) : null}
        {onAddSignsEverywhere ? (
          <AddSignsToEveryRoomButton elements={elements} onAdd={onAddSignsEverywhere} />
        ) : null}
      </div>
    </MenuAccordionSection>
  );
}

/**
 * Add Room Sign (Add Another Room Sign once one of its signs is up), under the Room name field in the element menu
 * and in the Quick Style panel (office.md "The name"; space-quick-style.md).
 */
export function AddRoomSignButton({
  room,
  elements,
  onAddSign,
}: {
  room: ShapeElement;
  elements: readonly Element[];
  onAddSign: (roomId: string) => void;
}) {
  const signs = roomSignsOf(room.id, elements).length;
  return (
    <Button
      variant="secondary"
      size="xs"
      data-add-room-sign=""
      title={
        signs > 0
          ? 'Hang another sign with this name on one of its walls'
          : 'Show the name on a sign on one of its walls'
      }
      onClick={() => onAddSign(room.id)}
    >
      {signs > 0 ? 'Add Another Room Sign' : 'Add Room Sign'}
    </Button>
  );
}

/**
 * Add Signs to Every Room (screen-and-room-sign.md "A sign on every room"): a Room Sign in every Room on the tab that
 * has none, in one change. Dimmed, saying so, when every room already has one.
 */
function AddSignsToEveryRoomButton({
  elements,
  onAdd,
}: {
  elements: readonly Element[];
  onAdd: () => void;
}) {
  const missing = roomsWithoutSign(elements).length;
  return (
    <Button
      variant="ghost"
      size="xs"
      data-add-signs-every-room=""
      disabled={missing === 0}
      title={
        missing === 0
          ? 'Every room has a sign'
          : `Hang a sign on ${missing === 1 ? 'the 1 room' : `the ${missing} rooms`} without one`
      }
      onClick={onAdd}
    >
      Add Signs to Every Room
    </Button>
  );
}
