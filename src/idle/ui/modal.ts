/**
 * 掛機模態框與浮動提示：確認、離線結算與抽卡等共用。
 * Idle modal and toast: shared by confirms, offline summaries and gacha outcomes.
 */

import { el } from '../../ui/dom';
import type { ModalOptions } from './context';

let activeModal: HTMLElement | null = null;

/** 關閉目前模態框（若有）。 / Closes the open modal, if any. */
export function closeModal(): void {
  activeModal?.remove();
  activeModal = null;
}

/** 在根節點上打開模態框；同一時間只有一個。 / Opens a modal inside the root; only one at a time. */
export function showModal(root: HTMLElement, options: ModalOptions): void {
  closeModal();
  const overlay = el('div', 'idle-modal');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.addEventListener('click', (event): void => {
    if (event.target === overlay) closeModal();
  });

  const card = el('div', 'idle-card idle-modal__card');
  const head = el('div', 'idle-modal__head');
  const title = el('h2', 'idle-modal__title', options.title);
  const closeBtn = el('button', 'idle-modal__close', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Close');
  closeBtn.addEventListener('click', (): void => closeModal());
  head.append(title, closeBtn);
  card.append(head);

  if (options.lines !== undefined) {
    for (const line of options.lines) card.append(el('p', 'idle-modal__line', line));
  }
  if (options.body !== undefined) card.append(options.body);

  let actions: HTMLElement | null = null;
  if (options.actions.length > 0) {
    actions = el('div', 'idle-modal__actions');
    for (const action of options.actions) {
      const button = el('button', action.primary === true ? 'idle-btn idle-btn--primary' : 'idle-btn', action.label);
      button.type = 'button';
      button.addEventListener('click', (): void => {
        closeModal();
        action.onClick?.();
      });
      actions.append(button);
    }
    card.append(actions);
  }
  overlay.append(card);
  root.append(overlay);
  activeModal = overlay;
  actions?.querySelector<HTMLButtonElement>('.idle-btn--primary')?.focus();
}

/** 建立浮動提示節點（由外殼控制顯示時間）。 / Builds the toast node (the shell controls its lifetime). */
export function createToast(): HTMLElement {
  const node = el('div', 'idle-toast');
  node.setAttribute('role', 'status');
  node.hidden = true;

  return node;
}

/** 顯示一句浮動提示。 / Shows one toast message. */
export function showToast(node: HTMLElement, message: string): void {
  node.textContent = message;
  node.hidden = false;
  node.classList.remove('idle-toast--show');
  /* 強制重排以重播過場動畫。 / Force a reflow so the transition replays. */
  void node.offsetWidth;
  node.classList.add('idle-toast--show');
}

/** 隱藏浮動提示。 / Hides the toast. */
export function hideToast(node: HTMLElement): void {
  node.classList.remove('idle-toast--show');
  node.hidden = true;
}
