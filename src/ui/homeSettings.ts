/**
 * 首頁設定彈窗：對齊「方團團大作戰」兩欄式設計（左欄分類、右欄「副標題 → 控件 → 說明」），
 * 僅包含三個遊戲共同的設定項目：語言、Google 帳號與背景音樂。
 * Home settings modal matching merge's two-column layout, containing shared settings only:
 * language, Google account and background music.
 */

import {
  deleteUserAccount,
  getAuthState,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  updateUserNickname,
} from '../game/auth';
import type { PreferencesStore } from '../game/preferences';
import { isLocale, LOCALE_LABELS, LOCALES } from '../i18n';
import { appendChildren, el } from './dom';

export interface HomeSettingsOptions {
  host: HTMLElement;
  preferences: PreferencesStore;
  onMusicChanged?: () => void;
}

export interface HomeSettingsView {
  open(): void;
  close(): void;
}

function buildRow(category: string, subtitle: string, control: HTMLElement, note: string): HTMLElement {
  const row = el('div', 'home-settings__row');
  const cat = el('div', 'home-settings__cat', category);
  const body = el('div', 'home-settings__body');
  appendChildren(body, el('div', 'home-settings__subtitle', subtitle), control, el('p', 'home-settings__note', note));
  appendChildren(row, cat, body);

  return row;
}

