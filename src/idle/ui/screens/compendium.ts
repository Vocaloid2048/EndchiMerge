/**
 * 圖鑑畫面：角色屬性分組、首領登錄、飾物套裝收集與獎勵領取。
 * Compendium screen: character element groups, boss registry, accessory set collection and reward claiming.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { claimCompendium, compendiumCtxOf, compendiumStateOf, compendiumSummary, type IdleSave } from '../../core/player';
import { compendiumCompleted } from '../../core/compendium';
import type { IdleUiContext } from '../context';
import { attrName, modsText, pct, portraitUrl } from '../format';

function buildCharactersCard(ctx: IdleUiContext, save: IdleSave, completedGroups: readonly string[]): HTMLElement {
  const config = ctx.config;
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', t('idle.compendium.characters')));
  for (const attribute of config.attributes.order) {
    const group = config.characters.characters.filter((entry) => entry.attribute === attribute);
    const owned = group.filter((entry) => save.ledger.owned[entry.id] !== undefined);
    const row = el('div', 'idle-book');
    const line = el('div', 'idle-book__head');
    line.append(el('span', 'idle-book__name', attrName(config, attribute)), el('span', 'idle-muted', t('idle.compendium.progress', { done: owned.length, total: group.length })));
    if (completedGroups.includes(attribute)) {
      line.append(el('span', 'idle-chip idle-chip--good', t('idle.compendium.bonus', { text: pct(config.balance.compendium.characterGroupDamageBonus) })));
    }
    const icons = el('div', 'idle-book__icons');
    for (const character of group) {
      const img = el('img', `idle-portrait idle-portrait--xs${save.ledger.owned[character.id] === undefined ? ' idle-portrait--dim' : ''}`);
      img.src = portraitUrl(character.portrait);
      img.alt = character.name;
      img.title = character.name;
      img.decoding = 'async';
      img.draggable = false;
      icons.append(img);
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
    const cell = el('div', `idle-book__cell${registered ? ' idle-book__cell--done' : ''}`);
    appendChildren(
      cell,
      el('span', 'idle-book__cellname', boss.name),
      el('span', 'idle-muted', `${attrName(config, boss.attribute)} · ${registered ? '✓' : '—'}`),
    );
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
      el('span', 'idle-book__name', set.name),
      el('span', 'idle-muted', t('idle.compendium.setPieces', { done: collected.length, total: pieces.length })),
    );
    row.append(head);
    const pieceRow = el('div', 'idle-chips');
    for (const piece of pieces) {
      const has = save.compendium.accessories.includes(piece.id);
      pieceRow.append(el('span', `idle-chip${has ? ' idle-chip--good' : ''}`, `${has ? '✓ ' : ''}${piece.name}`));
    }
    row.append(pieceRow);
    row.append(el('div', 'idle-muted', `2 — ${modsText(set.twoPiece)}`));
    row.append(el('div', 'idle-muted', `4 — ${modsText(set.fourPiece)}`));
    card.append(row);
  }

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

  const summary = compendiumSummary(save, config);
  const pending = summary.owedFragments - save.compendium.claimedFragments;
  const claimCard = el('div', 'idle-card idle-row idle-row--wrap');
  claimCard.append(el('span', 'idle-muted', `${t('idle.compendium.progress', { done: summary.characterGroups + summary.accessorySets, total: config.attributes.order.length + config.sets.sets.length })} · ${t('idle.compendium.bosses')} ${summary.bossCount}/${config.bosses.bosses.length}`));
  const claim = el('button', 'idle-btn idle-btn--primary', t('idle.compendium.claim', { count: pending }));
  claim.type = 'button';
  claim.disabled = pending <= 0;
  claim.addEventListener('click', (): void => {
    const result = claimCompendium(ctx.getSave(), config);
    if (result !== null) ctx.commit(result.save);
  });
  claimCard.append(claim);
  if (pending <= 0) claimCard.append(el('span', 'idle-muted', summary.owedFragments > 0 ? t('idle.compendium.claimed') : t('idle.compendium.nothing')));
  screen.append(claimCard);

  const completed = compendiumCompleted(compendiumStateOf(save), compendiumCtxOf(config));
  const grid = el('div', 'idle-compendium__grid');
  grid.append(buildCharactersCard(ctx, save, completed.characterGroups), buildBossCard(ctx, save), buildAccessoryCard(ctx, save));
  screen.append(grid);

  return screen;
}
