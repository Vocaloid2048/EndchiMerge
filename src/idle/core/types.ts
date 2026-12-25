/**
 * 掛機玩法共用型別：屬性、角色、技能、Boss、裝備與各模組配置形狀。
 * Shared types for the idle mode: attributes, characters, skills, bosses, equipment and module configs.
 */

export type AttributeId = 'flame' | 'frost' | 'thunder' | 'storm' | 'tide' | 'stone' | 'dawn' | 'shade';

/** 稀有度：1★ 至 3★。 */
/** Rarity: one to three stars. */
export type Rarity = 1 | 2 | 3;

export type Role = 'dps' | 'tank' | 'healer' | 'support' | 'control';

export type SlotId = 'weapon' | 'head' | 'body' | 'legs' | 'boots';
export type AccessorySlot = Exclude<SlotId, 'weapon'>;

/** 裝備與增益可用的被動數值鍵。 */
/** Passive stat keys used by gear and buffs. */
export type ModStat =
  | 'atkPct'
  | 'hpPct'
  | 'defPct'
  | 'flatAtk'
  | 'flatHp'
  | 'flatDef'
  | 'flatAtkSpeed'
  | 'skillDmg'
  | 'ultCharge'
  | 'atkSpeedPct'
  | 'healBonus'
  | 'breakBonus'
  | 'startEnergy'
  | 'offlineBonus'
  | 'dropBonus'
  | 'cooldownReduce'
  | 'critRate'
  | 'critDamage';

export interface StatMod {
  readonly stat: ModStat;
  readonly value: number;
}

export interface PlayerWallet {
  gold: number;
  exp: number;
  essence: number;
  techPoints: number;
  universalFragments: number;
  tickets: number;
}

export interface CompendiumState {
  characters: string[];
  bosses: string[];
  accessories: string[];
}

export interface ProgressState {
  chapter: number;
  stage: number;
  highestCleared: number;
  endlessFloor: number;
  loopCount: number;
}

/** 戰鬥中可疊加的狀態鍵（`dmgTaken` 正值代表更痛）。 */
/** In-battle status keys (`dmgTaken` positive means more damage taken). */
export type BuffStat = 'atk' | 'def' | 'skillDmg' | 'atkSpeed' | 'ultCharge' | 'dmgTaken';

export type ActiveCondition = 'always' | 'allyBelowThreshold' | 'bossShieldOrCharging';

export type Effect =
  | { readonly kind: 'damage'; readonly multiplier: number; readonly target: 'boss' | 'allEnemies'; readonly shieldMult?: number }
  | { readonly kind: 'heal'; readonly multiplier: number; readonly target: 'lowestAlly' | 'allAllies' }
  | { readonly kind: 'shield'; readonly multiplier: number; readonly target: 'self' | 'allAllies' }
  | {
      readonly kind: 'status';
      readonly stat: BuffStat;
      readonly amount: number;
      readonly rounds: number;
      readonly target: 'self' | 'allAllies' | 'boss';
    }
  | { readonly kind: 'dot'; readonly multiplier: number; readonly rounds: number }
  | { readonly kind: 'stun'; readonly rounds: number }
  | { readonly kind: 'taunt'; readonly rounds: number }
  | { readonly kind: 'energy'; readonly amount: number };

export interface SkillDef {
  readonly id: string;
  readonly name: string;
  readonly slot: 'active' | 'ultimate';
  readonly cooldown: number;
  readonly condition: ActiveCondition;
  readonly effects: readonly Effect[];
}

export interface StatSheet {
  readonly atk: number;
  readonly hp: number;
  readonly def: number;
  readonly atkSpeed: number;
  readonly ultCharge: number;
}

export interface CharacterDef {
  readonly id: string;
  readonly name: string;
  readonly rarity: Rarity;
  readonly attribute: AttributeId;
  readonly role: Role;
  readonly origin: string;
  readonly portrait: string;
  readonly base: StatSheet;
  readonly activeSkillId: string;
  readonly ultimateSkillId: string;
  readonly passive: { readonly name: string; readonly mods: readonly StatMod[] };
}

export interface AttributeConfig {
  readonly schemaVersion: number;
  readonly order: readonly AttributeId[];
  readonly names: Readonly<Record<AttributeId, string>>;
}

export interface SkillsConfig {
  readonly schemaVersion: number;
  readonly skills: readonly SkillDef[];
}

export interface CharactersConfig {
  readonly schemaVersion: number;
  readonly characters: readonly CharacterDef[];
}

export interface BossSummonAction {
  readonly type: 'summon';
  readonly count: number;
  readonly mob: {
    readonly hpFactor: number;
    readonly atkFactor: number;
    readonly defFactor: number;
    readonly attribute: AttributeId;
  };
}

export type BossAction =
  | { readonly type: 'attack'; readonly target: 'single' | 'all'; readonly multiplier: number }
  | { readonly type: 'charge'; readonly rounds: number; readonly effects: readonly Effect[] }
  | BossSummonAction
  | { readonly type: 'buff'; readonly stat: BuffStat; readonly amount: number; readonly rounds: number }
  | { readonly type: 'debuff'; readonly stat: BuffStat; readonly amount: number; readonly rounds: number };

