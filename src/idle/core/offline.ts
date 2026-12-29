/**
 * 關卡節奏與離線結算：小怪公式、敵人縮放、逐關模擬、離線上限定與收益。
 * Stage pacing and offline settlement: mob formula, enemy scaling, per-stage simulation, offline cap and yield.
 */

import { enemyAiPatternForStage, simulateBattle, type AllyUnitInput, type BattleResult, type EnemyInput } from './combat';
import type { AttributeConfig, AttributeId, BalanceConfig, BossDef, StageConfig } from './types';

export interface EnemyNumbers {
  readonly hp: number;
  readonly atk: number;
  readonly def: number;
}

/** 關卡所屬章節（1 起）。 / Chapter of a stage (1-based). */
export function chapterOfStage(stage: number, stages: StageConfig): number {
  return Math.ceil(Math.max(1, stage) / stages.stagesPerChapter);
}

/** 關卡在章內的序號（1 起）。 / Stage index within its chapter (1-based). */
export function stageInChapter(stage: number, stages: StageConfig): number {
  return ((Math.max(1, stage) - 1) % stages.stagesPerChapter) + 1;
}

/** Boss 關：每章最後一關。 / Boss stage: the last stage of each chapter. */
export function isBossStage(stage: number, stages: StageConfig): boolean {
  return stageInChapter(stage, stages) === stages.stagesPerChapter && chapterOfStage(stage, stages) <= stages.chapters;
}

/** 小怪數（D4a）：每 10 關 +5，起始 10，上限 100。 / Mob count: +5 per ten stages, starting at 10, capped at 100. */
export function mobsForStage(stage: number, stages: StageConfig): number {
  const chapters = Math.ceil(Math.max(1, stage) / stages.stagesPerChapter);

  return Math.min(stages.mobs.cap, stages.mobs.base + stages.mobs.perTenStages * chapters);
}

/** 各章難度微調（未設定的章預設 1）。 / Per-chapter difficulty tweak (chapters without an entry default to 1). */
export function chapterAdjustOf(chapter: number, stages: StageConfig): number {
  return stages.chapterAdjust[chapter - 1] ?? 1;
}

/** 主線敵人倍率：每章 ×2.4（避免數值膨脹），章內按 1 + growth × (s − 1) 遞增；可再乘二周目倍率。 / Main-line enemy multiplier: ×2.4 per chapter (anti-inflation) and in-chapter growth. */
export function stageEnemyMultiplier(stage: number, stages: StageConfig, extraMult = 1): number {
  const chapter = chapterOfStage(stage, stages);
  const inChapter = 1 + stages.inChapterGrowth * (stageInChapter(stage, stages) - 1);

  return Math.pow(2.4, chapter - 1) * inChapter * chapterAdjustOf(chapter, stages) * extraMult;
}

/** 敵人攻擊倍率：每章 ×3（生存力校準；HP／防禦仍每章 ×10）。 / Enemy attack multiplier: ×3 per chapter (survivability calibration); HP/def stay ×10. */
export function stageEnemyAtkMultiplier(stage: number, stages: StageConfig, extraMult = 1): number {
  const chapter = chapterOfStage(stage, stages);
  const inChapter = 1 + stages.inChapterGrowth * (stageInChapter(stage, stages) - 1);

  return Math.pow(stages.atkPerChapterMult, chapter - 1) * inChapter * chapterAdjustOf(chapter, stages) * extraMult;
}

/** 普通敵人（小怪）數值（第 10 關後防禦額外提升）。 / Normal enemy (mob) numbers with extra DEF scaling after stage 10. */
export function mobStatsForStage(stage: number, stages: StageConfig, balance: BalanceConfig, extraMult = 1): EnemyNumbers {
  const mult = stageEnemyMultiplier(stage, stages, extraMult);
  const postTenDef = stage > 10 ? 1 + (stage - 10) * 0.08 : 1;

  return { hp: balance.enemyBase.hp * mult, atk: balance.enemyBase.atk * stageEnemyAtkMultiplier(stage, stages, extraMult), def: balance.enemyBase.def * mult * postTenDef };
}

