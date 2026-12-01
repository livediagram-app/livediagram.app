// A search word's spellings (one-explorer-contracts.md "The lens's filters"): one for an ASCII word, each lowered as
// SQLite's `lower` lowers otherwise.
import { describe, expect, it } from 'vitest';
import { holdsWord, titleSpellings } from './title-match';

describe('titleSpellings', () => {
  it('keeps an ASCII word, or one with no case, to one spelling', () => {
    expect(titleSpellings('RoadMap')).toEqual(['roadmap']);
    expect(titleSpellings('100%')).toEqual(['100%']);
    expect(titleSpellings('デプロイ')).toEqual(['デプロイ']);
  });

  it('spells a word with other cased letters as a title may be written, lowered as SQLite lowers', () => {
    expect(titleSpellings('école')).toEqual(['école', 'École']);
    expect(titleSpellings('münchen')).toEqual(['münchen', 'mÜnchen']);
    expect(titleSpellings('москва')).toEqual(['москва', 'МОСКВА', 'Москва']);
  });

  it('reads a decomposed accent as its composed letter', () => {
    expect(titleSpellings('e\u0301cole')).toContain('école');
  });
});

describe('holdsWord', () => {
  it('binds one argument however many spellings', () => {
    expect(holdsWord('i.title', 'Road')).toEqual({
      sql: 'instr(lower(i.title), ?) > 0',
      arg: 'road',
    });
    const held = holdsWord('i.title', 'école');
    expect(held.sql).toContain('json_each(?)');
    expect(JSON.parse(held.arg)).toEqual(['école', 'École']);
  });
});
