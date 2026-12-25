/**
 * 設定畫面：語言、帳號說明、重置存檔與非官方聲明。
 * Settings screen: language, account note, save reset and the unofficial notice.
 */

import { LOCALES, LOCALE_LABELS, isLocale, t } from '../../../i18n';
import { el } from '../../../ui/dom';
import { createNotice } from '../../../ui/notice';
import type { IdleUiContext } from '../context';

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

/** 渲染設定畫面。 / Renders the Settings screen. */
export function renderMore(ctx: IdleUiContext): HTMLElement {
  const screen = el('div', 'idle-screen idle-more');
  const head = el('div', 'idle-screen__head');
  head.append(el('h2', 'idle-screen__title', t('idle.more.title')));
  screen.append(head);

  const grid = el('div', 'idle-more__grid');
  grid.append(buildSettingsCard(ctx));

  const side = el('div', 'idle-stack');
  side.append(buildAccountCard(ctx));

  const noticeCard = el('div', 'idle-card');
  noticeCard.append(el('h3', 'idle-card__title', t('idle.more.noticeTitle')));
  noticeCard.append(createNotice({ zh: ctx.notice.zh, en: ctx.notice.en }));
  side.append(noticeCard);

  grid.append(side);
  screen.append(grid);

  return screen;
}
