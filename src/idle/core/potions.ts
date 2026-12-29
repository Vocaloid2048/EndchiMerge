/**
 * 治療藥物系統：三階藥水（小／中／大），可由打怪掉落、戰鬥自動使用與商店無限購買。
 * Healing potion system: three tiers (small/medium/large), dropped from mobs, auto-used in battle and unlimited in shop.
 */

import type { IdleSave } from './player';

export type PotionId = 'small' | 'medium' | 'large';

export interface PotionDef {
  readonly id: PotionId;
  readonly name: string;
  readonly desc: string;
  readonly healRatio: number;
  readonly shopCost: number;
  readonly dropChance: number;
}

export const POTION_DEFS: readonly PotionDef[] = [
  { id: 'small', name: '小治療藥水', desc: '回復 25% 最大生命', healRatio: 0.25, shopCost: 150, dropChance: 0.22 },
  { id: 'medium', name: '中治療藥水', desc: '回復 50% 最大生命', healRatio: 0.5, shopCost: 400, dropChance: 0.08 },
  { id: 'large', name: '大治療藥水', desc: '回復 85% 最大生命', healRatio: 0.85, shopCost: 900, dropChance: 0.02 },
];

export function potionCount(save: IdleSave, id: PotionId): number {
  return Math.max(0, save.potions?.[id] ?? 0);
}

export function addPotion(save: IdleSave, id: PotionId, amount: number): IdleSave {
  const next = { ...(save.potions ?? {}), [id]: potionCount(save, id) + amount };

  return { ...save, potions: next };
}

/** 隨機判定一隻小怪掉落哪種藥水（無掉落回 null）。 / Rolls a mob potion drop (or null). */
export function rollMobPotionDrop(roll: number): PotionDef | null {
  if (roll < 0.02) return POTION_DEFS[2] ?? null;
  if (roll < 0.1) return POTION_DEFS[1] ?? null;
  if (roll < 0.32) return POTION_DEFS[0] ?? null;

  return null;
}

/** 依目前血量比例挑選最適合且庫存 > 0 的藥水（所有戰鬥默認自動使用，血量低於 60% 即觸發）。 / Picks the best available potion when an ally drops below 60% HP. */
export function pickAutoPotion(save: IdleSave, hpRatio: number): PotionDef | null {
  if (hpRatio <= 0 || hpRatio >= 0.6) return null;
  const order: readonly PotionId[] =
    hpRatio < 0.25
      ? ['large', 'medium', 'small']
      : hpRatio < 0.45
        ? ['medium', 'small', 'large']
        : ['small', 'medium', 'large'];
  for (const id of order) {
    if (potionCount(save, id) > 0) {
      return POTION_DEFS.find((p) => p.id === id) ?? null;
    }
  }

  return null;
}

/** 消耗一瓶藥水並回傳新存檔（庫存不足回 null）。 / Consumes one potion, returning null if none left. */
export function consumePotion(save: IdleSave, id: PotionId): IdleSave | null {
  const have = potionCount(save, id);
  if (have <= 0) return null;

  return { ...save, potions: { ...(save.potions ?? {}), [id]: have - 1 } };
}
