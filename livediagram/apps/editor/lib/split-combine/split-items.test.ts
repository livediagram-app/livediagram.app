import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { MAX_SPLIT_ITEMS, splitItems, splitItemsOffered, stripListMark } from './split-items';

// docs/specs/008-canvas/split-and-combine.md "The items".
describe('splitItems', () => {
  it("splits the owner's list on commas", () => {
    expect(
      splitItems(
        'site, help, accounts, index, media, community, drive, export, telemetry, status, subscription',
      ),
    ).toEqual([
      'site',
      'help',
      'accounts',
      'index',
      'media',
      'community',
      'drive',
      'export',
      'telemetry',
      'status',
      'subscription',
    ]);
  });

  it('drops trailing commas and blanks', () => {
    expect(splitItems('a, b,')).toEqual(['a', 'b']);
    expect(splitItems(' a ,, , b , ')).toEqual(['a', 'b']);
    expect(splitItems('a\n\n  \nb\n')).toEqual(['a', 'b']);
  });

  it('prefers new lines, keeping the commas inside a line', () => {
    expect(splitItems('Paris, France\nBerlin, Germany')).toEqual([
      'Paris, France',
      'Berlin, Germany',
    ]);
  });

  it('prefers semicolons over commas on one line', () => {
    expect(splitItems('Paris, France; Berlin, Germany')).toEqual([
      'Paris, France',
      'Berlin, Germany',
    ]);
  });

  it('strips bullets and list numbers from lines', () => {
    expect(splitItems('- one\n* two\n• three\n+ four')).toEqual(['one', 'two', 'three', 'four']);
    expect(splitItems('1. one\n2) two\na. three\nb) four')).toEqual([
      'one',
      'two',
      'three',
      'four',
    ]);
  });

  it('splits one line of bullets', () => {
    expect(splitItems('• api • web • docs')).toEqual(['api', 'web', 'docs']);
  });

  it('folds a closing "and" or "&" into the list', () => {
    expect(splitItems('a, b, and c')).toEqual(['a', 'b', 'c']);
    expect(splitItems('a, b and c')).toEqual(['a', 'b', 'c']);
    expect(splitItems('a, b & c')).toEqual(['a', 'b & c']);
    expect(splitItems('a, & c')).toEqual(['a', 'c']);
    expect(splitItems('a, and')).toEqual(['a']);
  });

  it('never splits a single item holding "and"', () => {
    expect(splitItems('salt and pepper')).toEqual(['salt and pepper']);
    expect(splitItemsOffered('salt and pepper')).toBeNull();
  });

  it('leaves a last item with "and" twice alone', () => {
    expect(splitItems('a, b and c and d')).toEqual(['a', 'b and c and d']);
  });

  it('reads an empty text as no items', () => {
    expect(splitItems('')).toEqual([]);
    expect(splitItemsOffered(undefined)).toBeNull();
    expect(splitItemsOffered('   ')).toBeNull();
  });
});

describe('stripListMark', () => {
  it('keeps words that only look like a mark', () => {
    expect(stripListMark('-5 degrees')).toBe('-5 degrees');
    expect(stripListMark('I am')).toBe('I am');
    expect(stripListMark('etc. more')).toBe('etc. more');
    expect(stripListMark('2024 plan')).toBe('2024 plan');
  });
});

describe('splitItemsOffered', () => {
  it('offers two to MAX_SPLIT_ITEMS items, no more', () => {
    expect(splitItemsOffered('a, b')).toEqual(['a', 'b']);
    const many = Array.from({ length: MAX_SPLIT_ITEMS }, (_, i) => `i${i}`);
    expect(splitItemsOffered(many.join(','))).toHaveLength(MAX_SPLIT_ITEMS);
    expect(splitItemsOffered([...many, 'one more'].join(','))).toBeNull();
  });

  it('reads a long worst-case text in linear time', () => {
    const inputs = [
      ' '.repeat(50_000),
      ','.repeat(50_000),
      '1'.repeat(50_000),
      '- '.repeat(25_000),
      ' and'.repeat(12_500),
      'a, '.repeat(16_000) + 'b and c',
      'x\n'.repeat(25_000),
    ];
    const ms = cpuMsOf(() => {
      for (const text of inputs) splitItemsOffered(text);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(200));
  });
});
