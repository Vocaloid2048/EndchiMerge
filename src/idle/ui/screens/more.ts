/**
 * 更多畫面：二周目、設定（速度／跳過／語言）、帳號說明、重置存檔與非官方聲明。
 * More screen: New Game+, settings (speed/skip/language), account note, save reset and the unofficial notice.
 */

import { LOCALES, LOCALE_LABELS, isLocale, t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { createNotice } from '../../../ui/notice';
import { prestigeLoop, updateSettings, type IdleSave } from '../../core/player';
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

  const autoRow = el('div', 'idle-actions idle-more__autos');
  const autoPush = el('button', save.settings.autoPush ? 'idle-btn idle-btn--sm idle-btn--on' : 'idle-btn idle-btn--sm');
  autoPush.type = 'button';
  autoPush.prepend(uiIcon('play'));
  autoPush.append(el('span', undefined, `${t('idle.battle.autoPush')} · ${t(save.settings.autoPush ? 'idle.toggle.on' : 'idle.toggle.off')}`));
  autoPush.addEventListener('click', (): void => {
    ctx.commit(updateSettings(ctx.getSave(), { autoPush: !ctx.getSave().settings.autoPush }));
  });
  const autoBoss = el('button', save.settings.autoBoss ? 'idle-btn idle-btn--sm idle-btn--on' : 'idle-btn idle-btn--sm');
  autoBoss.type = 'button';
  autoBoss.prepend(uiIcon('crown'));
  autoBoss.append(el('span', undefined, `${t('idle.battle.autoBoss')} · ${t(save.settings.autoBoss ? 'idle.toggle.on' : 'idle.toggle.off')}`));
  autoBoss.addEventListener('click', (): void => {
    ctx.commit(updateSettings(ctx.getSave(), { autoBoss: !ctx.getSave().settings.autoBoss }));
  });
  autoRow.append(autoPush, autoBoss);
  card.append(autoRow);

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
  grid.append(buildSettingsCard(ctx, save));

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
