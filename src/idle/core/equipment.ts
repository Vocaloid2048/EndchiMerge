/**
 * 裝備：武器（主 DPS）與四格飾物（頭盔／盔甲／護腿／靴）的數值、套裝、詞條、分解與合成。
 * Equipment: weapons and four accessory slots, set bonuses, affixes, dismantling and crafting.
 */

import type {
  AccessorySlot,
  AccessoryTemplate,
  BalanceConfig,
  EquipmentConfig,
  EquipmentItem,
  GrowthConfig,
  Loadout,
  ModStat,
  SetDef,
  SlotId,
  StatMod,
  WeaponTemplate,
} from './types';
import type { Rng } from './rng';

export interface EquipmentCatalog {
  readonly equipment: EquipmentConfig;
  readonly sets: readonly SetDef[];
  readonly growth: GrowthConfig;
}

const FLAT_TO_MOD: Readonly<Record<'atk' | 'hp' | 'def' | 'atkSpeed', ModStat>> = {
  atk: 'flatAtk',
  hp: 'flatHp',
  def: 'flatDef',
  atkSpeed: 'flatAtkSpeed',
};

/** 找武器模板；找不到回 `undefined`。 / Finds a weapon template or `undefined`. */
export function findWeapon(catalog: EquipmentCatalog, id: string): WeaponTemplate | undefined {
  return catalog.equipment.weapons.find((entry) => entry.id === id);
}

/** 找飾物模板；找不到回 `undefined`。 / Finds an accessory template or `undefined`. */
export function findAccessory(catalog: EquipmentCatalog, id: string): AccessoryTemplate | undefined {
  return catalog.equipment.accessories.find((entry) => entry.id === id);
}

/** 依裝備欄位找模板。 / Finds a template by the item's slot. */
export function findTemplate(catalog: EquipmentCatalog, id: string): WeaponTemplate | AccessoryTemplate | undefined {
  return findWeapon(catalog, id) ?? findAccessory(catalog, id);
}

/**
 * 飾物／武器在給定等級與突破下的成長倍率。
 * Growth multiplier of a piece at a given enhance level and ascension.
 */
function itemMult(level: number, ascension: number, growth: GrowthConfig['weapon'] | GrowthConfig['accessory']): number {
  return Math.pow(growth.enhanceGrowth, Math.max(0, level)) * Math.pow(growth.ascensionMult, Math.max(0, ascension));
}

/** 裝備目前的等級上限（已取消突破，統一上限 Lv.20）。 / Unified gear level cap (no ascension). */
export function itemLevelCap(_item: EquipmentItem, _growth: GrowthConfig): number {
  return 20;
}

/** 武器提供給佩戴者的攻擊百分比加成。 / Attack-percent bonus a weapon gives its wearer. */
export function weaponAtkPct(template: WeaponTemplate, item: EquipmentItem, growth: GrowthConfig): number {
  return template.atkPctBase * itemMult(item.level, item.ascension, growth.weapon);
}

/** 飾物固定值與 % 值兩條主屬性。 / The flat and percent main stats of one accessory. */
export function accessoryMainMods(template: AccessoryTemplate, item: EquipmentItem, growth: GrowthConfig): StatMod[] {
  const mult = itemMult(item.level, item.ascension, growth.accessory);

  return [
    { stat: FLAT_TO_MOD[template.main.flat.stat], value: template.main.flat.base * mult },
    { stat: template.main.pct.stat, value: template.main.pct.base * mult },
  ];
}

export interface SetBonusResult {
  readonly mods: StatMod[];
  readonly counts: Readonly<Record<string, number>>;
}

/**
 * 依已裝備飾物計算 2 件套與 4 件套效果。
 * Computes 2-piece and 4-piece bonuses from the equipped accessories.
 */
