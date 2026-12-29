/**
 * 計分公式與 Q4 校準目標的測試。
 * Tests for the scoring formula and the Q4 calibration targets.
 */

import { describe, expect, it } from 'vitest';
import { DEFAULT_CITY_CONFIG } from '../src/city/core/config';
import { buildingPopulation, maxBuildingPopulation } from '../src/city/core/score';

const { buildings, scoring } = DEFAULT_CITY_CONFIG;

function typeById(id: string) {
  const found = buildings.find((entry) => entry.id === id);
  if (found === undefined) throw new Error(`missing type ${id}`);
  return found;
}

describe('Q4 calibration (all PERFECT, ring 1 ×4, base ×2.5)', () => {
  it('hits the agreed population targets within 5%', () => {
    const targets: readonly [string, number, number][] = [
      ['apartment', 10, 1000],
      ['residential', 20, 5000],
      ['mansion', 30, 20000],
      ['highrise', 40, 37500],
    ];

    for (const [id, floors, target] of targets) {
      const type = typeById(id);
      const value = maxBuildingPopulation(type.base, floors, 4, scoring);
      expect(Math.abs(value - target) / target).toBeLessThan(0.05);
    }
  });

  it('brings the endless skyscraper to roughly 175k–303k between 80 and 100 floors', () => {
    const type = typeById('skyscraper');
    expect(maxBuildingPopulation(type.base, 60, 4, scoring)).toBeGreaterThan(75000);
    expect(maxBuildingPopulation(type.base, 80, 4, scoring)).toBeGreaterThan(150000);
    expect(maxBuildingPopulation(type.base, 100, 4, scoring)).toBeGreaterThan(280000);
    expect(maxBuildingPopulation(type.base, 100, 4, scoring)).toBeLessThan(325000);
    expect(maxBuildingPopulation(type.base, 200, 4, scoring)).toBeLessThan(2500000);
  });
});

describe('buildingPopulation', () => {
  it('drops quickly with lower accuracy and fewer perfect floors', () => {
    const apartment = typeById('apartment');
    const perfect = buildingPopulation(
      { floors: 10, accuracySum: 10, perfectCount: 10, allPerfect: true, ringMultiplier: 4, base: apartment.base },
      scoring,
    );
    const mixed = buildingPopulation(
      { floors: 10, accuracySum: 9.6, perfectCount: 8, allPerfect: false, ringMultiplier: 4, base: apartment.base },
      scoring,
    );
    const allGood = buildingPopulation(
      { floors: 10, accuracySum: 8, perfectCount: 0, allPerfect: false, ringMultiplier: 4, base: apartment.base },
      scoring,
    );

    expect(perfect).toBe(1002);
    expect(mixed).toBe(695);
    expect(allGood).toBe(223);
    expect(mixed).toBeLessThan(perfect);
    expect(allGood).toBeLessThan(mixed);
  });

  it('scales linearly with the ring multiplier and returns 0 for an empty tower', () => {
    const apartment = typeById('apartment');
    const base = { floors: 10, accuracySum: 10, perfectCount: 10, allPerfect: true, base: apartment.base };

    expect(buildingPopulation({ ...base, ringMultiplier: 4 }, scoring)).toBe(1002);
    expect(buildingPopulation({ ...base, ringMultiplier: 3.5 }, scoring)).toBe(877);
    expect(buildingPopulation({ ...base, ringMultiplier: 3 }, scoring)).toBe(751);
    expect(buildingPopulation({ ...base, ringMultiplier: 2.5 }, scoring)).toBe(626);
    expect(buildingPopulation({ ...base, ringMultiplier: 2 }, scoring)).toBe(501);
    expect(buildingPopulation({ ...base, ringMultiplier: 1.5 }, scoring)).toBe(376);
    expect(buildingPopulation({ ...base, ringMultiplier: 1 }, scoring)).toBe(250);
    expect(buildingPopulation({ ...base, floors: 0, accuracySum: 0, perfectCount: 0, ringMultiplier: 4 }, scoring)).toBe(0);
  });
});
