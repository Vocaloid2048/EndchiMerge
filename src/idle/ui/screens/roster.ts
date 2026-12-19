/**
 * 角色畫面：擁有清單、出戰隊伍編排、數值技能與升級／突破／命座操作。
 * Roster screen: owned list, squad slots, stats and skills, plus level-up, breakthrough and constellation actions.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import {
  breakthroughCharacterOnce,
  levelUpCharacterBy,
  memberView,
  setTeamSlot,
  TEAM_SIZE,
  useUniversalOn,
  type IdleSave,
} from '../../core/player';
import { breakthroughCost, characterLevelCost, levelCap } from '../../core/progression';
import type { CombatStats } from '../../core/stats';
import type { CharacterDef, OwnedCharacter, StatMod } from '../../core/types';
import type { IdleConfig } from '../../data/config';
import type { IdleUiContext } from '../context';
import { attrName, modsText, num, pct, portraitUrl, rarityClass, skillName, stars } from '../format';

let selectedId: string | null = null;
let selectedSlot = 0;

function statRows(stats: CombatStats): { key: string; value: string }[] {
  return [
    { key: 'atk', value: num(stats.atk) },
    { key: 'hp', value: num(stats.hp) },
    { key: 'def', value: num(stats.def) },
    { key: 'atkSpeed', value: num(stats.atkSpeed) },
    { key: 'skillDmg', value: pct(stats.skillDmg) },
    { key: 'ultCharge', value: pct(stats.ultCharge, 0) },
    { key: 'critRate', value: pct(stats.critRate, 0) },
    { key: 'critDamage', value: pct(stats.critDamage, 0) },
    { key: 'healBonus', value: pct(stats.healBonus) },
    { key: 'breakBonus', value: pct(stats.breakBonus) },
    { key: 'startEnergy', value: num(stats.startEnergy) },
    { key: 'cooldownReduce', value: num(stats.cooldownReduce) },
    { key: 'offlineBonus', value: pct(stats.offlineBonus) },
    { key: 'dropBonus', value: pct(stats.dropBonus) },
  ];
}

function portrait(config: IdleConfig, character: CharacterDef, className = 'idle-portrait'): HTMLImageElement {
  const img = el('img', className);
  img.src = portraitUrl(character.portrait);
  img.alt = character.name;
  img.decoding = 'async';
  img.draggable = false;
  void config;

  return img;
}

function buildCharacterRow(ctx: IdleUiContext, character: CharacterDef, owned: OwnedCharacter): HTMLElement {
  const config = ctx.config;
  const row = el('div', `idle-char${selectedId === character.id ? ' idle-char--selected' : ''}`);
  const main = el('button', 'idle-char__main');
  main.type = 'button';
  appendChildren(
    main,
    portrait(config, character),
    el('span', `idle-char__name ${rarityClass(character.rarity)}`, `${character.name} ${stars(character.rarity)}`),
    el('span', 'idle-muted', `${attrName(config, character.attribute)} · Lv.${String(owned.level)} · ${t('idle.roster.constellation', { level: owned.constellation, max: config.balance.shards.maxConstellation })}`),
  );
  main.addEventListener('click', (): void => {
    selectedId = character.id;
    ctx.rerender();
  });
  const deploy = el('button', 'idle-btn idle-btn--sm', t('idle.roster.deploy'));
  deploy.type = 'button';
  deploy.addEventListener('click', (event): void => {
    event.stopPropagation();
    const next = setTeamSlot(ctx.getSave(), selectedSlot, character.id);
    if (next !== null) ctx.commit(next);
  });
  appendChildren(row, main, deploy);

  return row;
}

function buildTeamStrip(ctx: IdleUiContext, save: IdleSave): HTMLElement {
  const config = ctx.config;
  const strip = el('div', 'idle-card');
  strip.append(el('h3', 'idle-card__title', t('idle.roster.team')));
  const row = el('div', 'idle-team');
  for (let slot = 0; slot < TEAM_SIZE; slot += 1) {
    const charId = save.team[slot];
    const character = charId === undefined ? undefined : config.characters.characters.find((entry) => entry.id === charId);
    const button = el('button', `idle-team__slot${selectedSlot === slot ? ' idle-team__slot--selected' : ''}`);
    button.type = 'button';
    button.append(el('span', 'idle-team__index', t('idle.roster.slot', { slot: slot + 1 })));
    if (character !== undefined) {
      button.append(portrait(config, character, 'idle-portrait idle-portrait--sm'), el('span', 'idle-team__name', character.name));
    }
    button.addEventListener('click', (): void => {
      selectedSlot = slot;
      if (charId !== undefined) selectedId = charId;
      ctx.rerender();
    });
    row.append(button);
  }
  strip.append(row);

  return strip;
}

function buildDetail(ctx: IdleUiContext, save: IdleSave, charId: string): HTMLElement {
  const config = ctx.config;
  const balance = config.balance;
  const view = memberView(save, config, charId);
  const card = el('div', 'idle-card idle-detail');
  if (view === null) {
    card.append(el('p', 'idle-muted', t('idle.roster.empty')));

    return card;
  }
  const character = view.character;
  const owned = view.owned;
  const cap = levelCap(owned.breakthrough, balance.growth);
  const atCap = owned.level >= cap;
  const canBreak = owned.breakthrough < balance.growth.maxBreakthrough;

  const head = el('div', 'idle-detail__head');
  appendChildren(
    head,
    portrait(config, character, 'idle-portrait idle-portrait--lg'),
    el('div', 'idle-detail__titles'),
  );
  const titles = head.lastElementChild as HTMLElement;
  appendChildren(
    titles,
    el('div', `idle-detail__name ${rarityClass(character.rarity)}`, `${character.name} ${stars(character.rarity)}`),
    el('div', 'idle-muted', attrName(config, character.attribute)),
    el('div', 'idle-muted', t('idle.roster.levelLabel', { level: owned.level, cap })),
    el('div', 'idle-muted', t('idle.roster.breakthroughLabel', { bt: owned.breakthrough })),
    el('div', 'idle-muted', t('idle.roster.constellation', { level: owned.constellation, max: balance.shards.maxConstellation })),
    el('div', 'idle-muted', t('idle.roster.shards', { count: save.ledger.shards[charId] ?? 0, need: balance.shards.shardsPerConstellation })),
  );
  card.append(head);

  const deploy = el('button', 'idle-btn idle-btn--primary', t('idle.roster.deploy'));
  deploy.type = 'button';
  deploy.addEventListener('click', (): void => {
    const next = setTeamSlot(ctx.getSave(), selectedSlot, charId);
    if (next !== null) ctx.commit(next);
  });
  card.append(deploy);

  const statsTitle = el('h4', 'idle-subtitle', t('idle.roster.stats'));
  const statsGrid = el('div', 'idle-stats');
  for (const row of statRows(view.stats)) {
    const cell = el('div', 'idle-stats__cell');
    appendChildren(cell, el('span', 'idle-muted', t(`idle.stat.${row.key}` as Parameters<typeof t>[0])), el('span', 'idle-stats__value', row.value));
    statsGrid.append(cell);
  }
  card.append(statsTitle, statsGrid);

  const skillsTitle = el('h4', 'idle-subtitle', t('idle.roster.skills'));
  const skills = el('div', 'idle-skills');
  const passiveMods: readonly StatMod[] = character.passive.mods;
  const addSkill = (label: string, name: string, note: string): void => {
    const row = el('div', 'idle-skills__row');
    appendChildren(row, el('span', 'idle-chip', label), el('span', 'idle-skills__name', name), el('span', 'idle-muted', note));
    skills.append(row);
  };
  addSkill(t('idle.roster.activeSkill'), skillName(config, character.activeSkillId), '');
  addSkill(t('idle.roster.ultimateSkill'), skillName(config, character.ultimateSkillId), '');
  addSkill(t('idle.roster.passive'), character.passive.name, modsText(passiveMods));
  card.append(skillsTitle, skills);

  const actions = el('div', 'idle-actions');
  const levelCost = characterLevelCost(owned.level, balance);
  const levelUp = el('button', 'idle-btn', `${t('idle.roster.levelUp')}（${t('idle.roster.cost', { gold: num(levelCost.gold), exp: num(levelCost.exp) })}）`);
  levelUp.type = 'button';
  levelUp.disabled = atCap || save.wallet.gold < levelCost.gold || save.wallet.exp < levelCost.exp;
  levelUp.addEventListener('click', (): void => {
    const result = levelUpCharacterBy(ctx.getSave(), charId, config, 1);
    if (result !== null) ctx.commit(result.save);
  });
  actions.append(levelUp);

  const levelMax = el('button', 'idle-btn', t('idle.roster.levelUpMax'));
  levelMax.type = 'button';
  levelMax.disabled = levelUp.disabled;
  levelMax.addEventListener('click', (): void => {
    const result = levelUpCharacterBy(ctx.getSave(), charId, config, 1000);
    if (result !== null) ctx.commit(result.save);
  });
  actions.append(levelMax);

  const breakCost = breakthroughCost(owned.breakthrough, balance);
  const breakthrough = el('button', 'idle-btn', `${t('idle.roster.breakthrough')}（${t('idle.roster.breakCost', { gold: num(breakCost.gold), essence: num(breakCost.essence) })}）`);
  breakthrough.type = 'button';
  breakthrough.disabled = !canBreak || !atCap || save.wallet.gold < breakCost.gold || save.wallet.essence < breakCost.essence;
  breakthrough.title = atCap ? '' : t('idle.roster.needBreakthrough');
  breakthrough.addEventListener('click', (): void => {
    const next = breakthroughCharacterOnce(ctx.getSave(), charId, config);
    if (next !== null) ctx.commit(next);
  });
  actions.append(breakthrough);

  const universal = el('button', 'idle-btn', `${t('idle.roster.useUniversal')}（${save.ledger.universalConstellations}）`);
  universal.type = 'button';
  universal.disabled = save.ledger.universalConstellations < 1 || owned.constellation >= balance.shards.maxConstellation;
  universal.addEventListener('click', (): void => {
    const next = useUniversalOn(ctx.getSave(), charId, config);
    if (next !== null) ctx.commit(next);
  });
  actions.append(universal);
  card.append(actions);

  return card;
}

/** 渲染角色畫面。 / Renders the roster screen. */
export function renderRoster(ctx: IdleUiContext): HTMLElement {
  const config = ctx.config;
  const save = ctx.getSave();
  const ownedIds = Object.keys(save.ledger.owned);
  if (selectedId === null || !ownedIds.includes(selectedId)) selectedId = save.team[0] ?? ownedIds[0] ?? null;
  const screen = el('div', 'idle-screen idle-roster');
  const head = el('div', 'idle-screen__head');
  appendChildren(
    head,
    el('h2', 'idle-screen__title', t('idle.roster.title')),
    el('span', 'idle-muted', t('idle.roster.owned', { owned: ownedIds.length, total: config.characters.characters.length })),
  );
  screen.append(head, buildTeamStrip(ctx, save));

  const layout = el('div', 'idle-roster__layout');
  const list = el('div', 'idle-card idle-list');
  for (const character of config.characters.characters) {
    const owned = save.ledger.owned[character.id];
    if (owned === undefined) continue;
    list.append(buildCharacterRow(ctx, character, owned));
  }
  const detail = selectedId === null ? el('div', 'idle-card idle-empty', t('idle.roster.empty')) : buildDetail(ctx, save, selectedId);
  appendChildren(layout, list, detail);
  screen.append(layout);

  return screen;
}
