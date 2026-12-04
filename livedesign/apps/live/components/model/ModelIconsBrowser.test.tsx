// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { IconDef } from '@liveworkspace/icons';
import { searchIcons } from './ModelIconsBrowser';

const icon = (id: string, label: string, keywords = '') =>
  ({ id, label, keywords, prims: [] }) as unknown as IconDef;

// docs/specs/032-model/model-pages.md "The 3D tools" Icons.
describe('searchIcons', () => {
  const all = [
    icon('rocket', 'Rocket', 'launch'),
    icon('home', 'Home', 'house'),
    icon('ship', 'Ship'),
  ];
  it('finds by name and keyword, none for an empty query', () => {
    expect(searchIcons(all, '')).toEqual([]);
    expect(searchIcons(all, 'rock').map((i) => i.id)).toEqual(['rocket']);
    expect(searchIcons(all, 'house').map((i) => i.id)).toEqual(['home']);
  });
});
