/**
 * 玩家存檔與遊戲操作：初始存檔、隊伍數值、推關、首領戰、離線結算、抽卡、養成、裝備、科技、圖鑑、成就與二周目。
 * Player save and gameplay operations: initial save, squad stats, stage push, boss battles, offline settlement, gacha, progression, gear, tech, compendium, achievements and loops.
 */

import type { IdleConfig } from '../data/config';
import { enemyAiPatternForStage, simulateBattle, type AllyUnitInput } from './combat';
import { compendiumBonuses, compendiumCompleted, compendiumFragmentReward, type CompendiumContext } from './compendium';
import { rollBossDrops, type BossDrops } from './drops';
import {
  craftCost,
  dismantleMaterials,
  emptyLoadout,
  ensureFourSubstats,
  equipmentMods,
  findTemplate,
  itemMainStatKeys,
  makeItem,
  rerollSubstatsCost,
  rollAffix,
  type EquipmentCatalog,
} from './equipment';
import { emptyGachaState, pullMany, setDesignated as setDesignatedPool, setRange as setRangePool, type GachaPool, type PullOutcome } from './gacha';
import {
  bossStatsForStage,
  chapterOfStage,
  clampElapsedSeconds,
  isBossStage,
  mobsForStage,
  offlineCapHours,
  simulateStage,
  stageEnemyMultiplier,
  stageClearReward,
  stageInChapter,
  type StageSimResult,
} from './offline';
import { applyPrestige, prestigeTotals, type PrestigeTotals } from './prestige';
import { evaluateResonance, resonanceModsFor } from './resonance';
import { ascendItem, breakthroughCharacter, enhanceItem, levelUpCharacter } from './progression';
import { createRng, type Rng } from './rng';
import { grantCharacter, grantCharacterShard, grantConstellation, useUniversalConstellation, type ConstellationWallet } from './shards';
import { buildCombatStats, combatPower, teamPower, totalMods, type CombatStats, type ModTotals } from './stats';
import { buyNode, techTotals, type TechState } from './tech';
import type {
  AchievementDef,
  BossDef,
  CharacterDef,
  CompendiumState,
  EquipmentItem,
  GachaState,
  Loadout,
  ModStat,
  OwnedCharacter,
  PlayerWallet,
  ProgressState,
  SkillDef,
  SlotId,
  StatMod,
} from './types';

export const IDLE_SAVE_VERSION = 1;
export const TEAM_SIZE = 4;
export const EQUIP_SLOT_IDS: readonly SlotId[] = ['weapon', 'head', 'body', 'legs', 'boots'];

export interface IdleSettings {
  readonly speed: 1 | 2 | 3;
  readonly autoPush: boolean;
  readonly autoBoss: boolean;
  readonly minWinRate?: number;
}

export interface ShopState {
  readonly weekKey: string;
  readonly bought: Record<string, number>;
}

export interface GachaHistoryEntry {
  readonly characterId: string;
  readonly rarity: 1 | 2 | 3;
  readonly pool: 'designated' | 'range' | 'silver_palace';
  readonly at: number;
}

export interface BattleProgressState {
  readonly stage: number;
  readonly mobsLeft: number;
  readonly allyHp: number[];
  readonly allyAlive: boolean[];
  readonly savedAt?: number;
}

export interface DungeonState {
  readonly dayKey: string;
  readonly used: Record<string, number>;
}

export interface IdleSave {
  readonly version: number;
  readonly createdAt: number;
  readonly lastSeenAt: number;
  readonly seed: number;
  readonly uidSeq: number;
  readonly wallet: PlayerWallet;
  readonly materials: number;
  readonly ledger: ConstellationWallet;
  readonly team: string[];
  readonly gifts: string[];
  readonly loadouts: Record<string, Loadout>;
  readonly inventory: EquipmentItem[];
  readonly gacha: GachaState;
  readonly tech: TechState;
  readonly compendium: { readonly bosses: string[]; readonly accessories: string[]; readonly claimedFragments: number };
  readonly achievements: string[];
  readonly stats: { readonly bestCleared: number };
  readonly progress: ProgressState;
  readonly settings: IdleSettings;
  readonly shop?: ShopState;
  readonly dungeons?: DungeonState;
  readonly gachaHistory?: GachaHistoryEntry[];
  readonly battleProgress?: BattleProgressState;
  readonly potions?: Partial<Record<'small' | 'medium' | 'large', number>>;
}

export interface TeamMemberView {
  readonly character: CharacterDef;
  readonly owned: OwnedCharacter;
  readonly stats: CombatStats;
  readonly loadout: Loadout;
}

export interface StageInfo {
  readonly stage: number;
  readonly chapter: number;
  readonly stageInChapter: number;
  readonly boss: boolean;
  readonly mainCleared: boolean;
  readonly mobs: number;
  readonly bossDef: BossDef | null;
}

export interface StageRewardGains {
  readonly gold: number;
  readonly exp: number;
  readonly essence: number;
  readonly techPoints: number;
  readonly universalFragments: number;
  readonly tickets: number;
  readonly materials: number;
}

export interface StageOutcome {
  readonly save: IdleSave;
  readonly info: StageInfo;
  readonly result: StageSimResult;
  readonly won: boolean;
  readonly reward: StageRewardGains | null;
  readonly drops: BossDrops | null;
  readonly chapterFirstClear: boolean;
  readonly weaponTemplateId: string | null;
  readonly giftedCharIds: readonly string[];
}

export interface OfflineSummary {
  readonly elapsedSeconds: number;
  readonly cappedSeconds: number;
  readonly capHours: number;
  readonly stagesPushed: number;
  readonly bossesCleared: number;
  readonly highestCleared: number;
  readonly farmStage: number;
  readonly reward: StageRewardGains;
  readonly giftedCharIds: readonly string[];
}

export interface GachaPullOutcome extends PullOutcome {
  readonly isNew: boolean;
  readonly constellationAfter: number | null;
  readonly universal: boolean;
}

export interface AchievementEntry {
  readonly def: AchievementDef;
  readonly unlocked: boolean;
  readonly claimed: boolean;
}

/** 裝備目錄視圖。 / The equipment catalogue view. */
export function equipmentCatalogOf(config: IdleConfig): EquipmentCatalog {
  return { equipment: config.equipment, sets: config.sets.sets, growth: config.balance.growth };
}

/** 圖鑑上下文。 / Compendium context. */
export function compendiumCtxOf(config: IdleConfig): CompendiumContext {
  return {
    characters: config.characters.characters,
    attributes: config.attributes,
    bossChapters: Object.fromEntries(config.bosses.bosses.map((boss) => [boss.id, boss.chapter])),
    sets: config.sets.sets,
    accessoryTemplates: config.equipment.accessories,
  };
}

/** 由存檔推導圖鑑狀態（角色來自擁有清單）。 / Derives the compendium state from a save (characters come from the owned ledger). */
export function compendiumStateOf(save: IdleSave): CompendiumState {
  return { characters: Object.keys(save.ledger.owned), bosses: save.compendium.bosses, accessories: save.compendium.accessories };
}

/** 以已通關關數重算章／關進度，保留無盡層數與輪迴數。 / Recomputes chapter/stage from the cleared count, keeping endless floor and loop count. */
export function withHighestCleared(progress: ProgressState, highestCleared: number, config: IdleConfig): ProgressState {
  const stages = config.stages;
  const total = stages.chapters * stages.stagesPerChapter;
  const cleared = Math.min(total, Math.max(0, Math.floor(highestCleared)));

  if (cleared >= total) return { ...progress, chapter: stages.chapters, stage: stages.stagesPerChapter, highestCleared: cleared };
  const next = cleared + 1;

  return { ...progress, chapter: chapterOfStage(next, stages), stage: stageInChapter(next, stages), highestCleared: cleared };
}

