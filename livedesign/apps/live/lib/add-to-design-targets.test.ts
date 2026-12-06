import { describe, expect, it, vi } from 'vitest';
import { addToDesignTargets } from './add-to-design-targets';

vi.mock('@/lib/offline/offline-store', () => ({ OFFLINE_OWNER_ID: 'offline' }));

const docs = [
  { id: 'here', ownerId: 'me' },
  { id: 'roadmap', ownerId: 'me' },
  { id: 'local', ownerId: 'offline' },
];
const base = {
  designId: 'here',
  designList: docs,
  isOffline: false,
  workbench: false,
  isOwner: true,
};

describe('addToDesignTargets', () => {
  it("offers the owner's other online designs", () => {
    expect(addToDesignTargets(base).map((d) => d.id)).toEqual(['roadmap']);
  });

  it("offers nothing on a design you don't own, where the link would be refused", () => {
    expect(addToDesignTargets({ ...base, isOwner: false })).toEqual([]);
  });

  it('offers nothing in an offline design or a workbench', () => {
    expect(addToDesignTargets({ ...base, isOffline: true })).toEqual([]);
    expect(addToDesignTargets({ ...base, workbench: true })).toEqual([]);
  });

  // A shared tab stays in one scope (one-explorer-contracts.md "A shared tab stays in one scope").
  it('offers only the designs of the same team, or your own from your own', () => {
    const list = [
      { id: 'here', ownerId: 'me', teamId: 'T' },
      { id: 'same-team', ownerId: 'bob', teamId: 'T' },
      { id: 'other-team', ownerId: 'me', teamId: 'U' },
      { id: 'own', ownerId: 'me', teamId: null },
      { id: 'own-too', ownerId: 'me' },
    ];
    const ids = (here: string) =>
      addToDesignTargets({ ...base, designId: here, designList: list }).map((d) => d.id);
    expect(ids('here')).toEqual(['same-team']);
    expect(ids('own')).toEqual(['own-too']);
  });
});