/** Boss 數值（小怪基準 × bossFactor；第 10 關後防禦額外提升）。 / Boss numbers (mob base × bossFactor) with extra DEF scaling after stage 10. */
export function bossStatsForStage(stage: number, stages: StageConfig, balance: BalanceConfig, extraMult = 1): EnemyNumbers {
  const mult = stageEnemyMultiplier(stage, stages, extraMult) * stages.bossFactor;
  const atk = balance.enemyBase.atk * stageEnemyAtkMultiplier(stage, stages, extraMult) * stages.bossFactor;
  const postTenDef = stage > 10 ? 1 + (stage - 10) * 0.08 : 1;

  return { hp: balance.enemyBase.hp * mult, atk, def: balance.enemyBase.def * mult * postTenDef };
}

/**
 * 依關卡進度與實際戰力尺度估算建議小隊戰力：
 * 第 25 關約 250、第 30 關約 400，70 關後斜率明顯提高。
 * Estimates recommended squad power (~250 at stage 25, ~400 at stage 30, steeper past stage 70).
 */
export function estimateRequiredPower(
  stage: number,
  stages: StageConfig,
  balance: BalanceConfig,
  isBoss: boolean,
  shieldFactor = 0,
  extraMult = 1,
): number {
  const s = Math.max(1, stage);
  // 基礎曲線：s <= 30 由 ~10 成長至 400；30–70 平穩上升；70+ 提高斜率
  let base: number;
  if (s <= 25) {
    base = 12 * Math.pow(250 / 12, (s - 1) / 24);
  } else if (s <= 30) {
    base = 250 * Math.pow(400 / 250, (s - 25) / 5);
  } else if (s <= 70) {
    base = 400 * Math.pow(1.06, s - 30);
  } else {
    base = 400 * Math.pow(1.06, 40) * Math.pow(1.11, s - 70);
  }
  const bossScale = isBoss ? 1 + Math.max(0, shieldFactor) * 0.45 : 0.72;

  void stages;
  void balance;

  return Math.max(1, Math.round(base * bossScale * extraMult));
}

/** 找該章節的 Boss；超出章數時用最後一隻。 / Looks up the chapter's boss; past the last chapter falls back to the last boss. */
export function bossForChapter(chapter: number, bosses: readonly BossDef[]): BossDef | undefined {
  return bosses.find((boss) => boss.chapter === chapter) ?? bosses[bosses.length - 1];
}

export interface StageSimInput {
  readonly stage: number;
  readonly team: readonly AllyUnitInput[];
  readonly bosses: readonly BossDef[];
  readonly attributes: AttributeConfig;
  readonly balance: BalanceConfig;
  readonly stages: StageConfig;
  readonly attributeDamageBonus?: Partial<Record<AttributeId, number>>;
  readonly extraMult?: number;
  readonly seed?: number;
}

export interface StageSimResult {
  readonly won: boolean;
  readonly mobs: number;
  readonly mobsCleared: number;
  readonly rounds: number;
  readonly seconds: number;
  readonly bossResult: BattleResult | null;
  /** 每隻小怪各自的戰鬥記錄（供 UI 演出小怪戰）。 / Per-mob fight logs, used by the UI to animate mob battles. */
  readonly mobResults: readonly BattleResult[];
  /** 小怪的血量上限（演出用的血條）。 / Mob HP ceiling, used by the HP bar in the animation. */
  readonly mobHpMax: number;
}

/**
 * 模擬一關：先逐隻清小怪，Boss 關再打 Boss；每場小怪戰獨立結算（滿血開場）。
 * Simulates one stage: clear mobs one by one, then the boss on boss stages; every mob fight starts fresh.
 */