/** 目前輪迴層數的全域倍率。 / Global multipliers from the current loop count. */
export function prestigeTotalsOf(save: IdleSave, config: IdleConfig): PrestigeTotals {
  return prestigeTotals(save.progress.loopCount, config.balance.prestige);
}

/** 下一個要挑戰的關卡資訊（主線全清時標記 `mainCleared`）。 / Info about the next stage to challenge (`mainCleared` once the main line is done). */
export function nextStageInfo(save: IdleSave, config: IdleConfig): StageInfo {
  const stages = config.stages;
  const total = stages.chapters * stages.stagesPerChapter;
  const next = save.progress.highestCleared + 1;

  if (next > total) {
    return {
      stage: total,
      chapter: stages.chapters,
      stageInChapter: stages.stagesPerChapter,
      boss: false,
      mainCleared: true,
      mobs: 0,
      bossDef: null,
    };
  }
  const chapter = chapterOfStage(next, stages);
  const boss = isBossStage(next, stages);

  return {
    stage: next,
    chapter,
    stageInChapter: stageInChapter(next, stages),
    boss,
    mainCleared: false,
    mobs: mobsForStage(next, stages),
    bossDef: boss ? (config.bosses.bosses.find((entry) => entry.chapter === chapter) ?? null) : null,
  };
}

function skillOf(config: IdleConfig, id: string): SkillDef {
  const skill = config.skills.skills.find((entry) => entry.id === id);
  if (skill === undefined) throw new Error(`idle player: missing skill ${id}`);

  return skill;
}

/** 科技＋圖鑑＋全隊裝備的帳號級加成總表（離線收益、掉落率用）。 / Account-wide modifier totals from tech, compendium and the squad's gear (offline yield and drop rate). */
export function accountTotals(save: IdleSave, config: IdleConfig): { readonly totals: ModTotals; readonly offlineCapHours: number } {
  const tech = techTotals(save.tech, config.tech);
  const compendium = compendiumBonuses(compendiumStateOf(save), compendiumCtxOf(config), config.balance);
  const gear: StatMod[] = [];
  const catalog = equipmentCatalogOf(config);

  for (const charId of save.team) {
    const loadout = save.loadouts[charId];
    if (loadout !== undefined) gear.push(...equipmentMods(loadout, catalog));
  }

  return { totals: totalMods(tech.mods, compendium.mods, gear), offlineCapHours: tech.offlineCapHours };
}

/** 單一角色的最終數值與裝備。 / Final stats and loadout for one character. */
export function memberView(save: IdleSave, config: IdleConfig, charId: string, extraMods: readonly StatMod[] = []): TeamMemberView | null {
  const character = config.characters.characters.find((entry) => entry.id === charId);
  const owned = save.ledger.owned[charId];

  if (character === undefined || owned === undefined) return null;

  const tech = techTotals(save.tech, config.tech);
  const compendium = compendiumBonuses(compendiumStateOf(save), compendiumCtxOf(config), config.balance);
  const loadout = save.loadouts[charId] ?? emptyLoadout();
  const mods = totalMods(equipmentMods(loadout, equipmentCatalogOf(config)), tech.mods, compendium.mods, character.passive.mods, extraMods);
  const prestige = prestigeTotals(save.progress.loopCount, config.balance.prestige);
  const stats = buildCombatStats(character, owned, mods, config.balance, { damageMult: prestige.damageMult, hpMult: prestige.hpMult });

  return { character, owned, stats, loadout };
}

/** 出戰小隊視圖（依隊伍順序，並套用屬性共鳴）。 / The active squad in team order with attribute resonance applied. */
export function teamViews(save: IdleSave, config: IdleConfig): TeamMemberView[] {
  const views: TeamMemberView[] = [];

  for (const charId of save.team) {
    const view = memberView(save, config, charId);
    if (view !== null) views.push(view);
  }
  if (views.length < 2) return views;

  const resonance = evaluateResonance(views.map((view) => view.character.attribute));
  if (resonance.sameElements.length === 0 && !resonance.rainbow) return views;

  return views.map((view) => {
    const resMods = resonanceModsFor(view.character.attribute, resonance);
    if (resMods.length === 0) return view;

    return memberView(save, config, view.character.id, resMods) ?? view;
  });
}

/** 小隊戰力。 / Squad power. */
export function squadPower(save: IdleSave, config: IdleConfig): number {
  return teamPower(teamViews(save, config).map((view) => view.stats));
}

/** 建立戰鬥引擎用的我方單位。 / Builds the ally units the battle engine consumes. */
export function buildAllyInputs(save: IdleSave, config: IdleConfig): AllyUnitInput[] {
  return teamViews(save, config).map((view, index) => ({
    key: view.character.id,
    name: view.character.name,
    attribute: view.character.attribute,
    stats: view.stats,
    activeSkill: skillOf(config, view.character.activeSkillId),
    ultimateSkill: skillOf(config, view.character.ultimateSkillId),
    slot: index,
  }));
}

function itemFromTemplate(config: IdleConfig, templateId: string, uid: string): EquipmentItem | null {
  const catalog = equipmentCatalogOf(config);
  const template = findTemplate(catalog, templateId);

  return template === undefined ? null : makeItem(uid, template, config.balance.growth);
}

/** 第二章首通贈送的角色。 / Characters granted on the first chapter-2 clear. */
export const CHAPTER_TWO_GIFTS: readonly string[] = ['peilika', 'chenqianyu'];

/** 新玩家的初始存檔：只有管理員出戰、管理員武器與備用裝備、10 張抽卡券；其餘角色靠抽卡與第二章通關贈送。 / Fresh save: only 管理員 deployed, starter gear and 10 tickets; other characters come from gacha and chapter-2 gifts. */
export function createInitialSave(config: IdleConfig, now: number): IdleSave {
  const owned: Record<string, OwnedCharacter> = {};
  if (config.characters.characters.some((entry) => entry.id === 'admin')) {
    owned['admin'] = { level: 1, breakthrough: 0, constellation: 0 };
  }
  const uidSeq = { value: 0 };
  const nextUid = (): string => {
    uidSeq.value += 1;

    return `it_${String(uidSeq.value)}`;
  };
  const loadouts: Record<string, Loadout> = {};
  const inventory: EquipmentItem[] = [];
  const starterAdmin = itemFromTemplate(config, 'w_dawn', nextUid());
  if (starterAdmin !== null) loadouts['admin'] = { ...emptyLoadout(), weapon: starterAdmin };
  const spareTemplates: readonly [string, SlotId][] = [
    ['w_ember', 'weapon'],
    ['w_thunder', 'weapon'],
    ['w_tide', 'weapon'],
    ['acc_ember_head', 'head'],
    ['acc_ember_legs', 'legs'],
  ];
  for (const [templateId] of spareTemplates) {
    const item = itemFromTemplate(config, templateId, nextUid());
    if (item !== null) inventory.push(item);
  }
  const progress: ProgressState = { chapter: 1, stage: 1, highestCleared: 0, endlessFloor: 0, loopCount: 0 };
  const collectedAccessories = [...new Set(inventory.filter((item) => item.slot !== 'weapon').map((item) => item.templateId))];
  const team = owned['admin'] === undefined ? [] : ['admin'];

  return {
    version: IDLE_SAVE_VERSION,
    createdAt: now,
    lastSeenAt: now,
    seed: 20261219,
    uidSeq: uidSeq.value,
    wallet: { gold: 500, exp: 300, essence: 30, techPoints: 5, universalFragments: 30, tickets: 10 },
    materials: 0,
    ledger: { owned, shards: {}, universalConstellations: 0 },
    team,
    gifts: [],
    loadouts,
    inventory,
    gacha: emptyGachaState(),
    tech: {},
    compendium: { bosses: [], accessories: collectedAccessories, claimedFragments: 0 },
    achievements: [],
    stats: { bestCleared: 0 },
    progress,
    settings: { speed: 1, autoPush: true, autoBoss: true },
  };
}

