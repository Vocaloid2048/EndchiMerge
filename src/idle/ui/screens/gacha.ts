/**
 * 抽卡畫面：原神風格祈願主視覺橫幅、指定 3★ 池與範圍池、垂直光束抽卡動畫與可收放抽卡記錄。
 * Gacha screen: Genshin-inspired wish banner, designated & range pools, vertical glow reveal modal and collapsible pull history.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import {
  advanceSeed,
  pullGacha,
  setDesignatedChar,
  setRangeChars,
  type GachaHistoryEntry,
  type GachaPullOutcome,
} from '../../core/player';
import { createRng } from '../../core/rng';
import type { CharacterDef } from '../../core/types';
import type { IdleConfig } from '../../data/config';
import type { IdleUiContext } from '../context';
import { attrName, charName, portraitUrl, rarityClass, stars } from '../format';
import { ATTRIBUTE_PALETTE, attrIcon, resourceIcon } from '../icons';

let mode: 'designated' | 'range' = 'designated';
let rangeDraft: string[] = [];
let lastOutcomes: GachaPullOutcome[] = [];

const MAX_HISTORY = 100;

function characterButton(
  config: IdleConfig,
  character: CharacterDef,
  selected: boolean,
  onClick: () => void,
  small = false,
): HTMLButtonElement {
  const button = el(
    'button',
    `idle-gacha-card idle-gacha-card--r${String(character.rarity)}${selected ? ' idle-gacha-card--selected' : ''}${small ? ' idle-gacha-card--sm' : ''}`,
  );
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

function openRevealModal(ctx: IdleUiContext, outcomes: readonly GachaPullOutcome[]): void {
  const config = ctx.config;
  const body = el('div', 'idle-wish-reveal');
  outcomes.forEach((outcome, index) => {
    const character = config.characters.characters.find((entry) => entry.id === outcome.characterId);
    const beam = el('div', `idle-wish-beam idle-wish-beam--r${String(outcome.rarity)}`);
    beam.style.animationDelay = `${String(index * 90)}ms`;
    if (character !== undefined) {
      beam.style.setProperty('--beam-attr', ATTRIBUTE_PALETTE[character.attribute].main);
      const img = el('img', 'idle-wish-beam__img');
      img.src = portraitUrl(character.portrait);
      img.alt = character.name;
      img.decoding = 'async';
      img.draggable = false;
      beam.append(img);
    }
    const label = el('div', 'idle-wish-beam__label');
    label.append(
      el('div', `idle-wish-beam__stars ${rarityClass(outcome.rarity)}`, stars(outcome.rarity)),
      el('div', 'idle-wish-beam__name', charName(config, outcome.characterId)),
    );
    if (outcome.isNew) label.append(el('span', 'idle-wish-beam__tag idle-wish-beam__tag--new', 'NEW'));
    beam.append(label);
    body.append(beam);
  });

  ctx.openModal({
    title: outcomes.length > 1 ? `十連祈願結果` : `祈願結果`,
    body,
    actions: [{ label: t('common.close'), primary: true }],
  });
}

function formatTime(ms: number): string {
  const d = new Date(ms);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');

  return `${mm}-${dd} ${hh}:${min}`;
}

function buildBanner(ctx: IdleUiContext, ready: boolean): HTMLElement {
  const config = ctx.config;
  const save = ctx.getSave();
  const gacha = save.gacha;
  const featured =
    mode === 'designated'
      ? config.characters.characters.find((c) => c.id === gacha.designatedCharId) ??
        config.characters.characters.find((c) => c.rarity >= config.gacha.designatedRarity)
      : config.characters.characters.find((c) => c.id === gacha.rangeIds[0]);

  const banner = el('div', 'idle-wish-banner');
  if (featured !== undefined) {
    banner.style.setProperty('--wish-attr', ATTRIBUTE_PALETTE[featured.attribute].main);
  }
  const info = el('div', 'idle-wish-banner__info');
  info.append(
    el('span', 'idle-wish-banner__badge', mode === 'designated' ? 'UP! 指定祈願' : '範圍祈願'),
    el('h3', 'idle-wish-banner__title', featured !== undefined ? featured.name : mode === 'designated' ? '請選擇指定 3★' : '請選擇 5 位角色'),
  );
  if (featured !== undefined) {
    const meta = el('div', 'idle-wish-banner__meta');
    meta.append(
      attrIcon(featured.attribute),
      el('span', undefined, attrName(config, featured.attribute)),
      el('span', `idle-wish-banner__stars ${rarityClass(featured.rarity)}`, stars(featured.rarity)),
    );
    info.append(meta);
  }
  info.append(el('p', 'idle-wish-banner__rate', t('idle.gacha.rarity')));
  const pityRow = el('div', 'idle-wish-banner__pity');
  pityRow.append(
    el('span', 'idle-chip', t('idle.gacha.counterDesignated', { done: gacha.designatedPulls, pity: config.gacha.designatedPity })),
    el('span', 'idle-chip', t('idle.gacha.counterRange', { done: gacha.rangePulls, pity: config.gacha.rangePity })),
    el('span', 'idle-chip', t('idle.gacha.counterSr', { done: gacha.srPulls, pity: config.gacha.srPity })),
  );
  info.append(pityRow);

  const art = el('div', 'idle-wish-banner__art');
  if (featured !== undefined) {
    const img = el('img', 'idle-wish-banner__img');
    img.src = portraitUrl(featured.portrait);
    img.alt = featured.name;
    img.decoding = 'async';
    img.draggable = false;
    art.append(img);
  }

  const actions = el('div', 'idle-wish-banner__actions');
  for (const count of [1, 10] as const) {
    const button = el('button', `idle-btn idle-wish-btn${count === 10 ? ' idle-wish-btn--gold' : ''}`);
    button.type = 'button';
    button.disabled = !ready || save.wallet.tickets < count;
    button.append(resourceIcon('tickets'), el('span', undefined, count === 1 ? t('idle.gacha.pull1') : t('idle.gacha.pull10')));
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
      const now = Date.now();
      const newEntries: GachaHistoryEntry[] = result.outcomes.map((o) => ({
        characterId: o.characterId,
        rarity: o.rarity,
        pool: mode,
        at: now,
      }));
      const prevHistory = current.gachaHistory ?? [];
      const gachaHistory = [...newEntries, ...prevHistory].slice(0, MAX_HISTORY);
      ctx.commit(advanceSeed({ ...result.save, gachaHistory }));
      openRevealModal(ctx, result.outcomes);
    });
    actions.append(button);
  }

  banner.append(info, art, actions);

  return banner;
}

function buildHistoryCard(config: IdleConfig, history: readonly GachaHistoryEntry[]): HTMLElement {
  const details = el('details', 'idle-card idle-wish-history');
  const summary = el('summary', 'idle-card__title idle-fold__summary', `抽卡記錄（最近 ${String(history.length)} 筆）`);
  details.append(summary);

  const body = el('div', 'idle-wish-history__body');
  if (history.length === 0) {
    body.append(el('p', 'idle-muted', '目前尚無抽卡記錄。'));
  } else {
    for (const entry of history.slice(0, 30)) {
      const row = el('div', 'idle-wish-history__row');
      row.append(
        el('span', `idle-wish-history__stars ${rarityClass(entry.rarity)}`, stars(entry.rarity)),
        el('span', `idle-wish-history__name ${rarityClass(entry.rarity)}`, charName(config, entry.characterId)),
        el('span', 'idle-muted idle-wish-history__pool', entry.pool === 'designated' ? '指定池' : '範圍池'),
        el('span', 'idle-muted idle-wish-history__time', formatTime(entry.at)),
      );
      body.append(row);
    }
  }
  details.append(body);

  return details;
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

  const tabs = el('div', 'idle-tabs idle-wish-tabs');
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

  const ready = mode === 'designated' ? gacha.designatedCharId !== null : gacha.rangeIds.length > 0;
  screen.append(buildBanner(ctx, ready));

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

  if (lastOutcomes.length > 0) {
    const resultCard = el('div', 'idle-card');
    resultCard.append(el('h3', 'idle-card__title', t('idle.gacha.result')));
    const grid = el('div', 'idle-outcomes');
    lastOutcomes.forEach((outcome, index) => grid.append(outcomeCard(ctx, outcome, index)));
    resultCard.append(grid);
    screen.append(resultCard);
  }

  screen.append(buildHistoryCard(config, save.gachaHistory ?? []));

  return screen;
}
