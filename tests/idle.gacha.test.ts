/**
 * 抽卡測試：兩池保底、10 抽 ≥2★ 保底、計數累加與抽中歸零、跨池互不干擾。
 * Gacha tests: both pool guarantees, the 10-pull ≥2★ floor, counter accumulation/reset and pool isolation.
 */

import { describe, expect, it } from 'vitest';
import { emptyGachaState, pullMany, setDesignated, setRange, type GachaPool } from '../src/idle/core/gacha';
import { createRng } from '../src/idle/core/rng';
import type { GachaConfig, Rarity } from '../src/idle/core/types';
import { loadShippedIdleConfig } from './idle.helpers';

const config = loadShippedIdleConfig();
const roster = config.characters.characters.map((character) => ({ id: character.id, rarity: character.rarity as Rarity }));
const FIVE_ONE_STAR = roster.filter((entry) => entry.rarity === 1).slice(0, config.gacha.rangeSize);

function noThreeStarCfg(): GachaConfig {
  return { ...config.gacha, rates: { '1': 50, '2': 50, '3': 0 } };
}

function onlyOneStarCfg(): GachaConfig {
  return { ...config.gacha, rates: { '1': 100, '2': 0, '3': 0 } };
}

function onlyThreeStarCfg(): GachaConfig {
  return { ...config.gacha, rates: { '1': 0, '2': 0, '3': 100 } };
}

describe('designated 3★ pool', () => {
  it('guarantees the chosen 3★ on the 50th pull and resets the counter', () => {
    const cfg = noThreeStarCfg();
    const pool: GachaPool = { kind: 'designated', roster, chosenId: 'si' };
    const result = pullMany(setDesignated(emptyGachaState(), 'si'), pool, cfg, createRng(5), cfg.designatedPity);

    expect(result.outcomes).toHaveLength(50);
    const last = result.outcomes[49]!;
    expect(last.characterId).toBe('si');
    expect(last.viaPoolPity).toBe(true);
    expect(result.state.designatedPulls).toBe(0);
    expect(result.state.totalPulls).toBe(50);
  });

  it('accumulates the counter without resetting on unrelated pulls', () => {
    const cfg = noThreeStarCfg();
    const pool: GachaPool = { kind: 'designated', roster, chosenId: 'si' };
    const result = pullMany(setDesignated(emptyGachaState(), 'si'), pool, cfg, createRng(9), 12);

    expect(result.outcomes.every((outcome) => outcome.characterId !== 'si')).toBe(true);
    expect(result.state.designatedPulls).toBe(12);
  });

  it('resets the counter whenever the chosen character arrives naturally', () => {
    const cfg = onlyThreeStarCfg();
    const pool: GachaPool = { kind: 'designated', roster: [{ id: 'si', rarity: 3 }], chosenId: 'si' };
    const result = pullMany(setDesignated(emptyGachaState(), 'si'), pool, cfg, createRng(1), 5);

    expect(result.outcomes.every((outcome) => outcome.characterId === 'si')).toBe(true);
    expect(result.state.designatedPulls).toBe(0);
  });

  it('never off-rates a natural 3★ on the designated pool', () => {
    const cfg = onlyThreeStarCfg();
    const pool: GachaPool = { kind: 'designated', roster, chosenId: 'si' };
    const result = pullMany(setDesignated(emptyGachaState(), 'si'), pool, cfg, createRng(13), 20);

    expect(result.outcomes.every((outcome) => outcome.characterId === 'si' && !outcome.viaPoolPity)).toBe(true);
    expect(result.state.designatedPulls).toBe(0);
  });
});

describe('range pool (five picks, 20-pull guarantee)', () => {
  it('guarantees one of the five on the 20th pull and resets', () => {
    const cfg = onlyThreeStarCfg();
    const rangeIds = FIVE_ONE_STAR.map((entry) => entry.id);
    const pool: GachaPool = { kind: 'range', roster, rangeIds };
    const result = pullMany(setRange(emptyGachaState(), rangeIds), pool, cfg, createRng(21), 20);
    const last = result.outcomes[19]!;

    expect(rangeIds).toContain(last.characterId);
    expect(last.viaPoolPity).toBe(true);
    expect(result.state.rangePulls).toBe(0);
  });

  it('resets whenever a natural pull lands inside the chosen five', () => {
    const cfg = onlyOneStarCfg();
    const rangeIds = FIVE_ONE_STAR.map((entry) => entry.id);
    const pool: GachaPool = { kind: 'range', roster: FIVE_ONE_STAR, rangeIds };
    const result = pullMany(setRange(emptyGachaState(), rangeIds), pool, cfg, createRng(2), 8);

    expect(result.outcomes.every((outcome) => rangeIds.includes(outcome.characterId))).toBe(true);
    expect(result.state.rangePulls).toBe(0);
  });
});

describe('10-pull ≥2★ floor and pool isolation', () => {
  it('forces a 2★ on the tenth pull when only 1★ keeps coming', () => {
    const cfg = onlyOneStarCfg();
    const pool: GachaPool = { kind: 'designated', roster, chosenId: 'si' };
    const result = pullMany(setDesignated(emptyGachaState(), 'si'), pool, cfg, createRng(4), 10);

    expect(result.outcomes.slice(0, 9).every((outcome) => outcome.rarity === 1)).toBe(true);
    expect(result.outcomes[9]!.rarity).toBeGreaterThanOrEqual(2);
    expect(result.outcomes[9]!.viaSrPity).toBe(true);
    expect(result.state.srPulls).toBe(0);
  });

  it('never lets the ≥2★ counter reach 10 across thirty default pulls', () => {
    const pool: GachaPool = { kind: 'designated', roster, chosenId: 'chenqianyu' };
    let state = setDesignated(emptyGachaState(), 'chenqianyu');
    const rng = createRng(123);

    for (let i = 0; i < 30; i += 1) {
      const next = pullMany(state, pool, config.gacha, rng, 1);
      state = next.state;
      expect(state.srPulls).toBeLessThan(10);
    }
  });

  it('keeps each pool counter untouched while pulling the other pool', () => {
    const designatedCfg = noThreeStarCfg();
    const rangeCfg: GachaConfig = { ...config.gacha, rates: { '1': 0, '2': 100, '3': 0 } };
    const rangeIds = FIVE_ONE_STAR.map((entry) => entry.id);
    let state = setDesignated(setRange(emptyGachaState(), rangeIds), 'si');
    state = pullMany(state, { kind: 'designated', roster, chosenId: 'si' }, designatedCfg, createRng(7), 4).state;
    state = pullMany(state, { kind: 'range', roster, rangeIds }, rangeCfg, createRng(8), 3).state;

    expect(state.designatedPulls).toBe(4);
    expect(state.rangePulls).toBe(3);
    expect(state.totalPulls).toBe(7);
  });
});
