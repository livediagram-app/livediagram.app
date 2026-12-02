import { describe, expect, it } from 'vitest';
import { keepShortTokens } from './keep-short-tokens';

// Run b10: a diamond's "Assign severity (SEV1-4)" broke as "(SEV1-" / "4)".
describe('keepShortTokens', () => {
  it('joins a short token at its hyphens and dashes', () => {
    expect(keepShortTokens('Assign severity (SEV1-4)')).toBe('Assign severity (SEV1-⁠4)');
    expect(keepShortTokens('A–B and x‐y')).toBe('A–⁠B and x‐⁠y');
  });

  it('leaves text without hyphens, and a long compound, as they are', () => {
    const plain = 'Fix in business hours';
    expect(keepShortTokens(plain)).toBe(plain);
    expect(keepShortTokens('state-of-the-art-pipeline')).toBe('state-of-the-art-pipeline');
  });
});
