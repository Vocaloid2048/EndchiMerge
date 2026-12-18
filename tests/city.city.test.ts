/**
 * 城市狀態測試：放樓、人口、解鎖門檻、重蓋、搬樓、次數與快照校驗。
 * City state tests: placing, population, unlock thresholds, rebuilds, moves, attempts and snapshot validation.
 */

import { describe, expect, it } from 'vitest';
import { DEFAULT_CITY_CONFIG } from '../src/city/core/config';
import { City, CITY_SNAPSHOT_VERSION, type CityBuildingRecord } from '../src/city/core/city';

function perfectRecord(x: number, y: number, typeId = 'apartment', floors?: number): CityBuildingRecord {
  const type = DEFAULT_CITY_CONFIG.buildings.find((entry) => entry.id === typeId)!;
  const count = floors ?? (type === undefined ? 1 : type.endless ? 1 : type.floors);
  return { x, y, typeId, floors: count, accuracySum: count, perfectCount: count, allPerfect: true };
}

describe('City state', () => {
  it('starts empty with only the apartment unlocked', () => {
    const city = new City();
    expect(city.totalPopulation).toBe(0);
    expect(city.unlockedTypes.map((entry) => entry.id)).toEqual(['apartment']);
    expect(city.isTypeUnlocked('residential')).toBe(false);
    expect(city.canPlace(7, 7)).toBe(true);
    expect(city.canPlace(-1, 0)).toBe(false);
    expect(city.canPlace(16, 0)).toBe(false);
  });

  it('places a building, counts its ring-weighted population and rejects bad records', () => {
    const city = new City();
    expect(city.addBuilding(perfectRecord(7, 7))).toBe(true);
    expect(city.totalPopulation).toBe(1002);
    expect(city.populationOf(perfectRecord(7, 7))).toBe(1002);
    expect(city.populationOf(perfectRecord(6, 6))).toBe(877);
    expect(city.populationOf(perfectRecord(4, 4))).toBe(626);

    expect(city.addBuilding(perfectRecord(7, 7))).toBe(false);
    expect(city.addBuilding(perfectRecord(0, 0, 'unknown'))).toBe(false);
    expect(city.addBuilding({ ...perfectRecord(0, 0), floors: 0, accuracySum: 0, perfectCount: 0 })).toBe(false);
    expect(city.addBuilding({ ...perfectRecord(0, 0), perfectCount: 99 })).toBe(false);
    expect(city.attemptCount).toBe(0);
  });

  it('unlocks the next type at 2000, 8000, 20000 and 50000 peak population', () => {
    const city = new City();
    const centres: readonly [number, number][] = [
      [7, 7],
      [7, 8],
      [8, 7],
      [8, 8],
    ];
    for (const [x, y] of centres) city.addBuilding(perfectRecord(x, y));
    expect(city.totalPopulation).toBe(4008);
    expect(city.isTypeUnlocked('residential')).toBe(true);
    expect(city.isTypeUnlocked('mansion')).toBe(false);

    city.addBuilding(perfectRecord(6, 6));
    city.addBuilding(perfectRecord(6, 7));
    expect(city.totalPopulation).toBe(5762);
    expect(city.isTypeUnlocked('mansion')).toBe(false);

    city.addBuilding(perfectRecord(4, 4, 'mansion'));
    expect(city.totalPopulation).toBe(5762 + 12509);
    expect(city.isTypeUnlocked('mansion')).toBe(true);
    expect(city.isTypeUnlocked('highrise')).toBe(false);

    city.addBuilding(perfectRecord(4, 5));
    city.addBuilding(perfectRecord(5, 5));
    city.addBuilding(perfectRecord(5, 6));
    expect(city.totalPopulation).toBe(5762 + 12509 + 626 + 751 + 751);
    expect(city.isTypeUnlocked('highrise')).toBe(true);
    expect(city.isTypeUnlocked('skyscraper')).toBe(false);

    city.addBuilding(perfectRecord(9, 6, 'highrise'));
    expect(city.totalPopulation).toBe(5762 + 12509 + 626 + 751 + 751 + 32752);
    expect(city.isTypeUnlocked('skyscraper')).toBe(true);
    expect(city.peakPopulation).toBe(city.totalPopulation);
  });

  it('keeps the peak (and unlocks) when population later drops and replaces same-type records', () => {
    const city = new City();
    city.addBuilding(perfectRecord(7, 7));
    expect(city.peakPopulation).toBe(1002);

    const weaker: CityBuildingRecord = {
      x: 7,
      y: 7,
      typeId: 'apartment',
      floors: 10,
      accuracySum: 8,
      perfectCount: 0,
      allPerfect: false,
    };
    expect(city.replaceBuilding(weaker)).toBe(true);
    expect(city.totalPopulation).toBe(223);
    expect(city.peakPopulation).toBe(1002);
    expect(city.replaceBuilding(perfectRecord(7, 8, 'apartment'))).toBe(false);
    expect(city.replaceBuilding(perfectRecord(7, 8, 'residential'))).toBe(false);
  });

  it('grants one move token per five attempts and moves a building for one token', () => {
    const city = new City();
    for (let i = 0; i < 4; i += 1) city.recordAttempt();
    expect(city.tokenCount).toBe(0);
    city.recordAttempt();
    expect(city.tokenCount).toBe(1);
    expect(city.attemptCount).toBe(5);

    city.addBuilding(perfectRecord(7, 7));
    expect(city.moveBuilding(7, 7, 6, 6)).toBe(true);
    expect(city.tokenCount).toBe(0);
    expect(city.buildingAt(7, 7)).toBeUndefined();
    expect(city.buildingAt(6, 6)?.typeId).toBe('apartment');
    expect(city.totalPopulation).toBe(877);
    expect(city.peakPopulation).toBe(1002);
    expect(city.moveBuilding(6, 6, 7, 7)).toBe(false);

    city.addBuilding(perfectRecord(8, 8));
    for (let i = 0; i < 5; i += 1) city.recordAttempt();
    expect(city.moveBuilding(8, 8, 6, 6)).toBe(false);
    expect(city.moveBuilding(8, 8, 99, 0)).toBe(false);
    expect(city.moveBuilding(8, 8, 7, 8)).toBe(true);
    expect(city.tokenCount).toBe(0);
    expect(city.buildingAt(7, 8)?.typeId).toBe('apartment');
  });

  it('round-trips through a snapshot and ignores corrupt or old snapshots', () => {
    const city = new City();
    city.recordAttempt();
    city.addBuilding(perfectRecord(7, 7));
    city.addBuilding(perfectRecord(6, 6, 'residential'));
    const snapshot = city.toSnapshot();

    const restored = new City({ snapshot });
    expect(restored.buildingRecords).toEqual(city.buildingRecords);
    expect(restored.totalPopulation).toBe(city.totalPopulation);
    expect(restored.attemptCount).toBe(1);
    expect(restored.peakPopulation).toBe(city.peakPopulation);
    expect(snapshot.version).toBe(CITY_SNAPSHOT_VERSION);

    expect(new City({ snapshot: { version: 0, buildings: [] } }).totalPopulation).toBe(0);
    const messy = new City({
      snapshot: {
        version: CITY_SNAPSHOT_VERSION,
        buildings: [
          perfectRecord(7, 7),
          perfectRecord(7, 7),
          { x: 99, y: 0, typeId: 'apartment', floors: 1, accuracySum: 1, perfectCount: 1, allPerfect: true },
          { x: 0, y: 0, typeId: 'nope', floors: 1, accuracySum: 1, perfectCount: 1, allPerfect: true },
        ],
        attempts: -3,
        moveTokens: 'x',
        peakPopulation: 0,
      },
    });
    expect(messy.buildingRecords).toHaveLength(1);
    expect(messy.attemptCount).toBe(0);
    expect(messy.tokenCount).toBe(0);
    expect(messy.peakPopulation).toBe(1002);
  });

  it('resets everything on newCity and caps population by the ceiling', () => {
    const city = new City();
    city.recordAttempt();
    city.addBuilding(perfectRecord(7, 7));
    expect(city.populationCeiling()).toBeGreaterThanOrEqual(city.totalPopulation);

    city.newCity();
    expect(city.buildingRecords).toEqual([]);
    expect(city.totalPopulation).toBe(0);
    expect(city.attemptCount).toBe(0);
    expect(city.tokenCount).toBe(0);
    expect(city.peakPopulation).toBe(0);
  });
});
