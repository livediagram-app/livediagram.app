import { describe, expect, it } from 'vitest';
import { itemText, pagesWords, type ItemTextInput } from './kit-text';

type Tab = { id: string; body: string };

function input(
  tabs: { id: string; name: string; body: string | null }[],
  max = 1000,
): ItemTextInput<Tab> & { read: string[] } {
  const read: string[] = [];
  return {
    read,
    max,
    tabs: async () => tabs.map(({ id, name }) => ({ id, name })),
    tab: async (id) => {
      read.push(id);
      const held = tabs.find((t) => t.id === id);
      return held && held.body !== null ? { id, body: held.body } : null;
    },
    render: (tab, ids) => `${tab.body} [${ids.join(',')}]`,
  };
}

describe('itemText', () => {
  it("reads one tab's text with the item's tab ids, and nothing for a tab that is gone", async () => {
    const i = input([
      { id: 'a', name: 'A', body: 'one' },
      { id: 'b', name: 'B', body: 'two' },
    ]);
    expect(await itemText(i, 'b')).toBe('two [a,b]');
    expect(i.read).toEqual(['b']);
    expect(await itemText(i, 'gone')).toBe('');
  });

  it('reads every tab under its name, in order, past a tab that is gone', async () => {
    const i = input([
      { id: 'a', name: 'A', body: 'one' },
      { id: 'x', name: 'X', body: null },
      { id: 'b', name: 'B', body: 'two' },
    ]);
    expect(await itemText(i)).toBe('# A\none [a,x,b]\n\n# B\ntwo [a,x,b]');
  });

  it("stops reading once the model's window is full", async () => {
    const i = input(
      [
        { id: 'a', name: 'A', body: 'x'.repeat(20) },
        { id: 'b', name: 'B', body: 'y' },
        { id: 'c', name: 'C', body: 'z' },
      ],
      10,
    );
    const text = await itemText(i);
    expect(text.startsWith('# A\n')).toBe(true);
    expect(i.read).toEqual(['a']);
  });

  it('reads nothing of an item with no tabs', async () => {
    expect(await itemText(input([]))).toBe('');
  });
});

describe('pagesWords', () => {
  it("keeps the words and drops the view's header, layouts and coordinates note", () => {
    const rendered = [
      'tab t1 rev 3',
      "Rectangles and elements' x, y are in pixels",
      'layouts card: grid, list',
      'Page 1',
      '  Hello',
      '',
    ].join('\n');
    expect(pagesWords(rendered)).toBe('Page 1\n  Hello');
  });

  it('keeps a first line that is not the header', () => {
    expect(pagesWords('Page 1\ntab later')).toBe('Page 1\ntab later');
  });
});