export interface BossDef {
  readonly id: string;
  readonly name: string;
  readonly chapter: number;
  readonly attribute: AttributeId;
  readonly shield: { readonly hpFactor: number; readonly attributes: readonly AttributeId[] } | null;
  readonly controlImmune: boolean;
  readonly enrageRound: number | null;
  readonly pattern: readonly BossAction[];
}

export interface BossesConfig {
  readonly schemaVersion: number;
  readonly bosses: readonly BossDef[];
}

export interface EndlessBossDef {
  readonly id: string;
  readonly name: string;
  readonly attribute: AttributeId;
  readonly shield: { readonly hpFactor: number; readonly attributes: readonly AttributeId[] } | null;
  readonly controlImmune: boolean;
  readonly enrageRound: number | null;
  readonly pattern: readonly BossAction[];
}

export interface EndlessBossesConfig {
  readonly schemaVersion: number;
  readonly bosses: readonly EndlessBossDef[];
}

export interface StageConfig {
  readonly schemaVersion: number;
  readonly stagesPerChapter: number;
  readonly chapters: number;
  readonly mobs: {
    readonly base: number;
    readonly perTenStages: number;
    readonly cap: number;
  };
  readonly inChapterGrowth: number;
  readonly atkPerChapterMult: number;
  readonly bossFactor: number;
  /** 各章難度微調（預設 1）：第一章下調讓單人隊伍能通關，第二章上調迫使玩家湊隊伍。 / Per-chapter difficulty tweak (default 1). */
  readonly chapterAdjust: readonly number[];
  readonly endless: {
    readonly startFloor: number;
    readonly bossEvery: number;
    readonly floorWidth: number;
  };
}

export type WeaponTemplate = {
  readonly kind: 'weapon';
  readonly id: string;
  readonly name: string;
  readonly atkPctBase: number;
};

export type AccessoryTemplate = {
  readonly kind: 'accessory';
  readonly id: string;
  readonly name: string;
  readonly slot: AccessorySlot;
  readonly setId: string;
  readonly main: {
    readonly flat: { readonly stat: 'atk' | 'hp' | 'def' | 'atkSpeed'; readonly base: number };
    readonly pct: { readonly stat: 'atkPct' | 'hpPct' | 'defPct' | 'atkSpeedPct'; readonly base: number };
  };
};

export interface AffixDef {
  readonly stat: ModStat;
  readonly weight: number;
  readonly min: number;
  readonly max: number;
}

export interface EquipmentConfig {
  readonly schemaVersion: number;
  readonly weapons: readonly WeaponTemplate[];
  readonly accessories: readonly AccessoryTemplate[];
  readonly affixes: readonly AffixDef[];
  readonly craft: { readonly materialBase: number; readonly goldBase: number };
  readonly dismantle: { readonly materialBase: number; readonly perTenLevels: number };
}

export interface SetDef {
  readonly id: string;
  readonly name: string;
  readonly twoPiece: readonly StatMod[];
  readonly fourPiece: readonly StatMod[];
}

export interface SetsConfig {
  readonly schemaVersion: number;
  readonly sets: readonly SetDef[];
}

export interface SubstatEntry extends StatMod {
  readonly locked?: boolean;
}

export interface EquipmentItem {
  readonly uid: string;
  readonly templateId: string;
  readonly slot: SlotId;
  readonly level: number;
  readonly ascension: number;
  readonly affix: StatMod | null;
  readonly substats?: readonly SubstatEntry[];
  readonly locked?: boolean;
}

export type Loadout = Readonly<Record<SlotId, EquipmentItem | null>>;

export interface BattleConfig {
  readonly critRate: number;
  readonly critDamage: number;
  readonly roundLimit: number;
  readonly enrageRound: number;
  readonly enragePerRound: number;
  readonly defenseK: number;
  readonly enemyDefenseK: number;
  readonly energyPerAction: number;
  readonly energyOnHit: number;
  readonly attrCounterMult: number;
  readonly attrCounteredMult: number;
  readonly shieldCounterMult: number;
  readonly shieldSameMult: number;
  readonly staggerRounds: number;
  readonly healThreshold: number;
  readonly speedPerHits: number;
  readonly maxBasicHits: number;
}

export interface GrowthConfig {
  readonly levelGrowthPerLevel: number;
  readonly levelCapPerBreakthrough: number;
  readonly maxBreakthrough: number;
  readonly breakthroughStatMult: number;
  readonly rarityStatMult: Readonly<Record<'1' | '2' | '3', number>>;
  readonly constellationPerLayer: Readonly<Record<'1' | '2' | '3', number>>;
  readonly constellationStatsByRole: Readonly<Record<Role, readonly ('atk' | 'hp' | 'def' | 'skillDmg' | 'ultCharge' | 'heal')[]>>;
  readonly weapon: {
    readonly enhanceGrowth: number;
    readonly ascensionMult: number;
    readonly levelsPerAscension: number;
    readonly maxAscension: number;
  };
  readonly accessory: {
    readonly enhanceGrowth: number;
    readonly ascensionMult: number;
    readonly levelsPerAscension: number;
    readonly maxAscension: number;
  };
}