export function simulateStage(input: StageSimInput): StageSimResult {
  const { stage, team, stages, balance } = input;
  const chapter = chapterOfStage(stage, stages);
  const bossDef = bossForChapter(chapter, input.bosses);
  const mobCount = mobsForStage(stage, stages);
  const mobStats = mobStatsForStage(stage, stages, balance, input.extraMult ?? 1);
  const mobAttribute: AttributeId = bossDef?.attribute ?? 'flame';
  const seed = input.seed ?? 1;
  const battle = {
    ...balance.battle,
    enemyDefenseK:
      balance.battle.enemyDefenseK *
      stageEnemyMultiplier(stage, stages, input.extraMult ?? 1) *
      (isBossStage(stage, stages) ? stages.bossFactor : 1),
  };
  let rounds = 0;
  let mobsCleared = 0;
  const mobResults: BattleResult[] = [];
  let allyHp: readonly number[] = team.map((unit) => unit.stats.hp);

  for (let i = 0; i < mobCount; i += 1) {
    const enemies: EnemyInput[] = [
      { id: `mob_${String(stage)}_${String(i)}`, name: '小怪', attribute: mobAttribute, hp: mobStats.hp, atk: mobStats.atk, def: mobStats.def, isBoss: false, aiPattern: enemyAiPatternForStage(stage) },
    ];
    const result = simulateBattle({
      allies: team,
      enemies,
      attributes: input.attributes,
      battle,
      attributeDamageBonus: input.attributeDamageBonus,
      initialHp: allyHp,
      seed: seed + i,
    });
    mobResults.push(result);
    rounds += result.rounds;
    allyHp = result.allyHpLeft;
    if (!result.won || allyHp.every((hp) => hp <= 0)) {
      return { won: false, mobs: mobCount, mobsCleared: i, rounds, seconds: rounds * balance.offline.roundSeconds, bossResult: null, mobResults, mobHpMax: mobStats.hp };
    }
    mobsCleared += 1;
  }

  let bossResult: BattleResult | null = null;
  if (isBossStage(stage, stages) && bossDef !== undefined) {
    const bossStats = bossStatsForStage(stage, stages, balance, input.extraMult ?? 1);
    const shield = bossDef.shield === null ? null : { hp: bossStats.hp * bossDef.shield.hpFactor, attributes: bossDef.shield.attributes };
    const enemies: EnemyInput[] = [
      {
        id: bossDef.id,
        name: bossDef.name,
        attribute: bossDef.attribute,
        hp: bossStats.hp,
        atk: bossStats.atk,
        def: bossStats.def,
        isBoss: true,
        aiPattern: enemyAiPatternForStage(stage),
        shield,
        controlImmune: bossDef.controlImmune,
        enrageRound: bossDef.enrageRound,
        pattern: bossDef.pattern,
      },
    ];
    bossResult = simulateBattle({
      allies: team,
      enemies,
      attributes: input.attributes,
      battle,
      attributeDamageBonus: input.attributeDamageBonus,
      initialHp: allyHp,
      seed: seed + 1000,
    });
    rounds += bossResult.rounds;
    if (!bossResult.won) {
      return { won: false, mobs: mobCount, mobsCleared, rounds, seconds: rounds * balance.offline.roundSeconds, bossResult, mobResults, mobHpMax: mobStats.hp };
    }
  }

  return { won: true, mobs: mobCount, mobsCleared, rounds, seconds: rounds * balance.offline.roundSeconds, bossResult, mobResults, mobHpMax: mobStats.hp };
}

export interface StageReward {
  readonly gold: number;
  readonly exp: number;
  readonly essence: number;
  readonly techPoints: number;
  readonly universalFragments: number;
  readonly ticketChance: number;
}

/**
 * 通關一關的獎勵期望（可選首通加成）；小怪與 Boss 分開計，章節倍率 ×10。
 * Expected reward for clearing a stage (optional first-clear bonus); mobs and bosses are counted separately and scale ×10 per chapter.
 */
export function stageClearReward(stage: number, stages: StageConfig, balance: BalanceConfig, firstClear: boolean, dropMult = 1): StageReward {
  const rewards = balance.economy.rewards;
  const chapter = chapterOfStage(stage, stages);
  const chapterMult = Math.pow(rewards.rewardChapterMult, chapter - 1);
  const inChapter = 1 + rewards.inChapterRewardGrowth * (stageInChapter(stage, stages) - 1);
  const scale = chapterMult * inChapter;
  const mobs = mobsForStage(stage, stages);
  const boss = isBossStage(stage, stages);

  return {
    gold: (rewards.mobGoldBase * mobs + (boss ? rewards.bossGoldBase : 0) + (firstClear ? rewards.stageClearGoldBase : 0)) * scale,
    exp: (rewards.mobExpBase * mobs + (boss ? rewards.bossExpBase : 0) + (firstClear ? rewards.stageClearExpBase : 0)) * scale,
    essence: (mobs * rewards.essenceChance * rewards.essenceBase + (boss ? rewards.bossEssenceBase : 0) + (firstClear ? rewards.stageClearEssenceBase : 0)) * scale,
    techPoints: firstClear ? rewards.techPointStageBase + (boss ? rewards.techPointBossBase : 0) : 0,
    universalFragments: mobs * rewards.universalFragmentChance * dropMult,
    ticketChance: boss ? (rewards.ticketChanceBossMin + rewards.ticketChanceBossMax) / 2 : 0,
  };
}