export function createHomeSettings(options: HomeSettingsOptions): HomeSettingsView {
  const { host, preferences, onMusicChanged } = options;
  let overlay: HTMLElement | null = null;
  let unsubscribe: (() => void) | null = null;

  function close(): void {
    unsubscribe?.();
    unsubscribe = null;
    overlay?.remove();
    overlay = null;
  }

  function renderContent(card: HTMLElement): void {
    card.replaceChildren();
    const head = el('div', 'home-settings__head');
    head.append(el('h2', 'home-settings__title', '設定'));
    const closeBtn = el('button', 'home-settings__close', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '關閉');
    closeBtn.addEventListener('click', close);
    head.append(closeBtn);
    card.append(head);

    const list = el('div', 'home-settings__list');

    // 1. 語言（沿用方團團大作戰的 radio pill 樣式）
    const langGroup = el('div', 'home-settings__pills');
    for (const locale of LOCALES) {
      const active = locale === preferences.locale;
      const pill = el('button', `home-settings__pill${active ? ' home-settings__pill--active' : ''}`);
      pill.type = 'button';
      pill.setAttribute('aria-pressed', String(active));
      pill.append(el('span', 'home-settings__dot'), el('span', undefined, LOCALE_LABELS[locale]));
      pill.addEventListener('click', (): void => {
        if (isLocale(locale) && locale !== preferences.locale) {
          preferences.setLocale(locale);
          window.location.reload();
        }
      });
      langGroup.append(pill);
    }
    list.append(buildRow('語言', '介面顯示語言', langGroup, '預設依照你的裝置或瀏覽器語言自動選擇。'));

    // 2. Google 帳號（跨三遊戲共用 UID）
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
        void signOutUser();
      });
      userBar.append(meta, signOutBtn);
      authControl.append(userBar);

      // 更改暱稱（套用至該帳戶所有記錄）
      const nickRow = el('div', 'home-settings__nickrow');
      const nickInput = el('input', 'home-settings__input');
      nickInput.type = 'text';
      nickInput.maxLength = 32;
      nickInput.value = auth.user.displayName;
      nickInput.placeholder = '輸入新暱稱';
      const saveNickBtn = el('button', 'home-settings__btn home-settings__btn--primary', '更改暱稱');
      saveNickBtn.type = 'button';
      const nickMsg = el('p', 'home-settings__note');
      nickMsg.hidden = true;
      saveNickBtn.addEventListener('click', (): void => {
        saveNickBtn.disabled = true;
        void updateUserNickname(nickInput.value).then((res): void => {
          saveNickBtn.disabled = false;
          nickMsg.hidden = false;
          nickMsg.textContent = res.ok ? '已更新暱稱（將套用至該帳戶所有記錄）。' : (res.error ?? '更新失敗');
        });
      });
      nickRow.append(nickInput, saveNickBtn);
      authControl.append(nickRow, nickMsg);

      // 刪除帳戶（5 秒倒數確認）
      const dangerRow = el('div', 'home-settings__dangerrow');
      const delBtn = el('button', 'home-settings__btn home-settings__btn--danger', '刪除帳戶');
      delBtn.type = 'button';
      let delArmed = false;
      let delTimer: number | null = null;
      delBtn.addEventListener('click', (): void => {
        if (!delArmed) {
          delArmed = true;
          let left = 5;
          delBtn.disabled = true;
          delBtn.textContent = `確認刪除帳戶 (${String(left)}s)`;
          if (delTimer !== null) window.clearInterval(delTimer);
          delTimer = window.setInterval((): void => {
            left -= 1;
            if (left <= 0) {
              if (delTimer !== null) window.clearInterval(delTimer);
              delTimer = null;
              delBtn.disabled = false;
              delBtn.textContent = '確認刪除帳戶（清除本機與雲端）';
            } else {
              delBtn.textContent = `確認刪除帳戶 (${String(left)}s)`;
            }
          }, 1000);
          return;
        }
        delBtn.disabled = true;
        void deleteUserAccount().then(() => window.location.reload());
      });
      dangerRow.append(delBtn);
      authControl.append(dangerRow);
    } else {
      const signInBtn = el('button', 'home-settings__btn home-settings__btn--primary');
      signInBtn.type = 'button';
      signInBtn.textContent = auth.status === 'signing_in' ? '登入中…' : '使用 Google 帳號登入';
      signInBtn.disabled = auth.status === 'signing_in';
      signInBtn.addEventListener('click', (): void => {
        void signInWithGoogle();
      });
      authControl.append(signInBtn);
    }
    if (auth.error !== null) {
      authControl.append(el('p', 'home-settings__error', auth.error));
    }
    const authNote =
      auth.status === 'unconfigured'
        ? '尚未設定 Firebase 環境變數（請在 .env 填入 VITE_FIREBASE_*）。'
        : '登入後以 Google UID 取代匿名裝置 ID，三個遊戲共用同一帳號同步進度與排行榜。';
    list.append(buildRow('帳號', 'Google 登入與雲端同步', authControl, authNote));

    // 3. 背景音樂
    const musicGroup = el('div', 'home-settings__pills');
    const playingPill = el('button', `home-settings__pill${!preferences.musicMuted ? ' home-settings__pill--active' : ''}`);
    playingPill.type = 'button';
    playingPill.append(el('span', 'home-settings__dot'), el('span', undefined, '播放中'));
    playingPill.addEventListener('click', (): void => {
      if (preferences.musicMuted) {
        preferences.setMusicMuted(false);
        onMusicChanged?.();
        renderContent(card);
      }
    });
    const mutedPill = el('button', `home-settings__pill${preferences.musicMuted ? ' home-settings__pill--active' : ''}`);
    mutedPill.type = 'button';
    mutedPill.append(el('span', 'home-settings__dot'), el('span', undefined, '已靜音'));
    mutedPill.addEventListener('click', (): void => {
      if (!preferences.musicMuted) {
        preferences.setMusicMuted(true);
        onMusicChanged?.();
        renderContent(card);
      }
    });
    musicGroup.append(playingPill, mutedPill);
    list.append(buildRow('音樂', '背景音樂開關', musicGroup, '設定會套用於首頁與各遊戲。'));

    card.append(list);
  }

  function open(): void {
    if (overlay !== null) return;
    overlay = el('div', 'home-settings__overlay');
    const card = el('div', 'home-settings__card');
    renderContent(card);
    overlay.append(card);
    overlay.addEventListener('click', (event): void => {
      if (event.target === overlay) close();
    });
    host.append(overlay);
    unsubscribe = subscribeAuth((): void => {
      renderContent(card);
    });
  }

  return { open, close };
}
