import { describe, expect, it } from 'vitest';
import { pickByKeywords, styleNote, styleNoteLine, styleWords } from './style-notes';

describe('style notes', () => {
  it('makes a note from one tone or several', () => {
    expect(styleNote('formal', 'Reports.')).toEqual({ tone: ['formal'], use: 'Reports.' });
    expect(styleNote(['friendly', 'playful'], 'Fun.').tone).toEqual(['friendly', 'playful']);
  });

  it('writes a note as one Markdown line', () => {
    expect(styleNoteLine('steel', 'Steel', styleNote('formal', 'Systems.'))).toBe(
      '- `steel` (Steel; formal): Systems.',
    );
  });

  it('reads words without case, hyphens or underscores', () => {
    expect([...styleWords('Q3 Roll-out of mind_map')]).toEqual(['q', 'rollout', 'of', 'mindmap']);
  });

  it('picks the recipe with the most keyword hits, ties to the first, none on no hit', () => {
    const recipes = [
      { id: 'a', keywords: ['x', 'y'] },
      { id: 'b', keywords: ['y', 'z', 'w'] },
    ];
    expect(pickByKeywords(recipes, 'y')?.id).toBe('a');
    expect(pickByKeywords(recipes, 'z w')?.id).toBe('b');
    expect(pickByKeywords(recipes, styleWords('x'))?.id).toBe('a');
    expect(pickByKeywords(recipes, 'nothing')).toBeUndefined();
  });
});
