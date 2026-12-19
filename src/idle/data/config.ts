/**
 * 掛機配置驗證：把 13 份 JSON 收成一份強型別 `IdleConfig`，壞資料在建置或載入時拋錯。
 * Idle config validation: bundles the thirteen JSON files into a typed `IdleConfig` and throws on malformed data.
 */

import type {
  AccessoryTemplate,
  AchievementDef,
  AchievementsConfig,
  AffixDef,
  AttributeConfig,
  AttributeId,
  BalanceConfig,
  BossAction,
  BossDef,
  BossesConfig,
  CharacterDef,
  CharactersConfig,
  DispatchConfig,
  EndlessBossDef,
  EndlessBossesConfig,
  EquipmentConfig,
  GachaConfig,
  ModStat,
  Role,
  SetDef,
  SetsConfig,
  SkillDef,
  SkillsConfig,
  SlotId,
  StageConfig,
  TechBranch,
  TechConfig,
  WeaponTemplate,
} from '../core/types';

export interface RawIdleFiles {
  readonly attributes: unknown;
  readonly skills: unknown;
  readonly characters: unknown;
  readonly equipment: unknown;
  readonly sets: unknown;
  readonly tech: unknown;
  readonly gacha: unknown;
  readonly stages: unknown;
  readonly bosses: unknown;
  readonly endlessBosses: unknown;
  readonly achievements: unknown;
  readonly dispatch: unknown;
  readonly balance: unknown;
}

export interface IdleConfig {
  readonly attributes: AttributeConfig;
  readonly skills: SkillsConfig;
  readonly characters: CharactersConfig;
  readonly equipment: EquipmentConfig;
  readonly sets: SetsConfig;
  readonly tech: TechConfig;
  readonly gacha: GachaConfig;
  readonly stages: StageConfig;
  readonly bosses: BossesConfig;
  readonly endlessBosses: EndlessBossesConfig;
  readonly achievements: AchievementsConfig;
  readonly dispatch: DispatchConfig;
  readonly balance: BalanceConfig;
}

/** 配置檔名清單：載入器與測試共用。 / Config file names shared by the loader and tests. */
export const IDLE_CONFIG_FILES: readonly { readonly key: keyof RawIdleFiles; readonly file: string }[] = [
  { key: 'attributes', file: 'attributes.json' },
  { key: 'skills', file: 'skills.json' },
  { key: 'characters', file: 'characters.json' },
  { key: 'equipment', file: 'equipment.json' },
  { key: 'sets', file: 'sets.json' },
  { key: 'tech', file: 'tech.json' },
  { key: 'gacha', file: 'gacha.json' },
  { key: 'stages', file: 'stages.json' },
  { key: 'bosses', file: 'bosses.json' },
  { key: 'endlessBosses', file: 'bosses_endless.json' },
  { key: 'achievements', file: 'achievements.json' },
  { key: 'dispatch', file: 'dispatch.json' },
  { key: 'balance', file: 'balance.json' },
];

class ConfigError extends Error {
  constructor(path: string, message: string) {
    super(`idle config: ${path}: ${message}`);
    this.name = 'IdleConfigError';
  }
}

function fail(path: string, message: string): never {
  throw new ConfigError(path, message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) fail(path, 'expected an object');

  return value;
}

function list(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) fail(path, 'expected an array');

  return value;
}

function text(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.length === 0) fail(path, 'expected a non-empty string');

  return value;
}

function number(value: unknown, path: string, min = -Infinity): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min) fail(path, `expected a number ≥ ${String(min)}`);

  return value;
}

function integer(value: unknown, path: string, min = 0): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min) fail(path, `expected an integer ≥ ${String(min)}`);

  return value;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], path: string): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(path, `expected one of ${allowed.join(', ')}`);

  return value as T;
}

const ATTRIBUTE_ORDER: readonly AttributeId[] = ['flame', 'frost', 'thunder', 'storm', 'tide', 'stone', 'dawn', 'shade'];
const ROLES: readonly Role[] = ['dps', 'tank', 'healer', 'support', 'control'];
const MOD_STATS: readonly ModStat[] = [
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
];
const BUFF_STATS = ['atk', 'def', 'skillDmg', 'atkSpeed', 'ultCharge', 'dmgTaken'] as const;
const CONDITIONS = ['always', 'allyBelowThreshold', 'bossShieldOrCharging'] as const;
const EQUIP_SLOTS: readonly SlotId[] = ['weapon', 'head', 'body', 'legs', 'boots'];
const TECH_BRANCHES: readonly TechBranch[] = ['offline', 'attack', 'hp', 'drop'];
const ACCESSORY_SLOTS = ['head', 'body', 'legs', 'boots'] as const;

