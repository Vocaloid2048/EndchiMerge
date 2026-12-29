/**
 * 自動回合制戰鬥引擎：四人小隊先手一輪，Boss 按行為序列行動；含讀條大招、屬性護盾、召喚與增減益。
 * Auto turn-based combat engine: a four-member squad acts, then the boss follows its pattern, with charged ultimates, elemental shields, summons and statuses.
 */

import { attributeMultiplier, shieldMultiplier } from './attributes';
import { createRng, type Rng } from './rng';
import type { CombatStats } from './stats';
import type {
  ActiveCondition,
  AttributeConfig,
  AttributeId,
  BattleConfig,
  BossAction,
  BuffStat,
  Effect,
  SkillDef,
} from './types';

export interface AllyUnitInput {
  readonly key: string;
  readonly name: string;
  readonly attribute: AttributeId;
  readonly stats: CombatStats;
  readonly activeSkill: SkillDef;
  readonly ultimateSkill: SkillDef;
  readonly slot: number;
}

export type EnemyAiPattern = 'front' | 'aggro' | 'random' | 'all';

const AI_PATTERNS: readonly EnemyAiPattern[] = ['front', 'aggro', 'random', 'all'];

/** 依關卡決定敵方目標選擇邏輯（與右側欄關卡情報一致）。 / Deterministic enemy targeting pattern per stage. */
export function enemyAiPatternForStage(stage: number): EnemyAiPattern {
  return AI_PATTERNS[Math.max(0, stage - 1) % AI_PATTERNS.length] ?? 'front';
}

export interface EnemyInput {
  readonly id: string;
  readonly name: string;
  readonly attribute: AttributeId;
  readonly hp: number;
  readonly atk: number;
  readonly def: number;
  readonly isBoss: boolean;
  readonly aiPattern?: EnemyAiPattern;
  readonly shield?: { readonly hp: number; readonly attributes: readonly AttributeId[] } | null;
  readonly controlImmune?: boolean;
  readonly enrageRound?: number | null;
  readonly pattern?: readonly BossAction[];
}

export interface BattleInput {
  readonly allies: readonly AllyUnitInput[];
  readonly enemies: readonly EnemyInput[];
  readonly attributes: AttributeConfig;
  readonly battle: BattleConfig;
  /** 圖鑑給全隊的對屬性增傷（可略）。 / Team-wide compendium damage bonus per enemy attribute (optional). */
  readonly attributeDamageBonus?: Partial<Record<AttributeId, number>>;
  /** 各我方角色的入場剩餘血量（可略；0 代表已陣亡不再出戰）。 / Optional starting HP per ally (0 = already dead). */
  readonly initialHp?: readonly number[];
  readonly seed?: number;
}

export type BattleEventType =
  | 'action'
  | 'damage'
  | 'heal'
  | 'shield'
  | 'status'
  | 'dot'
  | 'shieldBreak'
  | 'interrupt'
  | 'summon'
  | 'death'
  | 'charge'
  | 'immune';

export interface BattleEvent {
  readonly round: number;
  readonly type: BattleEventType;
  readonly actor?: string;
  readonly target?: string;
  readonly amount?: number;
  readonly crit?: boolean;
  readonly skill?: string;
  readonly note?: string;
}

export interface BattleResult {
  readonly won: boolean;
  readonly rounds: number;
  readonly alliesAlive: number;
  readonly enemiesAlive: number;
  readonly bossHpLeftRatio: number;
  readonly allyHpLeft: readonly number[];
  readonly events: BattleEvent[];
}

interface StatusEffect {
  readonly stat: BuffStat;
  readonly amount: number;
  rounds: number;
}

interface DotEffect {
  readonly amount: number;
  readonly attribute: AttributeId;
  rounds: number;
}

interface AllyRuntime {
  readonly input: AllyUnitInput;
  hp: number;
  readonly maxHp: number;
  shield: number;
  energy: number;
  cooldown: number;
  readonly statuses: StatusEffect[];
  stunRounds: number;
  tauntRounds: number;
  alive: boolean;
}

interface ChargeState {
  roundsLeft: number;
  readonly effects: readonly Effect[];
}

