// A Part panel number as typed (docs/specs/032-model/model-pages.md "The Part panel"): plain arithmetic (`20+5`,
// `40/2`, `(10+2)*3`, `-4`), rounded to 0.01. Anything else, or a division by nothing, is null.
export function evalArith(text: string): number | null {
  const s = text.replace(/\s+/g, '').replace(/,/g, '.').replace(/[×x]/g, '*').replace(/÷/g, '/');
  if (!s || s.length > 60 || !/^[\d.+\-*/()]+$/.test(s)) return null;
  let i = 0;
  const peek = () => s[i];
  const num = (): number | null => {
    const m = /^\d*\.?\d+|^\d+\.?/.exec(s.slice(i));
    if (!m) return null;
    i += m[0].length;
    return Number(m[0]);
  };
  const factor = (): number | null => {
    if (peek() === '-') {
      i++;
      const v = factor();
      return v === null ? null : -v;
    }
    if (peek() === '+') {
      i++;
      return factor();
    }
    if (peek() === '(') {
      i++;
      const v = sum();
      if (peek() !== ')') return null;
      i++;
      return v;
    }
    return num();
  };
  const term = (): number | null => {
    let v = factor();
    while (v !== null && (peek() === '*' || peek() === '/')) {
      const op = s[i++];
      const r = factor();
      if (r === null) return null;
      if (op === '/' && r === 0) return null;
      v = op === '*' ? v * r : v / r;
    }
    return v;
  };
  const sum = (): number | null => {
    let v = term();
    while (v !== null && (peek() === '+' || peek() === '-')) {
      const op = s[i++];
      const r = term();
      if (r === null) return null;
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };
  const v = sum();
  if (v === null || i !== s.length || !Number.isFinite(v)) return null;
  return Math.round(v * 100) / 100;
}

/** A number as a field shows it: to a tenth of a mm, no trailing zeros (it fits a field a third of the panel wide);
 *  typed values keep their hundredths. */
export const showMm = (v: number): string => String(Math.round(v * 10) / 10);
