/**
 * 設定畫面：對齊「方團團大作戰」與首頁設定的兩欄式玻璃設計（語言、Google 帳號、非官方聲明）；
 * 本機存檔重置僅於 localhost／127.0.0.1 顯示，不影響 Google 帳戶。
 * Settings screen aligned with merge's two-column design; local save reset is localhost/127.0.0.1 only.
 */

import {
  deleteUserAccount,
  getAuthState,
  signInWithGoogle,
  signOutUser,
  updateUserNickname,
} from '../../../game/auth';
import { LOCALES, LOCALE_LABELS, isLocale, t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { createNotice } from '../../../ui/notice';
import type { IdleUiContext } from '../context';

function isLocalHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;

  return host === 'localhost' || host === '127.0.0.1';
}

function buildRow(category: string, subtitle: string, control: HTMLElement, note?: string): HTMLElement {
  const row = el('div', 'home-settings__row');
  const cat = el('div', 'home-settings__cat', category);
  const body = el('div', 'home-settings__body');
  appendChildren(body, el('div', 'home-settings__subtitle', subtitle), control);
  if (note !== undefined && note !== '') body.append(el('p', 'home-settings__note', note));
  appendChildren(row, cat, body);

  return row;
}

/** 渲染設定畫面。 / Renders the Settings screen. */
export function renderMore(ctx: IdleUiContext): HTMLElement {
  const screen = el('div', 'idle-screen idle-more');
  const head = el('div', 'idle-screen__head');
  head.append(el('h2', 'idle-screen__title', t('idle.more.title')));
  screen.append(head);

  const card = el('div', 'idle-card home-settings__card idle-more__panel');
  const list = el('div', 'home-settings__list');

  // 1. 語言（沿用方團團大作戰的 radio pill 樣式）
  const langGroup = el('div', 'home-settings__pills');
  for (const locale of LOCALES) {
    const active = locale === ctx.preferences.locale;
    const pill = el('button', `home-settings__pill${active ? ' home-settings__pill--active' : ''}`);
    pill.type = 'button';
    pill.setAttribute('aria-pressed', String(active));
    pill.append(el('span', 'home-settings__dot'), el('span', undefined, LOCALE_LABELS[locale]));
    pill.addEventListener('click', (): void => {
      if (isLocale(locale) && locale !== ctx.preferences.locale) {
        ctx.preferences.setLocale(locale);
        window.location.reload();
      }
    });
    langGroup.append(pill);
  }
  list.append(buildRow('語言', '介面顯示語言', langGroup, '預設依照你的裝置或瀏覽器語言自動選擇。'));

  // 2. Google 帳號（與首頁、merge、citybloxx 共用）
  const auth = getAuthState();
  const authControl = el('div', 'home-settings__auth');
  if (auth.status === 'signed_in' && auth.user !== null) {
    const userBar = el('div', 'home-settings__user');
    if (auth.user.photoURL !== null) {
      const avatar = el('img', 'home-settings__avatar');
      avatar.src = auth.user.photoURL;
      avatar.alt = auth.user.displayName;
      userBar.append(avatar);
    }
    const meta = el('div', 'home-settings__usermeta');
    meta.append(el('div', 'home-settings__username', auth.user.displayName));
    if (auth.user.email !== null) meta.append(el('div', 'home-settings__useremail', auth.user.email));
    const signOutBtn = el('button', 'home-settings__btn', '登出');
    signOutBtn.type = 'button';
    signOutBtn.addEventListener('click', (): void => {
      void signOutUser().then(() => ctx.rerender());
    });
    userBar.append(meta, signOutBtn);
    authControl.append(userBar);

    const nickRow = el('div', 'home-settings__nickrow');
    const nickInput = el('input', 'home-settings__input');
    nickInput.type = 'text';
    nickInput.maxLength = 32;
    nickInput.value = auth.user.displayName;
    nickInput.placeholder = '輸入新暱稱';
    const saveNickBtn = el('button', 'home-settings__btn home-settings__btn--primary', '更改暱稱');
    saveNickBtn.type = 'button';
    saveNickBtn.addEventListener('click', (): void => {
      saveNickBtn.disabled = true;
      void updateUserNickname(nickInput.value).then((res): void => {
        saveNickBtn.disabled = false;
        ctx.toast(res.ok ? '已更新暱稱（將套用至該帳戶所有記錄）。' : (res.error ?? '更新失敗'));
        ctx.rerender();
      });
    });
    nickRow.append(nickInput, saveNickBtn);
    authControl.append(nickRow);

    const delBtn = el('button', 'home-settings__btn home-settings__btn--danger', '刪除帳戶');
    delBtn.type = 'button';
    delBtn.addEventListener('click', (): void => {
      ctx.openModal({
        title: '刪除帳戶',
        lines: ['確定要刪除帳戶並清除該帳戶所有資料嗎？此動作無法復原。'],
        actions: [
          { label: t('common.cancel') },
          {
            label: '刪除帳戶',
            primary: true,
            onClick: (): void => {
              void deleteUserAccount().then(() => ctx.rerender());
            },
          },
        ],
      });
    });
    authControl.append(delBtn);
  } else {
    const signInBtn = el('button', 'home-settings__btn home-settings__btn--primary');
    signInBtn.type = 'button';
    signInBtn.textContent = auth.status === 'signing_in' ? '登入中…' : '使用 Google 帳號登入';
    signInBtn.disabled = auth.status === 'signing_in';
    signInBtn.addEventListener('click', (): void => {
      void signInWithGoogle().then(() => ctx.rerender());
    });
    authControl.append(signInBtn);
  }
  if (auth.error !== null) authControl.append(el('p', 'home-settings__error', auth.error));
  const authNote =
    auth.status === 'unconfigured'
      ? '尚未設定 Firebase 環境變數（請在 .env 填入 VITE_FIREBASE_*）。'
      : '登入後以 Google UID 取代匿名裝置 ID，三個遊戲共用同一帳號同步進度與排行榜。';
  list.append(buildRow('帳號', 'Google 登入與雲端同步', authControl, authNote));

  // 3. 本機存檔重置（僅 localhost / 127.0.0.1 顯示）
  if (isLocalHost()) {
    const resetBtn = el('button', 'home-settings__btn home-settings__btn--danger', '重置本機存檔');
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', (): void => {
      ctx.openModal({
        title: '重置本機存檔',
        lines: ['只會清除本機瀏覽器中的 localStorage 遊戲存檔，不會影響你的 Google 帳戶與雲端資料。'],
        actions: [
          { label: t('common.cancel') },
          { label: '確認重置', primary: true, onClick: (): void => ctx.resetSave() },
        ],
      });
    });
    list.append(
      buildRow(
        '本機存檔',
        '開發測試工具（僅本機可見）',
        resetBtn,
        '僅在 localhost / 127.0.0.1 顯示。允許重置本機存檔，不會影響 Google 帳戶。',
      ),
    );
  }

  // 4. 非官方聲明
  const noticeWrap = el('div', 'home-settings__note');
  noticeWrap.append(createNotice({ zh: ctx.notice.zh, en: ctx.notice.en }));
  list.append(buildRow('聲明', t('idle.more.noticeTitle'), noticeWrap));

  card.append(list);
  screen.append(card);

  return screen;
}
