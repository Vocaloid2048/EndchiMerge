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

  it('scales enemy HP ×10 per chapter and attack ×3 per chapter', () => {
    expect(stageEnemyMultiplier(11, config.stages) / stageEnemyMultiplier(1, config.stages)).toBeCloseTo(10);
    expect(stageEnemyMultiplier(100, config.stages)).toBeCloseTo(1.45e9, -7);
    expect(stageEnemyAtkMultiplier(11, config.stages) / stageEnemyAtkMultiplier(1, config.stages)).toBeCloseTo(3);
  });

  it('scales stage rewards ×10 per chapter on top of the per-chapter mob-count step', () => {
    const first = stageClearReward(1, config.stages, config.balance, false);
    const next = stageClearReward(11, config.stages, config.balance, false);
    const mobGrowth = mobsForStage(11, config.stages) / mobsForStage(1, config.stages);

    expect(next.gold / first.gold).toBeCloseTo(10 * mobGrowth);
    expect(next.exp / first.exp).toBeCloseTo(10 * mobGrowth);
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

  it('grows reference team power between 8× and 12× per chapter', () => {
    let previous: number | null = null;

    for (let chapter = 1; chapter <= config.stages.chapters; chapter += 1) {
      const power = referenceTeam(chapter, config).power;
      if (previous !== null) {
        const ratio = power / previous;
        expect(ratio, `chapter ${String(chapter)}`).toBeGreaterThanOrEqual(8);
        expect(ratio, `chapter ${String(chapter)}`).toBeLessThanOrEqual(12);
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
