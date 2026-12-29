/**
 * 圖鑑畫面：分頁切換「圖鑑」（角色屬性分組、首領登錄、飾物套裝）與「成就」（解鎖與領取）。
 * Compendium screen: tabs for the book (character groups, boss registry, accessory sets) and achievements (unlocks and claims).
 */

import { t } from '../../../i18n';
import { el } from '../../../ui/dom';
import { claimCompendium, compendiumCtxOf, compendiumStateOf, compendiumSummary, type IdleSave } from '../../core/player';
import { compendiumCompleted } from '../../core/compendium';
import type { IdleUiContext } from '../context';
import { buildAchievementList } from '../achievements';
import { bossName, charName, modsText, pct, portraitUrl, setName, templateName } from '../format';
import { attrIcon, gearIcon, resourceIcon, slotIcon } from '../icons';
import { bossArtUrl } from '../scene';

type CompendiumTab = 'characters' | 'bosses' | 'accessories' | 'weapons' | 'achievements';

let tab: CompendiumTab = 'characters';

function buildCharactersCard(ctx: IdleUiContext, save: IdleSave, completedGroups: readonly string[]): HTMLElement {
  const config = ctx.config;
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', t('idle.compendium.characters')));
  for (const attribute of config.attributes.order) {
    const group = config.characters.characters.filter((entry) => entry.attribute === attribute);
    const owned = group.filter((entry) => save.ledger.owned[entry.id] !== undefined);
    const row = el('div', 'idle-book');
    const line = el('div', 'idle-book__head');
    line.append(attrIcon(attribute), el('span', 'idle-muted', t('idle.compendium.progress', { done: owned.length, total: group.length })));
    if (completedGroups.includes(attribute)) {
      line.append(el('span', 'idle-chip idle-chip--good', t('idle.compendium.bonus', { text: pct(config.balance.compendium.characterGroupDamageBonus) })));
    }
    const icons = el('div', 'idle-book__icons');
    for (const character of group) {
      const locked = save.ledger.owned[character.id] === undefined;
      const frame = el('div', `idle-charframe idle-charframe--r${String(character.rarity)} idle-charframe--book${locked ? ' idle-charframe--locked' : ''}`);
      const img = el('img', 'idle-charframe__img');
      img.src = portraitUrl(character.portrait);
      img.alt = charName(config, character.id);
      img.decoding = 'async';
      img.draggable = false;
      frame.title = charName(config, character.id);
      frame.append(img);
      icons.append(frame);
    }
    row.append(line, icons);
    card.append(row);
  }

  return card;
}

function buildBossCard(ctx: IdleUiContext, save: IdleSave): HTMLElement {
  const config = ctx.config;
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', t('idle.compendium.bosses')));
  const grid = el('div', 'idle-book__grid');
  for (const boss of config.bosses.bosses) {
    const registered = save.compendium.bosses.includes(boss.id);
    const cell = el('div', `idle-bosscard${registered ? ' idle-bosscard--done' : ' idle-bosscard--locked'}`);
    const art = el('div', 'idle-bosscard__art');
    const fallback = el('div', 'idle-bosscard__fallback');
    fallback.hidden = true;
    fallback.append(attrIcon(boss.attribute));
    const img = el('img', 'idle-bosscard__img');
    const bName = bossName(boss.id, boss.name);
    img.src = bossArtUrl(boss.id);
    img.alt = bName;
    img.decoding = 'async';
    img.draggable = false;
    img.addEventListener('error', (): void => {
      img.hidden = true;
      fallback.hidden = false;
    });
    art.append(fallback, img);
    const nameRow = el('div', 'idle-bosscard__name');
    nameRow.append(attrIcon(boss.attribute), document.createTextNode(bName));
    cell.append(art, nameRow, el('span', 'idle-muted', registered ? '✓' : '—'));
    grid.append(cell);
  }
  card.append(grid);

  return card;
}

function buildAccessoryCard(ctx: IdleUiContext, save: IdleSave): HTMLElement {
  const config = ctx.config;
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', t('idle.compendium.accessories')));
  for (const set of config.sets.sets) {
    const pieces = config.equipment.accessories.filter((entry) => entry.setId === set.id);
    const collected = pieces.filter((entry) => save.compendium.accessories.includes(entry.id));
    const row = el('div', 'idle-book');
    const head = el('div', 'idle-book__head');
    head.append(
      el('span', 'idle-book__name', setName(set.id, set.name)),
      el('span', 'idle-muted', t('idle.compendium.setPieces', { done: collected.length, total: pieces.length })),
    );
    row.append(head);
    const pieceRow = el('div', 'idle-setpieces');
    for (const piece of pieces) {
      const has = save.compendium.accessories.includes(piece.id);
      const cell = el('div', `idle-setpiece${has ? ' idle-setpiece--has' : ''}`);
      const icon = el('span', 'idle-setpiece__icon');
      icon.append(slotIcon(piece.slot));
      cell.append(icon, el('span', 'idle-setpiece__name', `${has ? '✓ ' : ''}${templateName(config, piece.id)}`));
      pieceRow.append(cell);
    }
    row.append(pieceRow);
    row.append(el('div', 'idle-muted', `2 — ${modsText(set.twoPiece)}`));
    row.append(el('div', 'idle-muted', `4 — ${modsText(set.fourPiece)}`));
    card.append(row);
  }

  return card;
}

