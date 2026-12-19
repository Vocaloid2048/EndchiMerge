/**
 * 戰鬥畫面：自動推普通關、首領戰逐回合播放、速度／跳過與戰利品結算。
 * Battle screen: auto-push normal stages, round-by-round boss playback, speed/skip and loot summary.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import type { BattleEvent } from '../../core/combat';
import { bossStatsForStage } from '../../core/offline';
import {
  challengeBossStage,
  nextStageInfo,
  prestigeTotalsOf,
  pushNormalStage,
  teamViews,
  updateSettings,
  type StageInfo,
  type StageOutcome,
  type TeamMemberView,
} from '../../core/player';
import type { IdleUiContext } from '../context';
import { attrName, charName, num, pct, portraitUrl, templateName } from '../format';

export interface BattleController {
  render(): HTMLElement;
  onShow(): void;
  onHide(): void;
}

interface RoundGroup {
  readonly round: number;
  readonly events: BattleEvent[];
}

interface Playback {
  readonly outcome: StageOutcome;
  readonly info: StageInfo;
  readonly rounds: RoundGroup[];
  index: number;
  readonly bossName: string;
  readonly bossHpMax: number;
  readonly shieldMax: number;
  bossHp: number;
  shield: number;
  readonly allyNames: readonly string[];
  readonly allyMaxHp: readonly number[];
  readonly allyHp: number[];
  readonly allyEnergy: number[];
  chargeLeft: number | null;
  timer: number | null;
}

interface ArenaRefs {
  bossHpFill: HTMLElement;
  bossHpText: HTMLElement;
  shieldWrap: HTMLElement | null;
  shieldFill: HTMLElement | null;
  shieldText: HTMLElement | null;
  chargeLabel: HTMLElement;
  roundLabel: HTMLElement;
  allyHpFills: HTMLElement[];
  allyEnergyFills: HTMLElement[];
  logList: HTMLElement;
  popup: HTMLElement;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function reducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function groupRounds(events: readonly BattleEvent[]): RoundGroup[] {
  const groups: RoundGroup[] = [];

  for (const event of events) {
    const last = groups[groups.length - 1];
    if (last !== undefined && last.round === event.round) last.events.push(event);
    else groups.push({ round: event.round, events: [event] });
  }

  return groups;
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
  let arenaRefs: ArenaRefs | null = null;
  let lines: string[] = [];
  let liveLog: HTMLElement | null = null;
  let liveWave: HTMLElement | null = null;

  function fmtRewardText(reward: StageOutcome['reward']): string {
    if (reward === null) return '';
    const parts: string[] = [];
    if (reward.gold > 0) parts.push(`${t('idle.res.gold')} +${num(reward.gold)}`);
    if (reward.exp > 0) parts.push(`${t('idle.res.exp')} +${num(reward.exp)}`);
    if (reward.essence > 0) parts.push(`${t('idle.res.essence')} +${num(reward.essence)}`);
    if (reward.techPoints > 0) parts.push(`${t('idle.res.techPoints')} +${num(reward.techPoints)}`);
    if (reward.universalFragments > 0) parts.push(`${t('idle.res.fragments')} +${num(reward.universalFragments)}`);
    if (reward.tickets > 0) parts.push(`${t('idle.res.tickets')} +${num(reward.tickets)}`);

    return parts.join('、');
  }

  function normalStepLine(outcome: StageOutcome): string {
    const reward = outcome.reward;
    if (reward === null) return '';
    const extras: string[] = [];
    if (reward.essence > 0) extras.push(`${t('idle.res.essence')} +${num(reward.essence)}`);
    if (reward.universalFragments > 0) extras.push(`${t('idle.res.fragments')} +${num(reward.universalFragments)}`);
    if (extras.length > 0) {
      return t('idle.battle.stageWinMore', {
        stage: outcome.info.stage,
        gold: num(reward.gold),
        exp: num(reward.exp),
        essence: num(reward.essence),
        fragments: num(reward.universalFragments),
      });
    }

    return t('idle.battle.stageWin', { stage: outcome.info.stage, gold: num(reward.gold), exp: num(reward.exp) });
  }

  function appendLog(text: string): void {
    if (text === '') return;
    lines.push(text);
    if (lines.length > 80) lines = lines.slice(lines.length - 80);
    if (liveLog !== null) {
      const row = el('div', 'idle-log__line', text);
      liveLog.append(row);
      liveLog.scrollTop = liveLog.scrollHeight;
    }
  }

  function bossLine(event: BattleEvent): string {
    const amount = num(event.amount ?? 0);
    const actor = event.actor ?? '';
    const target = event.target ?? '';

    switch (event.type) {
      case 'action':
        return t('idle.log.action', { actor, skill: event.skill ?? '' });
      case 'damage':
        return event.note === 'shield'
          ? t('idle.log.damageShield', { actor, target, amount })
          : t('idle.log.damage', { actor, target, amount });
      case 'heal':
        return t('idle.log.heal', { actor, target, amount });
      case 'shieldBreak':
        return t('idle.log.shieldBreak', { target });
      case 'interrupt':
        return t('idle.log.interrupt', { target });
      case 'charge':
        return t('idle.log.charge', { actor, rounds: String(event.amount ?? 0) });
      case 'immune':
        return t('idle.log.immune', { target });
      case 'death':
        return t('idle.log.death', { target });
      case 'summon':
        return t('idle.log.summon', { actor, count: String(event.amount ?? 0) });
      case 'dot':
        return t('idle.log.dot', { target, amount });
      case 'shield':
        return `${actor} → ${target} +${amount}`;
      case 'status':
        return t('idle.log.status', { target, stat: event.note ?? event.skill ?? '' });
      default:
        return `${actor} → ${target} ${amount}`;
    }
  }

  function preparePlayback(outcome: StageOutcome): Playback | null {
    const bossResult = outcome.result.bossResult;
    const info = outcome.info;
    if (bossResult === null || info.bossDef === null) return null;
    const save = ctx.getSave();
    const team = teamViews(save, config);
    const prestige = prestigeTotalsOf(save, config);
    const stats = bossStatsForStage(info.stage, config.stages, config.balance, prestige.enemyMult);
    const shieldMax = info.bossDef.shield === null ? 0 : stats.hp * info.bossDef.shield.hpFactor;

    return {
      outcome,
      info,
      rounds: groupRounds(bossResult.events),
      index: 0,
      bossName: info.bossDef.name,
      bossHpMax: stats.hp,
      shieldMax,
      bossHp: stats.hp,
      shield: shieldMax,
      allyNames: team.map((view) => view.character.name),
      allyMaxHp: team.map((view) => view.stats.hp),
      allyHp: team.map((view) => view.stats.hp),
      allyEnergy: team.map(() => 0),
      chargeLeft: null,
      timer: null,
    };
  }

  function applyRound(state: Playback, group: RoundGroup): { popup: string | null } {
    let popup: string | null = null;
    let chargeSet = false;

    for (const event of group.events) {
      const actor = event.actor ?? '';
      const target = event.target ?? '';
      const amount = event.amount ?? 0;

      switch (event.type) {
        case 'action': {
          const allyIndex = state.allyNames.indexOf(actor);
          if (allyIndex >= 0) state.allyEnergy[allyIndex] = Math.min(100, (state.allyEnergy[allyIndex] ?? 0) + 50);
          break;
        }
        case 'damage': {
          const allyTarget = state.allyNames.indexOf(target);
          if (allyTarget >= 0 && actor !== '') {
            state.allyHp[allyTarget] = Math.max(0, (state.allyHp[allyTarget] ?? 0) - amount);
          } else if (target === state.bossName) {
            if (event.note === 'shield') state.shield = Math.max(0, state.shield - amount);
            else state.bossHp = Math.max(0, state.bossHp - amount);
          }
          if (popup === null && event.note !== 'shield' && actor !== '') popup = `-${num(amount)}`;
          break;
        }
        case 'dot': {
          if (event.actor === undefined && target === state.bossName) state.bossHp = Math.max(0, state.bossHp - amount);
          if (popup === null && event.actor === undefined) popup = `-${num(amount)}`;
          break;
        }
        case 'heal': {
          const allyTarget = state.allyNames.indexOf(target);
          if (allyTarget >= 0) state.allyHp[allyTarget] = Math.min(state.allyMaxHp[allyTarget] ?? 0, (state.allyHp[allyTarget] ?? 0) + amount);
          break;
        }
        case 'shieldBreak':
          state.shield = 0;
          break;
        case 'interrupt':
          state.chargeLeft = null;
          popup = t('idle.battle.interrupted');
          break;
        case 'charge':
          state.chargeLeft = event.amount ?? 2;
          chargeSet = true;
          break;
        default:
          break;
      }
    }
    if (!chargeSet && state.chargeLeft !== null) {
      state.chargeLeft = Math.max(0, state.chargeLeft - 1);
      if (state.chargeLeft === 0) state.chargeLeft = null;
    }

    return { popup };
  }

  function paintArena(state: Playback, popup: string | null, round: number): void {
    const refs = arenaRefs;
    if (refs === null) return;
    refs.bossHpFill.style.width = `${String(Math.max(0, Math.min(100, (state.bossHp / Math.max(1, state.bossHpMax)) * 100)))}%`;
    refs.bossHpText.textContent = `${num(state.bossHp)} / ${num(state.bossHpMax)}`;
    if (refs.shieldWrap !== null && refs.shieldFill !== null && refs.shieldText !== null) {
      refs.shieldWrap.hidden = state.shieldMax <= 0 || state.shield <= 0;
      refs.shieldFill.style.width = `${String(Math.max(0, Math.min(100, (state.shield / Math.max(1, state.shieldMax)) * 100)))}%`;
      refs.shieldText.textContent = `${t('idle.battle.shieldLabel')} ${num(state.shield)}`;
    }
    refs.chargeLabel.hidden = state.chargeLeft === null;
    refs.chargeLabel.textContent = state.chargeLeft === null ? '' : t('idle.battle.chargeRound', { rounds: state.chargeLeft });
    refs.roundLabel.textContent = t('idle.battle.round', { round });
    state.allyHp.forEach((hp, index) => {
      const fill = refs.allyHpFills[index];
      if (fill !== undefined) fill.style.width = `${String(Math.max(0, Math.min(100, (hp / Math.max(1, state.allyMaxHp[index] ?? 1)) * 100)))}%`;
    });
    state.allyEnergy.forEach((energy, index) => {
      const fill = refs.allyEnergyFills[index];
      if (fill !== undefined) fill.style.width = `${String(Math.max(0, Math.min(100, energy)))}%`;
    });
    if (popup !== null) {
      refs.popup.textContent = popup;
      refs.popup.classList.remove('idle-popup--show');
      void refs.popup.offsetWidth;
      refs.popup.classList.add('idle-popup--show');
    }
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
    const { popup } = applyRound(state, group);

    for (const event of group.events) appendLog(`[${String(group.round)}] ${bossLine(event)}`);
    paintArena(state, popup, group.round);

    const speed = ctx.getSave().settings.speed;
    state.timer = window.setTimeout(() => {
      if (playback === state) playTick();
    }, 460 / speed);
  }

  function finishPlayback(state: Playback): void {
    if (state.timer !== null) window.clearTimeout(state.timer);
    if (playback === state) playback = null;
    finishFight(state.outcome);
  }

  function finishFight(outcome: StageOutcome): void {
    if (playback !== null && playback.timer !== null) window.clearTimeout(playback.timer);
    playback = null;
    playing = null;
    resultView = outcome;
    ctx.commit(outcome.save);
  }

  function startBossFight(): void {
    if (playing !== null || busy) return;
    const save = ctx.getSave();
    const outcome = challengeBossStage(save, config, Date.now());
    if (outcome === null) return;
    token += 1;
    busy = false;
    resultView = null;
    lines = [];
    const bossResult = outcome.result.bossResult;
    const animate = outcome.won && bossResult !== null && bossResult.events.length > 0 && !save.settings.skipBattle && !reducedMotion();
    if (!animate) {
      finishFight(outcome);
      return;
    }
    const prepared = preparePlayback(outcome);
    if (prepared === null) {
      finishFight(outcome);
      return;
    }
    playing = outcome;
    playback = prepared;
    ctx.rerender();
    playTick();
  }

  function continueFromResult(): void {
    const outcome = resultView;
    resultView = null;
    if (outcome !== null && !outcome.won) {
      ctx.rerender();
      startBossFight();
      return;
    }
    ctx.rerender();
    scheduleAutoPush();
  }

  function scheduleAutoPush(): void {
    if (ctx.getTab() !== 'battle' || busy || playing !== null || resultView !== null) return;
    const info = nextStageInfo(ctx.getSave(), config);
    if (info.mainCleared || info.boss) return;
    busy = true;
    const myToken = ++token;
    void autoPushLoop(myToken);
  }

  async function autoPushLoop(myToken: number): Promise<void> {
    for (;;) {
      if (myToken !== token || ctx.getTab() !== 'battle' || playing !== null || resultView !== null) return;
      const current = ctx.getSave();
      const info = nextStageInfo(current, config);
      if (info.mainCleared || info.boss) break;
      const outcome = pushNormalStage(current, config, Date.now());
      if (outcome === null) break;
      if (!outcome.won) {
        if (myToken === token) {
          busy = false;
          ctx.commit(outcome.save);
          ctx.toast(t('idle.battle.blocked'));
        }
        return;
      }
      ctx.commit(outcome.save, false);
      appendLog(normalStepLine(outcome));
      if (outcome.chapterFirstClear && outcome.reward !== null) {
        appendLog(t('idle.battle.bossClear', { tickets: num(outcome.reward.tickets), essence: num(outcome.reward.essence) }));
      }
      if (liveWave !== null) liveWave.textContent = t('idle.battle.wave', { done: outcome.info.stageInChapter, total: config.stages.stagesPerChapter });
      ctx.refreshChrome();
      if (ctx.getSave().settings.skipBattle) continue;
      await wait(300);
    }
    if (myToken === token) {
      busy = false;
      ctx.rerender();
    }
  }

  function buildBar(className: string, extraClass = ''): { wrap: HTMLElement; fill: HTMLElement } {
    const wrap = el('div', `${className} ${extraClass}`.trim());
    const fill = el('div', 'idle-bar__fill');
    wrap.append(fill);

    return { wrap, fill };
  }

  function buildArena(save: ReturnType<IdleUiContext['getSave']>, info: StageInfo, state: Playback): { element: HTMLElement; refs: ArenaRefs } {
    const arena = el('div', 'idle-arena');
    const bossDef = info.bossDef;
    const enemySide = el('div', 'idle-arena__enemy');
    const emblem = el('div', 'idle-emblem', bossDef === null ? '' : attrName(config, bossDef.attribute));
    const bossName = el('div', 'idle-arena__bossname', bossDef?.name ?? '');

    const hpBar = buildBar('idle-bar', 'idle-bar--boss');
    hpBar.wrap.classList.add('idle-boss-hp');
    const hpText = el('div', 'idle-bar__text');
    hpBar.wrap.append(hpText);

    const shieldBar = buildBar('idle-bar', 'idle-bar--shield');
    const shieldText = el('div', 'idle-bar__text');
    shieldBar.wrap.append(shieldText);

    let shieldWrap: HTMLElement | null = shieldBar.wrap;
    let shieldFill: HTMLElement | null = shieldBar.fill;
    let shieldTextRef: HTMLElement | null = shieldText;
    if (state.shieldMax <= 0) {
      shieldWrap.hidden = true;
    }

    const chargeLabel = el('div', 'idle-charge');
    chargeLabel.hidden = true;
    const roundLabel = el('div', 'idle-muted idle-round');
    const popup = el('div', 'idle-popup');

    appendChildren(enemySide, emblem, bossName, hpBar.wrap, shieldBar.wrap, chargeLabel, roundLabel, popup);

    const allySide = el('div', 'idle-arena__allies');
    const team = teamViews(save, config);
    const allyHpFills: HTMLElement[] = [];
    const allyEnergyFills: HTMLElement[] = [];

    team.forEach((view: TeamMemberView, index) => {
      const card = el('div', 'idle-ally');
      const img = el('img', 'idle-portrait');
      img.src = portraitUrl(view.character.portrait);
      img.alt = view.character.name;
      img.decoding = 'async';
      img.draggable = false;
      const name = el('div', 'idle-ally__name', view.character.name);
      const meta = el('div', 'idle-ally__meta', `${attrName(config, view.character.attribute)} · ${pct(view.stats.critRate, 0)}`);
      const hp = buildBar('idle-bar', 'idle-bar--ally');
      const energy = buildBar('idle-bar', 'idle-bar--energy');
      allyHpFills.push(hp.fill);
      allyEnergyFills.push(energy.fill);
      const hpRatio = (state.allyHp[index] ?? 1) / Math.max(1, state.allyMaxHp[index] ?? 1);
      hp.fill.style.width = `${String(Math.max(0, Math.min(100, hpRatio * 100)))}%`;
      energy.fill.style.width = '0%';
      appendChildren(card, img, name, meta, hp.wrap, energy.wrap);
      allySide.append(card);
    });

    const logTitle = el('div', 'idle-arena__logtitle', t('idle.battle.log'));
    const logList = el('div', 'idle-log');
    const logCard = el('div', 'idle-logcard');
    appendChildren(logCard, logTitle, logList);

    const skip = el('button', 'idle-btn idle-btn--sm idle-arena__skip', t('idle.battle.skip'));
    skip.type = 'button';
    skip.addEventListener('click', (): void => {
      const current = playback;
      if (current !== null) {
        if (current.timer !== null) window.clearTimeout(current.timer);
        finishPlayback(current);
      }
    });
    enemySide.append(skip);

    appendChildren(arena, enemySide, allySide, logCard);
    paintArena(state, null, state.rounds[0]?.round ?? 1);

    return {
      element: arena,
      refs: {
        bossHpFill: hpBar.fill,
        bossHpText: hpText,
        shieldWrap,
        shieldFill,
        shieldText: shieldTextRef,
        chargeLabel,
        roundLabel,
        allyHpFills,
        allyEnergyFills,
        logList,
        popup,
      },
    };
  }

  function buildSquadCard(save: ReturnType<IdleUiContext['getSave']>): HTMLElement {
    const card = el('div', 'idle-card');
    card.append(el('h3', 'idle-card__title', t('idle.battle.teamTitle')));
    const team = teamViews(save, config);
    if (team.length === 0) {
      card.append(el('p', 'idle-muted', t('idle.battle.noTeam')));

      return card;
    }
    const grid = el('div', 'idle-squad');
    for (const view of team) {
      const unit = el('div', 'idle-squad__unit');
      const img = el('img', 'idle-portrait');
      img.src = portraitUrl(view.character.portrait);
      img.alt = view.character.name;
      img.decoding = 'async';
      img.draggable = false;
      appendChildren(
        unit,
        img,
        el('div', 'idle-squad__name', view.character.name),
        el('div', 'idle-squad__meta', `${t('idle.roster.levelLabel', { level: view.owned.level, cap: view.owned.breakthrough * 10 + 10 })} · ${attrName(config, view.character.attribute)}`),
        el('div', 'idle-squad__meta', `${t('idle.stat.atk')} ${num(view.stats.atk)} · ${t('idle.stat.hp')} ${num(view.stats.hp)}`),
      );
      grid.append(unit);
    }
    card.append(grid);

    return card;
  }

  function buildStageCard(info: StageInfo): HTMLElement {
    const card = el('div', 'idle-card idle-stagecard');
    card.append(el('h3', 'idle-card__title', info.boss ? t('idle.battle.bossStage', { chapter: info.chapter }) : t('idle.battle.chapter', { chapter: info.chapter, stage: info.stage })));

    if (info.boss && info.bossDef !== null) {
      const enemyRow = el('div', 'idle-stagecard__boss');
      enemyRow.append(el('div', 'idle-emblem', attrName(config, info.bossDef.attribute)));
      const text = el('div', 'idle-stagecard__bosstext');
      text.append(
        el('div', 'idle-stagecard__bossname', info.bossDef.name),
        el('div', 'idle-muted', `${attrName(config, info.bossDef.attribute)} · ${t('idle.battle.mobs', { count: info.mobs })}`),
      );
      if (info.bossDef.shield !== null) {
        text.append(el('div', 'idle-muted', `${t('idle.battle.shieldLabel')}：${info.bossDef.shield.attributes.map((id) => attrName(config, id)).join('／')}`));
      }
      enemyRow.append(text);
      card.append(enemyRow);
      const button = el('button', 'idle-btn idle-btn--primary', t('idle.battle.challengeBoss'));
      button.type = 'button';
      button.addEventListener('click', startBossFight);
      card.append(button);

      return card;
    }

    const wave = el('p', 'idle-muted', t('idle.battle.mobs', { count: info.mobs }));
    liveWave = el('p', 'idle-muted', busy ? t('idle.battle.auto') : '');
    card.append(wave, liveWave);
    const tip = el('p', 'idle-muted idle-tip', t('idle.battle.tip'));
    card.append(tip);

    return card;
  }

  function dropLines(outcome: StageOutcome): string[] {
    const result: string[] = [];
    const reward = outcome.reward;
    if (reward !== null && outcome.chapterFirstClear) {
      result.push(t('idle.battle.bossClear', { tickets: num(reward.tickets), essence: num(reward.essence) }));
    }
    if (outcome.weaponTemplateId !== null) {
      result.push(`${t('idle.gear.slot.weapon')}：${templateName(config, outcome.weaponTemplateId)}`);
    }
    const drops = outcome.drops;
    if (drops !== null) {
      if (drops.accessoryTemplateId !== null) {
        result.push(`${t('idle.nav.gear')}：${templateName(config, drops.accessoryTemplateId)}`);
      }
      if (drops.shardCharId !== null) {
        result.push(`${charName(config, drops.shardCharId)} ${t('idle.roster.shards', { count: 1, need: config.balance.shards.shardsPerConstellation })}`);
      }
      if (drops.constellationCharId !== null) {
        result.push(`${t('idle.roster.constellation', { level: '+1', max: config.balance.shards.maxConstellation })}：${charName(config, drops.constellationCharId)}`);
      }
    }

    return result;
  }

  function buildResultCard(outcome: StageOutcome): HTMLElement {
    const card = el('div', outcome.won ? 'idle-card idle-result idle-result--win' : 'idle-card idle-result idle-result--lose');
    const bossName = outcome.info.bossDef?.name ?? '';
    card.append(el('h3', 'idle-result__title', `${outcome.won ? t('idle.battle.victory') : t('idle.battle.defeat')} · ${bossName}`));
    const rewardText = fmtRewardText(outcome.reward);
    if (rewardText !== '') card.append(el('p', 'idle-result__line', `${t('idle.battle.rewards')}：${rewardText}`));
    for (const line of dropLines(outcome)) card.append(el('p', 'idle-result__line', line));
    if (!outcome.won) card.append(el('p', 'idle-muted', t('idle.battle.blocked')));
    const button = el('button', 'idle-btn idle-btn--primary', outcome.won ? t('idle.battle.continue') : t('idle.battle.retry'));
    button.type = 'button';
    button.addEventListener('click', continueFromResult);
    card.append(button);

    return card;
  }

  function buildLogCard(): HTMLElement {
    const card = el('div', 'idle-card');
    card.append(el('h3', 'idle-card__title', t('idle.battle.log')));
    const list = el('div', 'idle-log idle-log--main');
    for (const line of lines) list.append(el('div', 'idle-log__line', line));
    liveLog = list;
    card.append(list);

    return card;
  }

  function render(): HTMLElement {
    const save = ctx.getSave();
    const info = nextStageInfo(save, config);
    const screen = el('div', 'idle-screen idle-battle');
    liveLog = null;
    liveWave = null;
    const total = config.stages.chapters * config.stages.stagesPerChapter;

    const head = el('div', 'idle-screen__head');
    const titleText = info.mainCleared
      ? t('idle.battle.cleared')
      : info.boss
        ? t('idle.battle.bossStage', { chapter: info.chapter })
        : t('idle.battle.chapter', { chapter: info.chapter, stage: info.stage });
    appendChildren(head, el('h2', 'idle-screen__title', titleText), el('span', 'idle-muted', t('idle.battle.progress', { cleared: save.progress.highestCleared, total })));

    if (playing === null) {
      const controls = el('div', 'idle-row');
      const speedButton = el('button', 'idle-btn idle-btn--sm', t('idle.battle.speed', { speed: save.settings.speed }));
      speedButton.type = 'button';
      speedButton.addEventListener('click', (): void => {
        const current = ctx.getSave().settings.speed;
        const next = (current === 1 ? 2 : current === 2 ? 3 : 1) as 1 | 2 | 3;
        ctx.commit(updateSettings(ctx.getSave(), { speed: next }));
      });
      const skipButton = el('button', save.settings.skipBattle ? 'idle-btn idle-btn--sm idle-btn--on' : 'idle-btn idle-btn--sm', t('idle.more.skip'));
      skipButton.type = 'button';
      skipButton.addEventListener('click', (): void => {
        ctx.commit(updateSettings(ctx.getSave(), { skipBattle: !ctx.getSave().settings.skipBattle }));
      });
      appendChildren(controls, speedButton, skipButton);
      head.append(controls);
    }
    screen.append(head);

    if (playing !== null && playback !== null) {
      const { element, refs } = buildArena(save, playing.info, playback);
      arenaRefs = refs;
      liveLog = refs.logList;
      for (const line of lines) refs.logList.append(el('div', 'idle-log__line', line));
      screen.append(element);

      return screen;
    }

    if (resultView !== null) {
      screen.append(buildResultCard(resultView));
      if (lines.length > 0) screen.append(buildLogCard());

      return screen;
    }

    if (info.mainCleared) {
      const card = el('div', 'idle-card idle-empty');
      appendChildren(card, el('h3', 'idle-card__title', t('idle.battle.cleared')), el('p', 'idle-muted', t('idle.battle.clearedHint')));
      screen.append(card, buildSquadCard(save));

      return screen;
    }

    screen.append(buildStageCard(info), buildSquadCard(save));
    if (lines.length > 0) screen.append(buildLogCard());

    return screen;
  }

  return {
    render,
    onShow(): void {
      token += 1;
      busy = false;
      scheduleAutoPush();
    },
    onHide(): void {
      token += 1;
      busy = false;
      if (playback !== null) {
        if (playback.timer !== null) window.clearTimeout(playback.timer);
        const current = playback;
        playback = null;
        playing = null;
        resultView = current.outcome;
        ctx.commit(current.outcome.save, false);
      }
    },
  };
}