function validateMod(value: unknown, path: string): void {
  const mod = record(value, path);
  oneOf(mod['stat'], MOD_STATS, `${path}.stat`);
  number(mod['value'], `${path}.value`);
}

function validateEffect(value: unknown, path: string): void {
  const effect = record(value, path);
  const kind = text(effect['kind'], `${path}.kind`);

  switch (kind) {
    case 'damage':
      number(effect['multiplier'], `${path}.multiplier`, 0);
      oneOf(effect['target'], ['boss', 'allEnemies'], `${path}.target`);
      if (effect['shieldMult'] !== undefined) number(effect['shieldMult'], `${path}.shieldMult`, 0);
      break;
    case 'heal':
      number(effect['multiplier'], `${path}.multiplier`, 0);
      oneOf(effect['target'], ['lowestAlly', 'allAllies'], `${path}.target`);
      break;
    case 'shield':
      number(effect['multiplier'], `${path}.multiplier`, 0);
      oneOf(effect['target'], ['self', 'allAllies'], `${path}.target`);
      break;
    case 'status':
      oneOf(effect['stat'], BUFF_STATS, `${path}.stat`);
      number(effect['amount'], `${path}.amount`);
      integer(effect['rounds'], `${path}.rounds`, 1);
      oneOf(effect['target'], ['self', 'allAllies', 'boss'], `${path}.target`);
      break;
    case 'dot':
      number(effect['multiplier'], `${path}.multiplier`, 0);
      integer(effect['rounds'], `${path}.rounds`, 1);
      break;
    case 'stun':
      integer(effect['rounds'], `${path}.rounds`, 1);
      break;
    case 'taunt':
      integer(effect['rounds'], `${path}.rounds`, 1);
      break;
    case 'energy':
      number(effect['amount'], `${path}.amount`, 0);
      break;
    default:
      fail(`${path}.kind`, `unknown effect kind ${kind}`);
  }
}

function validateBossAction(value: unknown, path: string): void {
  const action = record(value, path);
  const type = text(action['type'], `${path}.type`);

  switch (type) {
    case 'attack':
      oneOf(action['target'], ['single', 'all'], `${path}.target`);
      number(action['multiplier'], `${path}.multiplier`, 0);
      break;
    case 'charge':
      integer(action['rounds'], `${path}.rounds`, 1);
      list(action['effects'], `${path}.effects`).forEach((effect, index) => validateEffect(effect, `${path}.effects[${String(index)}]`));
      break;
    case 'summon': {
      integer(action['count'], `${path}.count`, 1);
      const mob = record(action['mob'], `${path}.mob`);
      number(mob['hpFactor'], `${path}.mob.hpFactor`, 0);
      number(mob['atkFactor'], `${path}.mob.atkFactor`, 0);
      number(mob['defFactor'], `${path}.mob.defFactor`, 0);
      oneOf(mob['attribute'], ATTRIBUTE_ORDER, `${path}.mob.attribute`);
      break;
    }
    case 'buff':
    case 'debuff':
      oneOf(action['stat'], BUFF_STATS, `${path}.stat`);
      number(action['amount'], `${path}.amount`);
      integer(action['rounds'], `${path}.rounds`, 1);
      break;
    default:
      fail(`${path}.type`, `unknown boss action ${type}`);
  }
}

function validatePattern(value: unknown, path: string): void {
  const pattern = list(value, path);
  if (pattern.length === 0) fail(path, 'pattern must not be empty');
  pattern.forEach((action, index) => validateBossAction(action, `${path}[${String(index)}]`));
}

function validateShield(value: unknown, path: string): void {
  if (value === null) return;
  const shield = record(value, path);
  number(shield['hpFactor'], `${path}.hpFactor`, 0);
  const attributes = list(shield['attributes'], `${path}.attributes`);
  if (attributes.length === 0) fail(`${path}.attributes`, 'must list at least one attribute');
  attributes.forEach((attribute, index) => oneOf(attribute, ATTRIBUTE_ORDER, `${path}.attributes[${String(index)}]`));
}

