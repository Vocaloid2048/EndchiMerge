/**
 * 棋盤格點：圈層、加乘與每格固定四隻角色組的測試。
 * Tests for board cells: ring index, multipliers and the fixed four-character group.
 */

import { describe, expect, it } from 'vitest';
import { DEFAULT_CITY_CONFIG } from '../src/city/core/config';
import { cellGroup, ringMultiplier, ringOf } from '../src/city/core/cells';

const ring = DEFAULT_CITY_CONFIG.ring;

describe('ringOf', () => {
  it('counts the centre 2×2 as ring 1 and expands by one per step', () => {
    expect(ringOf(7, 7, 16)).toBe(1);
    expect(ringOf(8, 8, 16)).toBe(1);
    expect(ringOf(6, 6, 16)).toBe(2);
    expect(ringOf(9, 9, 16)).toBe(2);
    expect(ringOf(0, 0, 16)).toBe(8);
    expect(ringOf(15, 15, 16)).toBe(8);
  });

  it('sizes every ring as 4, 12, 20, 28, 36, 44, 52, 60', () => {
    const counts = new Array<number>(8).fill(0);
    for (let y = 0; y < 16; y += 1) {
      for (let x = 0; x < 16; x += 1) counts[ringOf(x, y, 16) - 1] += 1;
    }

    expect(counts).toEqual([4, 12, 20, 28, 36, 44, 52, 60]);
    expect(counts.reduce((sum, value) => sum + value, 0)).toBe(256);
  });
});

describe('ringMultiplier', () => {
  it('steps through the eight zones from ×4 down to ×1 and floors the outermost at ×1', () => {
    expect(ringMultiplier(7, 7, 16, ring)).toBe(4);
    expect(ringMultiplier(6, 6, 16, ring)).toBe(3.5);
    expect(ringMultiplier(5, 5, 16, ring)).toBe(3);
    expect(ringMultiplier(4, 4, 16, ring)).toBe(2.5);
    expect(ringMultiplier(3, 3, 16, ring)).toBe(2);
    expect(ringMultiplier(2, 2, 16, ring)).toBe(1.5);
    expect(ringMultiplier(1, 1, 16, ring)).toBe(1);
    expect(ringMultiplier(0, 0, 16, ring)).toBe(1);
  });
});

describe('cellGroup', () => {
  it('returns four distinct roster names, deterministically for a cell', () => {
    const first = cellGroup(7, 7, DEFAULT_CITY_CONFIG.roster);
    const second = cellGroup(7, 7, DEFAULT_CITY_CONFIG.roster);

    expect(first).toEqual(second);
    expect(first).toHaveLength(4);
    expect(new Set(first).size).toBe(4);
    for (const name of first) expect(DEFAULT_CITY_CONFIG.roster).toContain(name);
  });

  it('matches the pinned vectors and differs across cells', () => {
    expect(cellGroup(0, 0, DEFAULT_CITY_CONFIG.roster)).toEqual(['莊方宜', '提弗洛斯', '夜芷喵', '陳千語']);
    expect(cellGroup(7, 7, DEFAULT_CITY_CONFIG.roster)).toEqual(['梨諾', '祀', '艾爾黛拉', '洛茜']);
    expect(cellGroup(7, 8, DEFAULT_CITY_CONFIG.roster)).toEqual(['伊馮', '梨諾', '黎風', '管理員']);
    expect(cellGroup(15, 15, DEFAULT_CITY_CONFIG.roster)).toEqual(['潔爾佩塔', '祀', '別禮', '黎風']);
    expect(cellGroup(7, 7, DEFAULT_CITY_CONFIG.roster)).not.toEqual(cellGroup(7, 8, DEFAULT_CITY_CONFIG.roster));
  });

  it('changes when the roster grows (new characters join future draws)', () => {
    const before = cellGroup(3, 9, DEFAULT_CITY_CONFIG.roster);
    const grown = cellGroup(3, 9, [...DEFAULT_CITY_CONFIG.roster, '新角色']);

    expect(grown).toHaveLength(4);
    expect(new Set(grown).size).toBe(4);
    expect(grown.join(',')).not.toBe(before.join(','));
  });
});
