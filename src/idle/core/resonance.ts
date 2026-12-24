/**
 * 隊伍屬性共鳴：同屬性 2 位以上強化該屬性攻擊，4 位不同屬性啟動多元共鳴。
 * Squad attribute resonance: 2+ of one element boost that element's ATK; 4 distinct elements grant opening energy & ult charge.
 */

import type { AttributeId, StatMod } from './types';

export const SAME_ELEMENT_ATK_BONUS = 0.15;
export const RAINBOW_START_ENERGY = 15;
export const RAINBOW_ULT_CHARGE = 0.1;

export interface SameElementBonus {
  readonly attribute: AttributeId;
  readonly count: number;
  readonly atkPct: number;
}

export interface SquadResonance {
  readonly sameElements: readonly SameElementBonus[];
  readonly rainbow: boolean;
}

/** 計算目前出戰屬性的共鳴狀態。 / Computes active resonance bonuses from deployed attributes. */
export function evaluateResonance(attributes: readonly AttributeId[]): SquadResonance {
  const counts = new Map<AttributeId, number>();
  for (const attr of attributes) counts.set(attr, (counts.get(attr) ?? 0) + 1);

  const sameElements: SameElementBonus[] = [];
  for (const [attribute, count] of counts.entries()) {
    if (count >= 2) sameElements.push({ attribute, count, atkPct: SAME_ELEMENT_ATK_BONUS });
  }

  return {
    sameElements,
    rainbow: attributes.length >= 4 && counts.size === 4,
  };
}

/** 取得單一隊員從共鳴獲得的加成清單。 / Returns StatMods granted to one member by squad resonance. */
export function resonanceModsFor(attribute: AttributeId, resonance: SquadResonance): StatMod[] {
  const mods: StatMod[] = [];
  if (resonance.sameElements.some((entry) => entry.attribute === attribute)) {
    mods.push({ stat: 'atkPct', value: SAME_ELEMENT_ATK_BONUS });
  }
  if (resonance.rainbow) {
    mods.push({ stat: 'startEnergy', value: RAINBOW_START_ENERGY });
    mods.push({ stat: 'ultCharge', value: RAINBOW_ULT_CHARGE });
  }

  return mods;
}
