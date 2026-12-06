// The item as a rule's run reads it, the same in every product room (liveworkspace/docs/specs/002-architecture/
// architecture.md "One room, five products"; each product's blueprint automations.md "The kit": outline, tabUrl):
// its name, link, owner, tabs and people. The people are a personal item's owner, or a team item's joined accounts
// (its maker only while they are one): who Send Email may name and Who Did It may check. No address is read here; Send Email resolves one when
// it sends. The product hands in its own reads: the stored outline, its link, the team and the owner's profile.

// The most people an outline names: a team past it keeps its first (the picker and Who Did It read no more).
export const OUTLINE_PEOPLE_MAX = 200;

/** A link that opens one of the item's tabs: the editor's own tab pin. */
export const itemTabUrl = (itemUrl: string, tabId: string): string =>
  `${itemUrl}#t=${encodeURIComponent(tabId)}`;

// One of a team's people, as the accounts service lists them.
export interface OutlineTeamPerson {
  status: string;
  userId?: string | null;
  name?: string | null;
}

// What the product's room reads of the item: the meta is null for an item not started.
export interface StoredItemOutline {
  meta: { name?: string | null; ownerId?: string | null; teamId?: string | null } | null;
  tabs: readonly { id: string; name: string }[];
  // The item's last save; 0 for none.
  savedAt: number;
}

// The outline the engine reads (structurally @liveworkspace/automations/item ItemOutline).
export interface RoomItemOutline {
  name: string;
  url: string;
  ownerId: string;
  tabs: { id: string; name: string }[];
  people: { id: string; name: string }[];
  editedAt?: number;
}

export interface OutlineReads {
  // The team's people, or null when they can't be read.
  team(teamId: string): Promise<readonly OutlineTeamPerson[] | null>;
  // The owner's name from their profile, when they have one.
  ownerName(ownerId: string): Promise<string | null | undefined>;
}

/** A personal item's owner, or a team item's joined accounts (at most OUTLINE_PEOPLE_MAX, its maker kept past the
 *  cap). A team item's maker is one of its people only while they are joined: once they leave or are removed, Send
 *  Email to the owner reaches nobody (one-explorer-contracts.md "Who gets what"). A team that can't be read is
 *  nobody. */
export async function outlinePeople(
  reads: OutlineReads,
  ownerId: string,
  teamId: string | null,
): Promise<RoomItemOutline['people']> {
  const named = new Map<string, string>();
  if (!teamId) {
    if (ownerId) named.set(ownerId, (await reads.ownerName(ownerId)) ?? 'The owner');
    return [...named].map(([id, name]) => ({ id, name }));
  }
  const team = (await reads.team(teamId)) ?? [];
  const joined = team.filter((p) => p.status === 'joined' && p.userId);
  for (const p of joined.slice(0, OUTLINE_PEOPLE_MAX)) named.set(p.userId!, p.name ?? 'Someone');
  const maker = ownerId && !named.has(ownerId) ? joined.find((p) => p.userId === ownerId) : null;
  if (maker) named.set(ownerId, maker.name ?? 'Someone');
  return [...named].map(([id, name]) => ({ id, name }));
}

/** The outline, or one for an item not started (no name, no tabs, nobody). */
export async function roomItemOutline(
  outline: StoredItemOutline,
  url: string,
  reads: OutlineReads,
): Promise<RoomItemOutline> {
  const ownerId = outline.meta?.ownerId ?? '';
  return {
    name: outline.meta?.name || 'Untitled',
    url,
    ownerId,
    tabs: outline.tabs.map((t) => ({ id: t.id, name: t.name })),
    people: await outlinePeople(reads, ownerId, outline.meta?.teamId ?? null),
    ...(outline.savedAt > 0 ? { editedAt: outline.savedAt } : {}),
  };
}