/** 補齊舊存檔缺少的欄位（隊伍、贈禮紀錄、自動戰鬥設定）。 / Fills missing fields on older saves (team, gift log, auto-battle settings). */
export function normalizeSave(save: IdleSave): IdleSave {
  const ownedIds = Object.keys(save.ledger.owned);
  const rawTeam = Array.isArray(save.team) ? save.team : [];
  const team = [...new Set(rawTeam.filter((id) => typeof id === 'string' && save.ledger.owned[id] !== undefined))].slice(0, TEAM_SIZE);
  if (team.length === 0 && ownedIds.length > 0) team.push(ownedIds[0] as string);
  const speed: 1 | 2 | 3 = save.settings.speed === 2 || save.settings.speed === 3 ? save.settings.speed : 1;
  const normalized = {
    ...save,
    team,
    gifts: Array.isArray(save.gifts) ? save.gifts : [],
    settings: {
      speed,
      autoPush: save.settings.autoPush !== false,
      autoBoss: save.settings.autoBoss !== false,
    },
  };
  /* 派遣已併入戰鬥，舊存檔的欄位順手丟掉。 / Dispatch folded into battle; drop the stale field. */
  delete (normalized as unknown as Record<string, unknown>)['dispatch'];

  return normalized;
}

/** 存檔最小形狀檢查（版本與必要欄位）；壞資料回 `false` 由呼叫端重建。 / Minimal shape check (version and required keys); invalid data returns `false` so the caller rebuilds. */
export function isIdleSaveShape(value: unknown): value is IdleSave {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;

  return (
    record['version'] === IDLE_SAVE_VERSION &&
    typeof record['lastSeenAt'] === 'number' &&
    typeof record['wallet'] === 'object' &&
    record['wallet'] !== null &&
    typeof record['ledger'] === 'object' &&
    record['ledger'] !== null &&
    Array.isArray(record['team']) &&
    Array.isArray(record['inventory']) &&
    typeof record['progress'] === 'object' &&
    record['progress'] !== null &&
    typeof record['gacha'] === 'object' &&
    record['gacha'] !== null &&
    typeof record['settings'] === 'object' &&
    record['settings'] !== null
  );
}

function bumpSeed(seed: number): number {
  return (seed * 1664525 + 1013904223) >>> 0;
}

/** 模擬目前要打的關卡（不改存檔）。 / Simulates the current stage without touching the save. */
export function simulateCurrentStage(save: IdleSave, config: IdleConfig): { info: StageInfo; result: StageSimResult } | null {
  const info = nextStageInfo(save, config);
  if (info.mainCleared) return null;
  const team = buildAllyInputs(save, config);
  if (team.length === 0) return null;
  const compendium = compendiumBonuses(compendiumStateOf(save), compendiumCtxOf(config), config.balance);
  const prestige = prestigeTotals(save.progress.loopCount, config.balance.prestige);
  const result = simulateStage({
    stage: info.stage,
    team,
    bosses: config.bosses.bosses,
    attributes: config.attributes,
    balance: config.balance,
    stages: config.stages,
    attributeDamageBonus: compendium.attributeDamageBonus,
    extraMult: prestige.enemyMult,
    seed: save.seed,
  });

  return { info, result };
}

function applyStageClear(save: IdleSave, config: IdleConfig, info: StageInfo, sim: StageSimResult, rng: Rng, now: number): StageOutcome {
  const balance = config.balance;
  const global = accountTotals(save, config);
  const prestige = prestigeTotals(save.progress.loopCount, balance.prestige);
  const dropMult = (1 + global.totals.dropBonus) * prestige.dropMult;
  const raw = stageClearReward(info.stage, config.stages, balance, true, dropMult);
  const bossDef = info.boss ? info.bossDef : null;
  const chapterFirstClear = bossDef !== null;
  const drops = bossDef !== null ? rollBossDrops(rng, bossDef, config.characters.characters, config.equipment, balance) : null;
  let ledger = save.ledger;
  let tickets = drops?.tickets ?? 0;
  const inventory = [...save.inventory];
  const compendiumBosses = [...save.compendium.bosses];
  const compendiumAccessories = [...save.compendium.accessories];
  let uidSeq = save.uidSeq;
  const grantItem = (templateId: string): void => {
    uidSeq += 1;
    const item = itemFromTemplate(config, templateId, `it_${String(uidSeq)}`);
    if (item === null) return;
    inventory.push(item);
    if (item.slot !== 'weapon' && !compendiumAccessories.includes(item.templateId)) compendiumAccessories.push(item.templateId);
  };
  let weaponTemplateId: string | null = null;

  if (drops !== null) {
    if (drops.shardCharId !== null) ledger = grantCharacterShard(ledger, drops.shardCharId, 1, balance.shards);
    if (drops.constellationCharId !== null) ledger = grantConstellation(ledger, drops.constellationCharId, balance.shards);
    if (drops.accessoryTemplateId !== null) grantItem(drops.accessoryTemplateId);
  }
  let essence = Math.round(raw.essence);

  if (bossDef !== null) {
    if (!compendiumBosses.includes(bossDef.id)) compendiumBosses.push(bossDef.id);
    tickets += balance.drops.chapterClearTickets;
    essence += balance.drops.chapterClearEssence;
    const weaponPool = config.equipment.weapons;
    const weapon = weaponPool[(info.chapter - 1) % weaponPool.length];
    if (weapon !== undefined) {
      weaponTemplateId = weapon.id;
      grantItem(weapon.id);
    }
  }
  const reward: StageRewardGains = {
    gold: Math.round(raw.gold),
    exp: Math.round(raw.exp),
    essence,
    techPoints: raw.techPoints,
    universalFragments: Math.round(raw.universalFragments),
    tickets,
    materials: 0,
  };
  const wallet: PlayerWallet = {
    ...save.wallet,
    gold: save.wallet.gold + reward.gold,
    exp: save.wallet.exp + reward.exp,
    essence: save.wallet.essence + reward.essence,
    techPoints: save.wallet.techPoints + reward.techPoints,
    universalFragments: save.wallet.universalFragments + reward.universalFragments,
    tickets: save.wallet.tickets + reward.tickets,
  };
  let gifts = save.gifts;
  const giftedCharIds: string[] = [];
  if (bossDef !== null && info.chapter === 2) {
    for (const charId of CHAPTER_TWO_GIFTS) {
      if (!config.characters.characters.some((entry) => entry.id === charId) || gifts.includes(charId)) continue;
      ledger = grantCharacter(ledger, charId, balance.shards);
      gifts = [...gifts, charId];
      giftedCharIds.push(charId);
    }
  }
  const progress = withHighestCleared(save.progress, info.stage, config);
  const nextSave: IdleSave = {
    ...save,
    lastSeenAt: now,
    wallet,
    ledger,
    gifts,
    inventory,
    uidSeq,
    compendium: { ...save.compendium, bosses: compendiumBosses, accessories: compendiumAccessories },
    progress,
    stats: { bestCleared: Math.max(save.stats.bestCleared, info.stage) },
  };

  return { save: nextSave, info, result: sim, won: true, reward, drops, chapterFirstClear, weaponTemplateId, giftedCharIds };
}

/**
 * 自動推一個普通關：勝利則結算並前進，失敗或遇到首領關回 `null`／失敗結果。
 * Pushes one normal stage: a win settles and advances; returns `null` at a boss stage or after the main line ends.
 */
export function pushNormalStage(save: IdleSave, config: IdleConfig, now: number): StageOutcome | null {
  const info = nextStageInfo(save, config);
  if (info.mainCleared || info.boss) return null;
  const sim = simulateCurrentStage(save, config);
  if (sim === null) return null;
  const seed = bumpSeed(save.seed);
  const base: IdleSave = { ...save, seed, lastSeenAt: now };

  if (!sim.result.won) {
    return { save: base, info, result: sim.result, won: false, reward: null, drops: null, chapterFirstClear: false, weaponTemplateId: null, giftedCharIds: [] };
  }

  return applyStageClear(base, config, info, sim.result, createRng(seed), now);
}

