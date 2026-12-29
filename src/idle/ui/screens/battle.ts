/**
 * 戰鬥畫面：圖像化舞台、普通關自動推關演出、首領逐回合動畫與戰利品結算。
 * Battle screen: an illustrated stage, animated auto-push for normal stages, round-by-round boss playback and loot summary.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { callout, floatText, glow, hit, lunge, prefersReducedMotion, throwOrb, wobble } from '../anim';
import type { BattleEvent } from '../../core/combat';
import { addPotion, consumePotion, pickAutoPotion, potionCount, rollMobPotionDrop } from '../../core/potions';
import { bossStatsForStage, estimateRequiredPower, mobStatsForStage, type StageSimResult } from '../../core/offline';
import {
  applyFarmReward,
  challengeBossStage,
  challengeStageDirect,
  farmPlan,
  farmStageOf,
  nextStageInfo,
  prestigeTotalsOf,
  pushNormalStage,
  simulateCurrentStage,
  simulateStageAt,
  squadPower,
  teamViews,
  updateSettings,
  yieldPerMinute,
  type IdleSave,
  type StageInfo,
  type StageOutcome,
  type TeamMemberView,
} from '../../core/player';
import type { AttributeId, SlotId } from '../../core/types';
import type { IdleConfig } from '../../data/config';
import type { IdleUiContext } from '../context';
import { attrName, bossName, charName, num, portraitUrl, templateName } from '../format';
import { localBossBtnText, localFarmReason, localMobName, localPotionName, localPowerLine } from '../i18nData';
import { attrIcon, resourceIcon, slotIcon, uiIcon } from '../icons';
import { attrBadge, attributePalette, bossArtUrl, buildMobSprite, buildParticles, chapterBgUrl } from '../scene';

export interface BattleController {
  render(): HTMLElement;
  onShow(): void;
  onHide(): void;
}

interface RoundGroup {
  readonly round: number;
  readonly events: BattleEvent[];
}

interface VisualState {
  allyHp: number[];
  allyEnergy: number[];
  allyAlive: boolean[];
  bossHp: number;
  bossShield: number;
  bossAlive: boolean;
  chargeLeft: number | null;
  chargeMax: number;
}

interface Playback extends VisualState {
  readonly outcome: StageOutcome | null;
  readonly info: StageInfo;
  readonly rounds: RoundGroup[];
  index: number;
  readonly bossName: string;
  readonly bossHpMax: number;
  readonly shieldMax: number;
  readonly allyNames: string[];
  readonly allyAttrs: AttributeId[];
  readonly allyMaxHp: number[];
  timer: number | null;
  speed: number;
  /** 首領戰或小怪戰。 / Boss fight or mob skirmish. */
  readonly kind: 'boss' | 'mob';
  /** 小怪名稱（`kind === 'mob'` 時有效）。 / Mob name, used by mob skirmishes. */
  readonly mobName: string;
  /** 小怪血量上限。 / Mob HP ceiling. */
  readonly mobHpMax: number;
  /** 本關還剩幾隻小怪。 / How many mobs are left in the stage. */
  mobsLeft: number;
}

interface AllyRefs {
  readonly name: string;
  readonly unit: HTMLElement;
  readonly sprite: HTMLImageElement;
  readonly hpFill: HTMLElement;
  readonly energyFill: HTMLElement;
  readonly pop: HTMLElement;
  readonly maxHp: number;
}

interface BossRefs {
  readonly name: string;
  readonly unit: HTMLElement;
  readonly sprite: HTMLImageElement;
  readonly pop: HTMLElement;
}

interface BossHudRefs {
  readonly hpFill: HTMLElement;
  readonly hpText: HTMLElement;
  readonly shieldWrap: HTMLElement;
  readonly shieldFill: HTMLElement;
  readonly shieldText: HTMLElement;
  readonly chargeWrap: HTMLElement;
  readonly chargeFill: HTMLElement;
  readonly chargeText: HTMLElement;
}

interface ArenaRefs {
  readonly stage: HTMLElement;
  readonly stageLabel: HTMLElement;
  readonly waveLabel: HTMLElement;
  readonly allies: AllyRefs[];
  readonly boss: BossRefs | null;
  readonly bossHud: BossHudRefs | null;
  readonly mobs: HTMLElement[];
  /** 小怪的浮動數字層。 / Floating number layers for the mobs. */
  readonly mobPops: HTMLElement[];
  /** 小怪的血條。 / Mob HP bars. */
  readonly mobHpFills: HTMLElement[];
  readonly mobCountEl: HTMLElement | null;
  readonly bannerLayer: HTMLElement;
  readonly roundLabel: HTMLElement;
  readonly lootPop: HTMLElement;
  readonly bossHpMax: number;
  readonly shieldMax: number;
}

interface ArenaBuild {
  readonly element: HTMLElement;
  readonly refs: ArenaRefs;
}

const ROUND_MS = 1000;
/** 小怪戰同步 1 秒 1 回合（兩邊各自輸出一次）。 / Mob fight cadence: 1 second per round. */
const MOB_ROUND_MS = 1000;

function groupRounds(events: readonly BattleEvent[]): RoundGroup[] {
  const groups: RoundGroup[] = [];

  for (const event of events) {
    const last = groups[groups.length - 1];
    if (last !== undefined && last.round === event.round) last.events.push(event);
    else groups.push({ round: event.round, events: [event] });
  }

  return groups;
}

function chapterAttribute(config: IdleConfig, chapter: number): AttributeId {
  return config.bosses.bosses.find((boss) => boss.chapter === chapter)?.attribute ?? 'flame';
}

/**
 * 建立戰鬥控制器；控制器保有播放狀態，切出分頁時取消計時器。
 * Builds the battle controller; playback state lives here and timers stop when leaving the tab.
 */
