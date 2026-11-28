// docs/specs/008-canvas/sky-and-weather.md "Weather".
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { FADE_MS, SPELL_MS, spellKind, weatherAt } from './weather';

const JUNE = Date.UTC(2026, 5, 1);
const DEC = Date.UTC(2026, 11, 1);

describe('the weather', () => {
  it('is the same for everyone in a Space through a spell', () => {
    const spell = Math.floor(JUNE / SPELL_MS);
    const mid = spell * SPELL_MS + SPELL_MS / 2;
    expect(weatherAt('space-1', mid, false)).toEqual(weatherAt('space-1', mid, false));
    expect(weatherAt('space-1', mid, false).kind).toBe(
      weatherAt('space-1', mid + 60_000, false).kind,
    );
  });

  it('is mostly clear, sometimes cloudy, now and then wet', () => {
    const counts = { clear: 0, clouds: 0, rain: 0, snow: 0 };
    const start = Math.floor(JUNE / SPELL_MS);
    // June to October (1,200 spells), four Spaces.
    for (let k = 0; k < 4; k++)
      for (let s = 0; s < 1000; s++) counts[spellKind(`space-${k}`, start + s)]++;
    expect(counts.clear / 4000).toBeGreaterThan(0.65);
    expect(counts.clear / 4000).toBeLessThan(0.8);
    expect(counts.clouds / 4000).toBeGreaterThan(0.13);
    expect(counts.rain / 4000).toBeGreaterThan(0.06);
    expect(counts.rain / 4000).toBeLessThan(0.14);
    expect(counts.snow).toBe(0);
  });

  it('snows instead of raining in December', () => {
    const start = Math.floor(DEC / SPELL_MS);
    const kinds = new Set<string>();
    for (let s = 0; s < 200; s++) kinds.add(spellKind('space-x', start + s));
    expect(kinds.has('snow')).toBe(true);
    expect(kinds.has('rain')).toBe(false);
  });

  it('fades in at a spell’s start and out at its end where the weather changes', () => {
    const start = Math.floor(JUNE / SPELL_MS);
    let found = false;
    for (let s = start; s < start + 2000 && !found; s++) {
      const k = spellKind('fade', s);
      if (k === 'clear' || spellKind('fade', s - 1) === k) continue;
      found = true;
      const at = s * SPELL_MS;
      expect(weatherAt('fade', at, false).amount).toBe(0);
      expect(weatherAt('fade', at + FADE_MS / 2, false).amount).toBeCloseTo(0.5, 5);
      expect(weatherAt('fade', at + FADE_MS * 2, false).amount).toBe(1);
    }
    expect(found).toBe(true);
  });

  it('shows nothing under reduced motion, or without a Space', () => {
    expect(weatherAt('space-1', JUNE, true)).toEqual({ kind: 'clear', amount: 0 });
    expect(weatherAt('', JUNE, false).kind).toBe('clear');
  });

  it('works out the weather cheaply', () => {
    const ms = cpuMsOf(() => {
      for (let i = 0; i < 1000; i++) weatherAt('space-1', JUNE + i * 97_000, false);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(5));
  });
});
