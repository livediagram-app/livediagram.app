import { describe, expect, it } from 'vitest';
import { fileSafe } from './model-export';

describe('fileSafe', () => {
  it('takes out what a file name cannot hold', () => {
    expect(fileSafe('Bracket: v2 / left?')).toBe('Bracket v2 left');
    expect(fileSafe('Tab\u0001\u001fname')).toBe('Tab name');
    expect(fileSafe(' :*? ')).toBe('Model');
  });
});
