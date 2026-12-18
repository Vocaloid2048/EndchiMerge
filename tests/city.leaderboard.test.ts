/**
 * 城市排行榜映射測試：整座城市的人口與累計樓層如何變成排行榜紀錄。
 * Tests for the city leaderboard mapping: how the whole city's population and cumulative floors become a leaderboard run.
 */

import { describe, expect, it } from 'vitest';
import { City, type CityBuildingRecord } from '../src/city/core/city';
import {
  CITY_LEADERBOARD_MODE,
  CITY_LEADERBOARD_PROFILE_KEY,
  cityLeaderboardRun,
} from '../src/city/core/leaderboard';

function record(
  x: number,
  y: number,
  typeId: string,
  floors: number,
  perfectCount: number,
): CityBuildingRecord {
  return {
    x,
    y,
    typeId,
    floors,
    accuracySum: floors * 0.8,
    perfectCount,
    allPerfect: perfectCount === floors,
  };
}

describe('cityLeaderboardRun — 城市累積紀錄 / cumulative city record', () => {
  it('maps total population, total floors and total PERFECT floors', () => {
    const city = new City();
    city.addBuilding(record(7, 7, 'apartment', 10, 4));
    city.addBuilding(record(0, 0, 'apartment', 10, 10));

    const run = cityLeaderboardRun(city, 12_345.9);

    expect(run.score).toBe(city.totalPopulation);
    expect(run.merges).toBe(20);
    expect(run.drops).toBe(20);
    expect(run.maxCombo).toBe(14);
    expect(run.durationMs).toBe(12_345);
    expect(run.mode).toBe(CITY_LEADERBOARD_MODE);
  });

  it('keeps an empty city at zero and never emits a negative duration', () => {
    const city = new City();

    expect(cityLeaderboardRun(city, -50)).toEqual({
      score: 0,
      merges: 0,
      drops: 0,
      maxCombo: 0,
      durationMs: 0,
      mode: 'new',
    });
    expect(cityLeaderboardRun(city, Number.NaN).durationMs).toBe(0);
  });

  it('keeps the city profile key separate from merge’s profile', () => {
    expect(CITY_LEADERBOARD_PROFILE_KEY).toBe('endchimerge:citybloxx:profile');
    expect(CITY_LEADERBOARD_PROFILE_KEY).not.toBe('endchimerge:profile');
  });
});
