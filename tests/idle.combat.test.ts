/**
 * 戰鬥引擎測試：屬剋、護盾打斷、控制免疫、超時與參考隊清關。
 * Combat engine tests: attributes, shield interrupts, control immunity, timeouts and reference clear runs.
 */

import { describe, expect, it } from 'vitest';
import { attributeMultiplier, counterTable, shieldMultiplier } from '../src/idle/core/attributes';
import { referenceTeam } from '../src/idle/core/balance';
import { simulateBattle, type AllyUnitInput, type EnemyInput } from '../src/idle/core/combat';
import { simulateStage } from '../src/idle/core/offline';
import type { CombatStats } from '../src/idle/core/stats';
import type { SkillDef } from '../src/idle/core/types';
import { loadShippedIdleConfig } from './idle.helpers';

const config = loadShippedIdleConfig();

const BASIC_SKILL: SkillDef = {
  id: 'test_basic',
  name: 'basic',
  slot: 'active',
  cooldown: 999,
  condition: 'allyBelowThreshold',
  effects: [{ kind: 'heal', multiplier: 0.1, target: 'lowestAlly' }],
};
const ULT_SKILL: SkillDef = {
  id: 'test_ult',
  name: 'ult',
  slot: 'ultimate',
  cooldown: 0,
  condition: 'always',
  effects: [{ kind: 'heal', multiplier: 0.1, target: 'lowestAlly' }],
};

function stats(overrides: Partial<CombatStats> = {}): CombatStats {
  return {
    atk: 1_000_000,
    hp: 1_000_000_000,
    def: 0,
    atkSpeed: 100,
    skillDmg: 0,
    ultCharge: 1,
    critRate: 0,
    critDamage: 1.5,
    healBonus: 0,
    breakBonus: 0,
    startEnergy: 0,
    cooldownReduce: 0,
    offlineBonus: 0,
    dropBonus: 0,
    ...overrides,
  };
}

function ally(id: string, overrides: Partial<CombatStats> = {}, activeSkill: SkillDef = BASIC_SKILL): AllyUnitInput {
  return { key: id, name: id, attribute: 'flame', stats: stats(overrides), activeSkill, ultimateSkill: ULT_SKILL, slot: 0 };
}

function boss(overrides: Partial<EnemyInput> = {}): EnemyInput {
  return {
    id: 'boss',
    name: 'boss',
    attribute: 'frost',
    hp: 1_000_000_000,
    atk: 1,
    def: 0,
    isBoss: true,
    shield: null,
    controlImmune: false,
    enrageRound: null,
    pattern: [{ type: 'attack', target: 'single', multiplier: 1 }],
    ...overrides,
  };
}

describe('eight-attribute ring', () => {
  it('counters exactly the next attribute in the cycle', () => {
    const table = counterTable(config.attributes.order);

    expect(table.flame).toBe('frost');
    expect(table.frost).toBe('thunder');
    expect(table.shade).toBe('flame');
  });

  it('applies advantage, disadvantage and neutral multipliers', () => {
    const battle = config.balance.battle;

    expect(attributeMultiplier('flame', 'frost', config.attributes, battle)).toBeCloseTo(1.5);
    expect(attributeMultiplier('frost', 'flame', config.attributes, battle)).toBeCloseTo(0.75);
    expect(attributeMultiplier('flame', 'tide', config.attributes, battle)).toBeCloseTo(1);
  });

  it('scales shield damage by counter, same attribute or neutral', () => {
    const battle = config.balance.battle;

    expect(shieldMultiplier('flame', ['frost'], config.attributes, battle)).toBeCloseTo(2);
    expect(shieldMultiplier('frost', ['frost'], config.attributes, battle)).toBeCloseTo(0.5);
    expect(shieldMultiplier('tide', ['frost'], config.attributes, battle)).toBeCloseTo(1);
    expect(shieldMultiplier('stone', ['dawn', 'shade'], config.attributes, battle)).toBeCloseTo(2);
  });
});