/** 挑戰目前的首領關；非首領關或主線已清回 `null`。 / Challenges the current boss stage; `null` when not on a boss stage. */
export function challengeBossStage(save: IdleSave, config: IdleConfig, now: number): StageOutcome | null {
  const info = nextStageInfo(save, config);
  if (info.mainCleared || !info.boss || info.bossDef === null) return null;

  return challengeStageDirect(save, config, now);
}

/** 手動挑戰當前關卡（無論首領關或普通關，皆以全員滿血直接對戰首領，避免前置模擬造成畫面與結果不一致）。 / Manually challenges the current stage directly against a boss with a fresh full-HP squad. */
export function challengeStageDirect(save: IdleSave, config: IdleConfig, now: number): StageOutcome | null {
  const info = nextStageInfo(save, config);
  if (info.mainCleared) return null;
  const team = teamViews(save, config);
  if (team.length === 0) return null;
  const prestige = prestigeTotalsOf(save, config);
  const isBoss = info.boss && info.bossDef !== null;
  const enemyMult = prestige.enemyMult;
  const bossStats = bossStatsForStage(info.stage, config.stages, config.balance, enemyMult);
  const bossDef = info.bossDef;
  const chapterAttr =
    bossDef?.attribute ??
    config.bosses.bosses.find((b) => b.chapter === info.chapter)?.attribute ??
    'flame';
  const shield =
    isBoss && bossDef !== null && bossDef.shield !== null
      ? { hp: bossStats.hp * bossDef.shield.hpFactor, attributes: bossDef.shield.attributes }
      : null;
  const battle = {
    ...config.balance.battle,
    enemyDefenseK:
      config.balance.battle.enemyDefenseK *
      stageEnemyMultiplier(info.stage, config.stages, enemyMult) *
      (isBoss ? config.stages.bossFactor : 1),
  };
  const seed = bumpSeed(save.seed);
  const allies: AllyUnitInput[] = team.map((view, slot) => {
    const activeSkill = config.skills.skills.find((s) => s.id === view.character.activeSkillId) ?? config.skills.skills[0]!;
    const ultimateSkill = config.skills.skills.find((s) => s.id === view.character.ultimateSkillId) ?? config.skills.skills[0]!;
    return {
      key: view.character.id,
      id: view.character.id,
      name: view.character.name,
      attribute: view.character.attribute,
      slot,
      stats: view.stats,
      activeSkill,
      ultimateSkill,
    };
  });
  const enemyName = isBoss && bossDef !== null ? bossDef.name : '首領';
  const bossResult = simulateBattle({
    allies,
    enemies: [
      {
        id: isBoss && bossDef !== null ? bossDef.id : `stage_boss_${String(info.stage)}`,
        name: enemyName,
        attribute: chapterAttr,
        hp: bossStats.hp,
        atk: bossStats.atk,
        def: bossStats.def,
        isBoss: true,
        aiPattern: enemyAiPatternForStage(info.stage),
        shield,
        controlImmune: isBoss && bossDef !== null ? bossDef.controlImmune : false,
        enrageRound: isBoss && bossDef !== null ? bossDef.enrageRound : 15,
        pattern: isBoss && bossDef !== null ? bossDef.pattern : [],
      },
    ],
    attributes: config.attributes,
    battle,
    attributeDamageBonus: compendiumBonuses(compendiumStateOf(save), compendiumCtxOf(config), config.balance).attributeDamageBonus,
    seed,
  });
  const simResult = {
    won: bossResult.won,
    mobs: info.mobs,
    mobsCleared: info.mobs,
    rounds: bossResult.rounds,
    seconds: bossResult.rounds * config.balance.offline.roundSeconds,
    bossResult,
    mobResults: [],
    mobHpMax: 0,
  };
  const base: IdleSave = { ...save, seed, lastSeenAt: now };

  if (!simResult.won) {
    return { save: base, info, result: simResult, won: false, reward: null, drops: null, chapterFirstClear: false, weaponTemplateId: null, giftedCharIds: [] };
  }

  return applyStageClear(base, config, info, simResult, createRng(seed), now);
}

/**
 * 可反覆刷取的最高普通關（不推進主線進度）。
 * Highest normal stage that can be farmed without advancing the main line.
 */
export function farmStageOf(save: IdleSave, config: IdleConfig): number {
  const cleared = save.progress.highestCleared;
  if (cleared <= 0) return 1;

  return Math.max(1, isBossStage(cleared, config.stages) ? cleared - 1 : cleared);
}

/** 模擬指定關卡（不動存檔、不推進進度）。 / Simulates a given stage without touching the save or progress. */
export function simulateStageAt(save: IdleSave, config: IdleConfig, stage: number): { info: StageInfo; result: StageSimResult } | null {
  const team = buildAllyInputs(save, config);
  if (team.length === 0) return null;
  const compendium = compendiumBonuses(compendiumStateOf(save), compendiumCtxOf(config), config.balance);
  const prestige = prestigeTotals(save.progress.loopCount, config.balance.prestige);
  const result = simulateStage({
    stage,
    team,
    bosses: config.bosses.bosses,
    attributes: config.attributes,
    balance: config.balance,
    stages: config.stages,
    attributeDamageBonus: compendium.attributeDamageBonus,
    extraMult: prestige.enemyMult,
    seed: save.seed,
  });
  const info: StageInfo = {
    stage,
    chapter: chapterOfStage(stage, config.stages),
    stageInChapter: stageInChapter(stage, config.stages),
    boss: isBossStage(stage, config.stages),
    mainCleared: false,
    mobs: mobsForStage(stage, config.stages),
    bossDef: null,
  };

  return { info, result };
}

/** 每分鐘預計產出（依刷關節奏確定計算，不是隨機抽樣）。 / Deterministic per-minute yield, computed from the farming pace. */
export interface IdleYieldPerMinute {
  readonly stage: number;
  readonly gold: number;
  readonly exp: number;
  readonly essence: number;
  readonly universalFragments: number;
}

/**
 * 每分鐘預計產出：以可刷的最高普通關推算通關次數再乘每次獎勵。
 * Per-minute yield: clears per minute of the best farmable stage times the reward per clear.
 */
export function yieldPerMinute(save: IdleSave, config: IdleConfig): IdleYieldPerMinute {
  const plan = farmPlan(save, config);
  if (plan === null) return { stage: farmStageOf(save, config), gold: 0, exp: 0, essence: 0, universalFragments: 0 };
  const perMinute = 60 / plan.seconds;

  return {
    stage: plan.stage,
    gold: Math.round(plan.reward.gold * perMinute),
    exp: Math.round(plan.reward.exp * perMinute),
    essence: Math.round(plan.reward.essence * perMinute),
    universalFragments: plan.reward.universalFragments * perMinute,
  };
}

/** 刷關計畫：可刷的關卡、通關所需秒數與每次通關的獎勵。 / Farming plan: the stage, how long a clear takes and the reward per clear. */
export interface FarmPlan {
  readonly stage: number;
  readonly seconds: number;
  readonly won: boolean;
  readonly reward: StageRewardGains;
}

/**
 * 刷關計畫：以可刷的最高普通關推算通關時間與每次獎勵（不推進主線進度）。
 * Farming plan: clear time and reward of the best farmable stage, without advancing the main line.
 */
