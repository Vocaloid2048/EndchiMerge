/**
 * 玩家存檔與遊戲操作：初始存檔、隊伍數值、推關、首領戰、離線結算、抽卡、養成、裝備、科技、圖鑑、派遣、成就與二周目。
 * Player save and gameplay operations: initial save, squad stats, stage push, boss battles, offline settlement, gacha, progression, gear, tech, compendium, dispatch, achievements and loops.
 */

import type { IdleConfig } from '../data/config';
import { REFERENCE_TEAM_IDS } from './balance';
import type { AllyUnitInput } from './combat';
import { compendiumBonuses, compendiumCompleted, compendiumFragmentReward, type CompendiumContext } from './compendium';
import {
  claimDispatch as claimDispatchCore,
  emptyDispatchSlots,
  startDispatch as startDispatchCore,
  type DispatchReward,
  type DispatchSlotState,
} from './dispatch';
import { rollBossDrops, type BossDrops } from './drops';
import {
  craftCost,
  dismantleMaterials,
  emptyLoadout,
  equipmentMods,
  findTemplate,
  makeItem,
  rollAffix,
  type EquipmentCatalog,
} from './equipment';
import { emptyGachaState, pullMany, setDesignated as setDesignatedPool, setRange as setRangePool, type GachaPool, type PullOutcome } from './gacha';
import {
  chapterOfStage,
  isBossStage,
  mobsForStage,
  simulateOffline,
  simulateStage,
  stageClearReward,
  stageInChapter,
  type StageSimResult,
} from './offline';
import { applyPrestige, prestigeTotals, type PrestigeTotals } from './prestige';
import { ascendItem, breakthroughCharacter, enhanceItem, levelUpCharacter } from './progression';
import { createRng, type Rng } from './rng';
import { grantCharacter, grantCharacterShard, grantConstellation, useUniversalConstellation, type ConstellationWallet } from './shards';
import { buildCombatStats, teamPower, totalMods, type CombatStats, type ModTotals } from './stats';
import { buyNode, techTotals, type TechState } from './tech';
import type {
  AchievementDef,
  BossDef,
  CharacterDef,
  CompendiumState,
  EquipmentItem,
  GachaState,
  Loadout,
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
  readonly skipBattle: boolean;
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
  readonly loadouts: Record<string, Loadout>;
  readonly inventory: EquipmentItem[];
  readonly gacha: GachaState;
  readonly tech: TechState;
  readonly compendium: { readonly bosses: string[]; readonly accessories: string[]; readonly claimedFragments: number };
  readonly dispatch: DispatchSlotState[];
  readonly achievements: string[];
  readonly stats: { readonly bestCleared: number };
  readonly progress: ProgressState;
  readonly settings: IdleSettings;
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
}

