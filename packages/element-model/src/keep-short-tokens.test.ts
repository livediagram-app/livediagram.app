import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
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
  it('holds 2,000 labels well within a frame', () => {
    const labels = Array.from({ length: 2_000 }, (_, i) => `Assign severity (SEV1-4) step ${i}`);
    const spent = cpuMsOf(() => {
      for (const l of labels) keepShortTokens(l);
    });
    expect(spent).toBeLessThan(cpuBudgetMs(100));
  });

  // A label past 2,000 characters is returned as it is: a 200,000-character one took 14 ms to join.
  it('returns a very long label untouched, at once', () => {
    const long = 'a-b '.repeat(50_000);
    let out = '';
    const spent = cpuMsOf(() => {
      out = keepShortTokens(long);
    });
    expect(out).toBe(long);
    // It took 14 ms before the cap; a budget well under that keeps the cap from being lost.
    expect(spent).toBeLessThan(cpuBudgetMs(5));
    const edge = 'a-b '.repeat(500);
    expect(keepShortTokens(edge)).toContain('\u2060');
  });
});