/** 離線上限定（小時）：基礎 8 小時＋科技樹加成，上限 24 小時。 / Offline cap in hours: base 8 + tech bonus, capped at 24. */
export function offlineCapHours(techExtraHours: number, balance: BalanceConfig): number {
  return Math.min(balance.offline.maxCapHours, balance.offline.baseCapHours + Math.max(0, techExtraHours));
}

/** 以伺服器時間鉗制離線秒數；時鐘倒退或超過上限都夾住。 / Clamps elapsed offline seconds by server time; negative elapsed becomes 0. */
export function clampElapsedSeconds(lastSeenMs: number, nowMs: number, capSeconds: number): number {
  if (!Number.isFinite(lastSeenMs) || !Number.isFinite(nowMs) || nowMs <= lastSeenMs) return 0;

  return Math.min((nowMs - lastSeenMs) / 1000, Math.max(0, capSeconds));
}

export interface OfflinePushInput extends StageSimInput {
  readonly highestCleared: number;
  readonly lastSeenMs: number;
  readonly nowMs: number;
  readonly techOfflineCapHours: number;
  readonly offlineBonus?: number;
  readonly dropMult?: number;
}

export interface OfflinePushResult {
  readonly elapsedSeconds: number;
  readonly cappedSeconds: number;
  readonly capHours: number;
  readonly stagesPushed: number;
  readonly highestCleared: number;
  readonly farmStage: number;
  readonly clearsPerHour: number;
  readonly reward: { readonly gold: number; readonly exp: number; readonly essence: number; readonly techPoints: number; readonly universalFragments: number };
}

/**
 * 離線結算：先用剩餘時間逐關推普通關（Boss 關前停），再把餘下時間按最高可刷普通關計收益。
 * Offline settlement: pushes normal stages while time remains (stops before a boss), then converts leftover time to farm yield.
 */
export function simulateOffline(input: OfflinePushInput): OfflinePushResult {
  const capHours = offlineCapHours(input.techOfflineCapHours, input.balance);
  const elapsedSeconds = clampElapsedSeconds(input.lastSeenMs, input.nowMs, capHours * 3600);
  const totalStages = input.stages.chapters * input.stages.stagesPerChapter;
  let remaining = elapsedSeconds;
  let highestCleared = Math.max(0, Math.floor(input.highestCleared));
  let stagesPushed = 0;
  const reward = { gold: 0, exp: 0, essence: 0, techPoints: 0, universalFragments: 0 };
  const offlineMult = 1 + (input.offlineBonus ?? 0);
  const dropMult = input.dropMult ?? 1;

  while (highestCleared < totalStages && remaining > 0) {
    const next = highestCleared + 1;
    if (isBossStage(next, input.stages)) break;
    const sim = simulateStage({ ...input, stage: next });
    if (!sim.won || sim.seconds > remaining) break;
    const first = stageClearReward(next, input.stages, input.balance, true, dropMult);
    reward.gold += first.gold;
    reward.exp += first.exp;
    reward.essence += first.essence;
    reward.techPoints += first.techPoints;
    reward.universalFragments += first.universalFragments;
    remaining -= sim.seconds;
    highestCleared = next;
    stagesPushed += 1;
  }

  const farmStage = Math.max(1, highestCleared - (highestCleared > 0 && isBossStage(highestCleared, input.stages) ? 1 : 0));
  const farmSim = simulateStage({ ...input, stage: farmStage });
  const clearsPerHour = farmSim.seconds > 0 ? 3600 / farmSim.seconds : 0;
  const perClear = stageClearReward(farmStage, input.stages, input.balance, false, dropMult);
  const hours = remaining / 3600;
  const efficiency = input.balance.offline.efficiency * offlineMult;

  reward.gold += perClear.gold * clearsPerHour * hours * efficiency;
  reward.exp += perClear.exp * clearsPerHour * hours * efficiency;
  reward.essence += perClear.essence * clearsPerHour * hours * efficiency;
  reward.universalFragments += perClear.universalFragments * clearsPerHour * hours * efficiency;

  return {
    elapsedSeconds,
    cappedSeconds: Math.min(elapsedSeconds, capHours * 3600),
    capHours,
    stagesPushed,
    highestCleared,
    farmStage,
    clearsPerHour,
    reward,
  };
}
