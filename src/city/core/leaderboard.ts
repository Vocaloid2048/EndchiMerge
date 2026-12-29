/**
 * 城市排行榜的資料映射：把整座城市的現況換算成排行榜的一局紀錄。
 * City leaderboard mapping: turns the current city into one leaderboard run record.
 *
 * 城市是**累積**的存檔，不是一局一局重來：排行榜記的是「這座城市達到過的最高總人口」。
 * `score` 因此是整座城市的人口，`merges`／`maxCombo` 則是全城樓層與 PERFECT 層數的累計，
 * 對應伺服器合理性檢查的「樓層數／完美數」欄位；城市榜只顯示人口，其餘欄位不進 city 榜面。
 * The city is a **cumulative** save rather than a series of runs: the board records the highest
 * total population the city has ever reached. `score` is the whole city's population, while
 * `merges`/`maxCombo` are cumulative floors and PERFECT floors, mirroring the server's sanity
 * fields; the city board shows population only and never displays the other two.
 */

import { STORAGE_PREFIX } from '../../core/constants';
import type { LeaderboardRun } from '../../game/leaderboard';
import type { City } from './city';

/**
 * 城市自己的本機紀錄鍵：與合併遊戲的 `endchimerge:profile` 分開，兩邊的最高紀錄才不會互相覆蓋。
 * The city's own local-record key, separate from merge's `endchimerge:profile` so the two games'
 * bests never overwrite each other.
 */
export const CITY_LEADERBOARD_PROFILE_KEY = `${STORAGE_PREFIX}:citybloxx:profile`;

/**
 * 城市的玩法模式一律上報為新玩法：城市的兩種模式只改吊臂移動，人口公式相同，榜不應被拆成兩邊。
 * City runs are always reported as the new mode: the two city modes only change crane motion and
 * share one population formula, so the board must not be split in two.
 */
export const CITY_LEADERBOARD_MODE = 'new' as const;

/**
 * 把城市現況組成排行榜紀錄；`durationMs` 是這次工作階段已遊玩的時長。
 * Builds a leaderboard record from the current city; `durationMs` is the time played this session.
 */
export function cityLeaderboardRun(city: City, durationMs: number): LeaderboardRun {
  let floors = 0;
  let perfects = 0;
  for (const building of city.buildingRecords) {
    floors += building.floors;
    perfects += building.perfectCount;
  }

  return {
    score: city.totalPopulation,
    merges: floors,
    drops: floors,
    maxCombo: perfects,
    durationMs: Number.isFinite(durationMs) ? Math.max(0, Math.trunc(durationMs)) : 0,
    mode: CITY_LEADERBOARD_MODE,
  };
}
