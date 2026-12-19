/**
 * 角色畫面：左側角色網格（排序篩選）、中央大立繪、右側數值技能養成與穿戴裝備。
 * Roster screen: character grid on the left, large portrait in the centre, stats, skills, growth and worn gear on the right.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import {
  assignTeamSlot,
  breakthroughCharacterOnce,
  levelUpCharacterBy,
  memberView,
  TEAM_SIZE,
  useUniversalOn,
  type IdleSave,
} from '../../core/player';
import { breakthroughCost, characterLevelCost, levelCap } from '../../core/progression';
import { EQUIP_SLOT_IDS } from '../../core/player';
import type { CombatStats } from '../../core/stats';
import type { CharacterDef, StatMod } from '../../core/types';
import type { IdleUiContext } from '../context';
import { renderCharGrid } from '../chargrid';
import { attrName, itemLevelText, itemMods, itemName, modsText, num, pct, portraitUrl, rarityClass, skillName, slotName, stars } from '../format';
import { buildGearActions, openSlotGearPicker } from '../gearpanel';
import { attrIcon, slotIcon, tabIcon, uiIcon } from '../icons';
import { attrBadge } from '../scene';

let selectedId: string | null = null;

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

function rarityFrame(character: CharacterDef, className: string): HTMLElement {
  const frame = el('div', `idle-charframe idle-charframe--r${String(character.rarity)} ${className}`);
  const img = el('img', 'idle-charframe__img');
  img.src = portraitUrl(character.portrait);
  img.alt = character.name;
  img.decoding = 'async';
  img.draggable = false;
  frame.append(img);

  return frame;
}

function constellationPips(level: number, max: number): HTMLElement {
  const pips = el('div', 'idle-pips');
  for (let i = 0; i < max; i += 1) {
    pips.append(el('span', `idle-pip${i < level ? ' idle-pip--on' : ''}`));
  }

  return pips;
}

function buildHero(ctx: IdleUiContext, save: IdleSave, charId: string): HTMLElement {
  const config = ctx.config;
  const balance = config.balance;
  const view = memberView(save, config, charId);
  const stage = el('div', 'idle-roster__stage');
  if (view === null) return stage;
  const character = view.character;
  const owned = view.owned;
  const deployed = save.team.includes(character.id);

  const art = el('div', `idle-roster__art idle-roster__art--r${String(character.rarity)}`);
  art.append(rarityFrame(character, 'idle-charframe--hero'));
  stage.append(art);

  const nameRow = el('div', 'idle-roster__namerow');
  nameRow.append(
    el('h3', `idle-roster__name ${rarityClass(character.rarity)}`, character.name),
    el('span', 'idle-roster__stars', stars(character.rarity)),
  );
  const chips = el('div', 'idle-roster__chips');
  chips.append(
    attrBadge(character.attribute, attrName(config, character.attribute)),
    el('span', 'idle-chip idle-roster__role', t(`idle.role.${character.role}` as Parameters<typeof t>[0])),
    el('span', 'idle-chip', `Lv.${String(owned.level)}`),
  );
  stage.append(nameRow, chips);

  const line = el('div', 'idle-roster__line');
  line.append(
    el('span', 'idle-muted', t('idle.roster.levelLabel', { level: owned.level, cap: levelCap(owned.breakthrough, balance.growth) })),
    el('span', 'idle-muted', t('idle.roster.breakthroughLabel', { bt: owned.breakthrough })),
  );
  const constellation = el('div', 'idle-roster__constellation');
  constellation.append(el('span', 'idle-muted', t('idle.roster.constellation', { level: owned.constellation, max: balance.shards.maxConstellation })), constellationPips(owned.constellation, balance.shards.maxConstellation));
  const shardsLine = el('div', 'idle-muted idle-roster__shards', t('idle.roster.shards', { count: save.ledger.shards[charId] ?? 0, need: balance.shards.shardsPerConstellation }));
  stage.append(line, constellation, shardsLine);

  if (deployed) {
    const chip = el('span', 'idle-roster__deployed');
    chip.append(uiIcon('check'), el('span', undefined, t('idle.roster.deployed')));
    stage.append(chip);
  } else if (save.team.length < TEAM_SIZE) {
    const deploy = el('button', 'idle-btn idle-btn--primary idle-roster__deploy');
    deploy.type = 'button';
    deploy.append(uiIcon('star'), el('span', undefined, t('idle.roster.deploy')));
    deploy.addEventListener('click', (): void => {
      const next = assignTeamSlot(ctx.getSave(), ctx.getSave().team.length, charId);
      if (next !== null) ctx.commit(next);
    });
    stage.append(deploy);
  } else {
    const full = el('button', 'idle-btn idle-roster__deploy', t('idle.roster.teamFull'));
    full.type = 'button';
    full.addEventListener('click', (): void => {
      ctx.navigate('team');
    });
    stage.append(full);
  }

  return stage;
}

function buildGearSlots(ctx: IdleUiContext, save: IdleSave, charId: string): HTMLElement {
  const config = ctx.config;
  const wrap = el('div', 'idle-roster__gear');
  for (const slot of EQUIP_SLOT_IDS) {
    const item = save.loadouts[charId]?.[slot] ?? null;
    const cell = el('div', `idle-roster__gslot${item === null ? ' idle-roster__gslot--empty' : ''}`);
    const head = el('div', 'idle-roster__gslothead');
    head.append(slotIcon(slot), el('span', 'idle-muted', slotName(slot)));
    cell.append(head);
    if (item === null) {
      const addBtn = el('button', 'idle-roster__gadd');
      addBtn.type = 'button';
      addBtn.title = t('idle.roster.pickGear', { slot: slotName(slot) });
      addBtn.setAttribute('aria-label', t('idle.roster.pickGear', { slot: slotName(slot) }));
      addBtn.append(el('span', 'idle-roster__gaddplus', '+'));
      addBtn.addEventListener('click', (): void => {
        openSlotGearPicker(ctx, charId, slot);
      });
      cell.append(addBtn, el('div', 'idle-roster__gempty', t('idle.roster.gearEmpty')));
    } else {
      const title = el('div', 'idle-roster__gname');
      title.append(el('span', undefined, itemLevelText(item)), el('span', 'idle-muted', modsText(itemMods(config, item))));
      const compactBtn = el('button', 'idle-roster__gcompact');
      compactBtn.type = 'button';
      compactBtn.title = `${slotName(slot)} · ${itemName(config, item)}`;
      compactBtn.append(el('span', 'idle-roster__gcompactlv', itemLevelText(item)));
      compactBtn.addEventListener('click', (): void => {
        const modalBody = el('div', 'idle-stack');
        modalBody.append(
          el('div', 'idle-muted', modsText(itemMods(config, item))),
          buildGearActions(ctx, save, item, charId),
        );
        ctx.openModal({
          title: `${slotName(slot)} · ${itemName(config, item)}`,
          body: modalBody,
          actions: [{ label: t('common.close') }],
        });
      });
      cell.append(title, compactBtn, buildGearActions(ctx, save, item, charId));
    }
    wrap.append(cell);
  }

  return wrap;
}

function buildPanel(ctx: IdleUiContext, save: IdleSave, charId: string): HTMLElement {
  const config = ctx.config;
  const balance = config.balance;
  const view = memberView(save, config, charId);
  const panel = el('div', 'idle-card idle-roster__panel');
  if (view === null) {
    panel.append(el('p', 'idle-muted', t('idle.roster.empty')));

    return panel;
  }
  const character = view.character;
  const owned = view.owned;
  const cap = levelCap(owned.breakthrough, balance.growth);
  const atCap = owned.level >= cap;
  const canBreak = owned.breakthrough < balance.growth.maxBreakthrough;

  const statsTitle = el('h4', 'idle-subtitle idle-roster__subtitle', t('idle.roster.stats'));
  const statsGrid = el('div', 'idle-stats idle-stats--compact');
  for (const row of statRows(view.stats)) {
    const cell = el('div', 'idle-stats__cell');
    appendChildren(cell, el('span', 'idle-muted', t(`idle.stat.${row.key}` as Parameters<typeof t>[0])), el('span', 'idle-stats__value', row.value));
    statsGrid.append(cell);
  }
  panel.append(statsTitle, statsGrid);

  const skillsTitle = el('h4', 'idle-subtitle idle-roster__subtitle', t('idle.roster.skills'));
  const skills = el('div', 'idle-skills idle-skills--compact');
  const passiveMods: readonly StatMod[] = character.passive.mods;
  const addSkill = (label: string, name: string, note: string): void => {
    const row = el('div', 'idle-skills__row');
    row.append(el('span', 'idle-chip idle-skills__tag', label), el('span', 'idle-skills__name', name));
    if (note !== '') row.append(el('span', 'idle-muted idle-skills__note', note));
    skills.append(row);
  };
  addSkill(t('idle.roster.activeSkill'), skillName(config, character.activeSkillId), '');
  addSkill(t('idle.roster.ultimateSkill'), skillName(config, character.ultimateSkillId), '');
  addSkill(t('idle.roster.passive'), character.passive.name, modsText(passiveMods));
  panel.append(skillsTitle, skills);

  const actions = el('div', 'idle-actions idle-roster__actions');
  const levelCost = characterLevelCost(owned.level, balance);
  const levelUp = el('button', 'idle-btn idle-btn--sm idle-btn--primary', `${t('idle.roster.levelUp')}（${t('idle.roster.cost', { gold: num(levelCost.gold), exp: num(levelCost.exp) })}）`);
  levelUp.type = 'button';
  levelUp.disabled = atCap || save.wallet.gold < levelCost.gold || save.wallet.exp < levelCost.exp;
  levelUp.addEventListener('click', (): void => {
    const result = levelUpCharacterBy(ctx.getSave(), charId, config, 1);
    if (result !== null) ctx.commit(result.save);
  });
  actions.append(levelUp);

  const levelMax = el('button', 'idle-btn idle-btn--sm', t('idle.roster.levelUpMax'));
  levelMax.type = 'button';
  levelMax.disabled = levelUp.disabled;
  levelMax.addEventListener('click', (): void => {
    const result = levelUpCharacterBy(ctx.getSave(), charId, config, 1000);
    if (result !== null) ctx.commit(result.save);
  });
  actions.append(levelMax);

  const breakCost = breakthroughCost(owned.breakthrough, balance);
  const breakthrough = el('button', 'idle-btn idle-btn--sm', `${t('idle.roster.breakthrough')}（${t('idle.roster.breakCost', { gold: num(breakCost.gold), essence: num(breakCost.essence) })}）`);
  breakthrough.type = 'button';
  breakthrough.disabled = !canBreak || !atCap || save.wallet.gold < breakCost.gold || save.wallet.essence < breakCost.essence;
  breakthrough.title = atCap ? '' : t('idle.roster.needBreakthrough');
  breakthrough.addEventListener('click', (): void => {
    const next = breakthroughCharacterOnce(ctx.getSave(), charId, config);
    if (next !== null) ctx.commit(next);
  });
  actions.append(breakthrough);

  const universal = el('button', 'idle-btn idle-btn--sm', `${t('idle.roster.useUniversal')}（${save.ledger.universalConstellations}）`);
  universal.type = 'button';
  universal.disabled = save.ledger.universalConstellations < 1 || owned.constellation >= balance.shards.maxConstellation;
  universal.addEventListener('click', (): void => {
    const next = useUniversalOn(ctx.getSave(), charId, config);
    if (next !== null) ctx.commit(next);
  });
  actions.append(universal);
  panel.append(actions);

  return panel;
}

function buildGearCard(ctx: IdleUiContext, save: IdleSave, charId: string | null): HTMLElement {
  const card = el('div', 'idle-card idle-roster__gearcard');
  card.append(el('h3', 'idle-card__title', t('idle.roster.gear')));
  if (charId !== null) card.append(buildGearSlots(ctx, save, charId));

  return card;
}

function buildCharStrip(ctx: IdleUiContext, save: IdleSave, currentId: string | null): HTMLElement {
  const strip = el('div', 'idle-roster__strip');
  const owned = ctx.config.characters.characters.filter((entry) => save.ledger.owned[entry.id] !== undefined);
  for (const character of owned) {
    const ownedEntry = save.ledger.owned[character.id];
    if (ownedEntry === undefined) continue;
    const btn = el('button', `idle-roster__stripitem${character.id === currentId ? ' idle-roster__stripitem--active' : ''}`);
    btn.type = 'button';
    btn.title = `${character.name} Lv.${String(ownedEntry.level)}`;
    const img = el('img', 'idle-roster__stripimg');
    img.src = portraitUrl(character.portrait);
    img.alt = character.name;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.draggable = false;
    const attr = el('span', 'idle-roster__stripattr');
    attr.append(attrIcon(character.attribute));
    const lv = el('span', 'idle-roster__striplv', String(ownedEntry.level));
    btn.append(img, attr, lv);
    btn.addEventListener('click', (): void => {
      selectedId = character.id;
      ctx.rerender();
    });
    strip.append(btn);
  }

  return strip;
}

/** 渲染角色畫面。 / Renders the roster screen. */
export function renderRoster(ctx: IdleUiContext): HTMLElement {
  const config = ctx.config;
  const save = ctx.getSave();
  const owned = config.characters.characters.filter((entry) => save.ledger.owned[entry.id] !== undefined);
  const ownedIds = owned.map((entry) => entry.id);
  if (selectedId === null || !ownedIds.includes(selectedId)) selectedId = save.team[0] ?? ownedIds[0] ?? null;
  const screen = el('div', 'idle-screen idle-roster');

  const head = el('div', 'idle-screen__head idle-roster__head');
  appendChildren(
    head,
    el('h2', 'idle-screen__title', t('idle.roster.title')),
    el('span', 'idle-muted', t('idle.roster.owned', { owned: ownedIds.length, total: config.characters.characters.length })),
  );
  screen.append(head);

  const layout = el('div', 'idle-roster__layout');
  const strip = buildCharStrip(ctx, save, selectedId);
  const list = el('div', 'idle-card idle-roster__list');
  list.append(renderCharGrid(ctx, {
    ctx,
    save,
    selectedId,
    onPick: (charId): void => {
      selectedId = charId;
      ctx.rerender();
    },
  }));
  const hero = selectedId === null ? el('div', 'idle-roster__stage') : buildHero(ctx, save, selectedId);
  const panel = selectedId === null ? el('div', 'idle-card idle-roster__panel') : buildPanel(ctx, save, selectedId);
  const center = el('div', 'idle-roster__center');
  appendChildren(center, hero, panel);
  const gearCard = buildGearCard(ctx, save, selectedId);
  appendChildren(layout, strip, list, center, gearCard);
  screen.append(layout);

  const fab = el('button', 'idle-roster__fab');
  fab.type = 'button';
  fab.title = t('idle.roster.title');
  fab.setAttribute('aria-label', t('idle.roster.title'));
  fab.append(tabIcon('roster'));
  fab.addEventListener('click', (): void => {
    const body = el('div', 'idle-roster__modalgrid');
    body.append(renderCharGrid(ctx, {
      ctx,
      save: ctx.getSave(),
      selectedId,
      onPick: (charId): void => {
        selectedId = charId;
        ctx.closeModal();
        ctx.rerender();
      },
    }));
    ctx.openModal({
      title: t('idle.roster.title'),
      body,
      actions: [{ label: t('common.close') }],
    });
  });
  screen.append(fab);

  return screen;
}