export interface OfflineSummary {
  readonly elapsedSeconds: number;
  readonly cappedSeconds: number;
  readonly capHours: number;
  readonly stagesPushed: number;
  readonly highestCleared: number;
  readonly farmStage: number;
  readonly reward: StageRewardGains;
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
export function memberView(save: IdleSave, config: IdleConfig, charId: string): TeamMemberView | null {
  const character = config.characters.characters.find((entry) => entry.id === charId);
  const owned = save.ledger.owned[charId];

  if (character === undefined || owned === undefined) return null;

  const tech = techTotals(save.tech, config.tech);
  const compendium = compendiumBonuses(compendiumStateOf(save), compendiumCtxOf(config), config.balance);
  const loadout = save.loadouts[charId] ?? emptyLoadout();
  const mods = totalMods(equipmentMods(loadout, equipmentCatalogOf(config)), tech.mods, compendium.mods, character.passive.mods);
  const prestige = prestigeTotals(save.progress.loopCount, config.balance.prestige);
  const stats = buildCombatStats(character, owned, mods, config.balance, { damageMult: prestige.damageMult, hpMult: prestige.hpMult });

  return { character, owned, stats, loadout };
}

/** 出戰小隊視圖（依隊伍順序）。 / The active squad in team order. */
export function teamViews(save: IdleSave, config: IdleConfig): TeamMemberView[] {
  const views: TeamMemberView[] = [];

  for (const charId of save.team) {
    const view = memberView(save, config, charId);
    if (view !== null) views.push(view);
  }

  return views;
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

/** 新玩家的初始存檔：參考隊四人、起始武器與兩件熾心飾物、少量資源。 / Fresh save: the four reference members, starter weapons, two ember accessories and a small budget. */
export function createInitialSave(config: IdleConfig, now: number): IdleSave {
  const starterIds = REFERENCE_TEAM_IDS.filter((id) => config.characters.characters.some((entry) => entry.id === id));
  const owned: Record<string, OwnedCharacter> = {};
  for (const id of starterIds) owned[id] = { level: 1, breakthrough: 0, constellation: 0 };
  const uidSeq = { value: 0 };
  const nextUid = (): string => {
    uidSeq.value += 1;

    return `it_${String(uidSeq.value)}`;
  };
  const put = (charId: string, templateId: string, slot: SlotId): void => {
    const item = itemFromTemplate(config, templateId, nextUid());
    if (item === null) return;
    const base = loadouts[charId] ?? emptyLoadout();
    loadouts[charId] = { ...base, [slot]: item };
  };
  const loadouts: Record<string, Loadout> = {};
  put('admin', 'w_dawn', 'weapon');
  put('si', 'w_ember', 'weapon');
  put('si', 'acc_ember_head', 'head');
  put('si', 'acc_ember_legs', 'legs');
  put('chenqianyu', 'w_thunder', 'weapon');
  put('peilika', 'w_tide', 'weapon');
  const progress: ProgressState = { chapter: 1, stage: 1, highestCleared: 0, endlessFloor: 0, loopCount: 0 };
  const collectedAccessories = ['acc_ember_head', 'acc_ember_legs'].filter((id) => config.equipment.accessories.some((entry) => entry.id === id));

  return {
    version: IDLE_SAVE_VERSION,
    createdAt: now,
    lastSeenAt: now,
    seed: 20261219,
    uidSeq: uidSeq.value,
    wallet: { gold: 500, exp: 300, essence: 30, techPoints: 5, universalFragments: 30, tickets: 30 },
    materials: 0,
    ledger: { owned, shards: {}, universalConstellations: 0 },
    team: starterIds,
    loadouts,
    inventory: [],
    gacha: emptyGachaState(),
    tech: {},
    compendium: { bosses: [], accessories: collectedAccessories, claimedFragments: 0 },
    dispatch: emptyDispatchSlots(config.dispatch),
    achievements: [],
    stats: { bestCleared: 0 },
    progress,
    settings: { speed: 1, skipBattle: false },
  };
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
  const progress = withHighestCleared(save.progress, info.stage, config);
  const nextSave: IdleSave = {
    ...save,
    lastSeenAt: now,
    wallet,
    ledger,
    inventory,
    uidSeq,
    compendium: { ...save.compendium, bosses: compendiumBosses, accessories: compendiumAccessories },
    progress,
    stats: { bestCleared: Math.max(save.stats.bestCleared, info.stage) },
  };

  return { save: nextSave, info, result: sim, won: true, reward, drops, chapterFirstClear, weaponTemplateId };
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
    return { save: base, info, result: sim.result, won: false, reward: null, drops: null, chapterFirstClear: false, weaponTemplateId: null };
  }

  return applyStageClear(base, config, info, sim.result, createRng(seed), now);
}

/** 挑戰目前的首領關；非首領關或主線已清回 `null`。 / Challenges the current boss stage; `null` when the next stage is not a boss or the main line is done. */
export function challengeBossStage(save: IdleSave, config: IdleConfig, now: number): StageOutcome | null {
  const info = nextStageInfo(save, config);
  if (info.mainCleared || !info.boss) return null;
  const sim = simulateCurrentStage(save, config);
  if (sim === null) return null;
  const seed = bumpSeed(save.seed);
  const base: IdleSave = { ...save, seed, lastSeenAt: now };

  if (!sim.result.won) {
    return { save: base, info, result: sim.result, won: false, reward: null, drops: null, chapterFirstClear: false, weaponTemplateId: null };
  }

  return applyStageClear(base, config, info, sim.result, createRng(seed), now);
}

/**
 * 離線結算：離線滿 60 秒才回報；收益已寫入回傳的存檔，並把 `lastSeenAt` 推到 `now`。
 * Offline settlement: reports only after 60 seconds away; the reward is already in the returned save and `lastSeenAt` moves to `now`.
 */
export function settleOffline(save: IdleSave, config: IdleConfig, now: number): { save: IdleSave; summary: OfflineSummary | null } {
  const touched: IdleSave = { ...save, lastSeenAt: now };
  if (now <= save.lastSeenAt || now - save.lastSeenAt < 60_000) return { save: touched, summary: null };
  const info = nextStageInfo(save, config);
  const team = buildAllyInputs(save, config);
  if (info.mainCleared || team.length === 0) return { save: touched, summary: null };
  const global = accountTotals(save, config);
  const prestige = prestigeTotals(save.progress.loopCount, config.balance.prestige);
  const compendium = compendiumBonuses(compendiumStateOf(save), compendiumCtxOf(config), config.balance);
  const result = simulateOffline({
    stage: info.stage,
    team,
    bosses: config.bosses.bosses,
    attributes: config.attributes,
    balance: config.balance,
    stages: config.stages,
    attributeDamageBonus: compendium.attributeDamageBonus,
    extraMult: prestige.enemyMult,
    highestCleared: save.progress.highestCleared,
    lastSeenMs: save.lastSeenAt,
    nowMs: now,
    techOfflineCapHours: global.offlineCapHours,
    offlineBonus: global.totals.offlineBonus + (prestige.offlineMult - 1),
    dropMult: (1 + global.totals.dropBonus) * prestige.dropMult,
  });
  const reward: StageRewardGains = {
    gold: Math.round(result.reward.gold),
    exp: Math.round(result.reward.exp),
    essence: Math.round(result.reward.essence),
    techPoints: result.reward.techPoints,
    universalFragments: Math.round(result.reward.universalFragments),
    tickets: 0,
    materials: 0,
  };
  const progress = result.stagesPushed > 0 ? withHighestCleared(save.progress, result.highestCleared, config) : save.progress;
  const nextSave: IdleSave = {
    ...touched,
    progress,
    stats: { bestCleared: Math.max(save.stats.bestCleared, result.highestCleared) },
    wallet: {
      ...save.wallet,
      gold: save.wallet.gold + reward.gold,
      exp: save.wallet.exp + reward.exp,
      essence: save.wallet.essence + reward.essence,
      techPoints: save.wallet.techPoints + reward.techPoints,
      universalFragments: save.wallet.universalFragments + reward.universalFragments,
    },
  };

  return {
    save: nextSave,
    summary: {
      elapsedSeconds: result.elapsedSeconds,
      cappedSeconds: result.cappedSeconds,
      capHours: result.capHours,
      stagesPushed: result.stagesPushed,
      highestCleared: result.highestCleared,
      farmStage: result.farmStage,
      reward,
    },
  };
}

/** 抽卡（指定池／範圍池），扣券、套用角色／命座帳本；券不足或未選名單回 `null`。 / Pulls the designated or range pool, spending tickets and updating the ledger. */
export function pullGacha(
  save: IdleSave,
  config: IdleConfig,
  kind: 'designated' | 'range',
  count: number,
  rng: Rng,
): { save: IdleSave; outcomes: GachaPullOutcome[] } | null {
  if (count <= 0 || save.wallet.tickets < count) return null;
  const roster = config.characters.characters.map((entry) => ({ id: entry.id, rarity: entry.rarity }));
  let pool: GachaPool;

  if (kind === 'designated') {
    if (save.gacha.designatedCharId === null) return null;
    pool = { kind: 'designated', roster, chosenId: save.gacha.designatedCharId };
  } else {
    if (save.gacha.rangeIds.length === 0) return null;
    pool = { kind: 'range', roster, rangeIds: save.gacha.rangeIds };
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

/** 改指定池角色（須為指定稀有度以上）。 / Sets the designated-pool character (must meet the designated rarity). */
export function setDesignatedChar(save: IdleSave, charId: string, config: IdleConfig): IdleSave | null {
  const character = config.characters.characters.find((entry) => entry.id === charId);
  if (character === undefined || character.rarity < config.gacha.designatedRarity) return null;

  return { ...save, gacha: setDesignatedPool(save.gacha, charId) };
}

/** 改範圍池名單（須為指定人數、不重複）。 / Sets the range-pool list (exact size, no duplicates). */
export function setRangeChars(save: IdleSave, ids: readonly string[], config: IdleConfig): IdleSave | null {
  if (ids.length !== config.gacha.rangeSize || new Set(ids).size !== ids.length) return null;
  if (!ids.every((id) => config.characters.characters.some((entry) => entry.id === id))) return null;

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

/** 把角色放進指定隊伍格（已存在則交換）。 / Places a character in a team slot (swaps when already deployed). */
export function setTeamSlot(save: IdleSave, slotIndex: number, charId: string): IdleSave | null {
  if (slotIndex < 0 || slotIndex >= TEAM_SIZE || save.ledger.owned[charId] === undefined) return null;
  const team = [...save.team];
  while (team.length < TEAM_SIZE) team.push('');
  const existing = team.indexOf(charId);
  if (existing >= 0 && existing !== slotIndex) team[existing] = team[slotIndex] ?? '';
  team[slotIndex] = charId;
  const cleaned = [...new Set(team.filter((id) => id !== ''))];

  return { ...save, team: cleaned };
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
  const rolled = rollAffix(config.equipment.affixes, rng);
  const previous = item.affix;
  const replaced = previous === null || affixScore(rolled) > affixScore(previous);
  const kept = replaced ? rolled : previous;
  const wallet: PlayerWallet = { ...save.wallet, universalFragments: save.wallet.universalFragments - cost };

  return { save: replaceItem({ ...save, wallet }, location, { ...item, affix: kept }), previous, rolled, kept, replaced };
}

/** 分解背包中的裝備，換成裝備素材。 / Dismantles an inventory item into crafting materials. */
export function dismantleEquipment(save: IdleSave, uid: string, config: IdleConfig): { save: IdleSave; materials: number } | null {
  const index = save.inventory.findIndex((item) => item.uid === uid);
  if (index < 0) return null;
  const item = save.inventory[index] as EquipmentItem;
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

/** 派出派遣隊。 / Starts a dispatch. */
export function startDispatchAction(save: IdleSave, slotIndex: number, durationH: number, config: IdleConfig, now: number): IdleSave | null {
  const slots = startDispatchCore(save.dispatch, slotIndex, durationH, now, save.progress.chapter, config.dispatch);

  return slots === null ? null : { ...save, dispatch: slots };
}

/** 領取已到期的派遣隊獎勵。 / Claims a due dispatch slot. */
export function claimDispatchAction(
  save: IdleSave,
  slotIndex: number,
  config: IdleConfig,
  now: number,
  rng: Rng,
): { save: IdleSave; reward: DispatchReward } | null {
  const result = claimDispatchCore(save.dispatch, slotIndex, now, save.progress.chapter, config.dispatch, rng);
  if (result === null) return null;
  const reward = result.reward;

  return {
    save: {
      ...save,
      dispatch: result.slots,
      wallet: {
        ...save.wallet,
        gold: save.wallet.gold + reward.gold,
        exp: save.wallet.exp + reward.exp,
        techPoints: save.wallet.techPoints + reward.techPoints,
        universalFragments: save.wallet.universalFragments + reward.universalFragments,
        tickets: save.wallet.tickets + reward.tickets,
      },
      materials: save.materials + reward.materials,
    },
    reward,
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

/** 推進一步存檔的隨機種子（抽卡、洗詞條、派遣結算後呼叫）。 / Advances the save RNG seed after gacha, rerolls and dispatch claims. */
export function advanceSeed(save: IdleSave): IdleSave {
  return { ...save, seed: bumpSeed(save.seed) };
}

/** 更新設定（速度／跳過）。 / Updates settings (speed / skip). */
export function updateSettings(save: IdleSave, patch: Partial<IdleSettings>): IdleSave {
  return { ...save, settings: { ...save.settings, ...patch } };
}

/** 只把 `lastSeenAt` 推到現在。 / Moves `lastSeenAt` to now. */
export function touchSave(save: IdleSave, now: number): IdleSave {
  return { ...save, lastSeenAt: now };
}
