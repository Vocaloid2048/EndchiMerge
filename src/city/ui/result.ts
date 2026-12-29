/**
 * 單棟結算卡：成功或失敗（機會用盡／倒塌）的統計與回城市按鈕。
 * Per-building result card: stats for success or failure (out of chances / collapse) and a back-to-city button.
 */

import { i18nText, t, type MessageKey } from '../../i18n';
import { appendChildren, el } from '../../ui/dom';

export interface CityResultData {
  readonly success: boolean;
  readonly typeName: string;
  readonly floors: number;
  readonly accuracyPct: number;
  readonly perfectCount: number;
  readonly population: number;
  readonly reason: 'miss' | 'collapse' | null;
}

export interface CityResult {
  readonly root: HTMLElement;
  readonly closeButton: HTMLButtonElement;
  show(data: CityResultData): void;
  hide(): void;
}

/**
 * 建立結算覆蓋層（隱藏待用）；顯示時才寫入文案與數值。
 * Builds the result overlay (hidden by default); copy and values are written on show.
 */
export function createCityResult(): CityResult {
  const root = el('div', 'city-result');
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'city-result-title');

  const card = el('div', 'city-result__card');
  const title = el('h2', 'city-result__title');
  title.id = 'city-result-title';
  const reason = el('p', 'city-result__reason');

  const list = el('dl', 'city-result__stats');
  const rows: Record<string, HTMLElement> = {};
  const labels: readonly [string, MessageKey][] = [
    ['floors', 'city.board.floors'],
    ['accuracy', 'city.board.accuracy'],
    ['perfect', 'city.board.perfect'],
    ['population', 'city.board.population'],
  ];
  for (const [key, labelKey] of labels) {
    const row = el('div', 'city-result__row');
    const dt = el('dt', 'city-result__label');
    i18nText(dt, labelKey);
    const dd = el('dd', 'city-result__value');
    row.append(dt, dd);
    list.append(row);
    rows[key] = dd;
  }

  const close = el('button', 'city-btn city-btn--primary city-result__close');
  close.type = 'button';
  i18nText(close, 'city.result.back');

  appendChildren(card, title, reason, list, close);
  root.append(card);

  let previouslyFocused: HTMLElement | null = null;

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    close.click();
  };

  function hide(): void {
    if (root.hidden) return;
    root.hidden = true;
    document.removeEventListener('keydown', onKeyDown, true);
    if (previouslyFocused !== null && previouslyFocused.isConnected) previouslyFocused.focus();
    previouslyFocused = null;
  }

  return {
    root,
    closeButton: close,

    show(data: CityResultData): void {
      if (root.hidden) {
        previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }
      card.classList.toggle('city-result__card--fail', !data.success);
      title.textContent = data.success ? t('city.result.successTitle') : t('city.result.failTitle');
      if (data.success) {
        reason.textContent = data.typeName;
      } else {
        reason.textContent = data.reason === 'collapse' ? t('city.result.failCollapse') : t('city.result.failMiss');
      }
      rows['floors']!.textContent = String(data.floors);
      rows['accuracy']!.textContent = `${String(data.accuracyPct)}%`;
      rows['perfect']!.textContent = String(data.perfectCount);
      rows['population']!.textContent = data.population.toLocaleString('en-US');
      root.hidden = false;
      document.addEventListener('keydown', onKeyDown, true);
      close.focus();
    },

    hide,
  };
}