function validateAttributes(raw: unknown): AttributeConfig {
  const data = record(raw, 'attributes');
  const order = list(data['order'], 'attributes.order');
  if (order.length !== ATTRIBUTE_ORDER.length) fail('attributes.order', 'must contain all eight attributes');
  order.forEach((attribute, index) => oneOf(attribute, ATTRIBUTE_ORDER, `attributes.order[${String(index)}]`));
  if (new Set(order).size !== order.length) fail('attributes.order', 'duplicate attribute');
  const names = record(data['names'], 'attributes.names');
  for (const attribute of ATTRIBUTE_ORDER) text(names[attribute], `attributes.names.${attribute}`);

  return data as unknown as AttributeConfig;
}

function validateSkills(raw: unknown): SkillsConfig {
  const data = record(raw, 'skills');
  const skills = list(data['skills'], 'skills.skills').map((entry, index): SkillDef => {
    const path = `skills.skills[${String(index)}]`;
    const skill = record(entry, path);
    const slot = oneOf(skill['slot'], ['active', 'ultimate'] as const, `${path}.slot`);
    const cooldown = integer(skill['cooldown'], `${path}.cooldown`, 0);
    if (slot === 'ultimate' && cooldown !== 0) fail(`${path}.cooldown`, 'ultimates must have cooldown 0');
    oneOf(skill['condition'], CONDITIONS, `${path}.condition`);
    list(skill['effects'], `${path}.effects`).forEach((effect, effectIndex) => validateEffect(effect, `${path}.effects[${String(effectIndex)}]`));

    return skill as unknown as SkillDef;
  });
  if (new Set(skills.map((skill) => skill.id)).size !== skills.length) fail('skills.skills', 'duplicate skill id');

  return { schemaVersion: integer(data['schemaVersion'], 'skills.schemaVersion', 1), skills };
}

function validateCharacters(raw: unknown, skills: SkillsConfig, sets: SetsConfig): CharactersConfig {
  const data = record(raw, 'characters');
  const skillById = new Map(skills.skills.map((skill) => [skill.id, skill]));
  const characters = list(data['characters'], 'characters.characters').map((entry, index): CharacterDef => {
    const path = `characters.characters[${String(index)}]`;
    const character = record(entry, path);
    const rarity = integer(character['rarity'], `${path}.rarity`, 1);
    if (rarity > 3) fail(`${path}.rarity`, 'must be 1, 2 or 3');
    oneOf(character['attribute'], ATTRIBUTE_ORDER, `${path}.attribute`);
    oneOf(character['role'], ROLES, `${path}.role`);
    text(character['origin'], `${path}.origin`);
    text(character['portrait'], `${path}.portrait`);
    const base = record(character['base'], `${path}.base`);
    number(base['atk'], `${path}.base.atk`, 1);
    number(base['hp'], `${path}.base.hp`, 1);
    number(base['def'], `${path}.base.def`, 0);
    number(base['atkSpeed'], `${path}.base.atkSpeed`, 1);
    number(base['ultCharge'], `${path}.base.ultCharge`, 0.1);
    const active = skillById.get(text(character['activeSkillId'], `${path}.activeSkillId`));
    const ultimate = skillById.get(text(character['ultimateSkillId'], `${path}.ultimateSkillId`));
    if (active?.slot !== 'active') fail(`${path}.activeSkillId`, 'must reference an active skill');
    if (ultimate?.slot !== 'ultimate') fail(`${path}.ultimateSkillId`, 'must reference an ultimate skill');
    const passive = record(character['passive'], `${path}.passive`);
    text(passive['name'], `${path}.passive.name`);
    list(passive['mods'], `${path}.passive.mods`).forEach((mod, modIndex) => validateMod(mod, `${path}.passive.mods[${String(modIndex)}]`));

    return character as unknown as CharacterDef;
  });
  if (new Set(characters.map((character) => character.id)).size !== characters.length) fail('characters.characters', 'duplicate character id');
  void sets;

  return { schemaVersion: integer(data['schemaVersion'], 'characters.schemaVersion', 1), characters };
}

