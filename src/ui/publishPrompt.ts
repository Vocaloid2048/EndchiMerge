/**
 * 首次開啟排行榜的登入引導彈窗：改以 Google 登入取代手動輸入名稱，
 * 登入成功後沿用原本的 `setDisplayName` + `setSharing(true)` 自動上載並開啟排行榜。
 * First-open leaderboard prompt: replaces manual name input with Google Sign-In,
 * then reuses the existing `setDisplayName` + `setSharing(true)` upload flow and opens the board.
 */

import { getAuthState, signInWithGoogle, subscribeAuth, type AuthUser } from '../game/auth';
import type { LeaderboardSource } from '../game/leaderboard';
import { i18nAriaLabel, i18nText } from '../i18n';
import { appendChildren, el } from './dom';

export interface PublishPromptOptions {
  host: HTMLElement;
  source: LeaderboardSource;
  onSaved?: () => void;
}

export interface PublishPromptView {
  open(): void;
  close(): void;
  readonly visible: boolean;
  dispose(): void;
}

export function createPublishPrompt(options: PublishPromptOptions): PublishPromptView {
  const { source, onSaved } = options;

  const root = el('section', 'publish-prompt');
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  i18nAriaLabel(root, 'publishPrompt.title');

  const title = el('h2', 'publish-prompt__title');
  i18nText(title, 'publishPrompt.title');

  const message = el('p', 'publish-prompt__message', '使用 Google 帳號登入後，將自動綁定你的顯示名稱並同步最高成績至排行榜。');

  const statusNote = el('p', 'publish-prompt__status');
  statusNote.hidden = true;

  const signInBtn = el('button', 'publish-prompt__google', '使用 Google 帳號登入並開啟排行榜');
  signInBtn.type = 'button';

  const skip = el('button', 'publish-prompt__skip');
  skip.type = 'button';
  i18nText(skip, 'publishPrompt.skip');

  const actions = el('div', 'publish-prompt__actions');
  appendChildren(actions, signInBtn, skip);

  const card = el('div', 'publish-prompt__card');
  appendChildren(card, title, message, statusNote, actions);

  root.append(card);
  options.host.append(root);

  let previouslyFocused: HTMLElement | null = null;
  let unsubscribeAuth: (() => void) | null = null;

  function applyUserAndOpen(user: AuthUser): void {
    source.setDisplayName(user.displayName);
    if (!source.sharing) {
      source.setSharing(true);
    }
    source.finishPublishPrompt();
    close();
    onSaved?.();
  }

  function renderAuthStatus(): void {
    const auth = getAuthState();
    signInBtn.disabled = auth.status === 'signing_in';
    signInBtn.textContent = auth.status === 'signing_in' ? '登入中…' : '使用 Google 帳號登入並開啟排行榜';
    if (auth.error !== null) {
      statusNote.textContent = auth.error;
      statusNote.hidden = false;
    } else if (auth.status === 'unconfigured') {
      statusNote.textContent = '尚未設定 VITE_FIREBASE_* 環境變數。';
      statusNote.hidden = false;
    } else {
      statusNote.hidden = true;
    }
  }

  const onSignInClick = (): void => {
    void signInWithGoogle().then((user): void => {
      if (user !== null) applyUserAndOpen(user);
    });
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss();
    }
  };

  const onBackdropPointerDown = (event: PointerEvent): void => {
    if (event.target === root) dismiss();
  };

  function dismiss(): void {
    source.finishPublishPrompt();
    close();
  }

  function onSkipClick(): void {
    dismiss();
  }

  function close(): void {
    if (root.hidden) return;
    unsubscribeAuth?.();
    unsubscribeAuth = null;
    root.hidden = true;
    document.removeEventListener('keydown', onKeyDown, true);
    root.removeEventListener('pointerdown', onBackdropPointerDown);
    previouslyFocused?.focus();
    previouslyFocused = null;
  }

  function open(): void {
    const current = getAuthState();
    if (current.status === 'signed_in' && current.user !== null) {
      applyUserAndOpen(current.user);

      return;
    }
    if (!root.hidden) return;

    previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    renderAuthStatus();
    root.hidden = false;
    document.addEventListener('keydown', onKeyDown, true);
    root.addEventListener('pointerdown', onBackdropPointerDown);
    unsubscribeAuth = subscribeAuth((next): void => {
      if (next.status === 'signed_in' && next.user !== null) {
        applyUserAndOpen(next.user);
      } else {
        renderAuthStatus();
      }
    });
    signInBtn.focus();
  }

  signInBtn.addEventListener('click', onSignInClick);
  skip.addEventListener('click', onSkipClick);

  return {
    get visible(): boolean {
      return !root.hidden;
    },
    open,
    close,
    dispose(): void {
      signInBtn.removeEventListener('click', onSignInClick);
      skip.removeEventListener('click', onSkipClick);
      unsubscribeAuth?.();
      close();
      document.removeEventListener('keydown', onKeyDown, true);
      root.remove();
    },
  };
}