interface EnemyRuntime {
  readonly input: EnemyInput;
  hp: number;
  readonly maxHp: number;
  shieldHp: number;
  readonly shieldMax: number;
  readonly shieldAttrs: readonly AttributeId[];
  readonly controlImmune: boolean;
  readonly enrageRound: number | null;
  readonly pattern: readonly BossAction[];
  patternIndex: number;
  charging: ChargeState | null;
  staggered: number;
  readonly statuses: StatusEffect[];
  readonly dots: DotEffect[];
  stunRounds: number;
  alive: boolean;
}

interface BattleContext {
  readonly attributes: AttributeConfig;
  readonly battle: BattleConfig;
  readonly bonus: Partial<Record<AttributeId, number>>;
  readonly rng: Rng;
  readonly events: BattleEvent[];
  round: number;
}

function pushEvent(ctx: BattleContext, event: Omit<BattleEvent, 'round'>): void {
  ctx.events.push({ round: ctx.round, ...event });
}

function statusSum(statuses: readonly StatusEffect[], stat: BuffStat): number {
  let sum = 0;

  for (const status of statuses) if (status.stat === stat) sum += status.amount;

  return sum;
}

function statFactor(statuses: readonly StatusEffect[], stat: BuffStat): number {
  return Math.max(0.1, 1 + statusSum(statuses, stat));
}

function dmgTakenFactor(statuses: readonly StatusEffect[]): number {
  return Math.max(0.1, 1 + statusSum(statuses, 'dmgTaken'));
}

function effAtk(ally: AllyRuntime): number {
  return ally.input.stats.atk * statFactor(ally.statuses, 'atk');
}

function skillFactor(ally: AllyRuntime): number {
  return Math.max(0, 1 + ally.input.stats.skillDmg + statusSum(ally.statuses, 'skillDmg'));
}

function ultChargeFactor(ally: AllyRuntime): number {
  return Math.max(0.1, ally.input.stats.ultCharge * statFactor(ally.statuses, 'ultCharge'));
}

function speedFactor(ally: AllyRuntime): number {
  return ally.input.stats.atkSpeed * statFactor(ally.statuses, 'atkSpeed');
}

function defenseFactor(def: number, k: number): number {
  return k / (Math.max(0, def) + k);
}

function makeAllies(inputs: readonly AllyUnitInput[], initialHp?: readonly number[]): AllyRuntime[] {
  return inputs.map((unit, index) => {
    const startHp = initialHp?.[index];
    const hp = startHp === undefined ? unit.stats.hp : Math.max(0, Math.min(unit.stats.hp, startHp));

    return {
      input: unit,
      hp,
      maxHp: unit.stats.hp,
      shield: 0,
      energy: Math.min(100, Math.max(0, unit.stats.startEnergy)),
      cooldown: 0,
      statuses: [],
      stunRounds: 0,
      tauntRounds: 0,
      alive: hp > 0,
    };
  });
}

function makeEnemies(inputs: readonly EnemyInput[]): EnemyRuntime[] {
  return inputs.map((enemy) => ({
    input: enemy,
    hp: enemy.hp,
    maxHp: enemy.hp,
    shieldHp: enemy.shield?.hp ?? 0,
    shieldMax: enemy.shield?.hp ?? 0,
    shieldAttrs: enemy.shield?.attributes ?? [],
    controlImmune: enemy.controlImmune ?? false,
    enrageRound: enemy.enrageRound ?? null,
    pattern: enemy.pattern ?? [],
    patternIndex: 0,
    charging: null,
    staggered: 0,
    statuses: [],
    dots: [],
    stunRounds: 0,
    alive: true,
  }));
}

function primaryBoss(enemies: readonly EnemyRuntime[]): EnemyRuntime | undefined {
  return enemies.find((enemy) => enemy.alive && enemy.input.isBoss) ?? enemies.find((enemy) => enemy.alive);
}

function aliveAllies(allies: readonly AllyRuntime[]): AllyRuntime[] {
  return allies.filter((ally) => ally.alive);
}

