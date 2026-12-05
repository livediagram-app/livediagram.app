import { afterEach, describe, expect, it, vi } from 'vitest';
import { setProForTests } from '@liveworkspace/subscription-ui/testing';
import { EMPTY_TRASH_MAX, IndexError, type IndexClient } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { createItemOverlay } from './overlay';
import type { ToastApi } from '../ui/Toasts';
import { createItemActions, trashedToast } from './useItemActions';

function setup() {
  const item = makeItem(1);
  const index = createFakeIndex({ items: [item] });
  const overlay = createItemOverlay();
  const toast = { show: vi.fn<ToastApi['show']>(), error: vi.fn<ToastApi['error']>() };
  const reloadLists = vi.fn();
  const actions = createItemActions({ client: index.client, overlay, toast, reloadLists });
  return { item, index, overlay, toast, reloadLists, actions };
}

describe('item actions: optimistic, with rollback', () => {
  it('renames at once and keeps it when the index agrees', async () => {
    const { item, index, overlay, actions } = setup();
    const done = actions.rename(item, '  New name ');
    expect(overlay.apply(item).title).toBe('New name');
    await expect(done).resolves.toBe(true);
    expect(overlay.apply(item).title).toBe('New name');
    expect(index.calls.at(-1)).toEqual({
      method: 'updateItem',
      args: [item.id, { title: 'New name' }],
    });
  });

  it('takes a rename back and says why when the index refuses', async () => {
    const { item, index, overlay, toast, actions } = setup();
    index.fail.set('updateItem', new IndexError(403, 'forbidden'));
    const done = actions.rename(item, 'Nope');
    expect(overlay.apply(item).title).toBe('Nope');
    await expect(done).resolves.toBe(false);
    expect(overlay.apply(item).title).toBe('Item 1');
    expect(toast.error).toHaveBeenCalledWith('You can’t change “⁨Item 1⁩” here.');
  });

  it('shows a collaborator’s change that landed between the action and its refusal, never the old copy', async () => {
    const { item, index, overlay, toast, actions } = setup();
    index.fail.set('updateItem', new IndexError(500, 'unknown'));
    const renamed = actions.rename(item, 'Mine');
    const moved = actions.move(item, { folderId: 'f1', teamId: null });
    // A list reads the index while both wait: someone else renamed and moved it meanwhile.
    const theirs = { ...item, title: 'Theirs', folderId: 'f9' };
    overlay.observe([theirs], overlay.stamp());
    expect(overlay.apply(theirs)).toMatchObject({ title: 'Mine', folderId: 'f1' });
    await expect(renamed).resolves.toBe(false);
    await expect(moved).resolves.toBe(false);
    // Taken back to what the index now holds, the collaborator's, with a toast for each.
    expect(overlay.apply(theirs)).toMatchObject({ title: 'Theirs', folderId: 'f9' });
    expect(toast.error).toHaveBeenCalledTimes(2);
  });

  it('takes a refused Trash back, with no Undo, and says why', async () => {
    const { item, index, overlay, toast, actions } = setup();
    index.fail.set('deleteItem', new IndexError(500, 'unknown'));
    const done = actions.trash(item);
    expect(overlay.apply(item).trashedAt).not.toBeNull();
    await expect(done).resolves.toBe(false);
    expect(overlay.apply(item).trashedAt).toBeNull();
    expect(toast.show).not.toHaveBeenCalled();
    // The server's trouble, said after what failed (error-words.md).
    expect(toast.error).toHaveBeenCalledWith(
      'Couldn’t delete “\u2068Item 1\u2069”. Something went wrong on our side. Try again in a moment.',
    );
  });

  it('does not call the index for an unchanged or empty name', async () => {
    const { item, index, actions } = setup();
    await actions.rename(item, 'Item 1');
    await actions.rename(item, '   ');
    expect(index.count('updateItem')).toBe(0);
  });

  it('hides from Recent and shows again, rolling back a refused show', async () => {
    const { item, index, overlay, actions } = setup();
    await actions.setHiddenFromRecent(item, true);
    expect(overlay.apply(item).hiddenFromRecent).toBe(true);
    expect(index.count('hideFromRecent')).toBe(1);

    index.fail.set('showInRecent', new IndexError(500, 'unknown'));
    const done = actions.setHiddenFromRecent(overlay.apply(item), false);
    expect(overlay.apply(item).hiddenFromRecent).toBe(false);
    await done;
    expect(overlay.apply(item).hiddenFromRecent).toBe(true);
  });

  it('moves into a folder at once, sending the team only when it changes', async () => {
    const { item, index, overlay, actions } = setup();
    await actions.move(item, { folderId: 'f1', teamId: null });
    expect(overlay.apply(item).folderId).toBe('f1');
    expect(index.calls.at(-1)!.args).toEqual([item.id, { folderId: 'f1' }]);
    await actions.move(overlay.apply(item), { folderId: null, teamId: 'team-1' });
    expect(index.calls.at(-1)!.args).toEqual([item.id, { folderId: null, teamId: 'team-1' }]);
  });

  it('takes a refused move back to the old folder and team', async () => {
    const { item, index, overlay, actions } = setup();
    index.fail.set('updateItem', new IndexError(409, 'not_team_member'));
    await actions.move(item, { folderId: null, teamId: 'team-1' });
    expect(overlay.apply(item)).toMatchObject({ folderId: null, teamId: null });
  });

  it('trashes at once with an Undo that restores it', async () => {
    const { item, overlay, toast, actions } = setup();
    await actions.trash(item);
    expect(overlay.apply(item).trashedAt).not.toBeNull();
    const [, options] = toast.show.mock.calls[0]!;
    options?.action?.run();
    expect(overlay.apply(item).trashedAt).toBeNull();
  });

  it('leaves an item the host handles to the host: no index call, no patch', async () => {
    const { item, index, overlay, toast } = setup();
    const hostTrash = vi.fn((it: typeof item) =>
      it.id === item.id ? Promise.resolve(true) : null,
    );
    const actions = createItemActions({
      client: index.client,
      overlay,
      toast,
      reloadLists: vi.fn(),
      hostTrash,
    });
    await expect(actions.trash(item)).resolves.toBe(true);
    expect(hostTrash).toHaveBeenCalledWith(item);
    expect(index.count('deleteItem')).toBe(0);
    expect(overlay.apply(item).trashedAt).toBeFalsy();
  });

  it('says so when the host could not trash its item', async () => {
    const { item, index, overlay, toast } = setup();
    const actions = createItemActions({
      client: index.client,
      overlay,
      toast,
      reloadLists: vi.fn(),
      hostTrash: () => Promise.resolve(false),
    });
    await expect(actions.trash(item)).resolves.toBe(false);
    expect(toast.error).toHaveBeenCalled();
  });

  it('reloads the lists after a copy, which cannot be guessed', async () => {
    const { item, reloadLists, actions } = setup();
    const copy = await actions.duplicate(item, 'Item 1 (copy)');
    expect(copy?.title).toBe('Item 1 (copy)');
    expect(reloadLists).toHaveBeenCalledTimes(1);
  });
});

