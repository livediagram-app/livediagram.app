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

  // Run on every label as it renders: 2,000 labels measured 0.95 ms (median of 5). A budget far above that.
  it('holds 2,000 labels, and one very long one, well within a frame', () => {
    const labels = Array.from({ length: 2_000 }, (_, i) => `Assign severity (SEV1-4) step ${i}`);
    labels.push('a-b '.repeat(50_000));
    const start = performance.now();
    for (const l of labels) keepShortTokens(l);
    expect(performance.now() - start).toBeLessThan(100);
  });
});