function aliveEnemies(enemies: readonly EnemyRuntime[]): EnemyRuntime[] {
  return enemies.filter((enemy) => enemy.alive);
}

function addStatus(statuses: StatusEffect[], stat: BuffStat, amount: number, rounds: number): void {
  if (rounds <= 0 || amount === 0) return;
  statuses.push({ stat, amount, rounds });
}

function breakShield(ctx: BattleContext, enemy: EnemyRuntime): void {
  enemy.shieldHp = 0;
  enemy.staggered = Math.max(enemy.staggered, ctx.battle.staggerRounds);
  pushEvent(ctx, { type: 'shieldBreak', target: enemy.input.name, amount: 0 });
  if (enemy.charging !== null) {
    enemy.charging = null;
    pushEvent(ctx, { type: 'interrupt', target: enemy.input.name });
  }
}

function interruptCharge(ctx: BattleContext, enemy: EnemyRuntime): void {
  if (enemy.charging === null) return;
  enemy.charging = null;
  enemy.staggered = Math.max(enemy.staggered, ctx.battle.staggerRounds);
  pushEvent(ctx, { type: 'interrupt', target: enemy.input.name });
}

function killIfNeeded(ctx: BattleContext, enemy: EnemyRuntime): void {
  if (enemy.alive && enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.alive = false;
    pushEvent(ctx, { type: 'death', target: enemy.input.name });
  }
}

function dealDamageToEnemy(
  ctx: BattleContext,
  ally: AllyRuntime,
  enemy: EnemyRuntime,
  multiplier: number,
  isSkill: boolean,
  skillName: string,
  shieldMultBonus: number,
): void {
  if (!enemy.alive) return;
  const battle = ctx.battle;
  const stats = ally.input.stats;
  const attrMult = attributeMultiplier(ally.input.attribute, enemy.input.attribute, ctx.attributes, battle);
  const bonus = 1 + (ctx.bonus[enemy.input.attribute] ?? 0);
  const crit = ctx.rng.next() < stats.critRate;
  const enemyDef = enemy.input.def * statFactor(enemy.statuses, 'def');
  const damage =
    effAtk(ally) *
    multiplier *
    (isSkill ? skillFactor(ally) : 1) *
    attrMult *
    (crit ? stats.critDamage : 1) *
    defenseFactor(enemyDef, battle.enemyDefenseK) *
    dmgTakenFactor(enemy.statuses) *
    bonus;

  if (enemy.shieldHp > 0) {
    const sMult =
      shieldMultiplier(ally.input.attribute, enemy.shieldAttrs, ctx.attributes, battle) *
      shieldMultBonus *
      (1 + stats.breakBonus);
    const shieldDamage = damage * sMult;
    enemy.shieldHp = Math.max(0, enemy.shieldHp - shieldDamage);
    pushEvent(ctx, { type: 'damage', actor: ally.input.name, target: enemy.input.name, amount: shieldDamage, crit, skill: skillName, note: 'shield' });
    if (enemy.shieldHp <= 0) breakShield(ctx, enemy);

    return;
  }

  enemy.hp -= damage;
  pushEvent(ctx, { type: 'damage', actor: ally.input.name, target: enemy.input.name, amount: damage, crit, skill: skillName });
  killIfNeeded(ctx, enemy);
}

function healAlly(ctx: BattleContext, caster: AllyRuntime, target: AllyRuntime, multiplier: number, skillName: string): void {
  if (!target.alive) return;
  const amount = effAtk(caster) * multiplier * skillFactor(caster) * (1 + caster.input.stats.healBonus);
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  pushEvent(ctx, { type: 'heal', actor: caster.input.name, target: target.input.name, amount: healed, skill: skillName });
}

function lowestAlly(allies: readonly AllyRuntime[]): AllyRuntime | undefined {
  let picked: AllyRuntime | undefined;

  for (const ally of allies) {
    if (!ally.alive) continue;
    if (picked === undefined || ally.hp / ally.maxHp < picked.hp / picked.maxHp) picked = ally;
  }

  return picked;
}

