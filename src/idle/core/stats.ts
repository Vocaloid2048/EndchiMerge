/**
 * 角色最終數值：基礎值 × 稀有度 × 等級 × 突破 × 命座（加法）＋ 裝備、科技與圖鑑的加成。
 * Final character stats: base × rarity × level × breakthrough × constellation (additive) plus gear, tech and compendium mods.
 */

import type { BalanceConfig, CharacterDef, ModStat, OwnedCharacter, StatMod } from './types';

export interface CombatStats {
  readonly atk: number;
  readonly hp: number;
  readonly def: number;
  readonly atkSpeed: number;
  readonly skillDmg: number;
  readonly ultCharge: number;
  readonly critRate: number;
  readonly critDamage: number;
  readonly healBonus: number;
  readonly breakBonus: number;
  readonly startEnergy: number;
  readonly cooldownReduce: number;
  readonly offlineBonus: number;
  readonly dropBonus: number;
}

export type ModTotals = Record<ModStat, number>;

const MOD_KEYS: readonly ModStat[] = [
  'atkPct',
  'hpPct',
  'defPct',
  'flatAtk',
  'flatHp',
  'flatDef',
  'flatAtkSpeed',
  'skillDmg',
  'ultCharge',
  'atkSpeedPct',
  'healBonus',
  'breakBonus',
  'startEnergy',
  'offlineBonus',
  'dropBonus',
  'cooldownReduce',
  'critRate',
  'critDamage',
];

/** 空的加成總表。 / An empty modifier total. */
export function emptyModTotals(): ModTotals {
  const totals = {} as ModTotals;

  for (const key of MOD_KEYS) totals[key] = 0;

  return totals;
}

/**
 * 把多組加成合併成總表（同名相加）。
 * Merges several modifier lists into one total table (same keys add up).
 */
export function totalMods(...lists: readonly (readonly StatMod[])[]): ModTotals {
  const totals = emptyModTotals();

  for (const list of lists) {
    for (const mod of list) totals[mod.stat] += mod.value;
  }

  return totals;
}

/**
 * 把總表還原成加成清單（給需要再合併的呼叫端）。
 * Turns a total table back into a modifier list for callers that merge again.
 */
export function toModList(totals: ModTotals): StatMod[] {
  return MOD_KEYS.filter((key) => totals[key] !== 0).map((stat) => ({ stat, value: totals[stat] }));
}

/**
 * 計算一名角色的戰鬥數值；`multipliers` 預留給二周目等全域倍率。
 * Computes one character's combat stats; `multipliers` is for global multipliers such as New Game+.
 */
export function buildCombatStats(
  character: CharacterDef,
  owned: OwnedCharacter,
  mods: ModTotals,
  balance: BalanceConfig,
  multipliers: { readonly damageMult?: number; readonly hpMult?: number } = {},
): CombatStats {
  const growth = balance.growth;
  const rarityKey = String(character.rarity) as '1' | '2' | '3';
  const scale =
    growth.rarityStatMult[rarityKey] *
    Math.pow(growth.levelGrowthPerLevel, Math.max(0, owned.level - 1)) *
    Math.pow(growth.breakthroughStatMult, Math.max(0, owned.breakthrough));
  const layer = growth.constellationPerLayer[rarityKey] * Math.max(0, owned.constellation);
  const roleStats = growth.constellationStatsByRole[character.role];
  const constellation = (stat: 'atk' | 'hp' | 'def' | 'skillDmg' | 'ultCharge' | 'heal'): number =>
    roleStats.includes(stat) ? layer : 0;
  const damageMult = multipliers.damageMult ?? 1;
  const hpMult = multipliers.hpMult ?? 1;

  return {
    atk: (character.base.atk * scale * (1 + constellation('atk')) * (1 + mods.atkPct) + mods.flatAtk) * damageMult,
    hp: (character.base.hp * scale * (1 + constellation('hp')) * (1 + mods.hpPct) + mods.flatHp) * hpMult,
    def: character.base.def * scale * (1 + constellation('def')) * (1 + mods.defPct) + mods.flatDef,
    atkSpeed: Math.max(1, character.base.atkSpeed * (1 + mods.atkSpeedPct) + mods.flatAtkSpeed),
    skillDmg: constellation('skillDmg') + mods.skillDmg,
    ultCharge: Math.max(0.1, character.base.ultCharge * (1 + constellation('ultCharge') + mods.ultCharge)),
    critRate: Math.min(1, balance.battle.critRate + mods.critRate),
    critDamage: balance.battle.critDamage + mods.critDamage,
    healBonus: constellation('heal') + mods.healBonus,
    breakBonus: mods.breakBonus,
    startEnergy: mods.startEnergy,
    cooldownReduce: mods.cooldownReduce,
    offlineBonus: mods.offlineBonus,
    dropBonus: mods.dropBonus,
  };
}

/**
 * 單一角色的粗略戰力評分（供一鍵最強裝備與模擬報告使用）。
 * Coarse power score for one character (used by one-click best gear and simulation reports).
 */
export function combatPower(stats: CombatStats): number {
  const crit = 1 + stats.critRate * (stats.critDamage - 1);

  return stats.atk * (1 + stats.skillDmg) * crit * (1 + stats.atkSpeed / 400);
}

/** 小隊總戰力（四捨五入）。 / Total squad power, rounded. */
export function teamPower(statsList: readonly CombatStats[]): number {
  let sum = 0;

  for (const stats of statsList) sum += combatPower(stats);

  return Math.round(sum);
}
