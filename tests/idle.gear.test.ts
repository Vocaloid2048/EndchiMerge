/**
 * 命座、碎片與裝備測試：10 合 1、滿命轉通用、裝備數值、套裝、詞條、分解與合成。
 * Constellation, shard and equipment tests: 10-to-1, overflow conversion, gear stats, sets, affixes, dismantle and crafting.
 */

import { describe, expect, it } from 'vitest';
import type { EquipmentCatalog } from '../src/idle/core/equipment';
import {
  ascensionCost,
  craftCost,
  dismantleMaterials,
  emptyLoadout,
  enhanceCost,
  equipmentMods,
  findAccessory,
  findWeapon,
  itemLevelCap,
  makeItem,
  rollAffix,
  setBonuses,
  weaponAtkPct,
} from '../src/idle/core/equipment';
import { createRng } from '../src/idle/core/rng';
import { grantCharacter, grantCharacterShard, grantConstellation, useUniversalConstellation, type ConstellationWallet } from '../src/idle/core/shards';
import type { EquipmentItem } from '../src/idle/core/types';
import { loadShippedIdleConfig } from './idle.helpers';

const config = loadShippedIdleConfig();
const cfg = config.balance.shards;
const catalog: EquipmentCatalog = { equipment: config.equipment, sets: config.sets.sets, growth: config.balance.growth };

function wallet(partial: Partial<ConstellationWallet> = {}): ConstellationWallet {
  return { owned: {}, shards: {}, universalConstellations: 0, ...partial };
}

describe('constellation ledger', () => {
  it('unlocks a new character at constellation 0 and turns duplicates into layers', () => {
    let current = grantCharacter(wallet(), 'si', cfg);
    expect(current.owned['si']).toEqual({ level: 1, breakthrough: 0, constellation: 0 });

    for (let i = 0; i < 10; i += 1) current = grantCharacter(current, 'si', cfg);
    expect(current.owned['si']!.constellation).toBe(10);
    expect(current.universalConstellations).toBe(0);

    current = grantCharacter(current, 'si', cfg);
    expect(current.owned['si']!.constellation).toBe(10);
    expect(current.universalConstellations).toBe(1);
  });

  it('combines ten character shards into one layer and settles before unlock', () => {
    let current = grantCharacterShard(wallet(), 'admin', 25, cfg);
    expect(current.shards['admin']).toBe(25);

    current = grantCharacter(current, 'admin', cfg);
    expect(current.owned['admin']!.constellation).toBe(2);
    expect(current.shards['admin']).toBe(5);
  });

  it('converts extra shards to universal constellations after the tenth layer', () => {
    let current = wallet({ owned: { si: { level: 1, breakthrough: 0, constellation: 10 } }, shards: { si: 23 }, universalConstellations: 0 });
    current = grantCharacterShard(current, 'si', 2, cfg);

    expect(current.owned['si']!.constellation).toBe(10);
    expect(current.universalConstellations).toBe(2);
    expect(current.shards['si']).toBe(5);
  });

  it('stores a constellation for an unowned character as ten shards', () => {
    const current = grantConstellation(wallet(), 'jue', cfg);

    expect(current.owned['jue']).toBeUndefined();
    expect(current.shards['jue']).toBe(10);
  });

  it('spends a universal constellation only when allowed', () => {
    const base = wallet({ owned: { si: { level: 1, breakthrough: 0, constellation: 2 } }, universalConstellations: 1 });
    const next = useUniversalConstellation(base, 'si', cfg);

    expect(next?.owned['si']!.constellation).toBe(3);
    expect(next?.universalConstellations).toBe(0);
    expect(useUniversalConstellation({ ...base, universalConstellations: 0 }, 'si', cfg)).toBeNull();
    expect(useUniversalConstellation(base, 'unknown', cfg)).toBeNull();
  });
});

describe('equipment', () => {
  it('scales weapon attack percent with level and ascension', () => {
    const weapon = findWeapon(catalog, 'w_ember');
    expect(weapon).toBeDefined();
    const base = makeItem('w1', weapon!, config.balance.growth);
    const leveled: EquipmentItem = { ...base, level: 10, ascension: 1 };
    const expected = weapon!.atkPctBase * config.balance.growth.weapon.enhanceGrowth ** 10 * config.balance.growth.weapon.ascensionMult;

    expect(weaponAtkPct(weapon!, base, config.balance.growth)).toBeCloseTo(weapon!.atkPctBase);
    expect(weaponAtkPct(weapon!, leveled, config.balance.growth)).toBeCloseTo(expected);
    expect(itemLevelCap(base, config.balance.growth)).toBe(20);
    expect(itemLevelCap(leveled, config.balance.growth)).toBe(20);
  });

  it('grants 2-piece and 4-piece bonuses according to equipped accessories', () => {
    const pieces = ['acc_ember_head', 'acc_ember_body', 'acc_ember_legs', 'acc_ember_boots'];
    const make = (id: string, slot: 'head' | 'body' | 'legs' | 'boots'): EquipmentItem => {
      const template = findAccessory(catalog, id)!;
      const item = makeItem(id, template, config.balance.growth);
      expect(item.slot).toBe(slot);
      return item;
    };
    const two = { ...emptyLoadout(), head: make(pieces[0]!, 'head'), body: make(pieces[1]!, 'body') };
    const four = { ...two, legs: make(pieces[2]!, 'legs'), boots: make(pieces[3]!, 'boots') };
    const twoBonus = setBonuses(two, catalog);
    const fourBonus = setBonuses(four, catalog);

    expect(twoBonus.counts['set_ember']).toBe(2);
    expect(twoBonus.mods).toContainEqual({ stat: 'atkPct', value: 0.08 });
    expect(twoBonus.mods.some((mod) => mod.stat === 'cooldownReduce')).toBe(false);
    expect(fourBonus.mods.some((mod) => mod.stat === 'cooldownReduce' && mod.value === 1)).toBe(true);
    expect(equipmentMods(four, catalog).some((mod) => mod.stat === 'flatAtk')).toBe(true);
  });

  it('rolls affixes inside the configured ranges and deterministically', () => {
    const rngA = createRng(42);
    const rngB = createRng(42);

    for (let i = 0; i < 30; i += 1) {
      const affix = rollAffix(config.equipment.affixes, rngA);
      const again = rollAffix(config.equipment.affixes, rngB);
      const def = config.equipment.affixes.find((entry) => entry.stat === affix.stat);

      expect(def).toBeDefined();
      expect(affix.value).toBeGreaterThanOrEqual(def!.min);
      expect(affix.value).toBeLessThanOrEqual(def!.max);
      expect(again).toEqual(affix);
    }
  });

  it('computes dismantle materials, crafting cost and upgrade costs by tier', () => {
    const template = findAccessory(catalog, 'acc_tide_head')!;
    const item: EquipmentItem = { ...makeItem('a1', template, config.balance.growth), level: 25 };
    const amount = dismantleMaterials(item, config.equipment);

    expect(amount).toBe(config.equipment.dismantle.materialBase + 2 * config.equipment.dismantle.perTenLevels);
    expect(craftCost(config.equipment)).toEqual({ materials: config.equipment.craft.materialBase, gold: config.equipment.craft.goldBase });
    expect(enhanceCost({ ...item, level: 20 }, config.balance)).toBeGreaterThan(enhanceCost({ ...item, level: 0 }, config.balance));
    expect(ascensionCost({ ...item, ascension: 2 }, config.balance).gold).toBeGreaterThan(ascensionCost({ ...item, ascension: 0 }, config.balance).gold);
  });
});
