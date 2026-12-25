/**
 * 首頁設定彈窗：Google 帳號登入／登出（跨遊戲保存進度與排行榜）、語言切換與音樂靜音。
 * Home settings modal: Google Sign-In/Out (shared across games), language and music mute.
 */

import { getAuthState, signInWithGoogle, signOutUser, subscribeAuth } from '../game/auth';
import type { PreferencesStore } from '../game/preferences';
import { isLocale, LOCALE_LABELS, LOCALES } from '../i18n';
import { el } from './dom';

export interface HomeSettingsOptions {
  host: HTMLElement;
  preferences: PreferencesStore;
}

export interface HomeSettingsView {
  open(): void;
  close(): void;
}

export function createHomeSettings(options: HomeSettingsOptions): HomeSettingsView {
  const { host, preferences } = options;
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

    // 1. Google Account & Cloud Sync
    const authBox = el('section', 'home-settings__section');
    authBox.append(el('h3', 'home-settings__subtitle', 'Google 帳號與雲端存檔'));
    const auth = getAuthState();
    if (auth.status === 'signed_in' && auth.user !== null) {
      const userRow = el('div', 'home-settings__user');
      if (auth.user.photoURL !== null) {
        const avatar = el('img', 'home-settings__avatar');
        avatar.src = auth.user.photoURL;
        avatar.alt = auth.user.displayName;
        userRow.append(avatar);
      }
      const meta = el('div', 'home-settings__usermeta');
      meta.append(el('div', 'home-settings__username', auth.user.displayName));
      if (auth.user.email !== null) meta.append(el('div', 'home-settings__useremail', auth.user.email));
      const signOutBtn = el('button', 'home-settings__btn', '登出');
      signOutBtn.type = 'button';
      signOutBtn.addEventListener('click', (): void => {
        void signOutUser();
      });
      userRow.append(meta, signOutBtn);
      authBox.append(userRow);
      authBox.append(el('p', 'home-settings__note', '已連結 Google 帳號：以 Google UID 取代匿名裝置 ID，並透過既有後端資料庫保存三個遊戲的進度與排行榜。'));
    } else {
      const signInBtn = el('button', 'home-settings__btn home-settings__btn--primary');
      signInBtn.type = 'button';
      signInBtn.textContent = auth.status === 'signing_in' ? '登入中…' : '使用 Google 帳號登入';
      signInBtn.disabled = auth.status === 'signing_in';
      signInBtn.addEventListener('click', (): void => {
        void signInWithGoogle();
      });
      authBox.append(signInBtn);
      const hint =
        auth.status === 'unconfigured'
          ? '尚未設定 Firebase 環境變數（請在 .env 填入 VITE_FIREBASE_*）。'
          : '登入後可跨裝置保存進度，並以 Google 帳號 UID 綁定排行榜成績（取代單一裝置與匿名名稱）。';
      authBox.append(el('p', 'home-settings__note', hint));
    }
    if (auth.error !== null) {
      authBox.append(el('p', 'home-settings__error', auth.error));
    }
    card.append(authBox);

    // 2. Language
    const langBox = el('section', 'home-settings__section');
    langBox.append(el('h3', 'home-settings__subtitle', '語言'));
    const select = el('select', 'home-settings__select');
    for (const locale of LOCALES) {
      const opt = el('option', undefined, LOCALE_LABELS[locale]);
      opt.value = locale;
      opt.selected = locale === preferences.locale;
      select.append(opt);
    }
    select.addEventListener('change', (): void => {
      if (isLocale(select.value)) {
        preferences.setLocale(select.value);
        window.location.reload();
      }
    });
    langBox.append(select);
    card.append(langBox);

    // 3. Music mute
    const audioBox = el('section', 'home-settings__section home-settings__row');
    audioBox.append(el('span', 'home-settings__label', '背景音樂'));
    const muteBtn = el('button', 'home-settings__btn', preferences.musicMuted ? '已靜音（點擊開啟）' : '播放中（點擊靜音）');
    muteBtn.type = 'button';
    muteBtn.addEventListener('click', (): void => {
      preferences.setMusicMuted(!preferences.musicMuted);
      renderContent(card);
    });
    audioBox.append(muteBtn);
    card.append(audioBox);
  }

  function open(): void {
    if (overlay !== null) return;
    overlay = el('div', 'home-settings__overlay');
    const card = el('div', 'panel home-settings__card');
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