export function setBonuses(loadout: Loadout, catalog: EquipmentCatalog): SetBonusResult {
  const counts: Record<string, number> = {};
  const mods: StatMod[] = [];

  for (const slot of ['head', 'body', 'legs', 'boots'] as const) {
    const item = loadout[slot];
    if (item === null) continue;
    const template = findAccessory(catalog, item.templateId);
    if (template === undefined) continue;
    counts[template.setId] = (counts[template.setId] ?? 0) + 1;
  }

  for (const set of catalog.sets) {
    const count = counts[set.id] ?? 0;
    if (count >= 2) mods.push(...set.twoPiece);
    if (count >= 4) mods.push(...set.fourPiece);
  }

  return { mods, counts };
}

/**
 * 一整套裝備（武器＋四飾物＋套裝＋詞條）給佩戴者的全部加成。
 * Every modifier one loadout (weapon, accessories, sets, affixes) gives its wearer.
 */
export function equipmentMods(loadout: Loadout, catalog: EquipmentCatalog): StatMod[] {
  const mods: StatMod[] = [];

  if (loadout.weapon !== null) {
    const weapon = findWeapon(catalog, loadout.weapon.templateId);
    if (weapon !== undefined) mods.push({ stat: 'atkPct', value: weaponAtkPct(weapon, loadout.weapon, catalog.growth) });
    if (loadout.weapon.substats !== undefined && loadout.weapon.substats.length > 0) {
      for (const s of loadout.weapon.substats) mods.push({ stat: s.stat, value: s.value });
    } else if (loadout.weapon.affix !== null) {
      mods.push(loadout.weapon.affix);
    }
  }

  for (const slot of ['head', 'body', 'legs', 'boots'] as const) {
    const item = loadout[slot];
    if (item === null) continue;
    const template = findAccessory(catalog, item.templateId);
    if (template !== undefined) mods.push(...accessoryMainMods(template, item, catalog.growth));
    if (item.substats !== undefined && item.substats.length > 0) {
      for (const s of item.substats) mods.push({ stat: s.stat, value: s.value });
    } else if (item.affix !== null) {
      mods.push(item.affix);
    }
  }

  mods.push(...setBonuses(loadout, catalog).mods);

  return mods;
}

/**
 * 抽一次隨機詞條：依權重挑屬性，數值在 [min, max) 內均勻取並取三位小數。
 * Rolls a random affix: weighted stat pick, uniform value within [min, max), rounded to three decimals.
 */
/** 依鎖定副詞條數量計算重鑄通用碎片消耗（0→5、1→10、2→20、3→40）。 / Reroll cost by locked substat count. */
export function rerollSubstatsCost(lockedCount: number): number | null {
  const table = [5, 10, 20, 40];
  if (lockedCount < 0 || lockedCount >= 4) return null;

  return table[lockedCount] ?? null;
}

/** 取得裝備主屬性鍵集合（用於防止副詞條重複）。 / Returns main stat keys of an item to prevent duplicates. */
export function itemMainStatKeys(catalog: EquipmentCatalog, item: EquipmentItem): Set<ModStat> {
  const keys = new Set<ModStat>();
  if (item.slot === 'weapon') {
    keys.add('atkPct');
  } else {
    const acc = findAccessory(catalog, item.templateId);
    if (acc !== undefined) {
      keys.add(FLAT_TO_MOD[acc.main.flat.stat]);
      keys.add(acc.main.pct.stat);
    }
  }

  return keys;
}

/** 確保裝備擁有 4 條不重複的副詞條（相容舊存檔的單一 affix）。 / Ensures 4 unique substats on any item. */
export function ensureFourSubstats(
  item: EquipmentItem,
  catalog: EquipmentCatalog,
  rng: Rng,
): readonly import('./types').SubstatEntry[] {
  const existing =
    item.substats !== undefined && item.substats.length > 0
      ? [...item.substats].slice(0, 4)
      : item.affix !== null
        ? [{ ...item.affix, locked: false }]
        : [];
  const used = itemMainStatKeys(catalog, item);
  for (const s of existing) used.add(s.stat);
  while (existing.length < 4) {
    const rolled = rollAffix(catalog.equipment.affixes, rng, used);
    used.add(rolled.stat);
    existing.push({ ...rolled, locked: false });
  }

  return existing;
}

