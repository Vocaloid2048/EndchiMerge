/**
 * 八屬性環形剋制：剋制、被剋與護盾倍率都在這裡。
 * Eight-attribute ring counters: advantage, disadvantage and shield multipliers live here.
 */

import type { AttributeConfig, AttributeId, BattleConfig } from './types';

/**
 * 取得某屬性剋制的下一個屬性（依 `attributes.json` 的 order 環形）。
 * Returns the attribute this one counters (cyclic over the order in attributes.json).
 */
export function counteredAttribute(order: readonly AttributeId[], attacker: AttributeId): AttributeId {
  const index = order.indexOf(attacker);

  return order[(index + 1) % order.length] ?? attacker;
}

/**
 * 攻方對守方的屬性倍率：剋制 ×1.5、被剋 ×0.75、其餘 ×1。
 * Attacker-to-defender elemental multiplier: counter ×1.5, countered ×0.75, otherwise ×1.
 */
export function attributeMultiplier(
  attacker: AttributeId,
  defender: AttributeId,
  attributes: AttributeConfig,
  battle: BattleConfig,
): number {
  const order = attributes.order;

  if (counteredAttribute(order, attacker) === defender) return battle.attrCounterMult;
  if (counteredAttribute(order, defender) === attacker) return battle.attrCounteredMult;

  return 1;
}

/**
 * 攻擊護盾時的倍率：剋制任一盾屬性 ×2、同屬性 ×0.5、其餘 ×1。
 * Multiplier when hitting a shield: counters any shield attribute ×2, same attribute ×0.5, else ×1.
 */
export function shieldMultiplier(
  attacker: AttributeId,
  shieldAttributes: readonly AttributeId[],
  attributes: AttributeConfig,
  battle: BattleConfig,
): number {
  const order = attributes.order;
  const countered = counteredAttribute(order, attacker);

  if (shieldAttributes.includes(countered)) return battle.shieldCounterMult;
  if (shieldAttributes.includes(attacker)) return battle.shieldSameMult;

  return 1;
}

/**
 * 給所有屬性對應其剋制對象，方便 UI 與驗證使用。
 * Maps every attribute to the one it counters, for UI and validation.
 */
export function counterTable(order: readonly AttributeId[]): Readonly<Record<AttributeId, AttributeId>> {
  const table = {} as Record<AttributeId, AttributeId>;

  for (const attribute of order) table[attribute] = counteredAttribute(order, attribute);

  return table;
}