function resolveAllyEffects(
  ctx: BattleContext,
  ally: AllyRuntime,
  effects: readonly Effect[],
  skillName: string,
  isSkill: boolean,
  allies: readonly AllyRuntime[],
  enemies: readonly EnemyRuntime[],
): void {
  for (const effect of effects) {
    switch (effect.kind) {
      case 'damage': {
        const targets = effect.target === 'allEnemies' ? aliveEnemies(enemies) : primaryBoss(enemies) !== undefined ? [primaryBoss(enemies) as EnemyRuntime] : [];
        for (const enemy of targets) {
          dealDamageToEnemy(ctx, ally, enemy, effect.multiplier, isSkill, skillName, effect.shieldMult ?? 1);
        }
        break;
      }
      case 'heal': {
        const targets = effect.target === 'allAllies' ? aliveAllies(allies) : lowestAlly(allies) !== undefined ? [lowestAlly(allies) as AllyRuntime] : [];
        for (const target of targets) healAlly(ctx, ally, target, effect.multiplier, skillName);
        break;
      }
      case 'shield': {
        const targets = effect.target === 'allAllies' ? aliveAllies(allies) : [ally];
        const amount = effAtk(ally) * effect.multiplier;
        for (const target of targets) {
          target.shield += amount;
          pushEvent(ctx, { type: 'shield', actor: ally.input.name, target: target.input.name, amount, skill: skillName });
        }
        break;
      }
      case 'status': {
        const targets: { statuses: StatusEffect[]; name: string }[] =
          effect.target === 'boss'
            ? primaryBoss(enemies) !== undefined
              ? [{ statuses: (primaryBoss(enemies) as EnemyRuntime).statuses, name: (primaryBoss(enemies) as EnemyRuntime).input.name }]
              : []
            : effect.target === 'allAllies'
              ? aliveAllies(allies).map((target) => ({ statuses: target.statuses, name: target.input.name }))
              : [{ statuses: ally.statuses, name: ally.input.name }];
        for (const target of targets) {
          addStatus(target.statuses, effect.stat, effect.amount, effect.rounds);
          pushEvent(ctx, { type: 'status', actor: ally.input.name, target: target.name, skill: skillName, note: effect.stat });
        }
        break;
      }
      case 'dot': {
        const boss = primaryBoss(enemies);
        if (boss !== undefined) {
          boss.dots.push({ amount: effAtk(ally) * effect.multiplier * skillFactor(ally), attribute: ally.input.attribute, rounds: effect.rounds });
          pushEvent(ctx, { type: 'dot', actor: ally.input.name, target: boss.input.name, amount: effect.multiplier, skill: skillName });
        }
        break;
      }
      case 'stun': {
        const boss = primaryBoss(enemies);
        if (boss === undefined) break;
        if (boss.controlImmune) {
          pushEvent(ctx, { type: 'immune', actor: ally.input.name, target: boss.input.name, skill: skillName });
        } else {
          boss.stunRounds = Math.max(boss.stunRounds, effect.rounds);
          if (boss.charging !== null) interruptCharge(ctx, boss);
          pushEvent(ctx, { type: 'status', actor: ally.input.name, target: boss.input.name, skill: skillName, note: 'stun' });
        }
        break;
      }
      case 'taunt': {
        ally.tauntRounds = Math.max(ally.tauntRounds, effect.rounds);
        pushEvent(ctx, { type: 'status', actor: ally.input.name, target: ally.input.name, note: 'taunt' });
        break;
      }
      case 'energy': {
        ally.energy = Math.min(100, ally.energy + effect.amount);
        break;
      }
    }
  }
}

function activeConditionMet(
  condition: ActiveCondition,
  allies: readonly AllyRuntime[],
  enemies: readonly EnemyRuntime[],
  threshold: number,
): boolean {
  if (condition === 'allyBelowThreshold') {
    return allies.some((ally) => ally.alive && ally.hp / ally.maxHp < threshold);
  }
  if (condition === 'bossShieldOrCharging') {
    const boss = enemies.find((enemy) => enemy.alive && enemy.input.isBoss);

    return boss !== undefined && (boss.shieldHp > 0 || boss.charging !== null);
  }

  return true;
}

