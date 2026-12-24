/**
 * 更多畫面：二周目、設定（速度／跳過／語言）、帳號說明、重置存檔與非官方聲明。
 * More screen: New Game+, settings (speed/skip/language), account note, save reset and the unofficial notice.
 */

import { LOCALES, LOCALE_LABELS, isLocale, t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { createNotice } from '../../../ui/notice';
import { prestigeLoop, type IdleSave } from '../../core/player';
import type { IdleUiContext } from '../context';
import { uiIcon } from '../icons';

function buildPrestigeCard(ctx: IdleUiContext, save: IdleSave): HTMLElement {
  const config = ctx.config;
  const card = el('div', 'idle-card');
  const title = el('h3', 'idle-card__title idle-more__title');
  title.append(uiIcon('rotate'), el('span', undefined, t('idle.more.prestige')));
  card.append(title);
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

function buildSettingsCard(ctx: IdleUiContext): HTMLElement {
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', t('idle.more.settings')));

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
  grid.append(buildSettingsCard(ctx));

  const side = el('div', 'idle-stack');
  side.append(buildPrestigeCard(ctx, save));

  const endless = el('div', 'idle-card');
  const mainTotal = ctx.config.stages.chapters * ctx.config.stages.stagesPerChapter;
  const endlessUnlocked = save.progress.highestCleared >= mainTotal;
  const endlessText = endlessUnlocked
    ? t('idle.more.endlessUnlocked', { floor: Math.max(ctx.config.stages.endless.startFloor, save.progress.endlessFloor) })
    : t('idle.more.endlessLocked');
  appendChildren(endless, el('h3', 'idle-card__title', t('idle.more.endless')), el('p', 'idle-muted', endlessText));
  side.append(endless, buildAccountCard(ctx));

  const noticeCard = el('div', 'idle-card');
  noticeCard.append(el('h3', 'idle-card__title', t('idle.more.noticeTitle')));
  noticeCard.append(createNotice({ zh: ctx.notice.zh, en: ctx.notice.en }));
  side.append(noticeCard);

  grid.append(side);
  screen.append(grid);

  return screen;
}