describe('item actions: what the toasts say', () => {
  it('names the item and where a move took it', async () => {
    const { item, index, overlay, toast, reloadLists } = setup();
    const actions = createItemActions({
      client: index.client,
      overlay,
      toast,
      reloadLists,
      placeName: (to) => (to.folderId ? 'Q3' : 'My Work'),
    });
    await actions.move(item, { folderId: 'f1', teamId: null });
    expect(toast.show.mock.calls.at(-1)![0]).toBe('Moved “\u2068Item 1\u2069” to \u2068Q3\u2069.');
    // Its Undo moves it back.
    toast.show.mock.calls.at(-1)![1]?.action?.run();
    await vi.waitFor(() =>
      expect(index.calls.at(-1)).toEqual({
        method: 'updateItem',
        args: [item.id, { folderId: null }],
      }),
    );
    index.fail.set('updateItem', new IndexError(500, 'unknown'));
    await actions.move(item, { folderId: null, teamId: null });
    // The server's trouble, said after what failed (error-words.md).
    expect(toast.error).toHaveBeenLastCalledWith(
      'Couldn’t move “\u2068Item 1\u2069”. Something went wrong on our side. Try again in a moment.',
    );
  });

  it('isolates a name holding a bidi override, so the words after it still read forwards', async () => {
    const { item, toast, actions } = setup();
    await actions.trash({ ...item, title: 'Budget \u202eevil' });
    // The override stays inside FSI … PDI: " to the Trash." is not turned around.
    expect(toast.show.mock.calls.at(-1)![0]).toBe(
      'Moved “\u2068Budget \u202eevil\u2069” to the Trash.',
    );
  });

  it('offers Undo on a delete, and says the item is back once Undo restores it', async () => {
    const { item, toast, actions } = setup();
    await actions.trash(item);
    const [text, options] = toast.show.mock.calls.at(-1)!;
    expect(text).toBe('Moved “\u2068Item 1\u2069” to the Trash.');
    options?.action?.run();
    await vi.waitFor(() =>
      expect(toast.show).toHaveBeenLastCalledWith('“\u2068Item 1\u2069” restored.', {
        tone: 'success',
      }),
    );
  });

  it('says a failed restore left it in the Trash, and confirms a permanent delete', async () => {
    const { item, index, toast, actions } = setup();
    index.fail.set('restoreItem', new IndexError(500, 'unknown'));
    await actions.restore(item);
    expect(toast.error).toHaveBeenLastCalledWith(
      'Couldn’t restore “\u2068Item 1\u2069”. It is still in the Trash. Something went wrong on our side. Try again in a moment.',
    );
    await actions.purge(item);
    expect(toast.show).toHaveBeenLastCalledWith('“\u2068Item 1\u2069” deleted for good.');
  });
});