function performAllyAction(
  ctx: BattleContext,
  ally: AllyRuntime,
  allies: readonly AllyRuntime[],
  enemies: readonly EnemyRuntime[],
): void {
  if (!ally.alive) return;
  const battle = ctx.battle;
  const stats = ally.input.stats;
  const activeReady = ally.cooldown === 0 && activeConditionMet(ally.input.activeSkill.condition, allies, enemies, battle.healThreshold);

  if (ally.energy >= 100) {
    const skill = ally.input.ultimateSkill;
    ally.energy = 0;
    pushEvent(ctx, { type: 'action', actor: ally.input.name, skill: skill.name, note: 'ultimate' });
    resolveAllyEffects(ctx, ally, skill.effects, skill.name, true, allies, enemies);

    return;
  }

  if (activeReady) {
    const skill = ally.input.activeSkill;
    ally.cooldown = Math.max(0, skill.cooldown - stats.cooldownReduce);
    pushEvent(ctx, { type: 'action', actor: ally.input.name, skill: skill.name, note: 'active' });
    resolveAllyEffects(ctx, ally, skill.effects, skill.name, true, allies, enemies);
  } else {
    const hits = Math.min(battle.maxBasicHits, Math.max(1, 1 + Math.floor(speedFactor(ally) / battle.speedPerHits)));
    pushEvent(ctx, { type: 'action', actor: ally.input.name, skill: 'basic', note: 'basic' });
    for (let hit = 0; hit < hits; hit += 1) {
      const target = primaryBoss(enemies);
      if (target === undefined) break;
      dealDamageToEnemy(ctx, ally, target, 1, false, 'basic', 1);
      if (!target.alive) break;
    }
  }

  ally.energy = Math.min(100, ally.energy + battle.energyPerAction * ultChargeFactor(ally));
}

function pickAllyTarget(allies: readonly AllyRuntime[], pattern: EnemyAiPattern = 'random', rng?: Rng): AllyRuntime | undefined {
  const living = aliveAllies(allies);
  if (living.length === 0) return undefined;

  const taunting = living.filter((ally) => ally.tauntRounds > 0);
  if (taunting.length > 0 && (rng === undefined || rng.next() < 0.7)) return taunting[0];
  if (pattern === 'front') {
    let front = living[0];
    for (const ally of living) {
      if (front !== undefined && ally.input.slot < front.input.slot) front = ally;
    }

    return front;
  }
  if (pattern === 'random' && rng !== undefined) {
    const idx = Math.floor(rng.next() * living.length) % living.length;

    return living[idx];
  }
  let picked: AllyRuntime | undefined;

  for (const ally of living) {
    if (picked === undefined || effAtk(ally) > effAtk(picked)) picked = ally;
  }

  return picked;
}

function enrageMultiplier(enemy: EnemyRuntime, round: number, battle: BattleConfig): number {
  if (!enemy.input.isBoss || enemy.enrageRound === null || round < enemy.enrageRound) return 1;

  return 1 + battle.enragePerRound * (round - enemy.enrageRound + 1);
}

function enemyAttack(ctx: BattleContext, enemy: EnemyRuntime, target: AllyRuntime, multiplier: number): void {
  if (!target.alive) return;
  const battle = ctx.battle;
  const atk = enemy.input.atk * statFactor(enemy.statuses, 'atk');
  const attrMult = attributeMultiplier(enemy.input.attribute, target.input.attribute, ctx.attributes, battle);
  const def = target.input.stats.def * statFactor(target.statuses, 'def');
  const raw =
    atk * multiplier * attrMult * enrageMultiplier(enemy, ctx.round, battle) * defenseFactor(def, battle.defenseK) * dmgTakenFactor(target.statuses);
  let remaining = raw;

  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, remaining);
    target.shield -= absorbed;
    remaining -= absorbed;
  }
  target.hp -= remaining;
  pushEvent(ctx, { type: 'damage', actor: enemy.input.name, target: target.input.name, amount: raw });

  if (target.hp <= 0) {
    target.hp = 0;
    target.alive = false;
    target.tauntRounds = 0;
    pushEvent(ctx, { type: 'death', target: target.input.name });

    return;
  }
  target.energy = Math.min(100, target.energy + battle.energyOnHit * ultChargeFactor(target));
}

