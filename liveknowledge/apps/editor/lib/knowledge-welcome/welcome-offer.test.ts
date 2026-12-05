// @vitest-environment jsdom

// The welcome wizard's offer (docs/specs/030-knowledgebase/welcome-wizard.md "When it shows, and to whom"): this
// browser tab only, one knowledgebase at a time, ended for good by Finish or Skip, never offered in a tab that asked
// not to be, and nothing when storage throws.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WELCOME_OFF_KEY, closeWelcome, offerWelcome, welcomeOffered } from './welcome-offer';

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('the welcome offer', () => {
  it('is offered on the knowledgebase just made, and on no other', () => {
    expect(welcomeOffered('kb-1')).toBe(false);
    offerWelcome('kb-1');
    expect(welcomeOffered('kb-1')).toBe(true);
    expect(welcomeOffered('kb-2')).toBe(false);
    expect(welcomeOffered(null)).toBe(false);
    expect(welcomeOffered(undefined)).toBe(false);
  });

  it('ends for good once closed', () => {
    offerWelcome('kb-1');
    closeWelcome('kb-1');
    expect(welcomeOffered('kb-1')).toBe(false);
  });

  it('is never offered in a tab that turned it off', () => {
    sessionStorage.setItem(WELCOME_OFF_KEY, '1');
    offerWelcome('kb-1');
    expect(welcomeOffered('kb-1')).toBe(false);
  });

  it('offers nothing, and throws nothing, when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => offerWelcome('kb-1')).not.toThrow();
    expect(welcomeOffered('kb-1')).toBe(false);
    expect(() => closeWelcome('kb-1')).not.toThrow();
  });
});
