/**
 * 關卡與離線測試：小怪公式、每章縮放、參考隊 100 關全清、離線鉗制與收益。
 * Stages and offline tests: mob formula, chapter scaling, reference 100-stage clear, offline clamp and yield.
 */

import { describe, expect, it } from 'vitest';
import { referenceTeam } from '../src/idle/core/balance';
import {
  clampElapsedSeconds,
  isBossStage,
  mobsForStage,
  offlineCapHours,
  simulateOffline,
  simulateStage,
  stageClearReward,
  stageEnemyAtkMultiplier,
  stageEnemyMultiplier,
} from '../src/idle/core/offline';
import { loadShippedIdleConfig } from './idle.helpers';

const config = loadShippedIdleConfig();

describe('stage pacing formulas', () => {
  it('gives 10..55 mobs, +5 per ten stages (D4a)', () => {
    expect(mobsForStage(1, config.stages)).toBe(10);
    expect(mobsForStage(10, config.stages)).toBe(10);
    expect(mobsForStage(11, config.stages)).toBe(15);
    expect(mobsForStage(20, config.stages)).toBe(15);
    expect(mobsForStage(91, config.stages)).toBe(55);
    expect(mobsForStage(100, config.stages)).toBe(55);
  });

  it('marks every tenth stage as a boss stage', () => {
    expect(isBossStage(9, config.stages)).toBe(false);
    expect(isBossStage(10, config.stages)).toBe(true);
    expect(isBossStage(100, config.stages)).toBe(true);
  });

  it('scales enemy HP per chapter with the onboarding adjustment', () => {
    const onboarding = config.stages.chapterAdjust[0] ?? 1;
    const second = config.stages.chapterAdjust[1] ?? 1;
    // 章內仍按 1 + growth × (s − 1) 遞增（章微調在同章內抵銷）
    expect(stageEnemyMultiplier(2, config.stages) / stageEnemyMultiplier(1, config.stages)).toBeCloseTo(1.35);
    // 第一章下調、第二章上調 → 章間不再剛好 ×2.4
    expect(stageEnemyMultiplier(11, config.stages) / stageEnemyMultiplier(1, config.stages)).toBeCloseTo((2.4 * second) / onboarding);
    // 第三章起維持每章 ×2.4（HP）與 ×1.85（攻擊）
    expect(stageEnemyMultiplier(31, config.stages) / stageEnemyMultiplier(21, config.stages)).toBeCloseTo(2.4);
    expect(stageEnemyAtkMultiplier(31, config.stages) / stageEnemyAtkMultiplier(21, config.stages)).toBeCloseTo(1.65);
    expect(stageEnemyMultiplier(100, config.stages)).toBeGreaterThan(1000);
  });

  it('scales stage rewards per chapter on top of the per-chapter mob-count step', () => {
    const first = stageClearReward(1, config.stages, config.balance, false);
    const next = stageClearReward(11, config.stages, config.balance, false);
    const mobGrowth = mobsForStage(11, config.stages) / mobsForStage(1, config.stages);
    const chapterMult = config.balance.economy.rewards.rewardChapterMult;

    expect(next.gold / first.gold).toBeCloseTo(chapterMult * mobGrowth);
    expect(next.exp / first.exp).toBeCloseTo(chapterMult * mobGrowth);
    expect(stageClearReward(10, config.stages, config.balance, true).techPoints).toBeGreaterThan(0);
    expect(first.techPoints).toBe(0);
  });
});

describe('reference squad clears the main line', () => {
  it('wins every stage 1–100 with its chapter-budgeted team', () => {
    for (let chapter = 1; chapter <= config.stages.chapters; chapter += 1) {
      const team = referenceTeam(chapter, config);
      for (let index = 1; index <= config.stages.stagesPerChapter; index += 1) {
        const stage = (chapter - 1) * config.stages.stagesPerChapter + index;
        const result = simulateStage({
          stage,
          team: team.allies,
          bosses: config.bosses.bosses,
          attributes: config.attributes,
          balance: config.balance,
          stages: config.stages,
          seed: 1000 + stage,
        });

        expect(result.won, `stage ${String(stage)}`).toBe(true);
      }
    }
  });

  it('grows reference team power steadily between 1.5× and 3.1× per chapter without inflation', () => {
    let previous: number | null = null;

    for (let chapter = 1; chapter <= config.stages.chapters; chapter += 1) {
      const power = referenceTeam(chapter, config).power;
      if (previous !== null) {
        const ratio = power / previous;
        expect(ratio, `chapter ${String(chapter)}`).toBeGreaterThanOrEqual(1.5);
        expect(ratio, `chapter ${String(chapter)}`).toBeLessThanOrEqual(3.1);
      }
      previous = power;
    }
  });
});

describe('offline settlement', () => {
  it('clamps elapsed seconds to the offline cap and ignores clock rollback', () => {
    expect(clampElapsedSeconds(1000, 500, 3600)).toBe(0);
    expect(clampElapsedSeconds(0, 1000 * 1000 * 3600, 8 * 3600)).toBe(8 * 3600);
    expect(clampElapsedSeconds(0, 3600 * 1000, 8 * 3600)).toBe(3600);

    expect(offlineCapHours(0, config.balance)).toBe(8);
    expect(offlineCapHours(16, config.balance)).toBe(24);
    expect(offlineCapHours(99, config.balance)).toBe(24);
  });

  it('pushes normal stages offline but stops before the boss stage and farms the best normal stage', () => {
    const team = referenceTeam(1, config);
    const result = simulateOffline({
      stage: 1,
      team: team.allies,
      bosses: config.bosses.bosses,
      attributes: config.attributes,
      balance: config.balance,
      stages: config.stages,
      highestCleared: 0,
      lastSeenMs: 0,
      nowMs: 3600 * 1000,
      techOfflineCapHours: 0,
    });

    expect(result.elapsedSeconds).toBe(3600);
    expect(result.capHours).toBe(8);
    expect(result.highestCleared).toBe(9);
    expect(result.stagesPushed).toBe(9);
    expect(result.farmStage).toBe(9);
    expect(result.reward.gold).toBeGreaterThan(0);
    expect(result.clearsPerHour).toBeGreaterThan(0);
  });

  it('does not push past a pending boss stage and still yields farm income', () => {
    const team = referenceTeam(1, config);
    const result = simulateOffline({
      stage: 10,
      team: team.allies,
      bosses: config.bosses.bosses,
      attributes: config.attributes,
      balance: config.balance,
      stages: config.stages,
      highestCleared: 9,
      lastSeenMs: 0,
      nowMs: 3600 * 1000,
      techOfflineCapHours: 0,
    });

    expect(result.stagesPushed).toBe(0);
    expect(result.highestCleared).toBe(9);
    expect(result.farmStage).toBe(9);
    expect(result.reward.exp).toBeGreaterThan(0);
  });

  it('honours the tech-raised cap and is deterministic', () => {
    const team = referenceTeam(3, config);
    const input = {
      stage: 21,
      team: team.allies,
      bosses: config.bosses.bosses,
      attributes: config.attributes,
      balance: config.balance,
      stages: config.stages,
      highestCleared: 19,
      lastSeenMs: 0,
      nowMs: 100 * 3600 * 1000,
      techOfflineCapHours: 16,
    };
    const first = simulateOffline(input);
    const second = simulateOffline(input);

    expect(first.capHours).toBe(24);
    expect(first.elapsedSeconds).toBe(24 * 3600);
    expect(second).toEqual(first);
    expect(first.reward.gold).toBeGreaterThan(0);
  });
});