describe('Empty Trash', () => {
  it('empties a Trash bigger than one batch of the index, and counts every item it deleted', async () => {
    // The index purges EMPTY_TRASH_MAX a call: 2,300 items take three calls.
    const answers = [EMPTY_TRASH_MAX, EMPTY_TRASH_MAX, 300];
    const emptyTrash = vi.fn(async () => ({ purged: answers.shift() ?? 0 }));
    const toast = { show: vi.fn(), error: vi.fn() };
    const reloadLists = vi.fn();
    const actions = createItemActions({
      client: { emptyTrash } as unknown as IndexClient,
      overlay: createItemOverlay(),
      toast,
      reloadLists,
    });
    await expect(actions.emptyTrash({ teamId: 'team_1', app: 'livediagram' })).resolves.toBe(true);
    expect(emptyTrash).toHaveBeenCalledTimes(3);
    expect(emptyTrash).toHaveBeenLastCalledWith({ team: 'team_1', app: 'livediagram' });
    expect(toast.show).toHaveBeenCalledWith('Deleted 2300 items for good.');
    expect(reloadLists).toHaveBeenCalledTimes(1);
  });
});

// Work Tracker 1582: with Pro on the toast says how long the item waits, from the index's purge date.
describe('trashedToast', () => {
  const DAY = 24 * 60 * 60 * 1000;
  afterEach(() => setProForTests(null));

  it('names the days with Pro on, and stays plain with Pro off or no date', () => {
    setProForTests(true);
    expect(trashedToast('“A”', 7 * DAY, 0)).toBe('Moved “A” to the Trash for 7 days.');
    expect(trashedToast('“A”', undefined, 0)).toBe('Moved “A” to the Trash.');
    setProForTests(false);
    expect(trashedToast('“A”', 7 * DAY, 0)).toBe('Moved “A” to the Trash.');
  });
});
