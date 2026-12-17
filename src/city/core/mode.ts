/**
 * 城市遊戲的玩法模式與吊臂運動種類：純型別與判斷，不含執行期狀態。
 * Game modes and crane motion kinds for the city game: types and guards only, no runtime state.
 */

/** 新模式有技能並可切換吊臂運動；傳統模式沒有技能、固定鐘擺。 */
/** New mode has skills and switchable crane motion; traditional has no skills and a fixed pendulum. */
export const CITY_GAME_MODES = ['new', 'traditional'] as const;
export type CityGameMode = (typeof CITY_GAME_MODES)[number];
export const DEFAULT_CITY_GAME_MODE: CityGameMode = 'new';

/** 鐘擺走弧線並在兩端抬高；左右移動為原有的水平正弦滑行。 */
/** Pendulum swings on an arc and lifts at the ends; slide is the original horizontal sine glide. */
export const CRANE_MOTIONS = ['pendulum', 'slide'] as const;
export type CraneMotion = (typeof CRANE_MOTIONS)[number];
export const DEFAULT_CRANE_MOTION: CraneMotion = 'pendulum';

export function isCityGameMode(value: unknown): value is CityGameMode {
  return typeof value === 'string' && (CITY_GAME_MODES as readonly string[]).includes(value);
}

export function isCraneMotion(value: unknown): value is CraneMotion {
  return typeof value === 'string' && (CRANE_MOTIONS as readonly string[]).includes(value);
}

/**
 * 該模式實際可用的運動：傳統模式一律鐘擺，新模式採用儲存的選擇。
 * The motion a mode actually runs: traditional is always the pendulum; new uses the stored choice.
 */
export function motionForMode(mode: CityGameMode, motion: CraneMotion): CraneMotion {
  return mode === 'traditional' ? 'pendulum' : motion;
}
