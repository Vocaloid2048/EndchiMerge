/**
 * 掛機畫面文字格式化：數字、時間、屬性、技能、裝備與加成。
 * Idle screen formatting: numbers, durations, attributes, skills, gear and modifiers.
 */

import { t, type MessageKey } from '../../i18n';
import { accessoryMainMods, findAccessory, findTemplate, findWeapon, weaponAtkPct } from '../core/equipment';
import { equipmentCatalogOf } from '../core/player';
import type { AttributeId, EquipmentItem, ModStat, SlotId, StatMod } from '../core/types';
import type { IdleConfig } from '../data/config';
import { localAccessoryName, localBossName, localCharName, localPassiveName, localSetName, localSkillName, localWeaponName } from './i18nData';

const PERCENT_STATS: ReadonlySet<ModStat> = new Set<ModStat>([
  'atkPct',
  'hpPct',
  'defPct',
  'skillDmg',
  'ultCharge',
  'atkSpeedPct',
  'healBonus',
  'breakBonus',
  'offlineBonus',
  'dropBonus',
  'critRate',
  'critDamage',
]);

/** 完整數字格式（千分位逗號，不縮寫為萬／億）。 / Full integer text with thousands separators. */
export function fullNum(value: number): string {
  if (!Number.isFinite(value)) return '—';

  return Math.round(value).toLocaleString('en-US');
}

/** 大數字縮寫：中文慣用的萬／億，不用科學記號。 / Compact number text in the Chinese myriad scale, never scientific notation. */
export function num(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs >= 1e8) return `${myriad(value / 1e8)}億`;
  if (abs >= 1e4) return `${myriad(value / 1e4)}萬`;

  return Math.round(value).toLocaleString('en-US');
}

/** 縮寫後的小數位：位數越多保留越少。 / Decimal places shrink as the scaled value grows. */
function myriad(scaled: number): string {
  const digits = Math.abs(scaled) >= 100 ? 0 : Math.abs(scaled) >= 10 ? 1 : 2;

  return scaled.toFixed(digits);
}

/** 百分比文字。 / Percentage text. */
export function pct(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`;
}

/** 秒數轉「X 小時 Y 分」或「Y 分 Z 秒」。 / Seconds as hours and minutes, or minutes and seconds. */
export function duration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hours > 0) return `${String(hours)}h ${String(minutes)}m`;
  if (minutes > 0) return `${String(minutes)}m ${String(secs)}s`;

  return `${String(secs)}s`;
}

/** 屬性中文名（來自配置）。 / Attribute display name from config. */
export function attrName(config: IdleConfig, id: AttributeId): string {
  return config.attributes.names[id] ?? id;
}

/** 角色名（依語系）。 / Localized character name. */
export function charName(config: IdleConfig, id: string): string {
  const raw = config.characters.characters.find((entry) => entry.id === id)?.name ?? id;

  return localCharName(id, raw);
}

/** 首領名（依語系）。 / Localized boss name. */
export function bossName(id: string, fallback: string): string {
  return localBossName(id, fallback);
}

/** 技能名（依語系）。 / Localized skill name. */
export function skillName(config: IdleConfig, id: string): string {
  const raw = config.skills.skills.find((entry) => entry.id === id)?.name ?? id;

  return localSkillName(id, raw);
}

/** 被動名（依語系）。 / Localized passive name. */
export function passiveName(charId: string, fallback: string): string {
  return localPassiveName(charId, fallback);
}

/** 套裝名（依語系）。 / Localized set name. */
export function setName(id: string, fallback: string): string {
  return localSetName(id, fallback);
}

/** 裝備欄位名。 / Gear slot label. */
export function slotName(slot: SlotId): string {
  return t(`idle.gear.slot.${slot}` as MessageKey);
}

/** 加成鍵名。 / Modifier stat label. */
export function statName(stat: ModStat | 'offlineCapHours'): string {
  return t(`idle.stat.${stat}` as MessageKey);
}

/** 加成數值文字（百分比或固定值）。 / Modifier value text (percent or flat). */
export function statValue(stat: ModStat | 'offlineCapHours', value: number): string {
  if (stat === 'offlineCapHours') return `${String(Math.round(value))}h`;
  if (PERCENT_STATS.has(stat as ModStat)) return pct(value);
  if (stat === 'cooldownReduce') return `${String(Math.round(value))}`;

  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** 單條加成文字。 / One modifier as text. */
export function modText(mod: StatMod): string {
  return `${statName(mod.stat)} +${statValue(mod.stat, mod.value)}`;
}

/** 多條加成文字。 / Several modifiers as one line. */
export function modsText(mods: readonly StatMod[]): string {
  return mods.map(modText).join('・');
}

/** 稀有度對應的顏色 class。 / Rarity colour class. */
export function rarityClass(rarity: number): string {
  if (rarity >= 3) return 'idle-r3';
  if (rarity === 2) return 'idle-r2';

  return 'idle-r1';
}

/** 稀有度星號。 / Rarity stars. */
export function stars(rarity: number): string {
  return '★'.repeat(Math.max(0, Math.min(3, rarity)));
}

/** 裝備所屬模板名（依語系）。 / Localized item template name. */
export function templateName(config: IdleConfig, templateId: string): string {
  const tpl = findTemplate(equipmentCatalogOf(config), templateId);
  if (tpl === undefined) return templateId;

  return tpl.kind === 'weapon' ? localWeaponName(tpl.id, tpl.name) : localAccessoryName(tpl.id, tpl.name);
}

/** 裝備名。 / Item name. */
export function itemName(config: IdleConfig, item: EquipmentItem): string {
  return templateName(config, item.templateId);
}

/** 一條裝備的全部加成（主屬＋詞條）。 / All modifiers of one item (main stats plus affix). */
export function itemMods(config: IdleConfig, item: EquipmentItem): StatMod[] {
  const catalog = equipmentCatalogOf(config);
  const mods: StatMod[] = [];

  if (item.slot === 'weapon') {
    const weapon = findWeapon(catalog, item.templateId);
    if (weapon !== undefined) mods.push({ stat: 'atkPct', value: weaponAtkPct(weapon, item, config.balance.growth) });
  } else {
    const accessory = findAccessory(catalog, item.templateId);
    if (accessory !== undefined) mods.push(...accessoryMainMods(accessory, item, config.balance.growth));
  }
  if (item.substats !== undefined && item.substats.length > 0) {
    for (const s of item.substats) mods.push({ stat: s.stat, value: s.value });
  } else if (item.affix !== null) {
    mods.push(item.affix);
  }

  return mods;
}

/** 詞條文字；無詞條回 `null`。 / Affix text, or `null` when there is none. */
export function affixText(affix: StatMod | null): string | null {
  return affix === null ? null : modText(affix);
}

/** 裝備等級文字（已取消突破，統一上限 Lv.20）。 / Item level text. */
export function itemLevelText(item: EquipmentItem): string {
  return `${t('idle.gear.level', { level: item.level })} / 20`;
}

/** 角色頭像路徑。 / Character portrait URL. */
export function portraitUrl(portrait: string): string {
  return `${import.meta.env.BASE_URL}assets/${portrait}`;
}
