/**
 * 抽卡畫面：指定 3★ 池與範圍池（五選）、保底計數、抽 1／抽 10 與結果展示。
 * Gacha screen: designated 3★ pool and range pool (pick five), pity counters, single/ten pulls and results.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { advanceSeed, pullGacha, setDesignatedChar, setRangeChars, type GachaPullOutcome } from '../../core/player';
import { createRng } from '../../core/rng';
import type { CharacterDef } from '../../core/types';
import type { IdleConfig } from '../../data/config';
import type { IdleUiContext } from '../context';
import { attrName, charName, portraitUrl, rarityClass, stars } from '../format';
import { attrIcon, resourceIcon } from '../icons';

let mode: 'designated' | 'range' = 'designated';
let rangeDraft: string[] = [];
let lastOutcomes: GachaPullOutcome[] = [];

function characterButton(
  config: IdleConfig,
  character: CharacterDef,
  selected: boolean,
  onClick: () => void,
  small = false,
): HTMLButtonElement {
  const button = el('button', `idle-gacha-card idle-gacha-card--r${String(character.rarity)}${selected ? ' idle-gacha-card--selected' : ''}${small ? ' idle-gacha-card--sm' : ''}`);
  button.type = 'button';
  const frame = el('div', `idle-charframe idle-charframe--r${String(character.rarity)} idle-charframe--gacha`);
  const img = el('img', 'idle-charframe__img');
  img.src = portraitUrl(character.portrait);
  img.alt = character.name;
  img.decoding = 'async';
  img.draggable = false;
  frame.append(img);
  const meta = el('span', 'idle-gacha-card__meta');
  meta.append(attrIcon(character.attribute), document.createTextNode(` ${stars(character.rarity)} · ${attrName(config, character.attribute)}`));
  appendChildren(button, frame, el('span', `idle-gacha-card__name ${rarityClass(character.rarity)}`, character.name), meta);
  button.addEventListener('click', onClick);

  return button;
}

function outcomeCard(ctx: IdleUiContext, outcome: GachaPullOutcome, index: number): HTMLElement {
  const config = ctx.config;
  const character = config.characters.characters.find((entry) => entry.id === outcome.characterId);
  const card = el('div', `idle-outcome idle-outcome--r${String(outcome.rarity)}`);
  card.style.animationDelay = `${String(index * 55)}ms`;
  if (character !== undefined) {
    const frame = el('div', `idle-charframe idle-charframe--r${String(outcome.rarity)} idle-charframe--outcome`);
    const img = el('img', 'idle-charframe__img idle-charframe__img--outcome');
    img.src = portraitUrl(character.portrait);
    img.alt = character.name;
    img.decoding = 'async';
    img.draggable = false;
    frame.append(img);
    card.append(frame);
  }
  card.append(el('div', `idle-outcome__name ${rarityClass(outcome.rarity)}`, `${charName(config, outcome.characterId)} ${stars(outcome.rarity)}`));
  if (outcome.isNew) card.append(el('span', 'idle-chip idle-chip--good idle-outcome__tag', t('idle.gacha.newChar')));
  else if (outcome.universal) card.append(el('span', 'idle-chip idle-chip--accent idle-outcome__tag', t('idle.gacha.maxDup')));
  else card.append(el('span', 'idle-chip idle-outcome__tag', t('idle.gacha.duplicate')));

  return card;
}

/** 渲染抽卡畫面。 / Renders the gacha screen. */
export function renderGacha(ctx: IdleUiContext): HTMLElement {
  const config = ctx.config;
  const save = ctx.getSave();
  const gacha = save.gacha;
  const screen = el('div', 'idle-screen idle-gacha');

  const head = el('div', 'idle-screen__head');
  const ticketInfo = el('span', 'idle-gacha__tickets');
  ticketInfo.append(resourceIcon('tickets'), document.createTextNode(t('idle.gacha.tickets', { count: save.wallet.tickets })));
  appendChildren(head, el('h2', 'idle-screen__title', t('idle.gacha.title')), ticketInfo);
  screen.append(head);

  const banner = el('div', `idle-banner${mode === 'range' ? ' idle-banner--range' : ''}`);
  const bannerHead = el('div', 'idle-banner__head');
  bannerHead.append(
    el('h3', 'idle-banner__title', mode === 'designated' ? t('idle.gacha.designated') : t('idle.gacha.range')),
    el('span', 'idle-banner__rates', t('idle.gacha.rarity')),
  );
  const bannerRow = el('div', 'idle-banner__row');
  if (mode === 'designated') {
    /* 橫幅只放「目前指定的那隻」；候選名單由下面的選擇卡負責，避免同一組角色出現兩次。
       The banner shows only the current pick; the picker card below owns the candidate list. */
    const featured = config.characters.characters.find((entry) => entry.id === gacha.designatedCharId);
    if (featured === undefined) {
      bannerRow.append(el('p', 'idle-muted idle-banner__empty', t('idle.gacha.needDesignated')));
    } else {
      const slot = el('div', 'idle-banner__char idle-banner__char--picked idle-banner__char--featured');
      const frame = el('div', `idle-charframe idle-charframe--r${String(featured.rarity)} idle-charframe--banner`);
      const img = el('img', 'idle-charframe__img');
      img.src = portraitUrl(featured.portrait);
      img.alt = featured.name;
      img.decoding = 'async';
      img.draggable = false;
      frame.append(img);
      slot.append(frame, el('span', 'idle-banner__name', featured.name));
      bannerRow.append(slot);
    }
  } else {
    for (const id of gacha.rangeIds) {
      const featured = config.characters.characters.find((entry) => entry.id === id);
      if (featured === undefined) continue;
      const slot = el('div', 'idle-banner__char idle-banner__char--picked');
      const frame = el('div', `idle-charframe idle-charframe--r${String(featured.rarity)} idle-charframe--banner`);
      const img = el('img', 'idle-charframe__img');
      img.src = portraitUrl(featured.portrait);
      img.alt = featured.name;
      img.decoding = 'async';
      img.draggable = false;
      frame.append(img);
      slot.append(frame, el('span', 'idle-banner__name', featured.name));
      bannerRow.append(slot);
    }
  }
  banner.append(bannerHead, bannerRow);
  screen.append(banner);

  const counters = el('div', 'idle-chips');
  appendChildren(
    counters,
    el('span', 'idle-chip', t('idle.gacha.counterDesignated', { done: gacha.designatedPulls, pity: config.gacha.designatedPity })),
    el('span', 'idle-chip', t('idle.gacha.counterRange', { done: gacha.rangePulls, pity: config.gacha.rangePity })),
    el('span', 'idle-chip', t('idle.gacha.counterSr', { done: gacha.srPulls, pity: config.gacha.srPity })),
  );
  screen.append(counters);

  const tabs = el('div', 'idle-tabs');
  for (const kind of ['designated', 'range'] as const) {
    const button = el('button', `idle-tab${mode === kind ? ' idle-tab--active' : ''}`, kind === 'designated' ? t('idle.gacha.designated') : t('idle.gacha.range'));
    button.type = 'button';
    button.addEventListener('click', (): void => {
      mode = kind;
      ctx.rerender();
    });
    tabs.append(button);
  }
  screen.append(tabs);

  const poolCard = el('div', 'idle-card');
  if (mode === 'designated') {
    poolCard.append(el('p', 'idle-muted', t('idle.gacha.pickDesignated', { pity: config.gacha.designatedPity })));
    const grid = el('div', 'idle-gacha-grid');
    for (const character of config.characters.characters) {
      if (character.rarity < config.gacha.designatedRarity) continue;
      grid.append(
        characterButton(config, character, gacha.designatedCharId === character.id, (): void => {
          const next = setDesignatedChar(ctx.getSave(), character.id, config);
          if (next !== null) ctx.commit(next);
        }),
      );
    }
    poolCard.append(grid);
  } else {
    poolCard.append(el('p', 'idle-muted', t('idle.gacha.pickRange', { size: config.gacha.rangeSize, pity: config.gacha.rangePity })));
    const selectedIds = rangeDraft.length > 0 ? rangeDraft : [...gacha.rangeIds];
    const infoRow = el('div', 'idle-row idle-row--wrap');
    infoRow.append(el('span', 'idle-muted', t('idle.gacha.rangeSelected', { count: selectedIds.length, size: config.gacha.rangeSize })));
    const apply = el('button', 'idle-btn idle-btn--sm', t('idle.gacha.applyRange'));
    apply.type = 'button';
    apply.disabled = selectedIds.length !== config.gacha.rangeSize;
    apply.addEventListener('click', (): void => {
      const next = setRangeChars(ctx.getSave(), selectedIds, config);
      if (next !== null) {
        rangeDraft = [];
        ctx.commit(next);
      }
    });
    infoRow.append(apply);
    if (gacha.rangeIds.length > 0) {
      infoRow.append(el('span', 'idle-muted', gacha.rangeIds.map((id) => charName(config, id)).join('、')));
    }
    poolCard.append(infoRow);
    const grid = el('div', 'idle-gacha-grid idle-gacha-grid--all');
    for (const character of config.characters.characters) {
      grid.append(
        characterButton(
          config,
          character,
          selectedIds.includes(character.id),
          (): void => {
            const current = rangeDraft.length > 0 ? [...rangeDraft] : [...gacha.rangeIds];
            const index = current.indexOf(character.id);
            if (index >= 0) current.splice(index, 1);
            else if (current.length < config.gacha.rangeSize) current.push(character.id);
            rangeDraft = current;
            ctx.rerender();
          },
          true,
        ),
      );
    }
    poolCard.append(grid);
  }
  screen.append(poolCard);

  const actionCard = el('div', 'idle-card');
  actionCard.append(el('p', 'idle-muted', t('idle.gacha.rarity')));
  const actions = el('div', 'idle-actions');
  const ready = mode === 'designated' ? gacha.designatedCharId !== null : gacha.rangeIds.length > 0;
  for (const count of [1, 10] as const) {
    const button = el('button', count === 10 ? 'idle-btn idle-btn--primary' : 'idle-btn', count === 1 ? t('idle.gacha.pull1') : t('idle.gacha.pull10'));
    button.type = 'button';
    button.disabled = !ready || save.wallet.tickets < count;
    button.addEventListener('click', (): void => {
      const current = ctx.getSave();
      if (!ready) {
        ctx.toast(t(mode === 'designated' ? 'idle.gacha.needDesignated' : 'idle.gacha.needRange'));
        return;
      }
      if (current.wallet.tickets < count) {
        ctx.toast(t('idle.gacha.noTickets'));
        return;
      }
      const result = pullGacha(current, config, mode, count, createRng(current.seed));
      if (result === null) return;
      lastOutcomes = result.outcomes;
      ctx.commit(advanceSeed(result.save));
    });
    actions.append(button);
  }
  if (!ready) actionCard.append(el('p', 'idle-muted', t(mode === 'designated' ? 'idle.gacha.needDesignated' : 'idle.gacha.needRange')));
  actionCard.append(actions);
  screen.append(actionCard);

  if (lastOutcomes.length > 0) {
    const resultCard = el('div', 'idle-card');
    resultCard.append(el('h3', 'idle-card__title', t('idle.gacha.result')));
    const grid = el('div', 'idle-outcomes');
    lastOutcomes.forEach((outcome, index) => grid.append(outcomeCard(ctx, outcome, index)));
    resultCard.append(grid);
    screen.append(resultCard);
  }

  return screen;
}