describe('battle rules', () => {
  it('breaks a shielding boss during its charge and interrupts the ultimate', () => {
    const bossUnit = boss({
      shield: { hp: 4_000_000, attributes: ['frost'] },
      pattern: [
        { type: 'charge', rounds: 2, effects: [{ kind: 'damage', multiplier: 5, target: 'allEnemies' }] },
        { type: 'attack', target: 'single', multiplier: 1 },
      ],
    });
    const result = simulateBattle({
      allies: [ally('hero')],
      enemies: [bossUnit],
      attributes: config.attributes,
      battle: config.balance.battle,
      seed: 7,
    });
    const types = result.events.map((event) => event.type);

    expect(types).toContain('charge');
    expect(types).toContain('shieldBreak');
    expect(types).toContain('interrupt');
    expect(result.won).toBe(false);
  });

  it('does not stun or interrupt a control-immune boss', () => {
    const stunSkill: SkillDef = {
      id: 'test_stun',
      name: 'stun',
      slot: 'active',
      cooldown: 1,
      condition: 'always',
      effects: [{ kind: 'stun', rounds: 1 }],
    };
    const bossUnit = boss({
      controlImmune: true,
      hp: 100_000_000,
      pattern: [{ type: 'charge', rounds: 2, effects: [{ kind: 'damage', multiplier: 0.01, target: 'allEnemies' }] }],
    });
    const result = simulateBattle({
      allies: [ally('caster', { atk: 10 }, stunSkill)],
      enemies: [bossUnit],
      attributes: config.attributes,
      battle: { ...config.balance.battle, roundLimit: 4 },
      seed: 3,
    });
    const types = result.events.map((event) => event.type);

    expect(types).toContain('immune');
    expect(types).not.toContain('interrupt');
  });

  it('lets a stun interrupt a non-immune charging boss', () => {
    const stunSkill: SkillDef = {
      id: 'test_stun',
      name: 'stun',
      slot: 'active',
      cooldown: 1,
      condition: 'bossShieldOrCharging',
      effects: [{ kind: 'stun', rounds: 1 }],
    };
    const bossUnit = boss({
      hp: 100_000_000,
      pattern: [{ type: 'charge', rounds: 2, effects: [{ kind: 'damage', multiplier: 50, target: 'allEnemies' }] }],
    });
    const result = simulateBattle({
      allies: [ally('caster', { atk: 10 }, stunSkill)],
      enemies: [bossUnit],
      attributes: config.attributes,
      battle: { ...config.balance.battle, roundLimit: 5 },
      seed: 11,
    });
    const types = result.events.map((event) => event.type);

    expect(types).toContain('charge');
    expect(types).toContain('interrupt');
  });

  it('times out into a loss once the round limit is reached', () => {
    const result = simulateBattle({
      allies: [ally('weak', { atk: 1, hp: 100_000_000 })],
      enemies: [boss({ hp: 1_000_000_000 })],
      attributes: config.attributes,
      battle: { ...config.balance.battle, roundLimit: 5 },
      seed: 1,
    });

    expect(result.won).toBe(false);
    expect(result.rounds).toBe(5);
  });

  it('is deterministic for the same seed', () => {
    const team = referenceTeam(1, config);
    const input = {
      stage: 10,
      team: team.allies,
      bosses: config.bosses.bosses,
      attributes: config.attributes,
      balance: config.balance,
      stages: config.stages,
      seed: 99,
    };
    const first = simulateStage(input);
    const second = simulateStage(input);

    expect(first.won).toBe(true);
    expect(first.rounds).toBe(second.rounds);
  });
});

describe('reference squad vs chapter bosses', () => {
  it.each([1, 3, 6, 10])('clears chapter %i boss with the chapter-budgeted team', (chapter) => {
    const team = referenceTeam(chapter, config);
    const stage = chapter * config.stages.stagesPerChapter;
    const result = simulateStage({
      stage,
      team: team.allies,
      bosses: config.bosses.bosses,
      attributes: config.attributes,
      balance: config.balance,
      stages: config.stages,
      seed: 1000 + stage,
    });

    expect(result.won).toBe(true);
    expect(result.bossResult?.won).toBe(true);
    expect(result.bossResult?.rounds ?? 999).toBeLessThanOrEqual(config.balance.battle.roundLimit);
  });
});
