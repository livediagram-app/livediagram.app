import { describe, expect, it } from 'vitest';
import { themeIdSchema } from './theme-id';

describe('themeIdSchema', () => {
  const field = themeIdSchema([{ id: 'brand' }, { id: 'ocean' }]);

  it('takes an id the catalogue holds', () => {
    expect(field.parse('ocean')).toBe('ocean');
  });

  it('refuses an unknown id or a label, naming the ids', () => {
    expect(() => field.parse('Ocean')).toThrow(/Unknown theme. One of: brand, ocean\./);
    expect(() => field.parse('nope')).toThrow(/Unknown theme/);
  });
});