export function createBattleController(ctx: IdleUiContext): BattleController {
  const config = ctx.config;
  let token = 0;
  let busy = false;
  let playing: StageOutcome | null = null;
  let playback: Playback | null = null;
  let resultView: StageOutcome | null = null;
  let resultVisual: VisualState | null = null;
  let arenaRefs: ArenaRefs | null = null;
  let liveWave: HTMLElement | null = null;
  let liveTitle: HTMLElement | null = null;
  let autoTimer: number | null = null;
  let bossBlocked = false;
  let mobsClearedAfterLoss = false;
  let bossCooldownUntil = 0;
  let bossCdTimer: number | null = null;
  let bossBtnRef: HTMLButtonElement | null = null;
  let bossBtnLabelRef: HTMLElement | null = null;
  let powerBlocked = false;
  let farmStalled = false;
  let montageResolve: (() => void) | null = null;
  const farmRemainder = { gold: 0, exp: 0, essence: 0, universalFragments: 0 };
  const AUTO_CONTINUE_MS = 1500;
  const BOSS_FAIL_CD_MS = 60_000;

  function bossCdRemainingSec(): number {
    return Math.max(0, Math.ceil((bossCooldownUntil - Date.now()) / 1000));
  }

  function syncBossButton(): void {
    const left = bossCdRemainingSec();
    const canChallenge = left <= 0 && (mobsClearedAfterLoss || nextStageInfo(ctx.getSave(), config).boss);
    if (bossBtnRef !== null) bossBtnRef.disabled = !canChallenge;
    if (bossBtnLabelRef !== null) bossBtnLabelRef.textContent = localBossBtnText(t('idle.battle.challengeBoss'), left);
  }

  function startBossCooldown(): void {
    bossCooldownUntil = Date.now() + BOSS_FAIL_CD_MS;
    if (bossCdTimer !== null) window.clearInterval(bossCdTimer);
    bossCdTimer = window.setInterval((): void => {
      syncBossButton();
      if (bossCdRemainingSec() <= 0 && bossCdTimer !== null) {
        window.clearInterval(bossCdTimer);
        bossCdTimer = null;
      }
    }, 1000);
    syncBossButton();
  }

  function clearAutoTimer(): void {
    if (autoTimer !== null) {
      window.clearTimeout(autoTimer);
      autoTimer = null;
    }
  }

  /** 舞台右上角的開關（自動推關／自動挑戰首領）。 / Compact toggles for the stage toolbar. */
  function buildToggle(kind: 'autoPush' | 'autoBoss', labelKey: 'idle.battle.autoPush' | 'idle.battle.autoBoss', iconKind: 'play' | 'crown'): HTMLButtonElement {
    const on = ctx.getSave().settings[kind];
    const label = t(labelKey);
    const button = el('button', `idle-stage__toggle idle-stage__toggle--${kind}${on ? ' idle-stage__toggle--on' : ''}`);
    button.type = 'button';
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', `${label} · ${t(on ? 'idle.toggle.on' : 'idle.toggle.off')}`);
    button.title = `${label} · ${t(on ? 'idle.toggle.on' : 'idle.toggle.off')}`;
    button.append(uiIcon(iconKind), el('span', undefined, label));
    button.addEventListener('click', (): void => {
      const current = ctx.getSave().settings[kind];
      clearAutoTimer();
      ctx.commit(updateSettings(ctx.getSave(), kind === 'autoPush' ? { autoPush: !current } : { autoBoss: !current }));
    });

    return button;
  }

  function bossMaxima(info: StageInfo): { bossHpMax: number; shieldMax: number } {
    if (info.bossDef === null) return { bossHpMax: 0, shieldMax: 0 };
    const save = ctx.getSave();
    const prestige = prestigeTotalsOf(save, config);
    const stats = bossStatsForStage(info.stage, config.stages, config.balance, prestige.enemyMult);

    return {
      bossHpMax: stats.hp,
      shieldMax: info.bossDef.shield === null ? 0 : stats.hp * info.bossDef.shield.hpFactor,
    };
  }

  function fullVisual(info: StageInfo): VisualState {
    const team = teamViews(ctx.getSave(), config);
    const { bossHpMax, shieldMax } = bossMaxima(info);

    return {
      allyHp: team.map((view) => view.stats.hp),
      allyEnergy: team.map((view) => Math.max(0, Math.min(100, view.stats.startEnergy))),
      allyAlive: team.map(() => true),
      bossHp: bossHpMax,
      bossShield: shieldMax,
      bossAlive: true,
      chargeLeft: null,
      chargeMax: 2,
    };
  }

  function fallbackResultVisual(outcome: StageOutcome): VisualState {
    const base = fullVisual(outcome.info);
    if (outcome.won) {
      base.bossHp = 0;
      base.bossShield = 0;
      base.bossAlive = false;
    }

    return base;
  }

  function visualFromPlayback(state: Playback, won: boolean): VisualState {
    const ratio = state.outcome?.result.bossResult?.bossHpLeftRatio;
    const lossHp =
      won
        ? 0
        : ratio !== undefined && ratio > 0
          ? Math.max(1, Math.round(state.bossHpMax * ratio))
          : Math.max(1, state.bossHp);

    return {
      allyHp: [...state.allyHp],
      allyEnergy: [...state.allyEnergy],
      allyAlive: [...state.allyAlive],
      bossHp: won ? 0 : lossHp,
      bossShield: won ? 0 : state.bossShield,
      bossAlive: !won,
      chargeLeft: null,
      chargeMax: 2,
    };
  }

  function preparePlayback(outcome: StageOutcome): Playback | null {
    const bossResult = outcome.result.bossResult;
    const info = outcome.info;
    const save = ctx.getSave();
    const team = teamViews(save, config);
    const prestige = prestigeTotalsOf(save, config);
    const mobList = outcome.result.mobResults;
    const fallbackLog =
      mobList.length > 0
        ? outcome.won
          ? (mobList[0] ?? null)
          : (mobList[mobList.length - 1] ?? null)
        : null;
    const log = bossResult ?? fallbackLog;
    if (log === null || log.events.length === 0) return null;

    if (bossResult !== null) {
      const stats = bossStatsForStage(info.stage, config.stages, config.balance, prestige.enemyMult);
      const bossDef = info.bossDef ?? config.bosses.bosses.find((b) => b.chapter === info.chapter) ?? null;
      const shieldMax = bossDef === null || bossDef.shield === null ? 0 : stats.hp * bossDef.shield.hpFactor;

      return {
        outcome,
        info: bossDef !== null ? { ...info, boss: true, bossDef } : info,
        rounds: groupRounds(bossResult.events),
        index: 0,
        bossName: bossDef !== null ? bossName(bossDef.id, bossDef.name) : '',
        bossHpMax: stats.hp,
        shieldMax,
        allyNames: team.map((view) => view.character.name),
        allyAttrs: team.map((view) => view.character.attribute),
        allyMaxHp: team.map((view) => view.stats.hp),
        allyHp: team.map((view) => view.stats.hp),
        allyEnergy: team.map((view) => Math.max(0, Math.min(100, view.stats.startEnergy))),
        allyAlive: team.map(() => true),
        bossHp: stats.hp,
        bossShield: shieldMax,
        bossAlive: true,
        chargeLeft: null,
        chargeMax: 2,
        timer: null,
        speed: save.settings.speed,
        kind: 'boss',
        mobName: '',
        mobHpMax: 0,
        mobsLeft: 0,
      };
    }

    const mobStats = mobStatsForStage(info.stage, config.stages, config.balance, prestige.enemyMult);
    const mobAttr = config.bosses.bosses.find((b) => b.chapter === info.chapter)?.attribute ?? 'flame';
    const mobLabel = localMobName(attrName(config, mobAttr));

    const prevLog =
      !outcome.won && mobList.length >= 2
        ? (mobList[mobList.length - 2] ?? null)
        : null;
    const startAllyHp =
      prevLog !== null && prevLog.allyHpLeft.length === team.length
        ? [...prevLog.allyHpLeft]
        : team.map((view) => view.stats.hp);
    const startAllyAlive = startAllyHp.map((hp) => hp > 0);

    return {
      outcome,
      info,
      rounds: groupRounds(log.events),
      index: 0,
      bossName: mobLabel,
      bossHpMax: mobStats.hp,
      shieldMax: 0,
      allyNames: team.map((view) => view.character.name),
      allyAttrs: team.map((view) => view.character.attribute),
      allyMaxHp: team.map((view) => view.stats.hp),
      allyHp: startAllyHp,
      allyEnergy: team.map((view) => Math.max(0, Math.min(100, view.stats.startEnergy))),
      allyAlive: startAllyAlive,
      bossHp: mobStats.hp,
      bossShield: 0,
      bossAlive: true,
      chargeLeft: null,
      chargeMax: 2,
      timer: null,
      speed: save.settings.speed,
      kind: 'mob',
      mobName: mobLabel,
      mobHpMax: mobStats.hp,
      mobsLeft: 1,
    };
  }

  /** 敵人視覺：首領戰用首領立繪，小怪戰用小怪圖。 / Enemy visuals: the boss portrait for boss fights, the mob sprite for skirmishes. */
  function resolveEnemy(refs: ArenaRefs | null, kind: 'boss' | 'mob'): { node: HTMLElement; pop: HTMLElement } | null {
    if (refs === null) return null;
    if (kind === 'boss') {
      if (refs.boss === null) return null;

      return { node: refs.boss.sprite, pop: refs.boss.pop };
    }
    const node = refs.mobs[0];
    const pop = refs.mobPops[0];
    if (node === undefined || pop === undefined) return null;

    return { node, pop };
  }

  function applyRound(state: Playback, group: RoundGroup): number {
    const refs = arenaRefs;
    const step = Math.round((state.kind === 'mob' ? 65 : 140) / state.speed);
    const enemyAttr = state.info.bossDef?.attribute ?? chapterAttribute(config, state.info.chapter);
    const enemyColor = attributePalette(enemyAttr).main;
    let delayed = 0;
    let maxImpactMs = 0;
    let chargeSeen = false;
    let mobKilledThisRound = false;

    for (const event of group.events) {
      const actor = event.actor ?? '';
      const target = event.target ?? '';
      const amount = event.amount ?? 0;
      const actorAlly = state.allyNames.indexOf(actor);
      const targetAlly = target === '' ? -1 : state.allyNames.indexOf(target);
      const actorIsAlly = actorAlly >= 0;
      const targetIsAlly = targetAlly >= 0;
      const delay = delayed;
      delayed += step;
      const allyRef = targetAlly >= 0 ? refs?.allies[targetAlly] : undefined;
      const actorAllyRef = actorAlly >= 0 ? refs?.allies[actorAlly] : undefined;
      const enemyRef = resolveEnemy(refs, state.kind);

      switch (event.type) {
        case 'action': {
          if (actorAlly >= 0) {
            if (!(state.allyAlive[actorAlly] ?? true)) break;
            if (event.note === 'ultimate') state.allyEnergy[actorAlly] = 0;
            else state.allyEnergy[actorAlly] = Math.min(100, (state.allyEnergy[actorAlly] ?? 0) + 50);
            if (actorAllyRef !== undefined) lunge(actorAllyRef.sprite, 76, delay, 340 / state.speed);
            const attrColor = attributePalette(state.allyAttrs[actorAlly] ?? 'flame').main;
            if (event.note === 'ultimate') {
              if (actorAllyRef !== undefined) glow(actorAllyRef.sprite, attrColor, delay, 560 / state.speed);
            } else if (event.note === 'active') {
              if (actorAllyRef !== undefined) glow(actorAllyRef.sprite, attrColor, delay, 480 / state.speed);
            }
          }
          break;
        }
        case 'damage': {
          const flightMs = Math.round((event.note === 'ultimate' ? 420 : 360) / state.speed);
          const impactDelay = delay + (refs !== null ? flightMs : 0);
          maxImpactMs = Math.max(maxImpactMs, impactDelay);
          if (targetIsAlly) {
            if (!(state.allyAlive[targetAlly] ?? true)) break;
            if (!actorIsAlly && enemyRef !== null) {
              lunge(enemyRef.node, -42, delay, 320 / state.speed);
              if (refs !== null && allyRef !== undefined) {
                throwOrb(refs.stage, enemyRef.node, allyRef.sprite, enemyColor, false, delay, flightMs);
              }
            }
            const applyAllyHit = (): void => {
              if (playback !== state) return;
              const liveAllyRef = arenaRefs?.allies[targetAlly];
              state.allyHp[targetAlly] = Math.max(0, (state.allyHp[targetAlly] ?? 0) - amount);
              if ((state.allyHp[targetAlly] ?? 0) <= 0) {
                state.allyAlive[targetAlly] = false;
              } else {
                const maxHp = state.allyMaxHp[targetAlly] ?? 1;
                const hpRatio = (state.allyHp[targetAlly] ?? 0) / Math.max(1, maxHp);
                const potion = pickAutoPotion(ctx.getSave(), hpRatio);
                if (potion !== null) {
                  const used = consumePotion(ctx.getSave(), potion.id);
                  if (used !== null) {
                    const healed = Math.round(maxHp * potion.healRatio);
                    state.allyHp[targetAlly] = Math.min(maxHp, (state.allyHp[targetAlly] ?? 0) + healed);
                    ctx.commit(used, false);
                    if (liveAllyRef !== undefined) {
                      floatText(liveAllyRef.pop, `+${num(healed)}`, 'heal', 120);
                      glow(liveAllyRef.sprite, '#9cff9f', 120);
                    }
                  }
                }
              }
              if (liveAllyRef !== undefined) {
                hit(liveAllyRef.sprite, 0);
                floatText(liveAllyRef.pop, `-${num(amount)}`, 'dmg', 0, ((targetAlly % 2) - 0.5) * 14);
              }
              if (arenaRefs !== null) applyVisual(arenaRefs, state);
            };
            if (impactDelay > 0) window.setTimeout(applyAllyHit, impactDelay);
            else applyAllyHit();
          } else if (actorIsAlly) {
            if (!(state.allyAlive[actorAlly] ?? true)) break;
            const attrColor = attributePalette(state.allyAttrs[actorAlly] ?? 'flame').main;
            if (refs !== null && actorAllyRef !== undefined && enemyRef !== null) {
              throwOrb(refs.stage, actorAllyRef.sprite, enemyRef.node, attrColor, event.note === 'ultimate', delay, flightMs);
            }
            const applyEnemyHit = (): void => {
              if (playback !== state) return;
              if (state.kind === 'boss' && event.note === 'shield') {
                state.bossShield = Math.max(0, state.bossShield - amount);
                if (enemyRef !== null) floatText(enemyRef.pop, `-${num(amount)}`, 'shield', 0);
              } else {
                state.bossHp = Math.max(0, state.bossHp - amount);
                if (state.bossHp <= 0) state.bossAlive = false;
                if (enemyRef !== null) floatText(enemyRef.pop, `-${num(amount)}`, event.crit === true ? 'crit' : 'dmg', 0);
              }
              if (enemyRef !== null) hit(enemyRef.node, 0);
              if (arenaRefs !== null) {
                applyVisual(arenaRefs, state);
                if (state.kind === 'mob') applyMobVisual(arenaRefs, state, mobKilledThisRound && state.bossHp <= 0);
              }
            };
            if (impactDelay > 0) window.setTimeout(applyEnemyHit, impactDelay);
            else applyEnemyHit();
          } else if (enemyRef !== null) {
            state.bossHp = Math.max(0, state.bossHp - amount);
            if (state.bossHp <= 0) state.bossAlive = false;
            floatText(enemyRef.pop, `-${num(amount)}`, 'dmg', delay);
            hit(enemyRef.node, delay);
          }
          break;
        }
        case 'dot': {
          if (targetIsAlly) {
            if (!(state.allyAlive[targetAlly] ?? true)) break;
            state.allyHp[targetAlly] = Math.max(0, (state.allyHp[targetAlly] ?? 0) - amount);
            if ((state.allyHp[targetAlly] ?? 0) <= 0) state.allyAlive[targetAlly] = false;
            if (allyRef !== undefined) floatText(allyRef.pop, `-${num(amount)}`, 'dot', delay);
          } else {
            state.bossHp = Math.max(0, state.bossHp - amount);
            if (state.bossHp <= 0) state.bossAlive = false;
            if (enemyRef !== null) {
              floatText(enemyRef.pop, `-${num(amount)}`, 'dot', delay);
              hit(enemyRef.node, delay, 220);
            }
          }
          break;
        }
        case 'heal': {
          if (targetAlly >= 0) {
            /* 陣亡角色不能被治療復活或顯示 +xx。 / Dead allies cannot be healed or resurrected. */
            if (!(state.allyAlive[targetAlly] ?? true)) break;
            state.allyHp[targetAlly] = Math.min(state.allyMaxHp[targetAlly] ?? 0, (state.allyHp[targetAlly] ?? 0) + amount);
            if (allyRef !== undefined) {
              floatText(allyRef.pop, `+${num(amount)}`, 'heal', delay);
              glow(allyRef.sprite, '#9cff9f', delay);
            }
          }
          break;
        }
        case 'shield': {
          if (targetAlly >= 0 && allyRef !== undefined) {
            if (!(state.allyAlive[targetAlly] ?? true)) break;
            floatText(allyRef.pop, `+${num(amount)}`, 'shield', delay);
            glow(allyRef.sprite, '#7fd4ff', delay);
          }
          break;
        }
        case 'shieldBreak': {
          if (state.kind !== 'boss') break;
          state.bossShield = 0;
          if (enemyRef !== null) {
            hit(enemyRef.node, delay, 400);
            wobble(enemyRef.node, delay + 40, 520 / state.speed, 8);
          }
          if (refs !== null) callout(refs.bannerLayer, t('idle.battle.shieldBreak'), 'break', delay);
          break;
        }
        case 'interrupt': {
          state.chargeLeft = null;
          if (enemyRef !== null) wobble(enemyRef.node, delay, 520 / state.speed, 9);
          if (refs !== null) callout(refs.bannerLayer, t('idle.battle.interrupted'), 'alert', delay);
          break;
        }
        case 'charge': {
          state.chargeLeft = event.amount ?? 2;
          state.chargeMax = Math.max(2, event.amount ?? 2);
          chargeSeen = true;
          if (enemyRef !== null) glow(enemyRef.node, '#ff8f8f', delay, 620 / state.speed);
          if (refs !== null) callout(refs.bannerLayer, t('idle.battle.charge', { rounds: event.amount ?? 2 }), 'alert', delay);
          break;
        }
        case 'immune': {
          if (enemyRef !== null) floatText(enemyRef.pop, t('idle.battle.immune'), 'info', delay);
          break;
        }
        case 'death': {
          if (targetAlly >= 0) {
            const allyDownDelay = Math.max(maxImpactMs, Math.round(420 / state.speed)) + Math.round(280 / state.speed);
            window.setTimeout((): void => {
              if (playback !== state) return;
              state.allyAlive[targetAlly] = false;
              if (arenaRefs !== null) applyVisual(arenaRefs, state);
            }, allyDownDelay);
          } else if (state.kind === 'mob') {
            /* 每隻小怪陣亡後等光球命中再播退場動畫。 / Wait for orb impact before showing mob death & exit animation. */
            mobKilledThisRound = true;
            state.mobsLeft = Math.max(0, state.mobsLeft - 1);
            const deathDelay = maxImpactMs;
            window.setTimeout((): void => {
              if (playback !== state) return;
              state.bossHp = 0;
              state.bossAlive = false;
              if (arenaRefs !== null) applyMobVisual(arenaRefs, state, true);
              if (enemyRef !== null) {
                enemyRef.node.classList.add('idle-mob--slain');
                window.setTimeout((): void => enemyRef.node.classList.remove('idle-mob--slain'), 420);
              }
            }, deathDelay);
          } else {
            state.bossAlive = false;
          }
          break;
        }
        case 'summon': {
          if (refs !== null) callout(refs.bannerLayer, t('idle.battle.summon', { actor, count: String(amount) }), 'alert', delay);
          break;
        }
        default:
          break;
      }
    }
    if (!chargeSeen && state.chargeLeft !== null) {
      state.chargeLeft = Math.max(0, state.chargeLeft - 1);
      if (state.chargeLeft === 0) state.chargeLeft = null;
    }

    return maxImpactMs;
  }

  function applyVisual(refs: ArenaRefs, state: VisualState): void {
    refs.allies.forEach((ally, index) => {
      const hp = state.allyHp[index] ?? ally.maxHp;
      const hpRatio = Math.max(0, Math.min(1, hp / Math.max(1, ally.maxHp)));
      ally.hpFill.style.width = `${String(hpRatio * 100)}%`;
      ally.hpFill.classList.toggle('idle-unit__hpfill--low', hpRatio < 0.3);
      const energy = state.allyEnergy[index] ?? 0;
      ally.energyFill.style.width = `${String(Math.max(0, Math.min(100, energy)))}%`;
      ally.energyFill.classList.toggle('idle-unit__energyfill--full', energy >= 100);
      ally.unit.classList.toggle('idle-unit--down', !(state.allyAlive[index] ?? true));
    });

    if (refs.boss !== null && refs.bossHud !== null) {
      const hud = refs.bossHud;
      const hpRatio = Math.max(0, Math.min(1, state.bossHp / Math.max(1, refs.bossHpMax)));
      hud.hpFill.style.width = `${String(hpRatio * 100)}%`;
      hud.hpText.textContent = `${num(state.bossHp)} / ${num(refs.bossHpMax)}`;
      const showShield = refs.shieldMax > 0 && state.bossShield > 0 && state.bossAlive;
      hud.shieldWrap.hidden = !showShield;
      hud.shieldFill.style.width = `${String(Math.max(0, Math.min(1, state.bossShield / Math.max(1, refs.shieldMax))) * 100)}%`;
      hud.shieldText.textContent = `${t('idle.battle.shieldLabel')} ${num(state.bossShield)}`;
      const charging = state.chargeLeft !== null && state.bossAlive;
      hud.chargeWrap.hidden = !charging;
      if (charging) {
        const chargeRatio = Math.max(0, Math.min(1, (state.chargeLeft ?? 0) / Math.max(1, state.chargeMax)));
        hud.chargeFill.style.width = `${String(chargeRatio * 100)}%`;
        hud.chargeText.textContent = t('idle.battle.chargeRound', { rounds: state.chargeLeft ?? 0 });
      }
      refs.boss.unit.classList.toggle('idle-boss--down', !state.bossAlive);
      refs.boss.unit.classList.toggle('idle-boss--charging', charging);
    }
  }

  /** 小怪血條與剩餘數量（小怪戰用）。 / Mob HP bar and remaining count, used by mob skirmishes. */
  function applyMobVisual(refs: ArenaRefs, state: Playback, mobDied = false, snapFill = false): void {
    const fill = refs.mobHpFills[0];
    if (fill !== undefined) {
      const ratio = mobDied ? 0 : Math.max(0, Math.min(1, state.bossHp / Math.max(1, state.mobHpMax)));
      if (snapFill) {
        fill.style.transition = 'none';
        fill.style.width = `${String(ratio * 100)}%`;
        void fill.offsetWidth;
        fill.style.transition = '';
      } else {
        fill.style.width = `${String(ratio * 100)}%`;
      }
      fill.classList.toggle('idle-mob__hpfill--low', ratio < 0.3);
    }
    if (refs.mobCountEl !== null) refs.mobCountEl.textContent = `×${String(state.mobsLeft)}`;
    refs.waveLabel.textContent = t('idle.battle.mobs', { count: state.mobsLeft });
  }

  function playTick(): void {
    const state = playback;
    if (state === null) return;
    if (state.index >= state.rounds.length) {
      finishPlayback(state);

      return;
    }
    const group = state.rounds[state.index] as RoundGroup;
    state.index += 1;
    state.speed = ctx.getSave().settings.speed;
    const mobsBefore = state.mobsLeft;
    const maxImpactMs = applyRound(state, group);
    const mobDied = state.kind === 'mob' && state.mobsLeft < mobsBefore;
    if (arenaRefs !== null) applyVisual(arenaRefs, state);

    if (mobDied && state.mobsLeft <= 0) {
      mobsClearedAfterLoss = true;
      syncBossButton();
      /* 最後一隻小怪倒下：等光球命中與退場動畫播完後立刻結束本輪，避免停在 0 隻小怪。 / Last mob slain: finish skirmish cleanly after exit animation instead of staying at 0. */
      const exitMs = Math.round(maxImpactMs + 520 / state.speed);
      state.timer = window.setTimeout(() => {
        if (playback !== state) return;
        const saveNow = ctx.getSave();
        ctx.commit({ ...saveNow, battleProgress: undefined }, false);
        finishPlayback(state);
      }, exitMs);

      return;
    }

    if (mobDied && state.mobsLeft > 0) {
      /* 先等光球命中與小怪退場動畫播完，再讓下一隻小怪滿血進場，最後才進入下一回合攻擊。 / Wait for orb impact and slain exit animation before spawning next mob. */
      const exitMs = Math.round(maxImpactMs + 520 / state.speed);
      const settleMs = Math.round(480 / state.speed);
      state.timer = window.setTimeout(() => {
        if (playback !== state) return;
        state.bossHp = state.mobHpMax;
        state.bossAlive = true;
        const saveNow = ctx.getSave();
        const dropped = rollMobPotionDrop(Math.random());
        const withDrop = dropped !== null ? addPotion(saveNow, dropped.id, 1) : saveNow;
        ctx.commit(
          {
            ...withDrop,
            battleProgress: {
              stage: state.info.stage,
              mobsLeft: state.mobsLeft,
              allyHp: [...state.allyHp],
              allyAlive: [...state.allyAlive],
              savedAt: Date.now(),
            },
          },
          false,
        );
        if (dropped !== null) ctx.toast(t('idle.battle.potionDrop', { name: localPotionName(dropped.id, dropped.name) }));
        if (arenaRefs !== null) {
          applyMobVisual(arenaRefs, state, false, true);
        }
        state.timer = window.setTimeout(() => {
          if (playback === state) playTick();
        }, settleMs);
      }, exitMs);

      return;
    }

    state.timer = window.setTimeout(() => {
      if (playback === state) playTick();
    }, Math.max(maxImpactMs + (state.kind === 'mob' ? 220 : 420), (state.kind === 'mob' ? MOB_ROUND_MS : ROUND_MS) / state.speed));
  }

  function finishPlayback(state: Playback): void {
    if (state.timer !== null) window.clearTimeout(state.timer);
    if (state.kind === 'mob' && state.outcome === null) {
      if (playback === state) playback = null;
      const resolve = montageResolve;
      montageResolve = null;
      if (resolve !== null) resolve();

      return;
    }
    const outcome = state.outcome;
    if (outcome === null) return;
    if (playback === state) {
      playback = null;
      resultVisual = visualFromPlayback(state, outcome.won);
    }
    finishFight(outcome);
  }

  function finishFight(outcome: StageOutcome): void {
    if (playback !== null && playback.timer !== null) window.clearTimeout(playback.timer);
    clearAutoTimer();
    playback = null;
    playing = null;
    resultView = outcome;
    if (resultVisual === null) resultVisual = fallbackResultVisual(outcome);
    ctx.commit(outcome.save);
    if (outcome.won && ctx.getTab() === 'battle' && ctx.getSave().settings.autoBoss) {
      autoTimer = window.setTimeout((): void => {
        autoTimer = null;
        if (ctx.getTab() === 'battle' && resultView === outcome) continueFromResult();
      }, AUTO_CONTINUE_MS);
    }
  }

  function startBossFight(manual = false): void {
    if (playing !== null || busy) return;
    clearAutoTimer();
    if (manual) bossBlocked = false;
    const save = ctx.getSave();
    const outcome = manual ? challengeStageDirect(save, config, Date.now()) : challengeBossStage(save, config, Date.now());
    if (outcome === null) return;
    /* 手動挑戰普通關：若回放使用第一場小怪戰且實際結果因後續小怪陣亡為失敗，
       同步顯示為真正決定勝負的最後一場，確保畫面勝負與結算卡 100% 一致。 */
    token += 1;
    busy = false;
    resultView = null;
    resultVisual = null;
    const prepared = preparePlayback(outcome);
    const animate = prepared !== null && (manual || !prefersReducedMotion());
    if (!animate || prepared === null) {
      finishFight(outcome);

      return;
    }
    playing = outcome;
    playback = prepared;
    ctx.rerender();
    playTick();
  }

  function continueFromResult(): void {
    clearAutoTimer();
    resultView = null;
    resultVisual = null;
    ctx.rerender();
    scheduleAutoPush();
  }

  /** 失敗後按「取消」：收起結果卡、標記首領暫時打不過，繼續刷小怪。 / Dismisses a loss: hides the card, marks the boss as blocked and keeps farming mobs. */
  function dismissResult(): void {
    clearAutoTimer();
    const outcome = resultView;
    resultView = null;
    resultVisual = null;
    farmStalled = false;
    if (outcome !== null && !outcome.won) {
      bossBlocked = true;
      mobsClearedAfterLoss = false;
      startBossCooldown();
    }
    ctx.rerender();
    scheduleAutoPush();
  }

  /** 手動挑戰首領：中止自動推進、解除封鎖並開打。 / Manual boss challenge: stops the auto loop, clears the block and fights. */
  function challengeBossManually(): void {
    if (bossCdRemainingSec() > 0) {
      syncBossButton();
      return;
    }
    const info = nextStageInfo(ctx.getSave(), config);
    if (info.mainCleared) return;
    token += 1;
    busy = false;
    powerBlocked = false;
    farmStalled = false;
    bossBlocked = false;
    mobsClearedAfterLoss = false;
    startBossFight(true);
  }

  /** 下一關現在打得過嗎？ / Can the squad clear the next stage right now? */
  function nextStageWinnable(save: IdleSave): boolean {
    const sim = simulateCurrentStage(save, config);

    return sim !== null && sim.result.won;
  }

  /** 還刷得了嗎（刷的關也打不過就沒得刷）。 / Is farming still possible? */
  function farmUsable(save: IdleSave): boolean {
    const plan = farmPlan(save, config);

    return plan !== null && plan.won;
  }

  function scheduleAutoPush(): void {
    if (ctx.getTab() !== 'battle' || busy || playing !== null || resultView !== null) return;
    const save = ctx.getSave();
    if (!save.settings.autoPush) return;
    if (farmStalled) return;
    const info = nextStageInfo(save, config);
    if (info.mainCleared) return;
    if (info.boss && save.settings.autoBoss && !bossBlocked) return;
    busy = true;
    const myToken = ++token;
    void autoPushLoop(myToken);
  }

  function resumeAuto(): void {
    if (ctx.getTab() !== 'battle' || busy || playing !== null || resultView !== null) return;
    const save = ctx.getSave();
    const info = nextStageInfo(save, config);
    if (info.mainCleared) return;
    if (powerBlocked && !nextStageWinnable(save)) {
      /* 戰力仍然不足：維持刷小怪，等玩家回來再說。 / Still too weak: keep farming until the player returns. */
      if (farmStalled && !farmUsable(save)) return;
      farmStalled = false;
      if (save.settings.autoPush) scheduleAutoPush();

      return;
    }
    powerBlocked = false;
    if (farmStalled) {
      if (!farmUsable(save)) return;
      farmStalled = false;
    }
    const enemyMult = prestigeTotalsOf(save, config).enemyMult;
    const chapterBoss = info.bossDef ?? config.bosses.bosses.find((b) => b.chapter === info.chapter);
    const reqPower = estimateRequiredPower(info.stage, config.stages, config.balance, true, chapterBoss?.shield?.hpFactor ?? 0.32, enemyMult);
    const estWinRate = Math.min(100, Math.max(0, Math.round((squadPower(save, config) / reqPower) * 100)));
    if (info.boss && save.settings.autoBoss && !bossBlocked && bossCdRemainingSec() <= 0 && estWinRate >= 25) {
      startBossFight();

      return;
    }
    if (save.settings.autoPush) scheduleAutoPush();
  }

  /** 把一關的小怪戰整理成完整回合序列，打完每隻小怪才換關。 / Turns a stage's mob fights into a complete round sequence so every mob is cleared before advancing. */
  function buildMontage(result: StageSimResult): RoundGroup[] {
    const all: RoundGroup[] = [];
    let offset = 0;
    for (const mobResult of result.mobResults) {
      const groups = groupRounds(mobResult.events);
      for (const group of groups) all.push({ round: group.round + offset, events: group.events });
      offset += groups.length;
    }

    return all;
  }

  /** 播放小怪戰演出；結束後 resolve。 / Plays a mob skirmish and resolves when it ends. */
  async function playMontage(info: StageInfo, result: StageSimResult, myToken: number): Promise<boolean> {
    const rounds = buildMontage(result);
    if (rounds.length === 0) return myToken === token;
    const save = ctx.getSave();
    const team = teamViews(save, config);
    const savedProg = save.battleProgress;
    const resume =
      savedProg !== undefined &&
      savedProg.stage === info.stage &&
      savedProg.mobsLeft > 0 &&
      savedProg.mobsLeft < result.mobs &&
      savedProg.savedAt !== undefined &&
      Date.now() - savedProg.savedAt <= 60_000;
    const initialMobsLeft = resume ? savedProg.mobsLeft : result.mobs;
    const initialAllyHp =
      resume && savedProg.allyHp.length === team.length
        ? [...savedProg.allyHp]
        : team.map((view) => view.stats.hp);
    const initialAllyAlive =
      resume && savedProg.allyAlive.length === team.length
        ? [...savedProg.allyAlive]
        : team.map(() => true);
    const state: Playback = {
      outcome: null,
      info,
      rounds,
      index: 0,
      bossName: '',
      bossHpMax: 0,
      shieldMax: 0,
      allyNames: team.map((view) => view.character.name),
      allyAttrs: team.map((view) => view.character.attribute),
      allyMaxHp: team.map((view) => view.stats.hp),
      allyHp: initialAllyHp,
      allyEnergy: team.map((view) => Math.max(0, Math.min(100, view.stats.startEnergy))),
      allyAlive: initialAllyAlive,
      bossHp: result.mobHpMax,
      bossShield: 0,
      bossAlive: true,
      chargeLeft: null,
      chargeMax: 2,
      timer: null,
      speed: save.settings.speed,
      kind: 'mob',
      mobName: '小怪',
      mobHpMax: result.mobHpMax,
      mobsLeft: initialMobsLeft,
    };
    playback = state;
    ctx.rerender();
    await new Promise<void>((resolve) => {
      montageResolve = resolve;
      playTick();
    });

    return myToken === token;
  }

  async function autoPushLoop(myToken: number): Promise<void> {
    for (;;) {
      if (myToken !== token || ctx.getTab() !== 'battle' || playing !== null || resultView !== null) return;
      const current = ctx.getSave();
      if (!current.settings.autoPush) break;
      const info = nextStageInfo(current, config);
      if (info.mainCleared) break;
      /* 首領關且自動挑戰開著 → 交給 resumeAuto 觸發首領戰。 / Boss stage with auto-boss on: let resumeAuto start the fight. */
      if (info.boss && current.settings.autoBoss && !bossBlocked) break;
      /* 受阻（戰力不足或首領打不過，或停在首領關待命）→ 改刷已通關的關卡，資源照樣入帳。 / Blocked or waiting at boss: farm the cleared stage instead. */
      if (powerBlocked || bossBlocked || (info.boss && !current.settings.autoBoss)) {
        const plan = farmPlan(current, config);
        let targetStage = plan?.stage ?? farmStageOf(current, config);
        let sim = simulateStageAt(current, config, targetStage);
        if (plan === null || !plan.won || sim === null || !sim.result.won) {
          /* 若原刷怪關也因數值調整而打不過，往下尋找目前能穩定通關的最高關卡，避免卡死不動。 / Fall back to highest winnable stage so farming never stalls dead. */
          for (let s = targetStage - 1; s >= 1; s -= 1) {
            const candidate = simulateStageAt(current, config, s);
            if (candidate !== null && candidate.result.won) {
              targetStage = s;
              sim = candidate;
              break;
            }
          }
        }
        if (sim === null) {
          farmStalled = true;
          break;
        }
        /* 刷怪時也播小怪戰演出；資源按實際經過的時間換算，維持每分鐘產出不變。 / Farming also plays the mob skirmish; rewards follow wall-clock time so the per-minute rate stays exact. */
        const startedAt = Date.now();
        const shown = await playMontage(sim.info, sim.result, myToken);
        if (!shown || myToken !== token) return;
        ctx.commit({ ...ctx.getSave(), battleProgress: undefined }, false);
        const elapsed = Math.max(0, (Date.now() - startedAt) / 1000);
        const rewardSource = plan !== null && plan.won ? plan : null;
        if (rewardSource !== null) {
          const rate = rewardSource.seconds > 0 ? elapsed / rewardSource.seconds : 0;
          farmRemainder.gold += rewardSource.reward.gold * rate;
          farmRemainder.exp += rewardSource.reward.exp * rate;
          farmRemainder.essence += rewardSource.reward.essence * rate;
          farmRemainder.universalFragments += rewardSource.reward.universalFragments * rate;
          const gained = {
            gold: Math.floor(farmRemainder.gold),
            exp: Math.floor(farmRemainder.exp),
            essence: Math.floor(farmRemainder.essence),
            universalFragments: Math.floor(farmRemainder.universalFragments),
          };
          farmRemainder.gold -= gained.gold;
          farmRemainder.exp -= gained.exp;
          farmRemainder.essence -= gained.essence;
          farmRemainder.universalFragments -= gained.universalFragments;
          if (gained.gold + gained.exp + gained.essence + gained.universalFragments > 0) {
            const next = applyFarmReward(ctx.getSave(), { ...gained, techPoints: 0, tickets: 0, materials: 0 }, Date.now());
            ctx.commit(next, false);
          }
        }
        /* 首領每次重試換一個 seed；打得過就恢復自動挑戰。 / Boss retries roll a new seed; a win restores the auto-boss. */
        if (bossBlocked && nextStageWinnable(ctx.getSave())) {
          bossBlocked = false;
          break;
        }
        ctx.refreshChrome();
        continue;
      }
      const outcome = pushNormalStage(current, config, Date.now());
      if (outcome === null) break;
      if (!outcome.won) {
        /* 戰力不足：提示一次，然後改刷小怪（不呼叫全頁重繪，避免中斷 autoPushLoop）。 / Too weak: warn once, then farm without tearing down the loop. */
        powerBlocked = true;
        if (myToken === token) {
          ctx.commit(outcome.save, false);
          ctx.toast(t('idle.battle.blocked'));
          if (liveTitle !== null) liveTitle.textContent = t('idle.battle.powerBlocked');
          ctx.refreshChrome();
        }
        continue;
      }
      /* 推進主線：先播小怪戰演出，再更新進度。 / Advancing the main line: play the mob skirmish, then update the progress. */
      const shown = await playMontage(outcome.info, outcome.result, myToken);
      if (!shown || myToken !== token) return;
      ctx.commit({ ...outcome.save, battleProgress: undefined }, false);
      if (arenaRefs !== null) {
        arenaRefs.stageLabel.textContent = t('idle.battle.stageNum', { stage: outcome.info.stage });
      }
      if (liveTitle !== null) liveTitle.textContent = t('idle.battle.stageNum', { stage: outcome.info.stage });
      if (liveWave !== null) liveWave.textContent = t('idle.battle.wave', { done: outcome.info.stageInChapter, total: config.stages.stagesPerChapter });
      ctx.refreshChrome();
    }
    if (myToken === token) {
      busy = false;
      ctx.rerender();
    }
  }

  function buildTrack(className: string, withText = false): { track: HTMLElement; fill: HTMLElement; text: HTMLElement | null } {
    const track = el('div', `idle-track ${className}`.trim());
    const fill = el('div', 'idle-track__fill');
    track.append(fill);
    let text: HTMLElement | null = null;
    if (withText) {
      text = el('span', 'idle-track__text');
      track.append(text);
    }

    return { track, fill, text };
  }

  function buildArena(options: { info: StageInfo; mode: 'stage' | 'playback' | 'result' | 'skirmish'; visual: VisualState }): ArenaBuild {
    const { info, mode, visual } = options;
    const save = ctx.getSave();
    const team = teamViews(save, config);
    const bossDef = info.bossDef;
    const stageAttr = chapterAttribute(config, info.chapter);
    const palette = attributePalette(stageAttr);
    const { bossHpMax, shieldMax } = bossMaxima(info);

    const stage = el('div', `idle-stage idle-stage--${mode}${bossDef !== null ? ' idle-stage--boss' : ''}`);
    stage.style.setProperty('--attr-main', palette.main);
    stage.style.setProperty('--attr-soft', palette.soft);
    stage.style.setProperty('--attr-deep', palette.deep);

    const bg = el('img', 'idle-stage__bg');
    bg.src = chapterBgUrl(info.chapter);
    bg.alt = '';
    bg.decoding = 'async';
    bg.draggable = false;
    stage.append(bg, buildParticles(stageAttr, 12));

    const banner = el('div', 'idle-stage__banner');
    const stageLabel = el('span', 'idle-stage__label', info.boss ? t('idle.battle.bossStageNum', { stage: info.stage }) : t('idle.battle.stageNum', { stage: info.stage }));
    const waveLabel = el('span', 'idle-stage__wave', t('idle.battle.mobs', { count: info.mobs }));
    banner.append(stageLabel, waveLabel);
    const mainNext = nextStageInfo(save, config);
    if (!mainNext.mainCleared && info.stage < mainNext.stage) {
      banner.append(el('span', 'idle-stage__farmnote', localFarmReason(mainNext.stage, info.stage)));
    }
    liveWave = waveLabel;

    const tools = el('div', 'idle-stage__tools');
    const roundLabel = el('span', 'idle-stage__round', '');
    tools.append(buildToggle('autoPush', 'idle.battle.autoPush', 'play'), buildToggle('autoBoss', 'idle.battle.autoBoss', 'crown'));
    const nextInfo = nextStageInfo(save, config);
    const showBossBtn = mode !== 'playback' && mode !== 'result' && (mobsClearedAfterLoss || (nextInfo.boss && nextInfo.bossDef !== null));
    if (showBossBtn) {
      const bossButton = el('button', 'idle-btn idle-btn--sm idle-btn--primary idle-stage__bossbtn');
      bossButton.type = 'button';
      const cdLeft = bossCdRemainingSec();
      bossButton.disabled = cdLeft > 0;
      const bossLabel = el('span', undefined, localBossBtnText(t('idle.battle.challengeBoss'), cdLeft));
      bossButton.append(uiIcon('crown'), bossLabel);
      bossButton.addEventListener('click', challengeBossManually);
      bossBtnRef = bossButton;
      bossBtnLabelRef = bossLabel;
      tools.append(bossButton);
    }
    if (mode === 'playback' || playing !== null) {
      const skipButton = el('button', 'idle-btn idle-btn--sm idle-stage__skip', t('idle.battle.skip'));
      skipButton.type = 'button';
      skipButton.addEventListener('click', (): void => {
        const current = playback;
        if (current === null) return;
        if (current.timer !== null) window.clearTimeout(current.timer);
        finishPlayback(current);
      });
      tools.append(skipButton);
    }

    const plan = yieldPerMinute(save, config);
    const mobileYield = el('div', 'idle-battle__yieldfloat');
    const addYieldChip = (kind: 'gold' | 'exp' | 'essence' | 'fragments', value: number): void => {
      const chip = el('span', 'idle-battle__yieldchip');
      const label =
        kind === 'fragments'
          ? value >= 0.01
            ? `${(1 / value).toFixed(1)}${t('idle.battle.perMinute')}/1`
            : '—'
          : `${num(value)}/${t('idle.battle.perMinute')}`;
      chip.append(resourceIcon(kind), el('span', undefined, label));
      mobileYield.append(chip);
    };
    addYieldChip('gold', plan.gold);
    addYieldChip('exp', plan.exp);
    addYieldChip('essence', plan.essence);
    addYieldChip('fragments', plan.universalFragments);
    const hudTop = el('div', 'idle-stage__hudtop');
    const hudRow = el('div', 'idle-stage__hudrow');
    hudRow.append(banner, tools);
    hudTop.append(hudRow, mobileYield);
    stage.append(hudTop);

    let bossHud: BossHudRefs | null = null;
    if (bossDef !== null) {
      const hud = el('div', 'idle-bossbar');
      const nameRow = el('div', 'idle-bossbar__name');
      const bName = bossName(bossDef.id, bossDef.name);
      nameRow.append(attrIcon(bossDef.attribute), el('span', 'idle-bossbar__title', bName));
      const hp = buildTrack('idle-track--hp', true);
      const shield = buildTrack('idle-track--shield', true);
      shield.track.hidden = shieldMax <= 0;
      const charge = buildTrack('idle-track--charge', true);
      charge.track.hidden = true;
      hud.append(nameRow, hp.track, shield.track, charge.track);
      stage.append(hud);
      bossHud = {
        hpFill: hp.fill,
        hpText: hp.text as HTMLElement,
        shieldWrap: shield.track,
        shieldFill: shield.fill,
        shieldText: shield.text as HTMLElement,
        chargeWrap: charge.track,
        chargeFill: charge.fill,
        chargeText: charge.text as HTMLElement,
      };
    }

    const alliesHost = el('div', 'idle-stage__allies');
    const allies: AllyRefs[] = [];
    team.forEach((view: TeamMemberView, index) => {
      const hpMax = view.stats.hp;
      const hp = visual.allyHp[index] ?? hpMax;
      const energy = visual.allyEnergy[index] ?? 0;
      const unit = el('div', `idle-unit idle-unit--slot${String(index)}`);
      unit.dataset['ally'] = view.character.name;
      const pop = el('div', 'idle-unit__pop');
      const art = el('div', 'idle-unit__art');
      const shadow = el('div', 'idle-unit__shadow');
      const floatWrap = el('div', 'idle-unit__float');
      const img = el('img', 'idle-unit__sprite');
      img.src = portraitUrl(view.character.portrait);
      img.alt = charName(config, view.character.id);
      img.decoding = 'async';
      img.draggable = false;
      floatWrap.append(img);
      art.append(shadow, floatWrap);
      const plate = el('div', 'idle-unit__plate');
      plate.append(el('span', 'idle-unit__name', charName(config, view.character.id)), el('span', 'idle-unit__lv', `Lv.${String(view.owned.level)}`));
      const attrChip = el('span', 'idle-unit__attr');
      attrChip.append(attrIcon(view.character.attribute));
      attrChip.title = attrName(config, view.character.attribute);
      plate.append(attrChip);
      const bars = el('div', 'idle-unit__bars');
      const hpTrack = el('div', 'idle-unit__hp');
      const hpFill = el('div', 'idle-unit__hpfill');
      hpFill.style.width = `${String(Math.max(0, Math.min(1, hp / Math.max(1, hpMax))) * 100)}%`;
      hpTrack.append(hpFill);
      const enTrack = el('div', 'idle-unit__energy');
      const enFill = el('div', 'idle-unit__energyfill');
      enFill.style.width = `${String(Math.max(0, Math.min(100, energy)))}%`;
      enTrack.append(enFill);
      bars.append(hpTrack, enTrack);
      unit.append(pop, art, plate, bars);
      alliesHost.append(unit);
      allies.push({ name: view.character.name, unit, sprite: img, hpFill, energyFill: enFill, pop, maxHp: hpMax });
    });
    stage.append(alliesHost);

    const enemiesHost = el('div', 'idle-stage__enemies');
    let boss: BossRefs | null = null;
    const mobs: HTMLElement[] = [];
    const mobPops: HTMLElement[] = [];
    const mobHpFills: HTMLElement[] = [];
    let mobCountEl: HTMLElement | null = null;
    if (bossDef !== null) {
      const bossUnit = el('div', 'idle-boss');
      bossUnit.dataset['enemy'] = bossDef.name;
      const pop = el('div', 'idle-boss__pop');
      const art = el('div', 'idle-boss__art');
      const shadow = el('div', 'idle-boss__shadow');
      const fallback = el('div', 'idle-boss__fallback');
      fallback.hidden = true;
      fallback.append(attrIcon(bossDef.attribute));
      const floatWrap = el('div', 'idle-boss__float');
      const img = el('img', 'idle-boss__sprite');
      img.src = bossArtUrl(bossDef.id);
      img.alt = bossDef.name;
      img.decoding = 'async';
      img.draggable = false;
      img.addEventListener('error', (): void => {
        img.hidden = true;
        fallback.hidden = false;
      });
      floatWrap.append(img);
      art.append(shadow, fallback, floatWrap);
      const bName = bossName(bossDef.id, bossDef.name);
      const plate = el('div', 'idle-boss__plate');
      plate.append(attrBadge(bossDef.attribute, bName));
      bossUnit.append(pop, art, plate);
      enemiesHost.append(bossUnit);
      boss = { name: bName, unit: bossUnit, sprite: img, pop };
    } else if (mode === 'skirmish' || mode === 'result') {
      /* 小怪戰：只留一隻正在打的怪，附血條與浮動數字層。 / Mob skirmish: one mob on stage with an HP bar and a floating-number layer. */
      const slot = el('div', 'idle-mobwrap idle-mobwrap--fight');
      const pop = el('div', 'idle-mobwrap__pop');
      const mob = buildMobSprite(stageAttr, 0);
      mob.classList.add('idle-mob--fight');
      const hpBar = el('div', 'idle-mob__hp');
      const hpFill = el('div', 'idle-mob__hpfill');
      hpBar.append(hpFill);
      const mobPlate = el('div', 'idle-mob__plate');
      mobPlate.append(
        attrIcon(stageAttr),
        el('span', 'idle-mob__name', localMobName(attrName(config, stageAttr))),
        el('span', 'idle-mob__lv', `Lv.${String(info.stage)}`),
      );
      slot.append(pop, mob, hpBar, mobPlate);
      enemiesHost.append(slot);
      mobCountEl = el('div', 'idle-mobcount', `×${String(info.mobs)}`);
      enemiesHost.append(mobCountEl);
      mobs.push(mob);
      mobPops.push(pop);
      mobHpFills.push(hpFill);
    } else {
      const group = el('div', 'idle-mobgroup');
      const sprites = el('div', 'idle-mobgroup__sprites');
      const mobCount = info.mobs >= 10 ? 3 : info.mobs >= 5 ? 2 : 1;
      for (let i = 0; i < mobCount; i += 1) {
        const mob = buildMobSprite(stageAttr, i);
        mob.classList.add(`idle-mob--slot${String(i)}`);
        sprites.append(mob);
        mobs.push(mob);
      }
      const hpBar = el('div', 'idle-mob__hp');
      const hpFill = el('div', 'idle-mob__hpfill');
      hpBar.append(hpFill);
      const mobPlate = el('div', 'idle-mob__plate');
      mobPlate.append(
        attrIcon(stageAttr),
        el('span', 'idle-mob__name', localMobName(attrName(config, stageAttr))),
        el('span', 'idle-mob__lv', `Lv.${String(info.stage)}`),
      );
      mobCountEl = el('div', 'idle-mobcount', `×${String(info.mobs)}`);
      group.append(sprites, hpBar, mobPlate);
      enemiesHost.append(group, mobCountEl);
      mobHpFills.push(hpFill);
    }
    stage.append(enemiesHost);

    const bannerLayer = el('div', 'idle-stage__callouts');
    const lootPop = el('div', 'idle-stage__lootpop');
    stage.append(bannerLayer, lootPop);

    const refs: ArenaRefs = {
      stage,
      stageLabel,
      waveLabel,
      allies,
      boss,
      bossHud,
      mobs,
      mobPops,
      mobHpFills,
      mobCountEl,
      bannerLayer,
      roundLabel,
      lootPop,
      bossHpMax,
      shieldMax,
    };
    applyVisual(refs, visual);

    return { element: stage, refs };
  }

  function rewardChip(icon: HTMLElement, label: string, value: string): HTMLElement {
    const chip = el('div', 'idle-reward');
    chip.append(icon, el('span', 'idle-reward__label', label), el('span', 'idle-reward__value', value));

    return chip;
  }

  function lootChip(className: string, icon: HTMLElement, text: string): HTMLElement {
    const chip = el('div', `idle-loot ${className}`.trim());
    chip.append(icon, el('span', 'idle-loot__text', text));

    return chip;
  }

  function gearSlot(templateId: string): SlotId {
    if (config.equipment.weapons.some((entry) => entry.id === templateId)) return 'weapon';

    return config.equipment.accessories.find((entry) => entry.id === templateId)?.slot ?? 'body';
  }

  function characterPortrait(characterId: string): HTMLElement {
    const character = config.characters.characters.find((entry) => entry.id === characterId);
    if (character === undefined) return uiIcon('trophy');
    const img = el('img', 'idle-loot__portrait');
    img.src = portraitUrl(character.portrait);
    img.alt = character.name;
    img.decoding = 'async';
    img.draggable = false;

    return img;
  }

  function buildChallengeCta(): HTMLElement {
    const wrap = el('div', 'idle-cta-wrap');
    const cta = el('button', 'idle-cta');
    cta.type = 'button';
    cta.append(el('span', 'idle-cta__halo'), el('span', 'idle-cta__label', t('idle.battle.challengeBoss')));
    cta.addEventListener('click', (): void => {
      startBossFight(true);
    });
    wrap.append(cta);

    return wrap;
  }

  function buildResultOverlay(outcome: StageOutcome): HTMLElement {
    const overlay = el('div', 'idle-stage__result');
    const card = el('div', `idle-resultcard ${outcome.won ? 'idle-resultcard--win' : 'idle-resultcard--lose'}`);
    card.append(el('div', 'idle-resultcard__title', outcome.won ? t('idle.battle.victory') : t('idle.battle.defeat')));

    const reward = outcome.reward;
    const chips = el('div', 'idle-rewards');
    if (reward !== null) {
      if (reward.gold > 0) chips.append(rewardChip(resourceIcon('gold'), t('idle.res.gold'), `+${num(reward.gold)}`));
      if (reward.exp > 0) chips.append(rewardChip(resourceIcon('exp'), t('idle.res.exp'), `+${num(reward.exp)}`));
      if (reward.essence > 0) chips.append(rewardChip(resourceIcon('essence'), t('idle.res.essence'), `+${num(reward.essence)}`));
      if (reward.techPoints > 0) chips.append(rewardChip(resourceIcon('techPoints'), t('idle.res.techPoints'), `+${num(reward.techPoints)}`));
      if (reward.universalFragments > 0) chips.append(rewardChip(resourceIcon('fragments'), t('idle.res.fragments'), `+${num(reward.universalFragments)}`));
      if (reward.tickets > 0) chips.append(rewardChip(resourceIcon('tickets'), t('idle.res.tickets'), `+${num(reward.tickets)}`));
    }
    if (chips.childElementCount > 0) card.append(chips);

    const loot = el('div', 'idle-lootrow');
    if (outcome.chapterFirstClear && reward !== null) {
      loot.append(lootChip('idle-loot--chapter', uiIcon('trophy'), t('idle.battle.bossClear', { tickets: num(reward.tickets), essence: num(reward.essence) })));
    }
    for (const charId of outcome.giftedCharIds) {
      loot.append(lootChip('idle-loot--gift', characterPortrait(charId), t('idle.battle.gift', { name: charName(config, charId) })));
    }
    if (outcome.weaponTemplateId !== null) {
      loot.append(lootChip('idle-loot--gear idle-loot--gold', slotIcon('weapon'), templateName(config, outcome.weaponTemplateId)));
    }
    const drops = outcome.drops;
    if (drops !== null) {
      if (drops.accessoryTemplateId !== null) {
        loot.append(lootChip('idle-loot--gear idle-loot--violet', slotIcon(gearSlot(drops.accessoryTemplateId)), templateName(config, drops.accessoryTemplateId)));
      }
      if (drops.shardCharId !== null) {
        loot.append(lootChip('idle-loot--shard', characterPortrait(drops.shardCharId), `${charName(config, drops.shardCharId)} ${t('idle.roster.shards', { count: 1, need: config.balance.shards.shardsPerConstellation })}`));
      }
      if (drops.constellationCharId !== null) {
        loot.append(lootChip('idle-loot--constellation', characterPortrait(drops.constellationCharId), `${charName(config, drops.constellationCharId)} ${t('idle.roster.constellation', { level: '+1', max: config.balance.shards.maxConstellation })}`));
      }
    }
    if (loot.childElementCount > 0) card.append(loot);
    if (!outcome.won) {
      card.append(el('p', 'idle-muted', t('idle.battle.blocked')));
      card.append(el('p', 'idle-muted idle-resultcard__auto', t('idle.battle.dismissHint')));
    }
    if (outcome.won && ctx.getSave().settings.autoBoss) card.append(el('p', 'idle-muted idle-resultcard__auto', t('idle.battle.autoNext')));

    const button = el('button', 'idle-btn idle-btn--primary idle-resultcard__btn', outcome.won ? t('idle.battle.continue') : t('idle.battle.dismiss'));
    button.type = 'button';
    button.addEventListener('click', outcome.won ? continueFromResult : dismissResult);
    card.append(button);
    overlay.append(card);

    return overlay;
  }

  /** 受阻時舞台改顯示正在刷的小怪關。 / While blocked the stage shows the mobs being farmed. */
  function arenaInfo(save: IdleSave): StageInfo {
    const info = nextStageInfo(save, config);
    if (!bossBlocked && !powerBlocked) return info;
    const sim = simulateStageAt(save, config, farmStageOf(save, config));

    return sim === null ? info : sim.info;
  }

  function buildBar(save: ReturnType<IdleUiContext['getSave']>, info: StageInfo): HTMLElement {
    const bar = el('div', 'idle-battle__bar');
    const titleBlock = el('div', 'idle-battle__title');
    const farming = info.boss && bossBlocked;
    let titleText = info.mainCleared
      ? t('idle.battle.cleared')
      : farming
        ? t('idle.battle.farming', { stage: farmStageOf(save, config) })
        : info.boss
          ? t('idle.battle.bossStageNum', { stage: info.stage })
          : t('idle.battle.stageNum', { stage: info.stage });
    if (!info.mainCleared && (powerBlocked || farmStalled)) {
      const curPower = squadPower(save, config);
      const enemyMult = prestigeTotalsOf(save, config).enemyMult;
      const chapterBoss = info.bossDef ?? config.bosses.bosses.find((b) => b.chapter === info.chapter);
      const reqPower = estimateRequiredPower(
        info.stage,
        config.stages,
        config.balance,
        true,
        chapterBoss?.shield?.hpFactor ?? 0.32,
        enemyMult,
      );
      const winRate = Math.min(100, Math.max(0, Math.round((curPower / reqPower) * 100)));
      titleText = localPowerLine(num(curPower), num(reqPower), winRate);
    }
    const titleEl = el('h2', 'idle-screen__title idle-battle__titletext', titleText);
    titleBlock.append(titleEl);
    liveTitle = titleEl;

    bar.append(titleBlock);

    return bar;
  }

  function render(): HTMLElement {
    const save = ctx.getSave();
    const info = nextStageInfo(save, config);
    const screen = el('div', 'idle-screen idle-battle');
    liveWave = null;
    liveTitle = null;
    arenaRefs = null;

    screen.append(buildBar(save, info));

    if (playback !== null && playback.kind === 'mob') {
      const built = buildArena({ info: playback.info, mode: 'skirmish', visual: playback });
      arenaRefs = built.refs;
      applyMobVisual(built.refs, playback);
      const wrap = el('div', 'idle-stage-wrap');
      wrap.append(built.element);
      screen.append(wrap);

      return screen;
    }

    if (playing !== null && playback !== null) {
      const built = buildArena({ info: playback.info, mode: 'playback', visual: playback });
      arenaRefs = built.refs;
      const wrap = el('div', 'idle-stage-wrap');
      wrap.append(built.element);
      screen.append(wrap);
      window.setTimeout(resumeAuto, 0);

      return screen;
    }

    if (resultView !== null) {
      const visual = resultVisual ?? fallbackResultVisual(resultView);
      const built = buildArena({ info: resultView.info, mode: 'result', visual });
      arenaRefs = built.refs;
      const wrap = el('div', 'idle-stage-wrap');
      wrap.append(built.element, buildResultOverlay(resultView));
      screen.append(wrap);
      window.setTimeout(resumeAuto, 0);

      return screen;
    }

    if (info.mainCleared) {
      const card = el('div', 'idle-card idle-empty');
      appendChildren(card, el('h3', 'idle-card__title', t('idle.battle.cleared')), el('p', 'idle-muted', t('idle.battle.clearedHint')));
      screen.append(card);
      window.setTimeout(resumeAuto, 0);

      return screen;
    }

    const shown = arenaInfo(save);
    if (powerBlocked || farmStalled) {
      const hint = el('div', 'idle-card idle-battle__blocked');
      const curPower = squadPower(save, config);
      const enemyMult = prestigeTotalsOf(save, config).enemyMult;
      const chapterBoss = info.bossDef ?? config.bosses.bosses.find((b) => b.chapter === info.chapter);
      const reqPower = estimateRequiredPower(
        info.stage,
        config.stages,
        config.balance,
        true,
        chapterBoss?.shield?.hpFactor ?? 0.32,
        enemyMult,
      );
      const winRate = Math.min(100, Math.max(0, Math.round((curPower / reqPower) * 100)));
      const minRate = save.settings.minWinRate ?? 50;

      const summaryRow = el('div', 'idle-battle__blockedrow');
      summaryRow.append(
        el('span', 'idle-muted', t('idle.offline.stageVal', { stage: info.stage })),
        el('span', undefined, t('idle.battle.curPowerReq', { cur: num(curPower), req: num(reqPower) })),
        el('span', 'idle-battle__winrate', t('idle.battle.estWinRate', { rate: winRate })),
        el('span', 'idle-muted', t('idle.battle.potionsHeld', { small: potionCount(save, 'small'), medium: potionCount(save, 'medium'), large: potionCount(save, 'large') })),
      );

      const ctrlRow = el('div', 'idle-battle__blockedctrls');
      const rateLabel = el('label', 'idle-battle__ratelabel');
      rateLabel.append(el('span', 'idle-muted', t('idle.battle.minWinRate')));
      const rateSelect = el('select', 'idle-select idle-battle__rateselect');
      for (const opt of [0, 30, 50, 80, 100]) {
        const option = el('option', undefined, opt === 0 ? t('idle.battle.anyRate') : `${String(opt)}%`);
        option.value = String(opt);
        option.selected = opt === minRate;
        rateSelect.append(option);
      }
      rateSelect.addEventListener('change', (): void => {
        ctx.commit(updateSettings(ctx.getSave(), { minWinRate: Number(rateSelect.value) }), false);
      });
      rateLabel.append(rateSelect);

      const forceBtn = el('button', 'idle-btn idle-btn--sm idle-btn--primary', t('idle.battle.forceChallenge'));
      forceBtn.type = 'button';
      forceBtn.addEventListener('click', (): void => {
        powerBlocked = false;
        farmStalled = false;
        bossBlocked = false;
        if (info.boss && info.bossDef !== null) {
          startBossFight(true);
        } else {
          ctx.rerender();
          scheduleAutoPush();
        }
      });

      ctrlRow.append(rateLabel, forceBtn);
      hint.append(summaryRow, ctrlRow);
      screen.append(hint);
    }
    const built = buildArena({ info: shown, mode: 'stage', visual: fullVisual(shown) });
    arenaRefs = built.refs;
    const wrap = el('div', 'idle-stage-wrap');
    wrap.append(built.element);
    if (info.boss && info.bossDef !== null && !save.settings.autoBoss && !bossBlocked) wrap.append(buildChallengeCta());
    screen.append(wrap);
    window.setTimeout(resumeAuto, 0);

    return screen;
  }

  return {
    render,
    onShow(): void {
      token += 1;
      busy = false;
      window.setTimeout(resumeAuto, 0);
    },
    onHide(): void {
      token += 1;
      busy = false;
      clearAutoTimer();
      if (playback !== null) {
        if (playback.timer !== null) window.clearTimeout(playback.timer);
        const current = playback;
        playback = null;
        playing = null;
        if (current.kind === 'mob') {
          const resolve = montageResolve;
          montageResolve = null;
          if (resolve !== null) resolve();

          return;
        }
        const outcome = current.outcome;
        if (outcome === null) return;
        resultView = outcome;
        resultVisual = visualFromPlayback(current, outcome.won);
        ctx.commit(outcome.save, false);
      }
    },
  };
}
