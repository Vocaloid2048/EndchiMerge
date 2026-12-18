/**
 * 遊戲（伺服器端）：一局屬於哪個遊戲，決定它落在哪個遊戲的榜與 profile，也決定榜的篩選。
 * Games on the server: a run's game picks which game's board and profile row it lands in, and what a board filters to.
 */

export type RunGame = 'merge' | 'citybloxx';

/** 所有遊戲；舊客戶端沒送 `game` 時一律當作方團團大作戰。 */
export const RUN_GAMES: readonly RunGame[] = ['merge', 'citybloxx'];

export const DEFAULT_RUN_GAME: RunGame = 'merge';

export function isRunGame(value: unknown): value is RunGame {
  return value === 'merge' || value === 'citybloxx';
}
