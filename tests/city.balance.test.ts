/**
 * 平衡計與傾斜警示的單元測試：危险度分級、穩定度、震動幅度與警示色。
 * Unit tests for the balance meter and tilt warning: danger tiers, stability, tremble bounds and tint.
 */

import { describe, expect, it } from 'vitest';
import {
  BALANCE_DANGER_AT,
  BALANCE_WARNING_AT,
  balanceState,
  dangerTint,
  trembleOffset,
} from '../src/city/render/balance';

describe('balanceState', () => {
  it('reports full stability and the safe tier when balanced', () => {
    expect(balanceState(0)).toEqual({ ratio: 0, danger: 0, stability: 100, tier: 'safe' });
  });

  it('keeps the sign of the lean while measuring danger by magnitude', () => {
    const right = balanceState(0.5);
    const left = balanceState(-0.5);
    expect(right.ratio).toBeCloseTo(0.5, 10);
    expect(left.ratio).toBeCloseTo(-0.5, 10);
    expect(right.danger).toBeCloseTo(0.5, 10);
    expect(left.danger).toBeCloseTo(0.5, 10);
    expect(right.stability).toBe(50);
    expect(left.stability).toBe(50);
  });

  it('switches tiers at the configured thresholds and clamps beyond collapse', () => {
    expect(balanceState(BALANCE_WARNING_AT - 0.001).tier).toBe('safe');
    expect(balanceState(BALANCE_WARNING_AT).tier).toBe('warning');
    expect(balanceState(BALANCE_DANGER_AT - 0.001).tier).toBe('warning');
    expect(balanceState(BALANCE_DANGER_AT).tier).toBe('danger');

    expect(balanceState(1)).toMatchObject({ ratio: 1, danger: 1, stability: 0, tier: 'danger' });
    expect(balanceState(-1.5)).toMatchObject({ ratio: -1, danger: 1, stability: 0, tier: 'danger' });
  });

  it('treats non-finite input or a non-positive threshold as balanced', () => {
    expect(balanceState(Number.NaN)).toMatchObject({ ratio: 0, danger: 0, stability: 100, tier: 'safe' });
    expect(balanceState(0.5, 0)).toMatchObject({ ratio: 0, danger: 0, stability: 100, tier: 'safe' });
    expect(balanceState(0.25, 0.5).danger).toBeCloseTo(0.5, 10);
  });
});

describe('trembleOffset', () => {
  it('does not move balanced blocks', () => {
    expect(trembleOffset(1234, 0, 3)).toEqual({ x: 0, y: 0 });
  });

  it('is deterministic and bounded, growing with danger', () => {
    const low = Math.abs(trembleOffset(900, 0.4, 2).x);
    const high = Math.abs(trembleOffset(900, 1, 2).x);
    expect(trembleOffset(900, 0.8, 2)).toEqual(trembleOffset(900, 0.8, 2));
    expect(high).toBeGreaterThan(low);

    for (const danger of [0.25, 0.6, 1]) {
      for (const index of [0, 3, 42]) {
        const offset = trembleOffset(700, danger, index);
        expect(Number.isFinite(offset.x)).toBe(true);
        expect(Number.isFinite(offset.y)).toBe(true);
        expect(Math.abs(offset.x)).toBeLessThanOrEqual(5);
        expect(Math.abs(offset.y)).toBeLessThanOrEqual(1.2);
      }
    }
  });

  it('offsets neighbouring blocks by phase so the stack quivers', () => {
    const first = trembleOffset(640, 0.9, 0);
    const second = trembleOffset(640, 0.9, 1);
    expect(first.x === second.x && first.y === second.y).toBe(false);
  });
});

describe('dangerTint', () => {
  it('stays hidden at or near zero danger', () => {
    expect(dangerTint(0)).toBeNull();
    expect(dangerTint(0.05)).toBeNull();
  });

  it('adds a stronger overlay as danger rises and turns red near collapse', () => {
    const mid = dangerTint(0.4);
    const high = dangerTint(0.9);
    const max = dangerTint(1);
    expect(mid).not.toBeNull();
    expect(high).not.toBeNull();
    expect(max).not.toBeNull();
    if (mid === null || high === null || max === null) return;

    expect(mid.alpha).toBeGreaterThan(0);
    expect(high.alpha).toBeGreaterThan(mid.alpha);
    expect(max.alpha).toBeLessThanOrEqual(0.28);
    expect(max.alpha).toBeGreaterThan(high.alpha);
    expect(mid.color).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
    expect(max.color).toBe('rgb(255, 76, 66)');
  });
});
