// An item's new name from the index (the title door, internal.ts; liveworkspace/docs/specs/004-index/one-explorer-contracts.md
// "An item's name"), taken by the item's room: the room names its content so when the name differs from the one it
// keeps, so the editor's name (and its browser tab's) is the Explorer's (Work Tracker 1567). Each app's room
// passes its own read, cap and write; the app's worker then tells the editors open on it, as an agent's rename does.

export type ItemTitleRoom = {
  // The name the room keeps, or null for an item not started here (nothing to name: its first open takes the index's).
  stored: () => Promise<string | null>;
  // The app's name cap (each app's capStoredName), given the stored name so an unchanged one is kept as it is.
  cap: (title: string, stored: string) => string;
  // Writes the new name.
  rename: (name: string) => Promise<unknown>;
};

/** Names the room's item `title` when it holds another name: the name written, or null when nothing changed. */
export async function takeItemTitle(title: string, room: ItemTitleRoom): Promise<string | null> {
  const stored = await room.stored();
  if (stored === null) return null;
  const name = room.cap(title, stored);
  if (!name || name === stored) return null;
  await room.rename(name);
  return name;
}