function validateSets(raw: unknown): SetsConfig {
  const data = record(raw, 'sets');
  const sets = list(data['sets'], 'sets.sets').map((entry, index): SetDef => {
    const path = `sets.sets[${String(index)}]`;
    const set = record(entry, path);
    text(set['name'], `${path}.name`);
    list(set['twoPiece'], `${path}.twoPiece`).forEach((mod, modIndex) => validateMod(mod, `${path}.twoPiece[${String(modIndex)}]`));
    list(set['fourPiece'], `${path}.fourPiece`).forEach((mod, modIndex) => validateMod(mod, `${path}.fourPiece[${String(modIndex)}]`));

    return set as unknown as SetDef;
  });
  if (new Set(sets.map((set) => set.id)).size !== sets.length) fail('sets.sets', 'duplicate set id');

  return { schemaVersion: integer(data['schemaVersion'], 'sets.schemaVersion', 1), sets };
}

function validateEquipment(raw: unknown, sets: SetsConfig): EquipmentConfig {
  const data = record(raw, 'equipment');
  const setIds = new Set(sets.sets.map((set) => set.id));
  const weapons = list(data['weapons'], 'equipment.weapons').map((entry, index): WeaponTemplate => {
    const path = `equipment.weapons[${String(index)}]`;
    const weapon = record(entry, path);
    if (weapon['kind'] !== 'weapon') fail(`${path}.kind`, 'expected weapon');
    text(weapon['name'], `${path}.name`);
    number(weapon['atkPctBase'], `${path}.atkPctBase`, 0);

    return weapon as unknown as WeaponTemplate;
  });
  const accessories = list(data['accessories'], 'equipment.accessories').map((entry, index): AccessoryTemplate => {
    const path = `equipment.accessories[${String(index)}]`;
    const accessory = record(entry, path);
    if (accessory['kind'] !== 'accessory') fail(`${path}.kind`, 'expected accessory');
    text(accessory['name'], `${path}.name`);
    oneOf(accessory['slot'], ACCESSORY_SLOTS, `${path}.slot`);
    if (!setIds.has(text(accessory['setId'], `${path}.setId`))) fail(`${path}.setId`, 'unknown set');
    const main = record(accessory['main'], `${path}.main`);
    const flat = record(main['flat'], `${path}.main.flat`);
    const pct = record(main['pct'], `${path}.main.pct`);
    oneOf(flat['stat'], ['atk', 'hp', 'def', 'atkSpeed'] as const, `${path}.main.flat.stat`);
    number(flat['base'], `${path}.main.flat.base`, 0);
    oneOf(pct['stat'], ['atkPct', 'hpPct', 'defPct', 'atkSpeedPct'] as const, `${path}.main.pct.stat`);
    number(pct['base'], `${path}.main.pct.base`, 0);

    return accessory as unknown as AccessoryTemplate;
  });
  const ids = [...weapons.map((entry) => entry.id), ...accessories.map((entry) => entry.id)];
  if (new Set(ids).size !== ids.length) fail('equipment', 'duplicate template id');
  const affixes = list(data['affixes'], 'equipment.affixes').map((entry, index): AffixDef => {
    const path = `equipment.affixes[${String(index)}]`;
    const affix = record(entry, path);
    oneOf(affix['stat'], MOD_STATS, `${path}.stat`);
    number(affix['weight'], `${path}.weight`, 0);
    const min = number(affix['min'], `${path}.min`);
    const max = number(affix['max'], `${path}.max`);
    if (max < min) fail(path, 'max must be ≥ min');

    return affix as unknown as AffixDef;
  });
  if (affixes.length === 0 || affixes.every((affix) => affix.weight <= 0)) fail('equipment.affixes', 'at least one positive weight is required');
  const craft = record(data['craft'], 'equipment.craft');
  number(craft['materialBase'], 'equipment.craft.materialBase', 0);
  number(craft['goldBase'], 'equipment.craft.goldBase', 0);
  const dismantle = record(data['dismantle'], 'equipment.dismantle');
  number(dismantle['materialBase'], 'equipment.dismantle.materialBase', 0);
  number(dismantle['perTenLevels'], 'equipment.dismantle.perTenLevels', 0);

  return { ...(data as unknown as EquipmentConfig), weapons, accessories, affixes };
}