export function farmPlan(save: IdleSave, config: IdleConfig): FarmPlan | null {
  const stage = farmStageOf(save, config);
  const sim = simulateStageAt(save, config, stage);
  if (sim === null) return null;
  const global = accountTotals(save, config);
  const prestige = prestigeTotals(save.progress.loopCount, config.balance.prestige);
  const dropMult = (1 + global.totals.dropBonus) * prestige.dropMult;
  const perClear = stageClearReward(stage, config.stages, config.balance, false, dropMult);

  return {
    stage,
    seconds: Math.max(1, sim.result.seconds),
    won: sim.result.won,
    reward: {
      gold: Math.round(perClear.gold),
      exp: Math.round(perClear.exp),
      essence: Math.round(perClear.essence),
      techPoints: 0,
      universalFragments: Math.round(perClear.universalFragments),
      tickets: 0,
      materials: 0,
    },
  };
}

/** 把刷關獎勵寫進存檔。 / Writes farm rewards into the save. */
export function applyFarmReward(save: IdleSave, reward: StageRewardGains, now: number): IdleSave {
  const wallet: PlayerWallet = {
    ...save.wallet,
    gold: save.wallet.gold + reward.gold,
    exp: save.wallet.exp + reward.exp,
    essence: save.wallet.essence + reward.essence,
    universalFragments: save.wallet.universalFragments + reward.universalFragments,
  };

  return { ...save, seed: bumpSeed(save.seed), lastSeenAt: now, wallet };
}

/**
 * 離線結算：滿 60 秒才回報；自動推普通關、可自動挑戰首領，剩餘時間按最高普通關刷取（效率加成）；收益已寫入回傳存檔。
 * Offline settlement: reports after 60 seconds; auto-pushes normal stages, auto-challenges bosses when enabled and farms the best normal stage for the remainder (with efficiency); the reward is already in the returned save.
 */
export function settleOffline(save: IdleSave, config: IdleConfig, now: number): { save: IdleSave; summary: OfflineSummary | null } {
  const touched: IdleSave = { ...save, lastSeenAt: now };
  if (now <= save.lastSeenAt || now - save.lastSeenAt < 60_000) return { save: touched, summary: null };
  const team = buildAllyInputs(save, config);
  if (team.length === 0) return { save: touched, summary: null };
  const global = accountTotals(save, config);
  const prestige = prestigeTotals(save.progress.loopCount, config.balance.prestige);
  const compendium = compendiumBonuses(compendiumStateOf(save), compendiumCtxOf(config), config.balance);
  const capHours = offlineCapHours(global.offlineCapHours, config.balance);
  const elapsedSeconds = clampElapsedSeconds(save.lastSeenAt, now, capHours * 3600);
  const offlineMult = 1 + global.totals.offlineBonus + (prestige.offlineMult - 1);
  const efficiency = config.balance.offline.efficiency * offlineMult;
  const dropMult = (1 + global.totals.dropBonus) * prestige.dropMult;
  const totalStages = config.stages.chapters * config.stages.stagesPerChapter;
  let remaining = elapsedSeconds;
  let current = save;
  let stagesPushed = 0;
  let bossesCleared = 0;
  const giftedCharIds: string[] = [];
  const reward = { gold: 0, exp: 0, essence: 0, techPoints: 0, universalFragments: 0, tickets: 0, materials: 0 };

  while (remaining > 0 && current.progress.highestCleared < totalStages) {
    const info = nextStageInfo(current, config);
    if (info.mainCleared) break;
    if (info.boss ? !current.settings.autoBoss : !current.settings.autoPush) break;
    const sim = simulateCurrentStage(current, config);
    if (sim === null || !sim.result.won || sim.result.seconds > remaining) break;
    const outcome = info.boss ? challengeBossStage(current, config, now) : pushNormalStage(current, config, now);
    if (outcome === null || !outcome.won) break;
    remaining -= outcome.result.seconds;
    current = outcome.save;
    stagesPushed += 1;
    if (info.boss) bossesCleared += 1;
    for (const id of outcome.giftedCharIds) if (!giftedCharIds.includes(id)) giftedCharIds.push(id);
    if (outcome.reward !== null) {
      reward.gold += outcome.reward.gold;
      reward.exp += outcome.reward.exp;
      reward.essence += outcome.reward.essence;
      reward.techPoints += outcome.reward.techPoints;
      reward.universalFragments += outcome.reward.universalFragments;
      reward.tickets += outcome.reward.tickets;
      reward.materials += outcome.reward.materials;
    }
  }

  const highestCleared = current.progress.highestCleared;
  const farmStage = Math.max(1, highestCleared - (highestCleared > 0 && isBossStage(highestCleared, config.stages) ? 1 : 0));
  let farmGold = 0;
  let farmExp = 0;
  let farmEssence = 0;
  let farmTech = 0;
  let farmFragments = 0;
  if (remaining > 0) {
    const farmTeam = buildAllyInputs(current, config);
    const farmSim = simulateStage({
      stage: farmStage,
      team: farmTeam,
      bosses: config.bosses.bosses,
      attributes: config.attributes,
      balance: config.balance,
      stages: config.stages,
      attributeDamageBonus: compendium.attributeDamageBonus,
      extraMult: prestige.enemyMult,
      seed: current.seed,
    });
    /* 刷不動的關卡不發收益（與線上刷怪一致）。 / No payout for a farm stage the squad cannot clear. */
    const clearsPerHour = farmSim.won && farmSim.seconds > 0 ? 3600 / farmSim.seconds : 0;
    const perClear = stageClearReward(farmStage, config.stages, config.balance, false, dropMult);
    const hours = remaining / 3600;
    const scale = clearsPerHour * hours * efficiency;
    farmGold = perClear.gold * scale;
    farmExp = perClear.exp * scale;
    farmEssence = perClear.essence * scale;
    farmTech = perClear.techPoints * scale;
    farmFragments = perClear.universalFragments * scale;
    reward.gold += Math.round(farmGold);
    reward.exp += Math.round(farmExp);
    reward.essence += Math.round(farmEssence);
    reward.techPoints += Math.round(farmTech);
    reward.universalFragments += Math.round(farmFragments);
  }

  const nextSave: IdleSave = {
    ...current,
    lastSeenAt: now,
    wallet: {
      ...current.wallet,
      gold: current.wallet.gold + Math.round(farmGold),
      exp: current.wallet.exp + Math.round(farmExp),
      essence: current.wallet.essence + Math.round(farmEssence),
      techPoints: current.wallet.techPoints + Math.round(farmTech),
      universalFragments: current.wallet.universalFragments + Math.round(farmFragments),
    },
  };

  return {
    save: nextSave,
    summary: {
      elapsedSeconds,
      cappedSeconds: Math.min(elapsedSeconds, capHours * 3600),
      capHours,
      stagesPushed,
      bossesCleared,
      highestCleared,
      farmStage,
      reward,
      giftedCharIds,
    },
  };
}