function runBossAction(
  ctx: BattleContext,
  enemy: EnemyRuntime,
  enemies: EnemyRuntime[],
  allies: AllyRuntime[],
): void {
  if (enemy.staggered > 0) {
    enemy.staggered -= 1;

    return;
  }
  if (enemy.stunRounds > 0) return;

  if (enemy.charging !== null) {
    enemy.charging.roundsLeft -= 1;
    if (enemy.charging.roundsLeft <= 0) {
      const effects = enemy.charging.effects;
      enemy.charging = null;
      for (const effect of effects) {
        if (effect.kind !== 'damage') continue;
        if (effect.target === 'allEnemies') {
          for (const ally of aliveAllies(allies)) enemyAttack(ctx, enemy, ally, effect.multiplier);
        } else {
          const target = pickAllyTarget(allies, enemy.input.aiPattern ?? 'aggro', ctx.rng);
          if (target !== undefined) enemyAttack(ctx, enemy, target, effect.multiplier);
        }
      }
    }

    return;
  }

  if (enemy.pattern.length === 0) {
    const hits = enemy.input.def >= 20 && ctx.rng.next() < 0.35 ? 2 : 1;
    for (let h = 0; h < hits; h += 1) {
      const target = pickAllyTarget(allies, enemy.input.aiPattern ?? 'aggro', ctx.rng);
      if (target === undefined) break;
      enemyAttack(ctx, enemy, target, h === 0 ? 1 : 0.75);
    }

    return;
  }

  const action = enemy.pattern[enemy.patternIndex % enemy.pattern.length] as BossAction;
  enemy.patternIndex += 1;

  switch (action.type) {
    case 'attack': {
      if (action.target === 'all') {
        for (const ally of aliveAllies(allies)) enemyAttack(ctx, enemy, ally, action.multiplier);
      } else {
        const target = pickAllyTarget(allies, enemy.input.aiPattern ?? 'aggro', ctx.rng);
        if (target !== undefined) enemyAttack(ctx, enemy, target, action.multiplier);
      }
      break;
    }
    case 'charge': {
      enemy.charging = { roundsLeft: action.rounds, effects: action.effects };
      pushEvent(ctx, { type: 'charge', actor: enemy.input.name, amount: action.rounds });
      break;
    }
    case 'summon': {
      for (let i = 0; i < action.count; i += 1) {
        const mobInput: EnemyInput = {
          id: `${enemy.input.id}_add_${enemies.length}`,
          name: `${enemy.input.name}的召喚物`,
          attribute: action.mob.attribute,
          hp: enemy.maxHp * action.mob.hpFactor,
          atk: enemy.input.atk * action.mob.atkFactor,
          def: enemy.input.def * action.mob.defFactor,
          isBoss: false,
        };
        enemies.push(makeEnemies([mobInput])[0] as EnemyRuntime);
      }
      pushEvent(ctx, { type: 'summon', actor: enemy.input.name, amount: action.count });
      break;
    }
    case 'buff': {
      addStatus(enemy.statuses, action.stat, action.amount, action.rounds);
      pushEvent(ctx, { type: 'status', actor: enemy.input.name, target: enemy.input.name, note: action.stat });
      break;
    }
    case 'debuff': {
      for (const ally of aliveAllies(allies)) {
        addStatus(ally.statuses, action.stat, action.amount, action.rounds);
        pushEvent(ctx, { type: 'status', actor: enemy.input.name, target: ally.input.name, note: action.stat });
      }
      break;
    }
  }
}

function tickDots(ctx: BattleContext, enemies: readonly EnemyRuntime[]): void {
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    for (const dot of enemy.dots) {
      const attrMult = attributeMultiplier(dot.attribute, enemy.input.attribute, ctx.attributes, ctx.battle);
      const damage = dot.amount * attrMult;
      enemy.hp -= damage;
      pushEvent(ctx, { type: 'dot', target: enemy.input.name, amount: damage });
      killIfNeeded(ctx, enemy);
      if (!enemy.alive) break;
    }
    enemy.dots.splice(0, enemy.dots.length, ...enemy.dots.filter((dot) => dot.rounds > 1).map((dot) => ({ ...dot, rounds: dot.rounds - 1 })));
  }
}

