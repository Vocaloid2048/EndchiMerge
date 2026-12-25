/**
 * 模擬用參考小隊：以「每章一個進度預算」組裝四人隊、裝備與科技，供數值校準與測試使用。
 * Reference team for calibration: a four-member squad at each chapter's progress budget, used by tests and the simulation report.
 */

import type { IdleConfig } from '../data/config';
import type { AllyUnitInput } from './combat';
import { compendiumBonuses, type CompendiumContext } from './compendium';
import { equipmentMods, makeItem, type EquipmentCatalog } from './equipment';
import { buildCombatStats, teamPower, totalMods, type CombatStats } from './stats';
import { techTotals, type TechState } from './tech';
import type {
  AccessoryTemplate,
  CharacterDef,
  CompendiumState,
  EquipmentItem,
  Loadout,
  OwnedCharacter,
  Role,
  SkillDef,
} from './types';

/** 參考隊的四名成員（3★ 坦、3★ 焰輸出、3★ 霆輸出、3★ 治療）。 / The four reference members (3★ tank, flame dps, thunder dps, healer). */
export const REFERENCE_TEAM_IDS = ['admin', 'si', 'chenqianyu', 'peilika'] as const;

const ROLE_SET: Readonly<Record<Role, string>> = {
  dps: 'set_ember',
  tank: 'set_stone',
  healer: 'set_tide',
  support: 'set_star',
  control: 'set_stone',
};

export interface ReferenceTeam {
  readonly chapter: number;
  readonly allies: AllyUnitInput[];
  readonly stats: CombatStats[];
  readonly power: number;
  readonly techState: TechState;
}

function findSkill(skills: readonly SkillDef[], id: string): SkillDef {
  const skill = skills.find((entry) => entry.id === id);
  if (skill === undefined) throw new Error(`idle balance: missing skill ${id}`);

  return skill;
}

function findCharacter(characters: readonly CharacterDef[], id: string): CharacterDef {
  const character = characters.find((entry) => entry.id === id);
  if (character === undefined) throw new Error(`idle balance: missing character ${id}`);

  return character;
}

/** 參考進度：章節 c 對應突破 c−1、等級 10c、命座 c−1（上限內）。 / Reference progress at chapter c. */
export function referenceOwned(chapter: number, config: IdleConfig): OwnedCharacter {
  const growth = config.balance.growth;
  const breakthrough = Math.min(growth.maxBreakthrough, Math.max(0, chapter - 1));
  const level = Math.min((breakthrough + 1) * growth.levelCapPerBreakthrough, Math.max(1, 10 * chapter));

  return { level, breakthrough, constellation: Math.min(config.balance.shards.maxConstellation, Math.max(0, chapter - 1)) };
}

function referenceLoadout(chapter: number, character: CharacterDef, index: number, catalog: EquipmentCatalog, config: IdleConfig): Loadout {
  const weaponTemplates = catalog.equipment.weapons;
  const weapon = weaponTemplates[index % weaponTemplates.length];
  const setId = ROLE_SET[character.role];
  const growth = config.balance.growth;
  const weaponLevel = Math.min(100, 10 * chapter);
  const weaponAsc = Math.min(growth.weapon.maxAscension, Math.max(0, chapter - 1));
  const accessoryLevel = Math.min(100, 10 * chapter);
  const accessoryAsc = Math.min(growth.accessory.maxAscension, Math.max(0, chapter - 1));
  const weaponItem: EquipmentItem | null =
    weapon === undefined ? null : { ...makeItem(`ref_weapon_${character.id}_${String(index)}`, weapon, growth), level: weaponLevel, ascension: weaponAsc };
  const pickAccessory = (slot: AccessoryTemplate['slot']): EquipmentItem | null => {
    const templates = catalog.equipment.accessories.filter((entry) => entry.setId === setId && entry.slot === slot);
    const chosen = templates[0] ?? catalog.equipment.accessories.find((entry) => entry.slot === slot);
    if (chosen === undefined) return null;

    return { ...makeItem(`ref_${chosen.id}_${character.id}`, chosen, growth), level: accessoryLevel, ascension: accessoryAsc };
  };

  return { weapon: weaponItem, head: pickAccessory('head'), body: pickAccessory('body'), legs: pickAccessory('legs'), boots: pickAccessory('boots') };
}

/** 參考科技狀態：攻擊／生命各買到章節級，離線上限定逐章解鎖。 / Reference tech: attack/hp tiers follow the chapter, offline cap unlocks progressively. */
export function referenceTechState(chapter: number, config: IdleConfig): TechState {
  const state: Record<string, number> = {};
  const offlineCap = Math.min(4, Math.max(0, chapter - 1));

  for (const node of config.tech.nodes) {
    if (node.branch === 'attack' || node.branch === 'hp') {
      if (node.tier <= Math.min(5, chapter)) state[node.id] = 1;
    } else if (node.branch === 'offlineCap' && node.tier <= offlineCap) {
      state[node.id] = 1;
    }
  }

  return state;
}

function referenceCompendium(chapter: number, config: IdleConfig): CompendiumState {
  return {
    characters: config.characters.characters.map((entry) => entry.id),
    bosses: config.bosses.bosses.filter((boss) => boss.chapter < chapter).map((boss) => boss.id),
    accessories: config.equipment.accessories.map((entry) => entry.id),
  };
}

/**
 * 依章節預算建構參考小隊（4 人、完整裝備、參考科技與圖鑑）；同一章節結果固定。
 * Builds the reference squad for a chapter's budget (four members, full loadouts, reference tech and compendium); deterministic per chapter.
 */
export function referenceTeam(chapter: number, config: IdleConfig): ReferenceTeam {
  const catalog: EquipmentCatalog = { equipment: config.equipment, sets: config.sets.sets, growth: config.balance.growth };
  const techState = referenceTechState(chapter, config);
  const tech = techTotals(techState, config.tech);
  const compendiumState = referenceCompendium(chapter, config);
  const ctx: CompendiumContext = {
    characters: config.characters.characters,
    attributes: config.attributes,
    bossChapters: Object.fromEntries(config.bosses.bosses.map((boss) => [boss.id, boss.chapter])),
    sets: config.sets.sets,
    accessoryTemplates: config.equipment.accessories,
  };
  const compendium = compendiumBonuses(compendiumState, ctx, config.balance);
  const owned = referenceOwned(chapter, config);
  const allies: AllyUnitInput[] = [];
  const statsList: CombatStats[] = [];

  REFERENCE_TEAM_IDS.forEach((charId, index) => {
    const character = findCharacter(config.characters.characters, charId);
    const loadout = referenceLoadout(chapter, character, index, catalog, config);
    const mods = totalMods(equipmentMods(loadout, catalog), tech.mods, compendium.mods, character.passive.mods);
    const stats = buildCombatStats(character, owned, mods, config.balance);
    statsList.push(stats);
    allies.push({
      key: character.id,
      name: character.name,
      attribute: character.attribute,
      stats,
      activeSkill: findSkill(config.skills.skills, character.activeSkillId),
      ultimateSkill: findSkill(config.skills.skills, character.ultimateSkillId),
      slot: index,
    });
  });

  return { chapter, allies, stats: statsList, power: teamPower(statsList), techState };
}