function validateTech(raw: unknown): TechConfig {
  const data = record(raw, 'tech');
  const nodes = list(data['nodes'], 'tech.nodes').map((entry, index) => {
    const path = `tech.nodes[${String(index)}]`;
    const node = record(entry, path);
    oneOf(node['branch'], TECH_BRANCHES, `${path}.branch`);
    integer(node['tier'], `${path}.tier`, 1);
    number(node['cost'], `${path}.cost`, 0);
    const effect = record(node['effect'], `${path}.effect`);
    oneOf(effect['stat'], [...MOD_STATS, 'offlineCapHours'] as const, `${path}.effect.stat`);
    number(effect['value'], `${path}.effect.value`);

    return node as unknown as TechConfig['nodes'][number];
  });
  if (new Set(nodes.map((node) => node.id)).size !== nodes.length) fail('tech.nodes', 'duplicate node id');
  for (const branch of TECH_BRANCHES) {
    const tiers = nodes.filter((node) => node.branch === branch).map((node) => node.tier).sort((a, b) => a - b);
    tiers.forEach((tier, index) => {
      if (tier !== index + 1) fail('tech.nodes', `branch ${branch} tiers must be 1..N without gaps`);
    });
  }

  return { schemaVersion: integer(data['schemaVersion'], 'tech.schemaVersion', 1), nodes };
}

function validateGacha(raw: unknown): GachaConfig {
  const data = record(raw, 'gacha');
  const rates = record(data['rates'], 'gacha.rates');
  const r1 = number(rates['1'], 'gacha.rates.1', 0);
  const r2 = number(rates['2'], 'gacha.rates.2', 0);
  const r3 = number(rates['3'], 'gacha.rates.3', 0);
  if (Math.abs(r1 + r2 + r3 - 100) > 1e-6) fail('gacha.rates', 'rates must sum to 100');
  const srMin = integer(data['srMinRarity'], 'gacha.srMinRarity', 1);
  if (srMin > 3) fail('gacha.srMinRarity', 'must be ≤ 3');
  const designatedRarity = integer(data['designatedRarity'], 'gacha.designatedRarity', 1);
  if (designatedRarity !== 3) fail('gacha.designatedRarity', 'designated pool targets 3★');

  return {
    schemaVersion: integer(data['schemaVersion'], 'gacha.schemaVersion', 1),
    rates: { '1': r1, '2': r2, '3': r3 },
    srPity: integer(data['srPity'], 'gacha.srPity', 1),
    srMinRarity: srMin as 1 | 2 | 3,
    designatedPity: integer(data['designatedPity'], 'gacha.designatedPity', 1),
    designatedRarity: designatedRarity as 1 | 2 | 3,
    rangePity: integer(data['rangePity'], 'gacha.rangePity', 1),
    rangeSize: integer(data['rangeSize'], 'gacha.rangeSize', 1),
  };
}

function validateStages(raw: unknown): StageConfig {
  const data = record(raw, 'stages');
  const mobs = record(data['mobs'], 'stages.mobs');
  const endless = record(data['endless'], 'stages.endless');

  return {
    schemaVersion: integer(data['schemaVersion'], 'stages.schemaVersion', 1),
    stagesPerChapter: integer(data['stagesPerChapter'], 'stages.stagesPerChapter', 1),
    chapters: integer(data['chapters'], 'stages.chapters', 1),
    mobs: {
      base: integer(mobs['base'], 'stages.mobs.base', 0),
      perTenStages: integer(mobs['perTenStages'], 'stages.mobs.perTenStages', 0),
      cap: integer(mobs['cap'], 'stages.mobs.cap', 1),
    },
    inChapterGrowth: number(data['inChapterGrowth'], 'stages.inChapterGrowth', 0),
    atkPerChapterMult: number(data['atkPerChapterMult'], 'stages.atkPerChapterMult', 1),
    bossFactor: number(data['bossFactor'], 'stages.bossFactor', 1),
    endless: {
      startFloor: integer(endless['startFloor'], 'stages.endless.startFloor', 1),
      bossEvery: integer(endless['bossEvery'], 'stages.endless.bossEvery', 1),
      floorWidth: integer(endless['floorWidth'], 'stages.endless.floorWidth', 1),
    },
  };
}

