/**
 * 首領掉落：抽卡券、對應屬性角色的命座碎片、直接命座與飾物。
 * Boss drops: tickets, constellation shards for same-attribute characters, a direct constellation and accessories.
 */

import type { Rng } from './rng';
import type { BalanceConfig, BossDef, CharacterDef, EquipmentConfig } from './types';

export interface BossDrops {
  readonly tickets: number;
  readonly shardCharId: string | null;
  readonly constellationCharId: string | null;
  readonly accessoryTemplateId: string | null;
}

/**
 * 抽一次首領掉落：票券按區間抽、碎片／命座取自同屬性角色、飾物均勻抽。
 * Rolls boss drops: tickets within the configured band, shards and constellations among same-attribute characters, accessories uniformly.
 */
export function rollBossDrops(
  rng: Rng,
  boss: BossDef,
  characters: readonly CharacterDef[],
  equipment: EquipmentConfig,
  balance: BalanceConfig,
): BossDrops {
  const cfg = balance.drops;
  const sameAttribute = characters.filter((entry) => entry.attribute === boss.attribute);
  const pool = sameAttribute.length > 0 ? sameAttribute : characters;
  const pickCharacter = (): string | null => (pool.length === 0 ? null : (pool[Math.floor(rng.next() * pool.length)] as CharacterDef).id);
  const ticketChance = rng.range(balance.economy.rewards.ticketChanceBossMin, balance.economy.rewards.ticketChanceBossMax);
  const tickets = rng.next() < ticketChance ? 1 : 0;
  const shardCharId = rng.next() < cfg.bossShardChance ? pickCharacter() : null;
  const constellationCharId = rng.next() < cfg.bossConstellationChance ? pickCharacter() : null;
  const accessory =
    rng.next() < cfg.bossAccessoryChance && equipment.accessories.length > 0
      ? (equipment.accessories[Math.floor(rng.next() * equipment.accessories.length)] as { readonly id: string }).id
      : null;

  return { tickets, shardCharId, constellationCharId, accessoryTemplateId: accessory };
}
