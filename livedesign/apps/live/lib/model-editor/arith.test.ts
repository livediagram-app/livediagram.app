import { describe, expect, it } from 'vitest';
import { evalArith, showMm } from './arith';

describe('evalArith', () => {
  it('works out plain arithmetic, rounded to hundredths', () => {
    expect(evalArith('20')).toBe(20);
    expect(evalArith(' 20 + 5 ')).toBe(25);
    expect(evalArith('40/2')).toBe(20);
    expect(evalArith('(10+2)*3')).toBe(36);
    expect(evalArith('-4')).toBe(-4);
    expect(evalArith('--4')).toBe(4);
    expect(evalArith('2x3')).toBe(6);
    expect(evalArith('10÷4')).toBe(2.5);
    expect(evalArith('1,5')).toBe(1.5);
    expect(evalArith('10/3')).toBe(3.33);
    expect(evalArith('.5')).toBe(0.5);
  });

  it('answers null for anything else', () => {
    for (const bad of ['', 'abc', '2+', '(1+2', '1/0', '1)', 'alert(1)', '9'.repeat(61), '1e5'])
      expect(evalArith(bad)).toBeNull();
  });
});

describe('showMm', () => {
  it('shows a tenth of a mm with no trailing zeros', () => {
    expect(showMm(14.84)).toBe('14.8');
    expect(showMm(20)).toBe('20');
    expect(showMm(-0.04)).toBe('0');
  });
});
