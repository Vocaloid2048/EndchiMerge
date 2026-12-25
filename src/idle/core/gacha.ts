/**
 * 抽卡：指定 3★ 池（50 抽不歪）與範圍池（自選 5 人、20 抽保底），另設每 10 抽必出 ≥2★。
 * Gacha: designated 3★ pool (50-pull guarantee) and range pool (five picks, 20-pull guarantee), plus a 10-pull ≥2★ floor.
 */

import type { GachaConfig, GachaState, Rarity } from './types';
import type { Rng } from './rng';

export interface GachaPoolCharacter {
  readonly id: string;
  readonly rarity: Rarity;
}

export interface GachaPool {
  readonly kind: 'designated' | 'range';
  /** 完整名冊，按稀有度抽。 / The full roster drawn from by rarity. */
  readonly roster: readonly GachaPoolCharacter[];
  /** 指定池所選的 3★ 角色 id。 / The chosen 3★ for the designated pool. */
  readonly chosenId?: string | null;
  /** 範圍池所選的五名角色 id。 / The five chosen ids for the range pool. */
  readonly rangeIds?: readonly string[];
}

export interface PullOutcome {
  readonly characterId: string;
  readonly rarity: Rarity;
  readonly viaSrPity: boolean;
  readonly viaPoolPity: boolean;
}

/** 空的抽卡狀態。 / A fresh gacha state. */
export function emptyGachaState(): GachaState {
  return { totalPulls: 0, designatedCharId: null, designatedPulls: 0, rangeIds: [], rangePulls: 0, srPulls: 0 };
}

/** 改指定角色；保底計數不重置。 / Changes the designated 3★; the pity counter is kept. */
export function setDesignated(state: GachaState, charId: string): GachaState {
  return { ...state, designatedCharId: charId };
}

/** 改範圍池名單；保底計數不重置。 / Changes the range list; the pity counter is kept. */
export function setRange(state: GachaState, ids: readonly string[]): GachaState {
  return { ...state, rangeIds: [...ids] };
}

function rollRarity(rng: Rng, cfg: GachaConfig): Rarity {
  const roll = rng.next() * 100;
  const rate3 = cfg.rates['3'];
  const rate2 = cfg.rates['2'];

  if (roll < rate3) return 3;
  if (roll < rate3 + rate2) return 2;

  return 1;
}

function pickUniform<T>(list: readonly T[], rng: Rng): T {
  return list[Math.floor(rng.next() * list.length)] as T;
}

function pickByRarity(roster: readonly GachaPoolCharacter[], rarity: Rarity, rng: Rng): GachaPoolCharacter {
  const matching = roster.filter((entry) => entry.rarity === rarity);

  return pickUniform(matching.length > 0 ? matching : roster, rng);
}

/**
 * 抽一次：先算稀有度（含 10 抽 ≥2★ 保底），再套池保底，最後更新三組計數。
 * One pull: rarity first (with the 10-pull ≥2★ floor), then pool pity, then update the three counters.
 */
export function pull(state: GachaState, pool: GachaPool, cfg: GachaConfig, rng: Rng): { state: GachaState; outcome: PullOutcome } {
  const isDesignated = pool.kind === 'designated';
  const poolPulls = (isDesignated ? state.designatedPulls : state.rangePulls) + 1;
  const srWouldTrigger = state.srPulls + 1 >= cfg.srPity;
  let viaPoolPity = false;
  let viaSrPity = false;
  let rarity: Rarity;
  let characterId: string;
  let resetPoolCounter = false;

  if (isDesignated && pool.chosenId != null && poolPulls >= cfg.designatedPity) {
    rarity = cfg.designatedRarity;
    characterId = pool.chosenId;
    viaPoolPity = true;
    resetPoolCounter = true;
  } else if (!isDesignated && poolPulls >= cfg.rangePity && (pool.rangeIds ?? []).length > 0) {
    const chosen = pickUniform(pool.rangeIds ?? [], rng);
    const entry = pool.roster.find((item) => item.id === chosen);
    rarity = entry?.rarity ?? 1;
    characterId = chosen;
    viaPoolPity = true;
    resetPoolCounter = true;
  } else {
    rarity = rollRarity(rng, cfg);
    if (rarity < cfg.srMinRarity && srWouldTrigger) {
      rarity = cfg.srMinRarity;
      viaSrPity = true;
    }
    if (isDesignated && pool.chosenId != null && rarity >= cfg.designatedRarity) {
      /* 指定池不會歪：任何 3★ 結果都直接給予指定角色。 / Designated pool never off-rates: every 3★ result is the chosen character. */
      characterId = pool.chosenId;
    } else {
      const picked = pickByRarity(pool.roster, rarity, rng);
      characterId = picked.id;
      rarity = picked.rarity;
    }
    if (isDesignated && pool.chosenId != null && characterId === pool.chosenId) resetPoolCounter = true;
    if (!isDesignated && (pool.rangeIds ?? []).includes(characterId)) resetPoolCounter = true;
  }

  const designatedPulls = isDesignated ? (resetPoolCounter ? 0 : poolPulls) : state.designatedPulls;
  const rangePulls = !isDesignated ? (resetPoolCounter ? 0 : poolPulls) : state.rangePulls;
  const srPulls = rarity >= cfg.srMinRarity ? 0 : state.srPulls + 1;

  return {
    state: {
      ...state,
      designatedCharId: isDesignated ? (pool.chosenId ?? state.designatedCharId) : state.designatedCharId,
      rangeIds: !isDesignated ? [...(pool.rangeIds ?? state.rangeIds)] : state.rangeIds,
      designatedPulls,
      rangePulls,
      srPulls,
      totalPulls: state.totalPulls + 1,
    },
    outcome: { characterId, rarity, viaSrPity, viaPoolPity },
  };
}

/** 連續抽 `count` 次，回傳最終狀態與每次結果。 / Pulls `count` times, returning the final state and every outcome. */
export function pullMany(
  state: GachaState,
  pool: GachaPool,
  cfg: GachaConfig,
  rng: Rng,
  count: number,
): { state: GachaState; outcomes: PullOutcome[] } {
  let current = state;
  const outcomes: PullOutcome[] = [];

  for (let i = 0; i < Math.max(0, Math.floor(count)); i += 1) {
    const next = pull(current, pool, cfg, rng);
    current = next.state;
    outcomes.push(next.outcome);
  }

  return { state: current, outcomes };
}
