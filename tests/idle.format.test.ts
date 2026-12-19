import { describe, expect, it } from 'vitest';
import { num } from '../src/idle/ui/format';

describe('idle number formatting', () => {
  it('keeps small numbers exact with thousands separators', () => {
    expect(num(0)).toBe('0');
    expect(num(999)).toBe('999');
    expect(num(9999)).toBe('9,999');
  });

  it('abbreviates large numbers in the Chinese myriad scale', () => {
    expect(num(12_345)).toBe('1.23萬');
    expect(num(123_456)).toBe('12.3萬');
    expect(num(9_060_000_000_000)).toBe('90600億');
  });

  it('never falls back to scientific notation', () => {
    for (const value of [1e8, 1e9, 1e12, 1e15, 7.83e11]) {
      expect(num(value)).not.toMatch(/e[+-]/i);
    }
  });

  it('marks non-finite values', () => {
    expect(num(Number.NaN)).toBe('—');
    expect(num(Number.POSITIVE_INFINITY)).toBe('—');
  });
});
