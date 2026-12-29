/**
 * 三本圖鑑（角色、Boss、飾物）：集齊一組給永久小加成與對應屬性增傷。
 * Three compendium books (characters, bosses, accessories): completing a group grants permanent minor bonuses.
 */

import type {
  AttributeConfig,
  AttributeId,
  BalanceConfig,
  CharacterDef,
  CompendiumState,
  SetDef,
  StatMod,
} from './types';

export interface CompendiumContext {
  readonly characters: readonly CharacterDef[];
  readonly attributes: AttributeConfig;
  readonly bossChapters: Readonly<Record<string, number>>;
  readonly sets: readonly SetDef[];
  readonly accessoryTemplates: readonly { readonly id: string; readonly setId: string }[];
}

export interface CompendiumCompleted {
  readonly characterGroups: readonly AttributeId[];
  readonly accessorySets: readonly string[];
  readonly bossCount: number;
}

export interface CompendiumBonuses {
  readonly mods: StatMod[];
  readonly attributeDamageBonus: Partial<Record<AttributeId, number>>;
}

/** 已完成的分組：屬性角色組、飾物套裝、已登錄 Boss 數。 / Completed groups: attribute character groups, accessory sets and registered bosses. */
export function compendiumCompleted(state: CompendiumState, ctx: CompendiumContext): CompendiumCompleted {
  const owned = new Set(state.characters);
  const characterGroups = ctx.attributes.order.filter((attribute) => {
    const group = ctx.characters.filter((entry) => entry.attribute === attribute);

    return group.length > 0 && group.every((entry) => owned.has(entry.id));
  });
  const collectedAccessories = new Set(state.accessories);
  const accessorySets = ctx.sets
    .filter((set) => {
      const pieces = ctx.accessoryTemplates.filter((entry) => entry.setId === set.id);

      return pieces.length > 0 && pieces.every((entry) => collectedAccessories.has(entry.id));
    })
    .map((set) => set.id);
  const bossCount = new Set(state.bosses.filter((id) => id in ctx.bossChapters)).size;

  return { characterGroups, accessorySets, bossCount };
}

/** 圖鑑永久加成：屬性角色組增傷、Boss 數給全隊攻／生、飾物套裝給小加成。 / Permanent compendium bonuses. */
export function compendiumBonuses(state: CompendiumState, ctx: CompendiumContext, balance: BalanceConfig): CompendiumBonuses {
  const completed = compendiumCompleted(state, ctx);
  const cfg = balance.compendium;
  const attributeDamageBonus: Partial<Record<AttributeId, number>> = {};
  const mods: StatMod[] = [];

  for (const attribute of completed.characterGroups) attributeDamageBonus[attribute] = cfg.characterGroupDamageBonus;

  const setCount = completed.accessorySets.length;

  if (completed.bossCount > 0 || setCount > 0) {
    mods.push({
      stat: 'atkPct',
      value: completed.bossCount * cfg.chapterBossAtkPct + setCount * cfg.accessorySetFlatBonus,
    });
    mods.push({
      stat: 'hpPct',
      value: completed.bossCount * cfg.chapterBossHpPct + setCount * cfg.accessorySetFlatBonus,
    });
  }

  return { mods, attributeDamageBonus };
}

/** 圖鑑完成時應發的通用碎片總數（由呼叫端與已發放狀態比對避免重發）。 / Total universal fragments owed for completed groups (caller diffs against already granted state). */
export function compendiumFragmentReward(state: CompendiumState, ctx: CompendiumContext, balance: BalanceConfig): number {
  const completed = compendiumCompleted(state, ctx);
  const cfg = balance.compendium;

  return completed.characterGroups.length * cfg.characterGroupFragments + completed.bossCount * cfg.chapterBossFragments + completed.accessorySets.length * cfg.accessorySetFragments;
}