function validateBosses(raw: unknown, stages: StageConfig): BossesConfig {
  const data = record(raw, 'bosses');
  const bosses = list(data['bosses'], 'bosses.bosses').map((entry, index): BossDef => {
    const path = `bosses.bosses[${String(index)}]`;
    const boss = record(entry, path);
    text(boss['name'], `${path}.name`);
    integer(boss['chapter'], `${path}.chapter`, 1);
    oneOf(boss['attribute'], ATTRIBUTE_ORDER, `${path}.attribute`);
    validateShield(boss['shield'], `${path}.shield`);
    if (typeof boss['controlImmune'] !== 'boolean') fail(`${path}.controlImmune`, 'expected a boolean');
    if (boss['enrageRound'] !== null) integer(boss['enrageRound'], `${path}.enrageRound`, 1);
    validatePattern(boss['pattern'], `${path}.pattern`);

    return {
      ...(boss as unknown as BossDef),
      shield: boss['shield'] === null ? null : (boss['shield'] as BossDef['shield']),
      enrageRound: boss['enrageRound'] === null ? null : (boss['enrageRound'] as number),
    };
  });
  if (new Set(bosses.map((boss) => boss.id)).size !== bosses.length) fail('bosses.bosses', 'duplicate boss id');
  const chapters = bosses.map((boss) => boss.chapter).sort((a, b) => a - b);
  chapters.forEach((chapter, index) => {
    if (chapter !== index + 1 || chapter > stages.chapters) fail('bosses.bosses', 'chapters must be 1..chapters one boss each');
  });

  return { schemaVersion: integer(data['schemaVersion'], 'bosses.schemaVersion', 1), bosses };
}

function validateEndlessBosses(raw: unknown): EndlessBossesConfig {
  const data = record(raw, 'endlessBosses');
  const bosses = list(data['bosses'], 'endlessBosses.bosses').map((entry, index): EndlessBossDef => {
    const path = `endlessBosses.bosses[${String(index)}]`;
    const boss = record(entry, path);
    text(boss['name'], `${path}.name`);
    oneOf(boss['attribute'], ATTRIBUTE_ORDER, `${path}.attribute`);
    validateShield(boss['shield'], `${path}.shield`);
    if (typeof boss['controlImmune'] !== 'boolean') fail(`${path}.controlImmune`, 'expected a boolean');
    if (boss['enrageRound'] !== null) integer(boss['enrageRound'], `${path}.enrageRound`, 1);
    validatePattern(boss['pattern'], `${path}.pattern`);

    return boss as unknown as EndlessBossDef;
  });
  if (bosses.length === 0) fail('endlessBosses.bosses', 'must not be empty');
  if (new Set(bosses.map((boss) => boss.id)).size !== bosses.length) fail('endlessBosses.bosses', 'duplicate boss id');

  return { schemaVersion: integer(data['schemaVersion'], 'endlessBosses.schemaVersion', 1), bosses };
}

function validateAchievements(raw: unknown): AchievementsConfig {
  const data = record(raw, 'achievements');
  const achievements = list(data['achievements'], 'achievements.achievements').map((entry, index): AchievementDef => {
    const path = `achievements.achievements[${String(index)}]`;
    const achievement = record(entry, path);
    text(achievement['name'], `${path}.name`);
    text(achievement['description'], `${path}.description`);
    const reward = record(achievement['reward'], `${path}.reward`);
    if (reward['universalFragments'] !== undefined) number(reward['universalFragments'], `${path}.reward.universalFragments`, 0);
    if (reward['tickets'] !== undefined) number(reward['tickets'], `${path}.reward.tickets`, 0);

    return achievement as unknown as AchievementDef;
  });
  if (new Set(achievements.map((entry) => entry.id)).size !== achievements.length) fail('achievements.achievements', 'duplicate id');

  return { schemaVersion: integer(data['schemaVersion'], 'achievements.schemaVersion', 1), achievements };
}