/** 抽卡（指定池／範圍池／白銀之城專屬池），排除管理員，扣券、套用角色／命座帳本。 / Pulls gacha pools (excluding admin). */
export function pullGacha(
  save: IdleSave,
  config: IdleConfig,
  kind: 'designated' | 'range' | 'silver_palace',
  count: number,
  rng: Rng,
): { save: IdleSave; outcomes: GachaPullOutcome[] } | null {
  if (count <= 0 || save.wallet.tickets < count) return null;
  const nonAdmin = config.characters.characters.filter((entry) => entry.id !== 'admin');
  let pool: GachaPool;

  if (kind === 'silver_palace') {
    const silverRoster = nonAdmin.filter((entry) => entry.origin === '白銀之城').map((entry) => ({ id: entry.id, rarity: entry.rarity }));
    const silverThree = nonAdmin.find((entry) => entry.origin === '白銀之城' && entry.rarity >= config.gacha.designatedRarity)?.id ?? null;
    pool = { kind: 'designated', roster: silverRoster, chosenId: silverThree };
  } else if (kind === 'designated') {
    const designatedRoster = nonAdmin.filter((entry) => entry.origin !== '白銀之城').map((entry) => ({ id: entry.id, rarity: entry.rarity }));
    if (save.gacha.designatedCharId === null) return null;
    pool = { kind: 'designated', roster: designatedRoster, chosenId: save.gacha.designatedCharId };
  } else {
    const rangeRoster = nonAdmin.map((entry) => ({ id: entry.id, rarity: entry.rarity }));
    if (save.gacha.rangeIds.length === 0) return null;
    pool = { kind: 'range', roster: rangeRoster, rangeIds: save.gacha.rangeIds };
  }
  const result = pullMany(save.gacha, pool, config.gacha, rng, count);
  let ledger = save.ledger;
  const outcomes: GachaPullOutcome[] = [];

  for (const outcome of result.outcomes) {
    const wasOwned = ledger.owned[outcome.characterId] !== undefined;
    const beforeConstellation = ledger.owned[outcome.characterId]?.constellation ?? 0;
    const beforeUniversal = ledger.universalConstellations;
    ledger = grantCharacter(ledger, outcome.characterId, config.balance.shards);
    outcomes.push({
      ...outcome,
      isNew: !wasOwned,
      constellationAfter: ledger.owned[outcome.characterId]?.constellation ?? null,
      universal: wasOwned && beforeConstellation >= config.balance.shards.maxConstellation && ledger.universalConstellations > beforeUniversal,
    });
  }

  return {
    save: { ...save, gacha: result.state, ledger, wallet: { ...save.wallet, tickets: save.wallet.tickets - count } },
    outcomes,
  };
}

/** 改指定池角色（須為非管理員、非白銀之城的指定稀有度以上角色）。 / Sets the designated-pool 3★ (excludes admin & Silver Palace). */
export function setDesignatedChar(save: IdleSave, charId: string, config: IdleConfig): IdleSave | null {
  const character = config.characters.characters.find((entry) => entry.id === charId);
  if (character === undefined || character.id === 'admin' || character.origin === '白銀之城' || character.rarity < config.gacha.designatedRarity) return null;

  return { ...save, gacha: setDesignatedPool(save.gacha, charId) };
}

/** 改範圍池名單（須為指定人數、不重複、僅限 3★ 且不含管理員）。 / Sets the range-pool list (3★ only, excludes admin). */
export function setRangeChars(save: IdleSave, ids: readonly string[], config: IdleConfig): IdleSave | null {
  if (ids.length !== config.gacha.rangeSize || new Set(ids).size !== ids.length) return null;
  if (
    !ids.every((id) => {
      if (id === 'admin') return false;
      const entry = config.characters.characters.find((c) => c.id === id);
      return entry !== undefined && entry.rarity >= config.gacha.designatedRarity;
    })
  ) {
    return null;
  }

  return { ...save, gacha: setRangePool(save.gacha, ids) };
}

/** 角色升若干級（受資源與上限限制）。 / Levels a character up to `maxTimes` times, bounded by resources and cap. */
export function levelUpCharacterBy(save: IdleSave, charId: string, config: IdleConfig, maxTimes = 1): { save: IdleSave; levels: number } | null {
  let owned = save.ledger.owned[charId];
  if (owned === undefined) return null;
  let wallet = save.wallet;
  let levels = 0;

  for (let i = 0; i < maxTimes; i += 1) {
    const step = levelUpCharacter(owned, wallet, config.balance);
    if (step === null) break;
    owned = step.value;
    wallet = step.wallet;
    levels += 1;
  }
  if (levels === 0 || owned === undefined) return null;

  return { save: { ...save, wallet, ledger: { ...save.ledger, owned: { ...save.ledger.owned, [charId]: owned } } }, levels };
}

/** 角色突破一次。 / One breakthrough for a character. */
export function breakthroughCharacterOnce(save: IdleSave, charId: string, config: IdleConfig): IdleSave | null {
  const owned = save.ledger.owned[charId];
  if (owned === undefined) return null;
  const step = breakthroughCharacter(owned, save.wallet, config.balance);
  if (step === null) return null;

  return { ...save, wallet: step.wallet, ledger: { ...save.ledger, owned: { ...save.ledger.owned, [charId]: step.value } } };
}

/** 用一個通用命座加一層命座。 / Spends one universal constellation on a character. */
export function useUniversalOn(save: IdleSave, charId: string, config: IdleConfig): IdleSave | null {
  const ledger = useUniversalConstellation(save.ledger, charId, config.balance.shards);

  return ledger === null ? null : { ...save, ledger };
}

/** 把角色放進指定隊伍格（已存在則交換，空位則替換或補上）。 / Places a character in a team slot (swaps when already deployed, replaces or fills when empty). */
export function assignTeamSlot(save: IdleSave, slotIndex: number, charId: string): IdleSave | null {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= TEAM_SIZE) return null;
  if (save.ledger.owned[charId] === undefined) return null;
  const team = [...save.team];
  const existing = team.indexOf(charId);
  if (slotIndex < team.length) {
    if (existing === slotIndex) return save;
    if (existing >= 0) team[existing] = team[slotIndex] as string;
    team[slotIndex] = charId;

    return { ...save, team };
  }
  if (existing >= 0) {
    team.splice(existing, 1);
    team.push(charId);

    return { ...save, team };
  }
  if (team.length >= TEAM_SIZE) return null;
  team.push(charId);

  return { ...save, team };
}

/** 舊介面：等同 `assignTeamSlot`。 / Legacy helper: delegates to `assignTeamSlot`. */
export function setTeamSlot(save: IdleSave, slotIndex: number, charId: string): IdleSave | null {
  return assignTeamSlot(save, slotIndex, charId);
}

/** 把一個出戰角色移出隊伍（最少保留一人）。 / Removes a deployed character (at least one must stay). */
export function removeTeamSlot(save: IdleSave, slotIndex: number): IdleSave | null {
  if (slotIndex < 0 || slotIndex >= save.team.length || save.team.length <= 1) return null;

  return { ...save, team: save.team.filter((_, index) => index !== slotIndex) };
}

/** 交換兩個出戰位置。 / Swaps two deployed slots. */
export function swapTeamSlots(save: IdleSave, a: number, b: number): IdleSave | null {
  if (a === b || a < 0 || b < 0 || a >= save.team.length || b >= save.team.length) return null;
  const team = [...save.team];
  const left = team[a] as string;
  team[a] = team[b] as string;
  team[b] = left;

  return { ...save, team };
}

/** 一鍵編隊：按角色戰力取最高最多四人。 / Quick team: picks up to four highest-power owned characters. */
export function quickTeam(save: IdleSave, config: IdleConfig): IdleSave {
  const ranked = Object.keys(save.ledger.owned)
    .map((id) => ({ id, power: combatPower(memberView(save, config, id)?.stats ?? { atk: 0, hp: 0, def: 0, atkSpeed: 0, skillDmg: 0, ultCharge: 0, critRate: 0, critDamage: 0, healBonus: 0, breakBonus: 0, startEnergy: 0, cooldownReduce: 0, offlineBonus: 0, dropBonus: 0 }) }))
    .sort((left, right) => right.power - left.power || left.id.localeCompare(right.id));
  const team = ranked.slice(0, TEAM_SIZE).map((entry) => entry.id);

  return team.length === 0 ? save : { ...save, team };
}

type ItemLocation = { readonly kind: 'inventory'; readonly index: number } | { readonly kind: 'loadout'; readonly charId: string; readonly slot: SlotId };

function locateItem(save: IdleSave, uid: string): ItemLocation | null {
  const index = save.inventory.findIndex((item) => item.uid === uid);
  if (index >= 0) return { kind: 'inventory', index };

  for (const [charId, loadout] of Object.entries(save.loadouts)) {
    for (const slot of EQUIP_SLOT_IDS) {
      if (loadout[slot]?.uid === uid) return { kind: 'loadout', charId, slot };
    }
  }

  return null;
}