function buildWeaponsCard(ctx: IdleUiContext, save: IdleSave): HTMLElement {
  const config = ctx.config;
  const ownedTemplateIds = new Set<string>(save.inventory.map((item) => item.templateId));
  for (const loadout of Object.values(save.loadouts)) {
    if (loadout.weapon !== null && loadout.weapon !== undefined) ownedTemplateIds.add(loadout.weapon.templateId);
  }
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', t('idle.compendium.weapons')));
  const row = el('div', 'idle-setpieces');
  for (const weapon of config.equipment.weapons) {
    const has = ownedTemplateIds.has(weapon.id);
    const cell = el('div', `idle-setpiece${has ? ' idle-setpiece--has' : ''}`);
    const icon = el('span', 'idle-setpiece__icon');
    icon.append(gearIcon(weapon.id, 'weapon'));
    cell.append(
      icon,
      el('span', 'idle-setpiece__name', `${has ? '✓ ' : ''}${templateName(config, weapon.id)} (${modsText([{ stat: 'atkPct', value: weapon.atkPctBase }])})`),
    );
    row.append(cell);
  }
  card.append(row);

  return card;
}

/** 渲染圖鑑畫面。 / Renders the compendium screen. */
export function renderCompendium(ctx: IdleUiContext): HTMLElement {
  const config = ctx.config;
  const save = ctx.getSave();
  const screen = el('div', 'idle-screen idle-compendium');
  const head = el('div', 'idle-screen__head');
  head.append(el('h2', 'idle-screen__title', t('idle.compendium.title')));
  screen.append(head);

  const tabs = el('div', 'idle-tabs idle-compendium__tabs');
  const tabDefs: { id: CompendiumTab; label: string }[] = [
    { id: 'characters', label: t('idle.compendium.tabCharacters') },
    { id: 'bosses', label: t('idle.compendium.tabBosses') },
    { id: 'accessories', label: t('idle.compendium.tabAccessories') },
    { id: 'weapons', label: t('idle.compendium.tabWeapons') },
    { id: 'achievements', label: t('idle.compendium.tabAchievements') },
  ];
  for (const entry of tabDefs) {
    const button = el('button', `idle-tab${tab === entry.id ? ' idle-tab--active' : ''}`, entry.label);
    button.type = 'button';
    button.addEventListener('click', (): void => {
      tab = entry.id;
      ctx.rerender();
    });
    tabs.append(button);
  }
  screen.append(tabs);

  if (tab === 'achievements') {
    screen.append(buildAchievementList(ctx, save));

    return screen;
  }

  const summary = compendiumSummary(save, config);
  const pending = summary.owedFragments - save.compendium.claimedFragments;
  const claimCard = el('div', 'idle-card idle-row idle-row--wrap');
  claimCard.append(el('span', 'idle-muted', `${t('idle.compendium.progress', { done: summary.characterGroups + summary.accessorySets, total: config.attributes.order.length + config.sets.sets.length })} · ${t('idle.compendium.bosses')} ${summary.bossCount}/${config.bosses.bosses.length}`));
  const claim = el('button', 'idle-btn idle-btn--primary');
  claim.type = 'button';
  claim.append(resourceIcon('fragments'), el('span', undefined, t('idle.compendium.claim', { count: pending })));
  claim.disabled = pending <= 0;
  claim.addEventListener('click', (): void => {
    const result = claimCompendium(ctx.getSave(), config);
    if (result !== null) ctx.commit(result.save);
  });
  claimCard.append(claim);
  if (pending <= 0) claimCard.append(el('span', 'idle-muted', summary.owedFragments > 0 ? t('idle.compendium.claimed') : t('idle.compendium.nothing')));
  screen.append(claimCard);

  const completed = compendiumCompleted(compendiumStateOf(save), compendiumCtxOf(config));
  if (tab === 'characters') screen.append(buildCharactersCard(ctx, save, completed.characterGroups));
  else if (tab === 'bosses') screen.append(buildBossCard(ctx, save));
  else if (tab === 'accessories') screen.append(buildAccessoryCard(ctx, save));
  else screen.append(buildWeaponsCard(ctx, save));

  return screen;
}
