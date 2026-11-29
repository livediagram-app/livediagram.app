// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { PREFERENCES_CHANGED_EVENT, STORAGE_KEY } from '@/lib/user-preferences';
import { wildlifeOn } from './wildlife-setting';

// The Wildlife setting (docs/specs/008-canvas/wildlife.md "Turning it off"): on unless turned off, read again on a change.
describe('wildlifeOn', () => {
  afterEach(() => {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(PREFERENCES_CHANGED_EVENT));
  });

  it('is on by default, off once turned off, and on again', () => {
    expect(wildlifeOn()).toBe(true);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ wildlife: false }));
    // Cached until the preferences say they changed.
    expect(wildlifeOn()).toBe(true);
    window.dispatchEvent(new Event(PREFERENCES_CHANGED_EVENT));
    expect(wildlifeOn()).toBe(false);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ wildlife: true }));
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    expect(wildlifeOn()).toBe(true);
  });
});
