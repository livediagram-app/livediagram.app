// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readScope, writeScope } from './scope';

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('the header’s scope, kept for the tab', () => {
  it('keeps each app’s own choice, and nothing until one is made', () => {
    expect(readScope('liveplanner')).toBeNull();
    writeScope('liveplanner', 'all');
    writeScope('livediagram', 'app');
    expect(readScope('liveplanner')).toBe('all');
    expect(readScope('livediagram')).toBe('app');
    expect(readScope('livedesign')).toBeNull();
  });

  it('ignores a value it never wrote, and a browser with no storage', () => {
    sessionStorage.setItem('liveworkspace:explorer-scope:liveplanner', 'everything');
    expect(readScope('liveplanner')).toBeNull();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(() => writeScope('liveplanner', 'all')).not.toThrow();
    expect(readScope('liveplanner')).toBeNull();
  });
});