function itemAt(save: IdleSave, location: ItemLocation): EquipmentItem {
  if (location.kind === 'inventory') return save.inventory[location.index] as EquipmentItem;

  return (save.loadouts[location.charId] as Loadout)[location.slot] as EquipmentItem;
}

function replaceItem(save: IdleSave, location: ItemLocation, item: EquipmentItem): IdleSave {
  if (location.kind === 'inventory') {
    const inventory = [...save.inventory];
    inventory[location.index] = item;

    return { ...save, inventory };
  }
  const loadout = save.loadouts[location.charId] ?? emptyLoadout();

  return { ...save, loadouts: { ...save.loadouts, [location.charId]: { ...loadout, [location.slot]: item } } };
}

/** 把背包裡的裝備穿到角色身上（同格舊裝備退回背包）。 / Equips an inventory item on a character, returning the old slot item to the inventory. */
export function equipItem(save: IdleSave, charId: string, uid: string): IdleSave | null {
  if (save.ledger.owned[charId] === undefined) return null;
  const index = save.inventory.findIndex((item) => item.uid === uid);
  if (index < 0) return null;
  const item = save.inventory[index] as EquipmentItem;
  const loadout = save.loadouts[charId] ?? emptyLoadout();
  const previous = loadout[item.slot];
  const inventory = save.inventory.filter((entry) => entry.uid !== uid);
  if (previous !== null) inventory.push(previous);

  return { ...save, inventory, loadouts: { ...save.loadouts, [charId]: { ...loadout, [item.slot]: item } } };
}

/** 卸下裝備回背包。 / Unequips a slot back into the inventory. */
export function unequipItem(save: IdleSave, charId: string, slot: SlotId): IdleSave | null {
  const loadout = save.loadouts[charId];
  if (loadout === undefined) return null;
  const item = loadout[slot];
  if (item === null || item === undefined) return null;

  return {
    ...save,
    inventory: [...save.inventory, item],
    loadouts: { ...save.loadouts, [charId]: { ...loadout, [slot]: null } },
  };
}

function itemEquipScore(item: EquipmentItem): number {
  return item.ascension * 1000 + item.level * 10 + (item.affix !== null ? 1 : 0);
}

