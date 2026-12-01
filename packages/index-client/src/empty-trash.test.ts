import { describe, expect, it, vi } from 'vitest';
import { EMPTY_TRASH_MAX, EMPTY_TRASH_ROUNDS_MAX } from './constants';
import { emptyWholeTrash } from './empty-trash';

describe('emptyWholeTrash', () => {
  it('asks again while a call purged a whole batch, and adds the answers up', async () => {
    let left = EMPTY_TRASH_MAX * 2 + 5;
    const emptyTrash = vi.fn(async () => {
      const purged = Math.min(left, EMPTY_TRASH_MAX);
      left -= purged;
      return { purged };
    });
    await expect(emptyWholeTrash(emptyTrash, { team: 't1', app: 'livediagram' })).resolves.toEqual({
      purged: EMPTY_TRASH_MAX * 2 + 5,
    });
    expect(emptyTrash).toHaveBeenCalledTimes(3);
    expect(emptyTrash).toHaveBeenLastCalledWith({ team: 't1', app: 'livediagram' });
  });

  it('asks once for a Trash smaller than a batch, and once more after an exact batch', async () => {
    const small = vi.fn(async () => ({ purged: 3 }));
    await emptyWholeTrash(small);
    expect(small).toHaveBeenCalledTimes(1);
    const answers = [EMPTY_TRASH_MAX, 0];
    const exact = vi.fn(async () => ({ purged: answers.shift() ?? 0 }));
    await expect(emptyWholeTrash(exact)).resolves.toEqual({ purged: EMPTY_TRASH_MAX });
    expect(exact).toHaveBeenCalledTimes(2);
  });

  it('stops at its bound, however full the Trash still answers', async () => {
    const endless = vi.fn(async () => ({ purged: EMPTY_TRASH_MAX }));
    await emptyWholeTrash(endless);
    expect(endless).toHaveBeenCalledTimes(EMPTY_TRASH_ROUNDS_MAX);
  });
});
