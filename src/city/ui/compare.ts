/**
 * 重蓋比較視窗：並列舊樓與新樓的樓層、準確率、Perfect 數與人口，讓玩家選擇保留或覆蓋。
 * Rebuild comparison dialog: old vs new floors, accuracy, perfect count and population, with keep or replace.
 */

import { i18nText, type MessageKey } from '../../i18n';
import { appendChildren, el } from '../../ui/dom';

export interface CityCompareSide {
  readonly floors: number;
  readonly accuracyPct: number;
  readonly perfectCount: number;
  readonly population: number;
}

export interface CityCompareDialogOptions {
  readonly host: HTMLElement;
  readonly onKeep: () => void;
  readonly onReplace: () => void;
}

export interface CityCompareDialog {
  open(oldSide: CityCompareSide, nextSide: CityCompareSide): void;
  close(): void;
  /** 語系切換後重寫動態數值（靜態文字由全域 `applyTo()` 更新）。 */
  /** Rewrites dynamic values after a locale change (static copy is updated by the global `applyTo()`). */
  refresh(): void;
  readonly visible: boolean;
  dispose(): void;
}

type CompareRowKey = 'floors' | 'accuracy' | 'perfect' | 'population';

const COMPARE_ROWS: readonly { readonly key: CompareRowKey; readonly labelKey: MessageKey }[] = [
  { key: 'floors', labelKey: 'city.board.floors' },
  { key: 'accuracy', labelKey: 'city.board.accuracy' },
  { key: 'perfect', labelKey: 'city.board.perfect' },
  { key: 'population', labelKey: 'city.board.population' },
];

function formatCompareValue(key: CompareRowKey, side: CityCompareSide): string {
  switch (key) {
    case 'floors':
      return String(side.floors);
    case 'accuracy':
      return `${String(side.accuracyPct)}%`;
    case 'perfect':
      return String(side.perfectCount);
    case 'population':
      return side.population.toLocaleString('en-US');
  }
}

/**
 * 建立重蓋比較覆蓋層；初始隱藏，`open()` 帶入新舊兩邊數值。
 * Builds the rebuild comparison overlay; hidden by default, `open()` receives the old and new sides.
 */
export function createCityCompareDialog(options: CityCompareDialogOptions): CityCompareDialog {
  const root = el('div', 'city-compare');
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'city-compare-title');

  const card = el('div', 'city-compare__card');
  const title = el('h2', 'city-compare__title');
  title.id = 'city-compare-title';
  i18nText(title, 'city.rebuild.title');
  const subtitle = el('p', 'city-compare__subtitle');
  i18nText(subtitle, 'city.rebuild.subtitle');

  const table = el('div', 'city-compare__table');
  const head = el('div', 'city-compare__row city-compare__row--head');
  const corner = el('span', 'city-compare__label');
  const oldHead = el('span', 'city-compare__value city-compare__value--old');
  i18nText(oldHead, 'city.rebuild.old');
  const newHead = el('span', 'city-compare__value city-compare__value--new');
  i18nText(newHead, 'city.rebuild.new');
  appendChildren(head, corner, oldHead, newHead);
  table.append(head);

  const oldValues = new Map<CompareRowKey, HTMLElement>();
  const newValues = new Map<CompareRowKey, HTMLElement>();
  for (const row of COMPARE_ROWS) {
    const line = el('div', 'city-compare__row');
    line.dataset['row'] = row.key;
    const label = el('span', 'city-compare__label');
    i18nText(label, row.labelKey);
    const oldCell = el('span', 'city-compare__value city-compare__value--old');
    const newCell = el('span', 'city-compare__value city-compare__value--new');
    appendChildren(line, label, oldCell, newCell);
    table.append(line);
    oldValues.set(row.key, oldCell);
    newValues.set(row.key, newCell);
  }

  const keepButton = el('button', 'city-btn city-btn--ghost city-compare__keep');
  keepButton.type = 'button';
  i18nText(keepButton, 'city.rebuild.keep');
  const replaceButton = el('button', 'city-btn city-btn--primary city-compare__replace');
  replaceButton.type = 'button';
  i18nText(replaceButton, 'city.rebuild.replace');
  const actions = el('div', 'city-compare__actions');
  appendChildren(actions, keepButton, replaceButton);

  appendChildren(card, title, subtitle, table, actions);
  root.append(card);
  options.host.append(root);

  let currentOld: CityCompareSide | null = null;
  let currentNew: CityCompareSide | null = null;

  function refresh(): void {
    if (currentOld === null || currentNew === null) return;
    for (const row of COMPARE_ROWS) {
      const oldCell = oldValues.get(row.key);
      const newCell = newValues.get(row.key);
      if (oldCell !== undefined) oldCell.textContent = formatCompareValue(row.key, currentOld);
      if (newCell !== undefined) newCell.textContent = formatCompareValue(row.key, currentNew);
    }
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      keep();
      return;
    }
    if (event.key !== 'Tab') return;
    const order = [keepButton, replaceButton];
    const index = order.indexOf(document.activeElement as HTMLButtonElement);
    if (index === -1) return;
    event.preventDefault();
    order[(index + (event.shiftKey ? -1 : 1) + order.length) % order.length]?.focus();
  };

  function keep(): void {
    close();
    options.onKeep();
  }

  function replace(): void {
    close();
    options.onReplace();
  }

  const onKeepClick = (): void => keep();
  const onReplaceClick = (): void => replace();
  keepButton.addEventListener('click', onKeepClick);
  replaceButton.addEventListener('click', onReplaceClick);

  function close(): void {
    if (root.hidden) return;
    root.hidden = true;
    currentOld = null;
    currentNew = null;
    document.removeEventListener('keydown', onKeyDown, true);
  }

  function open(oldSide: CityCompareSide, nextSide: CityCompareSide): void {
    currentOld = oldSide;
    currentNew = nextSide;
    refresh();
    root.hidden = false;
    document.addEventListener('keydown', onKeyDown, true);
    keepButton.focus();
  }

  return {
    open,
    close,
    refresh,
    get visible(): boolean {
      return !root.hidden;
    },
    dispose(): void {
      keepButton.removeEventListener('click', onKeepClick);
      replaceButton.removeEventListener('click', onReplaceClick);
      document.removeEventListener('keydown', onKeyDown, true);
      root.remove();
    },
  };
}