export function rollAffix(
  affixes: EquipmentConfig['affixes'],
  rng: Rng,
  excludeStats?: ReadonlySet<ModStat>,
): StatMod {
  const pool =
    excludeStats !== undefined && excludeStats.size > 0
      ? affixes.filter((affix) => !excludeStats.has(affix.stat))
      : affixes;
  const candidates = pool.length > 0 ? pool : affixes;
  const total = candidates.reduce((sum, affix) => sum + affix.weight, 0);
  let roll = rng.next() * total;
  let picked = candidates[0];

  for (const affix of candidates) {
    roll -= affix.weight;
    if (roll < 0) {
      picked = affix;
      break;
    }
  }

  const value = Math.round(rng.range(picked.min, picked.max) * 1000) / 1000;

  return { stat: picked.stat, value };
}

/** 分解裝備可得的該部位素材數。 / Materials of the item's slot gained by dismantling it. */
export function dismantleMaterials(item: EquipmentItem, equipment: EquipmentConfig): number {
  return equipment.dismantle.materialBase + Math.floor(Math.max(0, item.level) / 10) * equipment.dismantle.perTenLevels;
}

/** 合成指定部位裝備所需素材與金幣（依模板階級可由章節成本表放大，首版固定）。 */
/** Material and gold cost to craft an item of the chosen slot (flat in v1). */
export function craftCost(equipment: EquipmentConfig): { readonly materials: number; readonly gold: number } {
  return { materials: equipment.craft.materialBase, gold: equipment.craft.goldBase };
}

function costScale(tier: number, economy: BalanceConfig['economy']): number {
  const index = Math.min(Math.max(0, Math.floor(tier)), economy.chapterCostScale.length - 1);

  return economy.chapterCostScale[index];
}

/** 裝備強化一級的金幣成本（依等級所屬十級區間放大）。 / Gold for one enhance level (scaled by the ten-level tier). */
export function enhanceCost(item: EquipmentItem, balance: BalanceConfig): number {
  const tier = Math.floor(Math.max(0, item.level) / 10);
  const ramp = 1 + (item.slot === 'weapon' ? balance.economy.weaponEnhance.perLevelRamp : balance.economy.accessoryEnhance.perLevelRamp) * (Math.max(0, item.level) % 10);
  const base = item.slot === 'weapon' ? balance.economy.weaponEnhance.goldBase : balance.economy.accessoryEnhance.goldBase;

  return Math.round(base * costScale(tier, balance.economy) * ramp);
}

/** 裝備突破一次的金幣與突破素材成本。 / Gold and essence cost for one ascension. */
export function ascensionCost(item: EquipmentItem, balance: BalanceConfig): { readonly gold: number; readonly essence: number } {
  const base = item.slot === 'weapon' ? balance.economy.weaponAscend : balance.economy.accessoryAscend;
  const scale = costScale(item.ascension, balance.economy);

  return { gold: Math.round(base.goldBase * scale), essence: Math.round(base.essenceBase * scale) };
}

/** 建立新裝備（等級 0、未突破、無詞條）。 / Creates a fresh item (level 0, no ascension, no affix). */
export function makeItem(uid: string, template: WeaponTemplate | AccessoryTemplate, growth: GrowthConfig): EquipmentItem {
  void growth;

  return { uid, templateId: template.id, slot: template.kind === 'weapon' ? 'weapon' : (template.slot as AccessorySlot), level: 0, ascension: 0, affix: null };
}

/** 某欄位是否裝有對應模板；回傳 `true` 才算有效裝備。 / Whether the slot holds a matching template. */
export function slotAccepts(template: WeaponTemplate | AccessoryTemplate, slot: SlotId): boolean {
  return template.kind === 'weapon' ? slot === 'weapon' : template.slot === slot;
}

/** 給四飾物與武器建立空負載。 / An empty loadout for the weapon and four accessory slots. */
export function emptyLoadout(): Loadout {
  return { weapon: null, head: null, body: null, legs: null, boots: null };
}
