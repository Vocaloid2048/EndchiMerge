/**
 * 更多畫面：成就、二周目、設定（速度／跳過／語言）、帳號說明、重置存檔與非官方聲明。
 * More screen: achievements, New Game+, settings (speed/skip/language), account note, save reset and the unofficial notice.
 */

import { LOCALES, LOCALE_LABELS, isLocale, t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { createNotice } from '../../../ui/notice';
import {
  achievementsState,
  claimAchievement,
  prestigeLoop,
  updateSettings,
  type IdleSave,
} from '../../core/player';
import type { IdleUiContext } from '../context';
import { num } from '../format';

function buildAchievements(ctx: IdleUiContext, save: IdleSave): HTMLElement {
  const config = ctx.config;
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', t('idle.more.achievements')));
  for (const entry of achievementsState(save, config)) {
    const row = el('div', `idle-achievement${entry.claimed ? ' idle-achievement--claimed' : ''}`);
    const info = el('div', 'idle-achievement__info');
    const rewards: string[] = [];
    if (entry.def.reward.universalFragments !== undefined) rewards.push(`${t('idle.res.fragments')} ×${num(entry.def.reward.universalFragments)}`);
    if (entry.def.reward.tickets !== undefined) rewards.push(`${t('idle.res.tickets')} ×${num(entry.def.reward.tickets)}`);
    appendChildren(
      info,
      el('div', 'idle-achievement__name', entry.def.name),
      el('div', 'idle-muted', `${entry.def.description} · ${rewards.join('、')}`),
    );
    row.append(info);
    if (entry.claimed) row.append(el('span', 'idle-chip idle-chip--good', t('idle.more.claimed')));
    else if (entry.unlocked) {
      const claim = el('button', 'idle-btn idle-btn--sm idle-btn--primary', t('idle.more.claim'));
      claim.type = 'button';
      claim.addEventListener('click', (): void => {
        const next = claimAchievement(ctx.getSave(), entry.def.id, config);
        if (next !== null) ctx.commit(next);
      });
      row.append(claim);
    } else {
      row.append(el('span', 'idle-muted', t('idle.more.locked')));
    }
    card.append(row);
  }

  return card;
}

function buildPrestigeCard(ctx: IdleUiContext, save: IdleSave): HTMLElement {
  const config = ctx.config;
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', t('idle.more.prestige')));
  card.append(el('p', 'idle-muted', t('idle.more.prestigeDesc')));
  const ready = save.progress.highestCleared >= config.balance.prestige.requiredClearedStage;
  if (ready) {
    const button = el('button', 'idle-btn idle-btn--primary', t('idle.more.prestigeButton', { loops: save.progress.loopCount }));
    button.type = 'button';
    button.addEventListener('click', (): void => {
      ctx.openModal({
        title: t('idle.more.prestige'),
        lines: [t('idle.more.prestigeDesc')],
        actions: [
          { label: t('common.cancel') },
          {
            label: t('idle.more.prestige'),
            primary: true,
            onClick: (): void => {
              const next = prestigeLoop(ctx.getSave(), config);
              if (next !== null) ctx.commit(next);
            },
          },
        ],
      });
    });
    card.append(button);
  } else {
    card.append(el('p', 'idle-muted', t('idle.more.prestigeLocked')));
  }

  return card;
}

function buildSettingsCard(ctx: IdleUiContext, save: IdleSave): HTMLElement {
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', t('idle.more.settings')));

  const speedLabel = el('h4', 'idle-subtitle', t('idle.more.speed'));
  const speeds = el('div', 'idle-tabs');
  for (const speed of [1, 2, 3] as const) {
    const button = el('button', `idle-tab${save.settings.speed === speed ? ' idle-tab--active' : ''}`, `${speed}×`);
    button.type = 'button';
    button.addEventListener('click', (): void => {
      ctx.commit(updateSettings(ctx.getSave(), { speed }));
    });
    speeds.append(button);
  }
  card.append(speedLabel, speeds);

  const skipButton = el('button', save.settings.skipBattle ? 'idle-btn idle-btn--on' : 'idle-btn', t('idle.more.skip'));
  skipButton.type = 'button';
  skipButton.addEventListener('click', (): void => {
    ctx.commit(updateSettings(ctx.getSave(), { skipBattle: !ctx.getSave().settings.skipBattle }));
  });
  card.append(skipButton);

  const langLabel = el('label', 'idle-field');
  langLabel.append(el('span', 'idle-muted', t('idle.more.language')));
  const select = el('select', 'idle-select');
  for (const locale of LOCALES) {
    const option = el('option', undefined, LOCALE_LABELS[locale]);
    option.value = locale;
    option.selected = locale === ctx.preferences.locale;
    select.append(option);
  }
  select.addEventListener('change', (): void => {
    if (isLocale(select.value)) {
      ctx.preferences.setLocale(select.value);
      window.location.reload();
    }
  });
  langLabel.append(select);
  card.append(langLabel);

  return card;
}

function buildAccountCard(ctx: IdleUiContext): HTMLElement {
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', t('idle.more.account')));
  card.append(el('p', 'idle-muted', t('idle.more.accountDesc')));
  const reset = el('button', 'idle-btn idle-btn--danger', t('idle.more.reset'));
  reset.type = 'button';
  reset.addEventListener('click', (): void => {
    ctx.openModal({
      title: t('idle.more.reset'),
      lines: [t('idle.more.resetConfirm')],
      actions: [
        { label: t('common.cancel') },
        { label: t('idle.more.reset'), primary: true, onClick: (): void => ctx.resetSave() },
      ],
    });
  });
  card.append(reset);

  return card;
}

/** 渲染更多畫面。 / Renders the More screen. */
export function renderMore(ctx: IdleUiContext): HTMLElement {
  const save = ctx.getSave();
  const screen = el('div', 'idle-screen idle-more');
  const head = el('div', 'idle-screen__head');
  head.append(el('h2', 'idle-screen__title', t('idle.more.title')));
  screen.append(head);

  const grid = el('div', 'idle-more__grid');
  grid.append(buildAchievements(ctx, save), buildSettingsCard(ctx, save));

  const side = el('div', 'idle-stack');
  side.append(buildPrestigeCard(ctx, save));

  const endless = el('div', 'idle-card');
  appendChildren(endless, el('h3', 'idle-card__title', t('idle.more.endless')), el('p', 'idle-muted', t('idle.more.endlessLocked')));
  side.append(endless, buildAccountCard(ctx));

  const noticeCard = el('div', 'idle-card');
  noticeCard.append(el('h3', 'idle-card__title', t('idle.more.noticeTitle')));
  noticeCard.append(createNotice({ zh: ctx.notice.zh, en: ctx.notice.en }));
  side.append(noticeCard);

  grid.append(side);
  screen.append(grid);

  return screen;
}
