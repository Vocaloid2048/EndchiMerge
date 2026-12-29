/**
 * 無盡模式：101 層起延續每 10 層一個數量級，每 10 層一個 Boss（配置循環），Boss 掉命座碎片／命座／抽卡券。
 * Endless mode: from floor 101, ×10 per ten floors, a boss every ten floors (cycled configs), dropping shards, constellations and tickets.
 */

import type { BalanceConfig, EndlessBossDef, EndlessBossesConfig, StageConfig } from './types';
import type { Rng } from './rng';

export const ENDLESS_SHARD_CHANCE = 0.005;
export const ENDLESS_CONSTELLATION_CHANCE = 0.0005;

/** 樓層是否為無盡 Boss 層。 / Whether the floor is an endless boss floor. */
export function isEndlessBossFloor(floor: number, stages: StageConfig): boolean {
  if (floor < stages.endless.startFloor) return false;

  return floor % stages.endless.bossEvery === 0;
}

/**
 * 無盡樓層的敵人倍率：主線第 10 章之後每 10 層再 ×10。
 * Enemy multiplier for an endless floor: ×10 per ten floors past the final main stage.
 */
export function endlessFloorMultiplier(floor: number, stages: StageConfig): number {
  const mainStages = stages.chapters * stages.stagesPerChapter;
  const extra = Math.max(0, floor - mainStages) / stages.endless.floorWidth;

  return Math.pow(10, stages.chapters - 1 + extra);
}

/** 該層用哪個無盡 Boss 模板（循環使用）。 / Which endless boss template the floor uses (cycled). */
export function endlessBossForFloor(floor: number, stages: StageConfig, cfg: EndlessBossesConfig): EndlessBossDef {
  const bosses = cfg.bosses;
  const index = Math.floor((floor - stages.endless.startFloor) / stages.endless.bossEvery);
  const wrapped = ((index % bosses.length) + bosses.length) % bosses.length;

  return bosses[wrapped] as EndlessBossDef;
}

export interface EndlessDrops {
  readonly shards: number;
  readonly constellation: boolean;
  readonly tickets: number;
}

/**
 * 無盡 Boss 掉落：命座碎片（低）、直接命座（更低）、抽卡券（0.1–0.5% 用 rng 在區間內抽取）。
 * Endless boss drops: shards (low), a direct constellation (lower) and tickets (uniform 0.1–0.5%).
 */
export function rollEndlessDrops(rng: Rng, balance: BalanceConfig): EndlessDrops {
  const rewards = balance.economy.rewards;
  const shards = rng.next() < ENDLESS_SHARD_CHANCE ? 1 : 0;
  const constellation = rng.next() < ENDLESS_CONSTELLATION_CHANCE;
  const ticketChance = rng.range(rewards.ticketChanceBossMin, rewards.ticketChanceBossMax);

  return { shards, constellation, tickets: rng.next() < ticketChance ? 1 : 0 };
}
