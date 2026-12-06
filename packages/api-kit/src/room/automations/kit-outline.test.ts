import { describe, expect, it } from 'vitest';
import {
  OUTLINE_PEOPLE_MAX,
  itemTabUrl,
  outlinePeople,
  roomItemOutline,
  type OutlineReads,
  type OutlineTeamPerson,
} from './kit-outline';

const reads = (
  team: readonly OutlineTeamPerson[] | null,
  owner?: string | null,
): OutlineReads & { asked: string[] } => {
  const asked: string[] = [];
  return {
    asked,
    team: async (teamId) => {
      asked.push(`team:${teamId}`);
      return team;
    },
    ownerName: async (ownerId) => {
      asked.push(`owner:${ownerId}`);
      return owner;
    },
  };
};

describe('itemTabUrl', () => {
  it('pins the tab after the item link, encoded', () => {
    expect(itemTabUrl('https://x.app/d/1', 'a b#c')).toBe('https://x.app/d/1#t=a%20b%23c');
  });
});

describe('outlinePeople', () => {
  it('names the owner alone for an item of no team, without reading a team', async () => {
    const r = reads(null, 'Ada');
    expect(await outlinePeople(r, 'u1', null)).toEqual([{ id: 'u1', name: 'Ada' }]);
    expect(r.asked).toEqual(['owner:u1']);
  });

  it('calls an owner with no profile The owner, and names nobody for no owner', async () => {
    expect(await outlinePeople(reads(null, undefined), 'u1', null)).toEqual([
      { id: 'u1', name: 'The owner' },
    ]);
    expect(await outlinePeople(reads(null, 'Ada'), '', null)).toEqual([]);
  });

  it("keeps a team's joined accounts, Someone for no name, and the owner after them once", async () => {
    const r = reads(
      [
        { status: 'joined', userId: 'u2', name: 'Bo' },
        { status: 'invited', userId: 'u3', name: 'Cy' },
        { status: 'joined', userId: null, name: 'No account' },
        { status: 'joined', userId: 'u4', name: null },
        { status: 'joined', userId: 'u1', name: 'Ada (team)' },
      ],
      'Ada',
    );
    expect(await outlinePeople(r, 'u1', 't1')).toEqual([
      { id: 'u2', name: 'Bo' },
      { id: 'u4', name: 'Someone' },
      { id: 'u1', name: 'Ada (team)' },
    ]);
    // The owner is on the team: no profile read.
    expect(r.asked).toEqual(['team:t1']);
  });

  it('reads a team that cannot be read as nobody, its maker included', async () => {
    expect(await outlinePeople(reads(null, 'Ada'), 'u1', 't1')).toEqual([]);
  });

  it("leaves out a team item's maker once they have left or been removed from its team", async () => {
    const r = reads([{ status: 'joined', userId: 'u2', name: 'Bo' }], 'Ada');
    expect(await outlinePeople(r, 'u1', 't1')).toEqual([{ id: 'u2', name: 'Bo' }]);
    expect(r.asked).toEqual(['team:t1']);
  });

  it('keeps at most OUTLINE_PEOPLE_MAX of a team, then its joined maker', async () => {
    const team = Array.from({ length: OUTLINE_PEOPLE_MAX + 5 }, (_, i) => ({
      status: 'joined',
      userId: `p${i}`,
      name: `P${i}`,
    }));
    const people = await outlinePeople(reads(team, 'Ada'), `p${OUTLINE_PEOPLE_MAX + 4}`, 't1');
    expect(people).toHaveLength(OUTLINE_PEOPLE_MAX + 1);
    expect(people.at(-1)).toEqual({
      id: `p${OUTLINE_PEOPLE_MAX + 4}`,
      name: `P${OUTLINE_PEOPLE_MAX + 4}`,
    });
    expect(await outlinePeople(reads(team, 'Ada'), 'u1', 't1')).toHaveLength(OUTLINE_PEOPLE_MAX);
    // A maker past the cap with no name is Someone.
    const unnamed = team.map((p, i) =>
      i === OUTLINE_PEOPLE_MAX + 4 ? { ...p, name: undefined } : p,
    );
    const last = await outlinePeople(reads(unnamed, 'Ada'), `p${OUTLINE_PEOPLE_MAX + 4}`, 't1');
    expect(last.at(-1)).toEqual({ id: `p${OUTLINE_PEOPLE_MAX + 4}`, name: 'Someone' });
  });
});

describe('roomItemOutline', () => {
  it('reads a stored item: name, link, owner, tabs, people and when it was edited', async () => {
    const outline = await roomItemOutline(
      {
        meta: { name: 'Plan', ownerId: 'u1', teamId: null },
        tabs: [{ id: 't1', name: 'One', extra: 1 } as { id: string; name: string }],
        savedAt: 42,
      },
      'https://x.app/d/1',
      reads(null, 'Ada'),
    );
    expect(outline).toEqual({
      name: 'Plan',
      url: 'https://x.app/d/1',
      ownerId: 'u1',
      tabs: [{ id: 't1', name: 'One' }],
      people: [{ id: 'u1', name: 'Ada' }],
      editedAt: 42,
    });
  });

  it('reads an item not started as Untitled, with no tabs, nobody and no edit time', async () => {
    expect(
      await roomItemOutline({ meta: null, tabs: [], savedAt: 0 }, 'u', reads(null, 'Ada')),
    ).toEqual({ name: 'Untitled', url: 'u', ownerId: '', tabs: [], people: [] });
    expect(
      (await roomItemOutline({ meta: { name: '' }, tabs: [], savedAt: 0 }, 'u', reads(null))).name,
    ).toBe('Untitled');
  });
});