function validateDispatch(raw: unknown): DispatchConfig {
  const data = record(raw, 'dispatch');
  const slotsByChapter = list(data['slotsByChapter'], 'dispatch.slotsByChapter').map((value, index) => integer(value, `dispatch.slotsByChapter[${String(index)}]`, 1));
  const durations = list(data['durations'], 'dispatch.durations').map((value, index) => integer(value, `dispatch.durations[${String(index)}]`, 1));
  if (durations.length === 0) fail('dispatch.durations', 'must not be empty');
  const rewards = record(data['rewards'], 'dispatch.rewards');
  number(rewards['goldPerHourBase'], 'dispatch.rewards.goldPerHourBase', 0);
  number(rewards['expPerHourBase'], 'dispatch.rewards.expPerHourBase', 0);
  number(rewards['techPointPerHour'], 'dispatch.rewards.techPointPerHour', 0);
  number(rewards['materialPerHour'], 'dispatch.rewards.materialPerHour', 0);
  number(rewards['universalFragmentChancePerHour'], 'dispatch.rewards.universalFragmentChancePerHour', 0);
  const ticketChance = record(rewards['ticketChanceByDuration'], 'dispatch.rewards.ticketChanceByDuration');
  for (const duration of durations) {
    const chance = number(ticketChance[String(duration)], `dispatch.rewards.ticketChanceByDuration.${String(duration)}`, 0);
    if (chance > 1) fail(`dispatch.rewards.ticketChanceByDuration.${String(duration)}`, 'must be ≤ 1');
  }

  return { ...(data as unknown as DispatchConfig), slotsByChapter, durations };
}