export interface EconomyConfig {
  readonly chapterCostScale: readonly number[];
  readonly characterLevel: { readonly goldBase: number; readonly expBase: number; readonly perLevelRamp: number };
  readonly breakthrough: { readonly goldBase: number; readonly essenceBase: number };
  readonly weaponEnhance: { readonly goldBase: number; readonly perLevelRamp: number };
  readonly weaponAscend: { readonly goldBase: number; readonly essenceBase: number };
  readonly accessoryEnhance: { readonly goldBase: number; readonly perLevelRamp: number };
  readonly accessoryAscend: { readonly goldBase: number; readonly essenceBase: number };
  readonly rewards: {
    readonly mobGoldBase: number;
    readonly mobExpBase: number;
    readonly essenceChance: number;
    readonly essenceBase: number;
    readonly bossGoldBase: number;
    readonly bossExpBase: number;
    readonly bossEssenceBase: number;
    readonly stageClearGoldBase: number;
    readonly stageClearExpBase: number;
    readonly stageClearEssenceBase: number;
    readonly techPointStageBase: number;
    readonly techPointBossBase: number;
    readonly universalFragmentChance: number;
    readonly ticketChanceBossMin: number;
    readonly ticketChanceBossMax: number;
    readonly rewardChapterMult: number;
    readonly inChapterRewardGrowth: number;
  };
}

export interface OfflineConfig {
  readonly baseCapHours: number;
  readonly maxCapHours: number;
  readonly efficiency: number;
  readonly roundSeconds: number;
}

export interface GachaConfig {
  readonly schemaVersion: number;
  readonly rates: Readonly<Record<'1' | '2' | '3', number>>;
  readonly srPity: number;
  readonly srMinRarity: Rarity;
  readonly designatedPity: number;
  readonly designatedRarity: Rarity;
  readonly rangePity: number;
  readonly rangeSize: number;
}

export interface ShardsConfig {
  readonly shardsPerConstellation: number;
  readonly maxConstellation: number;
  readonly rerollCostFragments: number;
}

export interface CompendiumConfig {
  readonly characterGroupDamageBonus: number;
  readonly characterGroupFragments: number;
  readonly chapterBossAtkPct: number;
  readonly chapterBossHpPct: number;
  readonly chapterBossFragments: number;
  readonly accessorySetFragments: number;
  readonly accessorySetFlatBonus: number;
}

export interface PrestigeConfig {
  readonly requiredClearedStage: number;
  readonly damageMultPerLoop: number;
  readonly hpMultPerLoop: number;
  readonly dropMultPerLoop: number;
  readonly offlineMultPerLoop: number;
  readonly enemyMultPerLoop: number;
}

export interface DropsConfig {
  readonly chapterClearTickets: number;
  readonly chapterClearEssence: number;
  readonly bossShardChance: number;
  readonly bossConstellationChance: number;
  readonly bossAccessoryChance: number;
}

export interface BalanceConfig {
  readonly schemaVersion: number;
  readonly enemyBase: { readonly hp: number; readonly atk: number; readonly def: number };
  readonly battle: BattleConfig;
  readonly growth: GrowthConfig;
  readonly economy: EconomyConfig;
  readonly drops: DropsConfig;
  readonly offline: OfflineConfig;
  readonly shards: ShardsConfig;
  readonly compendium: CompendiumConfig;
  readonly prestige: PrestigeConfig;
}

export type TechBranch =
  | 'offlineCap'
  | 'offlineYield'
  | 'attack'
  | 'hp'
  | 'drop'
  | 'breakBonus'
  | 'healBonus'
  | 'critRate'
  | 'critDamage'
  | 'skillDmg'
  | 'ultCharge'
  | 'atkSpeed'
  | 'defPct'
  | 'startEnergy'
  | 'cooldownReduce';

export interface TechNodeDef {
  readonly id: string;
  readonly branch: TechBranch;
  readonly tier: number;
  readonly cost: number;
  readonly effect: StatMod | { readonly stat: 'offlineCapHours'; readonly value: number };
}

export interface TechConfig {
  readonly schemaVersion: number;
  readonly nodes: readonly TechNodeDef[];
}

export interface AchievementDef {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly reward: { readonly universalFragments?: number; readonly tickets?: number };
}

export interface AchievementsConfig {
  readonly schemaVersion: number;
  readonly achievements: readonly AchievementDef[];
}

export interface OwnedCharacter {
  readonly level: number;
  readonly breakthrough: number;
  readonly constellation: number;
}

export interface GachaState {
  readonly totalPulls: number;
  readonly designatedCharId: string | null;
  readonly designatedPulls: number;
  readonly rangeIds: readonly string[];
  readonly rangePulls: number;
  readonly srPulls: number;
}