function endOfRound(allies: readonly AllyRuntime[], enemies: readonly EnemyRuntime[]): void {
  for (const ally of allies) {
    if (ally.cooldown > 0) ally.cooldown -= 1;
    if (ally.stunRounds > 0) ally.stunRounds -= 1;
    if (ally.tauntRounds > 0) ally.tauntRounds -= 1;
    ally.statuses.splice(0, ally.statuses.length, ...ally.statuses.filter((s) => s.rounds > 1).map((s) => ({ ...s, rounds: s.rounds - 1 })));
  }
  for (const enemy of enemies) {
    if (enemy.stunRounds > 0) enemy.stunRounds -= 1;
    enemy.statuses.splice(0, enemy.statuses.length, ...enemy.statuses.filter((s) => s.rounds > 1).map((s) => ({ ...s, rounds: s.rounds - 1 })));
  }
}

/**
 * 模擬一場戰鬥：全自動、確定性（同一 seed 同一結果）。
 * Simulates one battle: fully automatic and deterministic for a given seed.
 */
export function simulateBattle(input: BattleInput): BattleResult {
  const seed = input.seed ?? 1;
  const rng = createRng(seed);
  const ctx: BattleContext = {
    attributes: input.attributes,
    battle: input.battle,
    bonus: input.attributeDamageBonus ?? {},
    rng,
    events: [],
    round: 0,
  };
  const allies = makeAllies(input.allies, input.initialHp);
  const enemies = makeEnemies(input.enemies);
  let won = false;
  let rounds = 0;

  for (let round = 1; round <= input.battle.roundLimit; round += 1) {
    ctx.round = round;
    rounds = round;

    tickDots(ctx, enemies);
    if (aliveEnemies(enemies).length === 0) {
      won = true;
      break;
    }
    if (aliveAllies(allies).length === 0) break;

    const order = aliveAllies(allies).sort((a, b) => speedFactor(b) - speedFactor(a) || a.input.slot - b.input.slot);
    for (const ally of order) {
      if (!ally.alive || ally.stunRounds > 0) continue;
      if (aliveEnemies(enemies).length === 0 || aliveAllies(allies).length === 0) break;
      performAllyAction(ctx, ally, allies, enemies);
    }

    if (aliveEnemies(enemies).length === 0) {
      won = true;
      break;
    }
    if (aliveAllies(allies).length === 0) break;

    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      if (aliveAllies(allies).length === 0) break;
      if (enemy.input.isBoss) {
        runBossAction(ctx, enemy, enemies, allies);
      } else if (enemy.stunRounds <= 0) {
        const pattern = enemy.input.aiPattern ?? 'aggro';
        if (pattern === 'all') {
          const living = aliveAllies(allies);
          const mult = living.length <= 1 ? 1 : 0.45;
          for (const ally of living) enemyAttack(ctx, enemy, ally, mult);
        } else {
          const target = pickAllyTarget(allies, pattern, ctx.rng);
          if (target !== undefined) enemyAttack(ctx, enemy, target, 1);
        }
      }
    }

    if (aliveAllies(allies).length === 0) break;
    won = aliveEnemies(enemies).length === 0;
    if (won) break;

    endOfRound(allies, enemies);
  }

  const boss = enemies.find((enemy) => enemy.input.isBoss);
  const bossHpLeftRatio = boss === undefined ? 0 : Math.max(0, Math.min(1, boss.hp / boss.maxHp));

  return {
    won,
    rounds,
    alliesAlive: aliveAllies(allies).length,
    enemiesAlive: aliveEnemies(enemies).length,
    bossHpLeftRatio,
    allyHpLeft: allies.map((ally) => (ally.alive ? ally.hp : 0)),
    events: ctx.events,
  };
}

export type { BattleConfig, Rng };