function validateBalance(raw: unknown): BalanceConfig {
  const data = record(raw, 'balance');
  const enemyBase = record(data['enemyBase'], 'balance.enemyBase');
  number(enemyBase['hp'], 'balance.enemyBase.hp', 1);
  number(enemyBase['atk'], 'balance.enemyBase.atk', 1);
  number(enemyBase['def'], 'balance.enemyBase.def', 0);
  const battle = record(data['battle'], 'balance.battle');
  for (const key of ['critRate', 'critDamage', 'roundLimit', 'enrageRound', 'enragePerRound', 'defenseK', 'enemyDefenseK', 'energyPerAction', 'energyOnHit', 'attrCounterMult', 'attrCounteredMult', 'shieldCounterMult', 'shieldSameMult', 'staggerRounds', 'healThreshold', 'speedPerHits', 'maxBasicHits'] as const) {
    number(battle[key], `balance.battle.${key}`, key === 'critRate' || key === 'enragePerRound' ? 0 : 0.0001);
  }
  if ((battle['critRate'] as number) > 1) fail('balance.battle.critRate', 'must be ≤ 1');
  const growth = record(data['growth'], 'balance.growth');
  number(growth['levelGrowthPerLevel'], 'balance.growth.levelGrowthPerLevel', 1);
  integer(growth['levelCapPerBreakthrough'], 'balance.growth.levelCapPerBreakthrough', 1);
  integer(growth['maxBreakthrough'], 'balance.growth.maxBreakthrough', 0);
  number(growth['breakthroughStatMult'], 'balance.growth.breakthroughStatMult', 1);
  for (const key of ['rarityStatMult', 'constellationPerLayer', 'constellationStatsByRole'] as const) record(growth[key], `balance.growth.${key}`);
  const rarity = record(growth['rarityStatMult'], 'balance.growth.rarityStatMult');
  const layer = record(growth['constellationPerLayer'], 'balance.growth.constellationPerLayer');
  const byRole = record(growth['constellationStatsByRole'], 'balance.growth.constellationStatsByRole');
  for (const key of ['1', '2', '3'] as const) {
    number(rarity[key], `balance.growth.rarityStatMult.${key}`, 1);
    number(layer[key], `balance.growth.constellationPerLayer.${key}`, 0);
  }
  for (const role of ROLES) list(byRole[role], `balance.growth.constellationStatsByRole.${role}`);
  for (const key of ['weapon', 'accessory'] as const) {
    const table = record(growth[key], `balance.growth.${key}`);
    number(table['enhanceGrowth'], `balance.growth.${key}.enhanceGrowth`, 1);
    number(table['ascensionMult'], `balance.growth.${key}.ascensionMult`, 1);
    integer(table['levelsPerAscension'], `balance.growth.${key}.levelsPerAscension`, 1);
    integer(table['maxAscension'], `balance.growth.${key}.maxAscension`, 0);
  }
  const economy = record(data['economy'], 'balance.economy');
  const chapterCostScale = list(economy['chapterCostScale'], 'balance.economy.chapterCostScale').map((value, index) => number(value, `balance.economy.chapterCostScale[${String(index)}]`, 0));
  if (chapterCostScale.length === 0) fail('balance.economy.chapterCostScale', 'must not be empty');
  for (const key of ['characterLevel', 'breakthrough', 'weaponEnhance', 'weaponAscend', 'accessoryEnhance', 'accessoryAscend', 'rewards'] as const) {
    record(economy[key], `balance.economy.${key}`);
  }
  const rewards = record(economy['rewards'], 'balance.economy.rewards');
  for (const domain of ['goldBase', 'expBase'] as const) {
    number(record(economy['characterLevel'], 'balance.economy.characterLevel')[domain], `balance.economy.characterLevel.${domain}`, 0);
  }
  for (const key of ['mobGoldBase', 'mobExpBase', 'essenceChance', 'essenceBase', 'bossGoldBase', 'bossExpBase', 'bossEssenceBase', 'stageClearGoldBase', 'stageClearExpBase', 'stageClearEssenceBase', 'techPointStageBase', 'techPointBossBase', 'universalFragmentChance', 'ticketChanceBossMin', 'ticketChanceBossMax', 'rewardChapterMult', 'inChapterRewardGrowth'] as const) {
    number(rewards[key], `balance.economy.rewards.${key}`, 0);
  }
  const drops = record(data['drops'], 'balance.drops');
  for (const key of ['chapterClearTickets', 'chapterClearEssence', 'bossShardChance', 'bossConstellationChance', 'bossAccessoryChance'] as const) {
    number(drops[key], `balance.drops.${key}`, 0);
  }
  const offline = record(data['offline'], 'balance.offline');
  number(offline['baseCapHours'], 'balance.offline.baseCapHours', 1);
  number(offline['maxCapHours'], 'balance.offline.maxCapHours', offline['baseCapHours'] as number);
  number(offline['efficiency'], 'balance.offline.efficiency', 0);
  if ((offline['efficiency'] as number) > 1) fail('balance.offline.efficiency', 'must be ≤ 1');
  number(offline['roundSeconds'], 'balance.offline.roundSeconds', 0.01);
  const shards = record(data['shards'], 'balance.shards');
  integer(shards['shardsPerConstellation'], 'balance.shards.shardsPerConstellation', 1);
  integer(shards['maxConstellation'], 'balance.shards.maxConstellation', 0);
  integer(shards['rerollCostFragments'], 'balance.shards.rerollCostFragments', 0);
  const compendium = record(data['compendium'], 'balance.compendium');
  for (const key of ['characterGroupDamageBonus', 'characterGroupFragments', 'chapterBossAtkPct', 'chapterBossHpPct', 'chapterBossFragments', 'accessorySetFragments', 'accessorySetFlatBonus'] as const) {
    number(compendium[key], `balance.compendium.${key}`, 0);
  }
  const prestige = record(data['prestige'], 'balance.prestige');
  integer(prestige['requiredClearedStage'], 'balance.prestige.requiredClearedStage', 1);
  for (const key of ['damageMultPerLoop', 'hpMultPerLoop', 'dropMultPerLoop', 'offlineMultPerLoop', 'enemyMultPerLoop'] as const) {
    number(prestige[key], `balance.prestige.${key}`, 1);
  }

  return data as unknown as BalanceConfig;
}

/**
 * 驗證整份掛機配置；任何一項不合格都會拋出帶路徑的錯誤。
 * Validates the entire idle config; any invalid field throws an error carrying its path.
 */
export function validateIdleConfig(raw: RawIdleFiles): IdleConfig {
  const attributes = validateAttributes(raw.attributes);
  const skills = validateSkills(raw.skills);
  const sets = validateSets(raw.sets);
  const characters = validateCharacters(raw.characters, skills, sets);
  const equipment = validateEquipment(raw.equipment, sets);
  const tech = validateTech(raw.tech);
  const gacha = validateGacha(raw.gacha);
  const stages = validateStages(raw.stages);
  const bosses = validateBosses(raw.bosses, stages);
  const endlessBosses = validateEndlessBosses(raw.endlessBosses);
  const achievements = validateAchievements(raw.achievements);
  const dispatch = validateDispatch(raw.dispatch);
  const balance = validateBalance(raw.balance);

  return { attributes, skills, characters, equipment, sets, tech, gacha, stages, bosses, endlessBosses, achievements, dispatch, balance };
}

export { ConfigError, EQUIP_SLOTS };
export type { BossAction };
