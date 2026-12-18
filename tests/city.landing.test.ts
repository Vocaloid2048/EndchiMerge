/**
 * 落點判定、準確率、lean 與倒塌門檻的測試。
 * Tests for landing classification, accuracy, lean and the collapse threshold.
 */

import { describe, expect, it } from 'vitest';
import { DEFAULT_CITY_CONFIG } from '../src/city/core/config';
import { accuracyFor, classifyLanding, isCollapsed, landedX, settleLean } from '../src/city/core/landing';

const { landing, lean: leanCfg, accuracy } = DEFAULT_CITY_CONFIG;

describe('classifyLanding', () => {
  it('classifies at the exact boundaries, inclusive of the better tier', () => {
    expect(classifyLanding(0, landing)).toBe('perfect');
    expect(classifyLanding(22, landing)).toBe('perfect');
    expect(classifyLanding(22.001, landing)).toBe('good');
    expect(classifyLanding(52, landing)).toBe('good');
    expect(classifyLanding(-52, landing)).toBe('good');
    expect(classifyLanding(52.001, landing)).toBe('crooked');
    expect(classifyLanding(80, landing)).toBe('crooked');
    expect(classifyLanding(-80.001, landing)).toBe('miss');
  });

  it('keeps edge landings as CROOKED up to a wider catch tolerance and misses past it', () => {
    expect(classifyLanding(80.001, landing, 105.6)).toBe('crooked');
    expect(classifyLanding(105.6, landing, 105.6)).toBe('crooked');
    expect(classifyLanding(105.61, landing, 105.6)).toBe('miss');
    expect(accuracyFor('crooked', 101, landing, accuracy)).toBeCloseTo(accuracy.crookedMax, 10);
  });

  it('snaps PERFECT to the tower top and keeps other landings', () => {
    expect(landedX('perfect', 555, 540)).toBe(540);
    expect(landedX('good', 555, 540)).toBe(555);
    expect(landedX('crooked', 470, 540)).toBe(470);
  });
});

describe('accuracyFor', () => {
  it('gives full marks for PERFECT and interpolates GOOD and CROOKED', () => {
    expect(accuracyFor('perfect', 22, landing, accuracy)).toBe(1);
    expect(accuracyFor('good', 22, landing, accuracy)).toBeCloseTo(0.9, 10);
    expect(accuracyFor('good', 52, landing, accuracy)).toBeCloseTo(0.7, 10);
    expect(accuracyFor('good', 37, landing, accuracy)).toBeCloseTo(0.8, 10);
    expect(accuracyFor('crooked', 52, landing, accuracy)).toBeCloseTo(0.7, 10);
    expect(accuracyFor('crooked', 80, landing, accuracy)).toBeCloseTo(0.4, 10);
    expect(accuracyFor('miss', 100, landing, accuracy)).toBe(0);
  });
});

describe('settleLean', () => {
  it('restores on PERFECT, tilts by offset on GOOD/CROOKED and ignores MISS', () => {
    expect(settleLean(0.8, 'perfect', 0, landing, leanCfg)).toBeCloseTo(0.44, 10);
    expect(settleLean(0, 'good', 40, landing, leanCfg)).toBeCloseTo((40 / 80) * 0.22, 10);
    expect(settleLean(0, 'crooked', -80, landing, leanCfg)).toBeCloseTo(-0.55, 10);
    expect(settleLean(0.3, 'miss', 100, landing, leanCfg)).toBe(0.3);
  });

  it('flags collapse at |lean| >= 1', () => {
    expect(isCollapsed(0.99)).toBe(false);
    expect(isCollapsed(1)).toBe(true);
    expect(isCollapsed(-1.2)).toBe(true);
  });
});
