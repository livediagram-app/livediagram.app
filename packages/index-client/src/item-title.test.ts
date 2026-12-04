import { describe, expect, it } from 'vitest';
import { itemTitlePath, parseItemTitle } from './item-title';

describe('an item title the index tells its app', () => {
  it('goes to the item’s title door, its id escaped', () => {
    expect(itemTitlePath('doc-1')).toBe('/items/doc-1/title');
    expect(itemTitlePath('a/b')).toBe('/items/a%2Fb/title');
  });

  it('reads a body that names the item', () => {
    expect(parseItemTitle({ title: 'Team Huddle' })).toEqual({ title: 'Team Huddle' });
  });

  it('refuses anything else, a blank name too', () => {
    for (const body of [null, undefined, 'Team', {}, { title: 3 }, { title: '' }, { title: '   ' }])
      expect(parseItemTitle(body)).toBeNull();
  });
});