/** 一鍵穿戴：從背包挑選各格最佳裝備給指定角色（無可換時回 `null`）。 / Auto-equips the best inventory items per slot for a character. */
export function autoEquipCharacter(save: IdleSave, charId: string): IdleSave | null {
  if (save.ledger.owned[charId] === undefined) return null;
  let current = save;
  let changed = false;

  for (const slot of EQUIP_SLOT_IDS) {
    const equipped = current.loadouts[charId]?.[slot] ?? null;
    const equippedScore = equipped === null ? -1 : itemEquipScore(equipped);
    let best: EquipmentItem | null = null;
    let bestScore = equippedScore;
    for (const candidate of current.inventory) {
      if (candidate.slot !== slot) continue;
      const score = itemEquipScore(candidate);
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
    if (best !== null) {
      const next = equipItem(current, charId, best.uid);
      if (next !== null) {
        current = next;
        changed = true;
      }
    }
  }

  return changed ? current : null;
}

/** 強化裝備一級（背包或已裝備皆可）。 / Enhances an item one level (inventory or equipped). */
export function enhanceEquipment(save: IdleSave, uid: string, config: IdleConfig): { save: IdleSave; item: EquipmentItem } | null {
  const location = locateItem(save, uid);
  if (location === null) return null;
  const step = enhanceItem(itemAt(save, location), save.wallet, config.balance);
  if (step === null) return null;

  return { save: replaceItem({ ...save, wallet: step.wallet }, location, step.value), item: step.value };
}

/** 裝備突破一級（須先強到等級上限）。 / Ascends an item one tier (requires hitting its level cap). */
export function ascendEquipment(save: IdleSave, uid: string, config: IdleConfig): { save: IdleSave; item: EquipmentItem } | null {
  const location = locateItem(save, uid);
  if (location === null) return null;
  const step = ascendItem(itemAt(save, location), save.wallet, config.balance);
  if (step === null) return null;

  return { save: replaceItem({ ...save, wallet: step.wallet }, location, step.value), item: step.value };
}

const AFFIX_SCORE: Readonly<Record<string, number>> = {
  atkPct: 1,
  skillDmg: 1.3,
  hpPct: 0.6,
  defPct: 0.4,
  ultCharge: 0.8,
  atkSpeedPct: 1.2,
  breakBonus: 0.8,
  startEnergy: 0.06,
  offlineBonus: 0.5,
  healBonus: 0.5,
};

/** 詞條粗略評分（供自動保留較優詞條）。 / Coarse affix score used to auto-keep the better roll. */
export function affixScore(affix: StatMod | null): number {
  if (affix === null) return 0;

  return affix.value * (AFFIX_SCORE[affix.stat] ?? 0.5);
}

/** 洗一次詞條（花通用碎片，自動保留評分較高者）。 / Rerolls an affix for universal fragments and keeps the better score. */
export function rerollEquipmentAffix(
  save: IdleSave,
  uid: string,
  config: IdleConfig,
  rng: Rng,
): { save: IdleSave; previous: StatMod | null; rolled: StatMod; kept: StatMod; replaced: boolean } | null {
  const location = locateItem(save, uid);
  if (location === null) return null;
  const cost = config.balance.shards.rerollCostFragments;
  if (save.wallet.universalFragments < cost) return null;
  const item = itemAt(save, location);
  const exclude = new Set<ModStat>();
  if (item.slot === 'weapon') {
    exclude.add('atkPct');
  } else {
    const acc = config.equipment.accessories.find((a) => a.id === item.templateId);
    if (acc !== undefined) {
      const flatMap: Readonly<Record<string, ModStat>> = { atk: 'flatAtk', hp: 'flatHp', def: 'flatDef', atkSpeed: 'flatAtkSpeed' };
      const mapped = flatMap[acc.main.flat.stat];
      if (mapped !== undefined) exclude.add(mapped);
      exclude.add(acc.main.pct.stat);
    }
  }
  const rolled = rollAffix(config.equipment.affixes, rng, exclude);
  const previous = item.affix;
  const replaced = previous === null || affixScore(rolled) > affixScore(previous);
  const kept = replaced ? rolled : previous;
  const wallet: PlayerWallet = { ...save.wallet, universalFragments: save.wallet.universalFragments - cost };

  return { save: replaceItem({ ...save, wallet }, location, { ...item, affix: kept }), previous, rolled, kept, replaced };
}

/** 切換單一裝備副詞條的鎖定狀態（0–3）。 / Toggles lock on one substat slot (0–3). */
export function toggleSubstatLock(
  save: IdleSave,
  uid: string,
  index: number,
  config: IdleConfig,
): IdleSave | null {
  if (index < 0 || index >= 4) return null;
  const location = locateItem(save, uid);
  if (location === null) return null;
  const item = itemAt(save, location);
  const catalog = equipmentCatalogOf(config);
  const current = ensureFourSubstats(item, catalog, createRng(save.seed));
  const next = current.map((entry, i) => (i === index ? { ...entry, locked: !(entry.locked === true) } : entry));

  return replaceItem(save, location, { ...item, substats: next, affix: next[0] ?? null });
}

/** 依鎖定數量重鑄未鎖定的副詞條（0→5、1→10、2→20、3→40 通用碎片；不重複主副詞條）。 / Rerolls unlocked substats with escalating cost. */
export function rerollUnlockedSubstats(
  save: IdleSave,
  uid: string,
  config: IdleConfig,
  rng: Rng,
): { save: IdleSave; cost: number } | null {
  const location = locateItem(save, uid);
  if (location === null) return null;
  const item = itemAt(save, location);
  const catalog = equipmentCatalogOf(config);
  const current = ensureFourSubstats(item, catalog, rng);
  const lockedCount = current.filter((s) => s.locked === true).length;
  const cost = rerollSubstatsCost(lockedCount);
  if (cost === null || save.wallet.universalFragments < cost) return null;

  const used = itemMainStatKeys(catalog, item);
  for (const s of current) {
    if (s.locked === true) used.add(s.stat);
  }
  const next = current.map((s) => {
    if (s.locked === true) return s;
    const rolled = rollAffix(config.equipment.affixes, rng, used);
    used.add(rolled.stat);

    return { ...rolled, locked: false };
  });
  const wallet: PlayerWallet = { ...save.wallet, universalFragments: save.wallet.universalFragments - cost };

  return {
    save: replaceItem({ ...save, wallet }, location, { ...item, substats: next, affix: next[0] ?? null }),
    cost,
  };
}

/** 切換裝備鎖定狀態（鎖定後不可分解）。 / Toggles lock state on an item (locked items cannot be dismantled). */
export function toggleEquipmentLock(save: IdleSave, uid: string): IdleSave | null {
  const location = locateItem(save, uid);
  if (location === null) return null;
  const item = itemAt(save, location);

  return replaceItem(save, location, { ...item, locked: !(item.locked === true) });
}

/** 分解背包中的裝備，換成裝備素材。 / Dismantles an inventory item into crafting materials. */
export function dismantleEquipment(save: IdleSave, uid: string, config: IdleConfig): { save: IdleSave; materials: number } | null {
  const index = save.inventory.findIndex((item) => item.uid === uid);
  if (index < 0) return null;
  const item = save.inventory[index] as EquipmentItem;
  if (item.locked === true) return null;
  const gained = dismantleMaterials(item, config.equipment);

  return {
    save: { ...save, materials: save.materials + gained, inventory: save.inventory.filter((entry) => entry.uid !== uid) },
    materials: gained,
  };
}

/** 合成指定模板的裝備（消耗裝備素材與金幣）。 / Crafts the chosen template for materials and gold. */
export function craftEquipment(save: IdleSave, templateId: string, config: IdleConfig): { save: IdleSave; item: EquipmentItem } | null {
  const catalog = equipmentCatalogOf(config);
  const template = findTemplate(catalog, templateId);
  if (template === undefined) return null;
  const cost = craftCost(config.equipment);
  if (save.materials < cost.materials || save.wallet.gold < cost.gold) return null;
  const uidSeq = save.uidSeq + 1;
  const item = makeItem(`it_${String(uidSeq)}`, template, config.balance.growth);
  const accessories =
    item.slot !== 'weapon' && !save.compendium.accessories.includes(item.templateId)
      ? [...save.compendium.accessories, item.templateId]
      : save.compendium.accessories;

  return {
    save: {
      ...save,
      uidSeq,
      materials: save.materials - cost.materials,
      wallet: { ...save.wallet, gold: save.wallet.gold - cost.gold },
      inventory: [...save.inventory, item],
      compendium: { ...save.compendium, accessories },
    },
    item,
  };
}

/** 買一個科技節點。 / Buys one tech node. */
export function buyTechNode(save: IdleSave, nodeId: string, config: IdleConfig): IdleSave | null {
  const result = buyNode(save.tech, nodeId, save.wallet.techPoints, config.tech);
  if (result === null) return null;

  return { ...save, tech: result.state, wallet: { ...save.wallet, techPoints: result.techPoints } };
}

/** 領取圖鑑已完成但未發放的通用碎片。 / Claims universal fragments owed for completed compendium groups. */
export function claimCompendium(save: IdleSave, config: IdleConfig): { save: IdleSave; fragments: number } | null {
  const context = compendiumCtxOf(config);
  const owed = compendiumFragmentReward(compendiumStateOf(save), context, config.balance);
  const pending = owed - save.compendium.claimedFragments;
  if (pending <= 0) return null;

  return {
    save: {
      ...save,
      wallet: { ...save.wallet, universalFragments: save.wallet.universalFragments + pending },
      compendium: { ...save.compendium, claimedFragments: owed },
    },
    fragments: pending,
  };
}

/** 圖鑑已完成組數摘要（角色屬性組、首領數、飾物套裝）。 / Summary of completed compendium groups. */
export function compendiumSummary(save: IdleSave, config: IdleConfig): { characterGroups: number; bossCount: number; accessorySets: number; owedFragments: number } {
  const context = compendiumCtxOf(config);
  const completed = compendiumCompleted(compendiumStateOf(save), context);
  const owedFragments = compendiumFragmentReward(compendiumStateOf(save), context, config.balance);

  return {
    characterGroups: completed.characterGroups.length,
    bossCount: completed.bossCount,
    accessorySets: completed.accessorySets.length,
    owedFragments,
  };
}

function achievementUnlocked(id: string, save: IdleSave, config: IdleConfig): boolean {
  const best = save.stats.bestCleared;
  const ownedCount = Object.keys(save.ledger.owned).length;

  switch (id) {
    case 'clear_ch1':
      return best >= 10;
    case 'clear_ch5':
      return best >= 50;
    case 'clear_ch10':
    case 'clear_100':
      return best >= 100;
    case 'first_max_const':
      return Object.values(save.ledger.owned).some((owned) => owned.constellation >= config.balance.shards.maxConstellation);
    case 'set_collect':
      return compendiumCompleted(compendiumStateOf(save), compendiumCtxOf(config)).accessorySets.length >= 1;
    case 'endless_120':
      return save.progress.endlessFloor >= 120;
    case 'endless_150':
      return save.progress.endlessFloor >= 150;
    case 'collect_10':
      return ownedCount >= 10;
    case 'collect_all':
      return ownedCount >= config.characters.characters.length;
    case 'tech_full':
      return config.tech.nodes.every((node) => (save.tech[node.id] ?? 0) > 0);
    case 'loop_once':
      return save.progress.loopCount >= 1;
    default:
      return false;
  }
}

/** 全部成就的狀態。 / Status of every achievement. */
export function achievementsState(save: IdleSave, config: IdleConfig): AchievementEntry[] {
  return config.achievements.achievements.map((def) => ({
    def,
    unlocked: achievementUnlocked(def.id, save, config),
    claimed: save.achievements.includes(def.id),
  }));
}

/** 領取成就獎勵。 / Claims an achievement reward. */
export function claimAchievement(save: IdleSave, id: string, config: IdleConfig): IdleSave | null {
  const entry = achievementsState(save, config).find((item) => item.def.id === id);
  if (entry === undefined || !entry.unlocked || entry.claimed) return null;
  const reward = entry.def.reward;

  return {
    ...save,
    achievements: [...save.achievements, id],
    wallet: {
      ...save.wallet,
      universalFragments: save.wallet.universalFragments + (reward.universalFragments ?? 0),
      tickets: save.wallet.tickets + (reward.tickets ?? 0),
    },
  };
}

/** 觸發二周目（通關 100 關後）。 / Starts a loop after clearing stage 100. */
export function prestigeLoop(save: IdleSave, config: IdleConfig): IdleSave | null {
  const progress = applyPrestige(save.progress, config.balance.prestige);
  if (progress === null) return null;

  return { ...save, progress };
}

/** 推進一步存檔的隨機種子（抽卡、洗詞條後呼叫）。 / Advances the save RNG seed after gacha and affix rerolls. */
export function advanceSeed(save: IdleSave): IdleSave {
  return { ...save, seed: bumpSeed(save.seed) };
}

/** 更新設定（速度／跳過／自動推關／自動首領）。 / Updates settings (speed, skip, auto push, auto boss). */
export function updateSettings(save: IdleSave, patch: Partial<IdleSettings>): IdleSave {
  return { ...save, settings: { ...save.settings, ...patch } };
}

/** 只把 `lastSeenAt` 推到現在。 / Moves `lastSeenAt` to now. */
export function touchSave(save: IdleSave, now: number): IdleSave {
  return { ...save, lastSeenAt: now };
}
