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
  list.append(buildRow(t('idle.settings.langCat'), t('idle.settings.langSub'), langGroup, t('idle.settings.langNote')));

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
    const signOutBtn = el('button', 'home-settings__btn', t('idle.settings.signOut'));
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
    nickInput.placeholder = t('idle.settings.nickPlaceholder');
    const saveNickBtn = el('button', 'home-settings__btn home-settings__btn--primary', t('idle.settings.rename'));
    saveNickBtn.type = 'button';
    saveNickBtn.addEventListener('click', (): void => {
      saveNickBtn.disabled = true;
      void updateUserNickname(nickInput.value).then((res): void => {
        saveNickBtn.disabled = false;
        ctx.toast(res.ok ? t('idle.settings.renameOk') : (res.error ?? t('idle.settings.renameFail')));
        ctx.rerender();
      });
    });
    nickRow.append(nickInput, saveNickBtn);
    authControl.append(nickRow);

    const delBtn = el('button', 'home-settings__btn home-settings__btn--danger', t('idle.settings.delete'));
    delBtn.type = 'button';
    let delArmed = false;
    let delTimer: number | null = null;
    delBtn.addEventListener('click', (): void => {
      if (!delArmed) {
        delArmed = true;
        let left = 5;
        delBtn.disabled = true;
        delBtn.textContent = `${t('idle.settings.delete')} (${String(left)}s)`;
        if (delTimer !== null) window.clearInterval(delTimer);
        delTimer = window.setInterval((): void => {
          left -= 1;
          if (left <= 0) {
            if (delTimer !== null) window.clearInterval(delTimer);
            delTimer = null;
            delBtn.disabled = false;
            delBtn.textContent = `${t('idle.settings.delete')} (✓)`;
          } else {
            delBtn.textContent = `${t('idle.settings.delete')} (${String(left)}s)`;
          }
        }, 1000);
        return;
      }
      delBtn.disabled = true;
      void deleteUserAccount().then(() => window.location.reload());
    });
    authControl.append(delBtn);
  } else {
    const signInBtn = el('button', 'home-settings__btn home-settings__btn--primary');
    signInBtn.type = 'button';
    signInBtn.textContent = t(auth.status === 'signing_in' ? 'idle.settings.signingIn' : 'idle.settings.signIn');
    signInBtn.disabled = auth.status === 'signing_in';
    signInBtn.addEventListener('click', (): void => {
      void signInWithGoogle().then(() => ctx.rerender());
    });
    authControl.append(signInBtn);
  }
  if (auth.error !== null) authControl.append(el('p', 'home-settings__error', auth.error));
  const authNote = t(auth.status === 'unconfigured' ? 'idle.settings.accountUnconfigured' : 'idle.settings.accountNote');
  list.append(buildRow(t('idle.settings.accountCat'), t('idle.settings.accountSub'), authControl, authNote));

  // 3. 本機存檔重置（僅 localhost / 127.0.0.1 顯示）
  if (isLocalHost()) {
    const resetBtn = el('button', 'home-settings__btn home-settings__btn--danger', t('idle.settings.localBtn'));
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', (): void => {
      ctx.openModal({
        title: t('idle.settings.localBtn'),
        lines: [t('idle.settings.localConfirm')],
        actions: [
          { label: t('common.cancel') },
          { label: t('idle.settings.confirmReset'), primary: true, onClick: (): void => ctx.resetSave() },
        ],
      });
    });
    list.append(
      buildRow(
        t('idle.settings.localCat'),
        t('idle.settings.localSub'),
        resetBtn,
        t('idle.settings.localNote'),
      ),
    );
  }

  // 4. 非官方聲明
  const noticeWrap = el('div', 'home-settings__note');
  noticeWrap.append(createNotice({ zh: ctx.notice.zh, en: ctx.notice.en }));
  list.append(buildRow(t('idle.settings.noticeCat'), t('idle.more.noticeTitle'), noticeWrap));

  card.append(list);
  screen.append(card);

  return screen;
}
