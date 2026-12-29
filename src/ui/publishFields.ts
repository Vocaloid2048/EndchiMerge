/**
 * 發布設定欄位：改以 Google 帳號登入取代手動輸入顯示名稱，保留原本的「同意分享」與自動上載邏輯。
 * Publish-settings fields: replaces manual display-name input with Google Sign-In while keeping sharing consent & upload flow.
 */

import { deleteUserAccount, getAuthState, signInWithGoogle, signOutUser, subscribeAuth } from '../game/auth';
import type { LeaderboardSource } from '../game/leaderboard';
import { i18nText } from '../i18n';
import { appendChildren, el } from './dom';

export interface PublishChange {
  field: 'name' | 'sharing';
  sharing: boolean;
}

export interface PublishFieldsOptions {
  source: LeaderboardSource;
  onApply?: (change: PublishChange) => void;
}

export interface PublishFields {
  readonly element: HTMLElement;
  sync(): void;
  focus(): void;
  dispose(): void;
}

export function createPublishFields(options: PublishFieldsOptions): PublishFields {
  const { source, onApply } = options;

  const accountRow = el('div', 'publish-fields__account');
  const accountText = el('span', 'publish-fields__account-text');
  const accountBtn = el('button', 'publish-fields__account-btn');
  accountBtn.type = 'button';
  appendChildren(accountRow, accountText, accountBtn);

  const deleteBtn = el('button', 'publish-fields__account-btn home-settings__btn--danger', '刪除帳戶');
  deleteBtn.type = 'button';
  deleteBtn.hidden = true;
  let delArmed = false;
  let delTimer: number | null = null;
  const resetDeleteBtn = (): void => {
    delArmed = false;
    if (delTimer !== null) {
      window.clearInterval(delTimer);
      delTimer = null;
    }
    deleteBtn.disabled = false;
    deleteBtn.textContent = '刪除帳戶';
  };
  deleteBtn.addEventListener('click', (): void => {
    if (!delArmed) {
      delArmed = true;
      let left = 5;
      deleteBtn.disabled = true;
      deleteBtn.textContent = `確認刪除帳戶 (${String(left)}s)`;
      if (delTimer !== null) window.clearInterval(delTimer);
      delTimer = window.setInterval((): void => {
        left -= 1;
        if (left <= 0) {
          if (delTimer !== null) window.clearInterval(delTimer);
          delTimer = null;
          deleteBtn.disabled = false;
          deleteBtn.textContent = '確認刪除帳戶';
        } else {
          deleteBtn.textContent = `確認刪除帳戶 (${String(left)}s)`;
        }
      }, 1000);
      return;
    }
    deleteBtn.disabled = true;
    void deleteUserAccount().then(() => window.location.reload());
  });
  accountRow.append(deleteBtn);

  const shareInput = el('input', 'publish-fields__share-input');
  shareInput.type = 'checkbox';

  const shareText = el('span', 'publish-fields__share-text');
  i18nText(shareText, 'publish.consent');

  const shareLabel = el('label', 'publish-fields__share');
  appendChildren(shareLabel, shareInput, shareText);

  const error = el('p', 'publish-fields__error');
  error.hidden = true;

  const element = el('div', 'publish-fields');
  appendChildren(element, accountRow, shareLabel, error);

  function renderAccount(): void {
    const auth = getAuthState();
    if (auth.status === 'signed_in' && auth.user !== null) {
      accountText.textContent = `Google 帳號：${auth.user.displayName}`;
      accountBtn.textContent = '登出';
      accountBtn.disabled = false;
      accountBtn.classList.remove('publish-fields__account-btn--primary');
      deleteBtn.hidden = false;
      if (source.displayName !== auth.user.displayName) {
        source.setDisplayName(auth.user.displayName);
      }
    } else {
      resetDeleteBtn();
      deleteBtn.hidden = true;
      accountText.textContent = auth.status === 'unconfigured' ? '尚未設定 Firebase 環境變數' : '尚未登入 Google 帳號';
      accountBtn.textContent = auth.status === 'signing_in' ? '登入中…' : '使用 Google 帳號登入';
      accountBtn.disabled = auth.status === 'signing_in';
      accountBtn.classList.add('publish-fields__account-btn--primary');
    }

    if (auth.error !== null) {
      error.textContent = auth.error;
      error.hidden = false;
    } else {
      error.hidden = true;
    }
  }

  function sync(): void {
    renderAccount();
    shareInput.checked = source.sharing;
  }

  function focus(): void {
    accountBtn.focus();
  }

  const onAccountClick = (): void => {
    const auth = getAuthState();
    if (auth.status === 'signed_in') {
      void signOutUser().then((): void => {
        renderAccount();
      });
    } else {
      void signInWithGoogle().then((user): void => {
        if (user !== null) {
          source.setDisplayName(user.displayName);
          onApply?.({ field: 'name', sharing: source.sharing });
        }
        renderAccount();
      });
    }
  };

  const onShareChange = (): void => {
    const want = shareInput.checked;
    if (!want) {
      source.setSharing(false);
      onApply?.({ field: 'sharing', sharing: false });

      return;
    }
    const auth = getAuthState();
    if (auth.status !== 'signed_in' || auth.user === null) {
      shareInput.checked = false;
      void signInWithGoogle().then((user): void => {
        if (user !== null) {
          source.setDisplayName(user.displayName);
          source.setSharing(true);
          shareInput.checked = true;
          onApply?.({ field: 'sharing', sharing: true });
        }
        renderAccount();
      });

      return;
    }
    if (source.displayName !== auth.user.displayName) {
      source.setDisplayName(auth.user.displayName);
    }
    source.setSharing(true);
    onApply?.({ field: 'sharing', sharing: true });
  };

  accountBtn.addEventListener('click', onAccountClick);
  shareInput.addEventListener('change', onShareChange);
  const unsubscribeAuth = subscribeAuth((): void => {
    renderAccount();
  });

  renderAccount();
  shareInput.checked = source.sharing;

  return {
    element,
    sync,
    focus,
    dispose(): void {
      resetDeleteBtn();
      accountBtn.removeEventListener('click', onAccountClick);
      shareInput.removeEventListener('change', onShareChange);
      unsubscribeAuth();
    },
  };
}
