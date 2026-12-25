/**
 * 設定畫面：語言、帳號說明、重置存檔與非官方聲明。
 * Settings screen: language, account note, save reset and the unofficial notice.
 */

import { getAuthState, signInWithGoogle, signOutUser } from '../../../game/auth';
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

function buildAuthCard(ctx: IdleUiContext): HTMLElement {
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', 'Google 帳號與雲端存檔'));
  const auth = getAuthState();
  if (auth.status === 'signed_in' && auth.user !== null) {
    card.append(el('p', 'idle-muted', `已登入：${auth.user.displayName}${auth.user.email !== null ? ` (${auth.user.email})` : ''}`));
    const outBtn = el('button', 'idle-btn idle-btn--sm', '登出');
    outBtn.type = 'button';
    outBtn.addEventListener('click', (): void => {
      void signOutUser().then(() => ctx.rerender());
    });
    card.append(outBtn);
  } else {
    const inBtn = el('button', 'idle-btn idle-btn--sm idle-btn--primary', auth.status === 'signing_in' ? '登入中…' : '使用 Google 帳號登入');
    inBtn.type = 'button';
    inBtn.disabled = auth.status === 'signing_in';
    inBtn.addEventListener('click', (): void => {
      void signInWithGoogle().then(() => ctx.rerender());
    });
    card.append(inBtn);
    if (auth.error !== null) card.append(el('p', 'idle-muted', auth.error));
  }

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
  side.append(buildAuthCard(ctx), buildAccountCard(ctx));

  const noticeCard = el('div', 'idle-card');
  noticeCard.append(el('h3', 'idle-card__title', t('idle.more.noticeTitle')));
  noticeCard.append(createNotice({ zh: ctx.notice.zh, en: ctx.notice.en }));
  side.append(noticeCard);

  grid.append(side);
  screen.append(grid);

  return screen;
}
