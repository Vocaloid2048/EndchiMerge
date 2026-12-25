/**
 * 二周目（輪迴）：通關 100 關後手動觸發，只重置主線進度並累積永久輪迴加成。
 * New Game+ (loops): triggered manually after stage 100, resets only main-line progress and stacks permanent bonuses.
 */

import type { PrestigeConfig, ProgressState } from './types';

export interface PrestigeTotals {
  readonly damageMult: number;
  readonly hpMult: number;
  readonly dropMult: number;
  readonly offlineMult: number;
  readonly enemyMult: number;
}

/** 是否可開啟二周目。 / Whether a loop can be started. */
export function canPrestige(highestCleared: number, cfg: PrestigeConfig): boolean {
  return highestCleared >= cfg.requiredClearedStage;
}

/** 目前輪迴層數帶來的全域倍率（第 0 周目全為 1）。 / Global multipliers from the loop count (all 1 at loop 0). */
export function prestigeTotals(loopCount: number, cfg: PrestigeConfig): PrestigeTotals {
  const loops = Math.max(0, Math.floor(loopCount));

  return {
    damageMult: Math.pow(cfg.damageMultPerLoop, loops),
    hpMult: Math.pow(cfg.hpMultPerLoop, loops),
    dropMult: Math.pow(cfg.dropMultPerLoop, loops),
    offlineMult: Math.pow(cfg.offlineMultPerLoop, loops),
    enemyMult: Math.pow(cfg.enemyMultPerLoop, loops),
  };
}

/**
 * 套用二周目：主線回到第 1 章第 1 關、首通清空，無盡層數與輪迴數保留；其餘養成由呼叫端保留。
 * Applies a loop: main-line progress resets to chapter 1 stage 1, highestCleared clears; endless floor and loop count persist.
 */
export function applyPrestige(progress: ProgressState, cfg: PrestigeConfig): ProgressState | null {
  if (!canPrestige(progress.highestCleared, cfg)) return null;

  return {
    chapter: 1,
    stage: 1,
    highestCleared: 0,
    endlessFloor: progress.endlessFloor,
    loopCount: progress.loopCount + 1,
  };
}
