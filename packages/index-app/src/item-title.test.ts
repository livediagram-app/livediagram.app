import { describe, expect, it, vi } from 'vitest';
import { takeItemTitle } from './item-title';

const roomWith = (stored: string | null) => ({
  stored: vi.fn(async () => stored),
  cap: vi.fn((title: string) => title.trim().slice(0, 10)),
  rename: vi.fn(async () => {}),
});

describe('takeItemTitle', () => {
  it('names the item when the index holds another name', async () => {
    const room = roomWith('Old (Copy)');
    expect(await takeItemTitle('Renamed', room)).toBe('Renamed');
    expect(room.rename).toHaveBeenCalledWith('Renamed');
  });

  it('writes nothing when the name is the one kept already', async () => {
    const room = roomWith('Renamed');
    expect(await takeItemTitle('Renamed', room)).toBeNull();
    expect(room.rename).not.toHaveBeenCalled();
  });

  it('meets the app’s cap, and writes nothing when the capped name is the kept one', async () => {
    const room = roomWith('0123456789');
    expect(await takeItemTitle('0123456789 and more', room)).toBeNull();
    expect(room.cap).toHaveBeenCalledWith('0123456789 and more', '0123456789');
    expect(room.rename).not.toHaveBeenCalled();
  });

  it('names nothing in an item not started here, nor with a name the cap empties', async () => {
    const unstarted = roomWith(null);
    expect(await takeItemTitle('Renamed', unstarted)).toBeNull();
    expect(unstarted.cap).not.toHaveBeenCalled();
    const blank = roomWith('Old');
    expect(await takeItemTitle('   ', blank)).toBeNull();
    expect(blank.rename).not.toHaveBeenCalled();
  });
});
