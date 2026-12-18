/**
 * 城市排行榜彈窗：`團團方城市` 專用的單一榜面（城市人口、全時段 Top 100）。
 * The city leaderboard popup: a single board for Endchi City (city population, all-time Top 100).
 *
 * 沿用合併遊戲排行榜的 `.leaderboard` 外觀、鍵盤與讀屏行為（Esc／背景點擊關閉、焦點還原），
 * 但只有一個分類、沒有分頁與模式篩選 —— 城市的人口公式只有一套，也不存在連擊或合成次數。
 * It reuses the merge leaderboard's `.leaderboard` look, keyboard and screen-reader behaviour
 * (Esc / backdrop closes, focus restore), but has one category and no tabs or mode filter — the
 * city has a single population formula and neither combos nor merge counts.
 */

import type { LeaderboardEntry, LeaderboardSource } from '../../game/leaderboard';
import { LEADERBOARD_LIMIT } from '../../game/leaderboard';
import type { ModeId } from '../../game/mode';
import { i18n, i18nAriaLabel, i18nText, i18nTitle, t } from '../../i18n';
import { appendChildren, el } from '../../ui/dom';
import { formatDuration } from '../../ui/duration';

export interface CityLeaderboardOptions {
  /** 掛載點（城市舞台）。 / Mounting point (the city stage). */
  readonly host: HTMLElement;
  /** 榜單來源。 / The leaderboard source. */
  readonly source: LeaderboardSource;
  /** 榜查詢的模式；城市固定用新玩法。 / The mode queried; the city always uses the new mode. */
  readonly mode?: ModeId;
  /** 顯示名次數；預設 `LEADERBOARD_LIMIT`。 / Rows shown; defaults to `LEADERBOARD_LIMIT`. */
  readonly limit?: number;
}

export interface CityLeaderboardView {
  open(): void;
  close(): void;
  readonly visible: boolean;
  dispose(): void;
}

function formatNumber(value: number): string {
  return value.toLocaleString('en-US');
}

/** 與主排行榜同一種時間寫法：`YYYY/MM/DD HH:mm`。 */
function formatWhen(at: number): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return '';

  const pad = (value: number): string => String(value).padStart(2, '0');

  return (
    `${String(date.getFullYear())}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/** 城市榜上顯示的人口文字（數字＋單位）。 */
function populationText(entry: LeaderboardEntry): string {
  return t('city.leaderboard.value', { value: formatNumber(entry.score) });
}

export function createCityLeaderboard(options: CityLeaderboardOptions): CityLeaderboardView {
  const { source } = options;
  const mode: ModeId = options.mode ?? 'new';
  const limit = Math.max(1, Math.trunc(options.limit ?? LEADERBOARD_LIMIT));

  const root = el('section', 'leaderboard city-leaderboard');
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  i18nAriaLabel(root, 'city.leaderboard.title');

  const title = el('h2', 'leaderboard__title');
  i18nText(title, 'city.leaderboard.title');

  const subtitle = el('p', 'leaderboard__subtitle');

  const closeButton = el('button', 'leaderboard__close', '×');
  closeButton.type = 'button';
  i18nAriaLabel(closeButton, 'leaderboard.close');

  const header = el('header', 'leaderboard__header');
  appendChildren(header, title, subtitle, closeButton);

  /* 單一榜面：用分頁列的樣式指出這一榜排的是什麼，而不是一個可按的分頁。 */
  /* One board: borrow the tab strip's look to name what the board ranks, as a label rather than a control. */
  const metricBar = el('div', 'leaderboard__tabs');
  const metric = el('span', 'leaderboard__tab leaderboard__tab--active');
  i18nText(metric, 'city.leaderboard.population');
  metricBar.append(metric);

  const list = el('ol', 'leaderboard__list');
  const listWrap = el('div', 'leaderboard__body');
  listWrap.append(list);

  const summary = el('p', 'leaderboard__self');
  summary.hidden = true;

  const card = el('div', 'leaderboard__card');
  appendChildren(card, header, metricBar, listWrap, summary);

  root.append(card);
  options.host.append(root);

  function renderLoading(): HTMLElement {
    const block = el('li', 'leaderboard__loading');
    block.setAttribute('role', 'status');

    const label = el('span', 'leaderboard__loadingText');
    i18nText(label, 'leaderboard.loading');

    const ring = el('span', 'leaderboard__spinner');
    ring.setAttribute('aria-hidden', 'true');

    appendChildren(block, label, ring);
    return block;
  }

  function render(): void {
    subtitle.textContent = t('leaderboard.subtitle', { limit: String(limit) });

    const snapshot = source.snapshot('score', limit, mode);
    const fetching = source.sharing && (source.isFetching?.('score', mode) ?? false);

    if (snapshot.entries.length === 0 && fetching) {
      list.replaceChildren(renderLoading());
      summary.hidden = true;
      return;
    }

    if (snapshot.entries.length === 0) {
      const empty = el('li', 'leaderboard__empty');
      empty.textContent = source.sharing
        ? t('city.leaderboard.emptyShare')
        : t('city.leaderboard.emptyNoShare');
      list.replaceChildren(empty);
      summary.hidden = true;
      return;
    }

    const rows = snapshot.entries.map((entry, index): HTMLElement => {
      const row = el('li', 'leaderboard__row');
      row.dataset['rank'] = String(index + 1);

      const rank = el('span', 'leaderboard__rank', `#${String(index + 1)}`);

      const who = el('span', 'leaderboard__who');
      appendChildren(
        who,
        el('span', 'leaderboard__name', entry.name === '' ? t('leaderboard.unnamed') : entry.name),
      );
      if (entry.name !== '' && entry.tag !== undefined && entry.tag !== '') {
        appendChildren(who, el('span', 'leaderboard__tag', `#${entry.tag}`));
      }

      const value = el('span', 'leaderboard__value', populationText(entry));
      const duration = el('span', 'leaderboard__duration', formatDuration(entry.durationMs));
      i18nTitle(duration, 'label.duration');
      const when = el('span', 'leaderboard__when', formatWhen(entry.at));

      appendChildren(row, rank, who, value, duration, when);
      return row;
    });

    list.replaceChildren(...rows);

    if (snapshot.self === null) {
      summary.hidden = true;
      return;
    }

    const { entry, rank, total, beats } = snapshot.self;
    const value = populationText(entry);
    summary.hidden = false;
    summary.textContent =
      rank > limit
        ? t('city.leaderboard.selfBeats', { value, beats: String(beats), total: String(total) })
        : t('city.leaderboard.self', { value, rank: String(rank), total: String(total) });
  }

  let previouslyFocused: HTMLElement | null = null;

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  };

  const onBackdropPointerDown = (event: PointerEvent): void => {
    if (event.target === root) close();
  };

  const onCloseClick = (): void => close();

  function close(): void {
    if (root.hidden) return;

    root.hidden = true;
    document.removeEventListener('keydown', onKeyDown, true);
    root.removeEventListener('pointerdown', onBackdropPointerDown);

    previouslyFocused?.focus();
    previouslyFocused = null;
  }

  function open(): void {
    if (!root.hidden) return;

    previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    /* 開窗抓一次最新的榜：快取拿不到別台裝置剛送出的成績，這一行就是「開榜即最新」。 */
    /* Fetches once on open: without it a score sent from another device would not show until the cache refreshed. */
    source.refresh?.(mode);

    render();
    root.hidden = false;
    document.addEventListener('keydown', onKeyDown, true);
    root.addEventListener('pointerdown', onBackdropPointerDown);

    closeButton.focus();
  }

  closeButton.addEventListener('click', onCloseClick);

  const unsubscribe = source.subscribe((): void => {
    if (!root.hidden) render();
  });

  const unsubscribeLocale = i18n.subscribe((): void => {
    if (!root.hidden) render();
  });

  return {
    get visible(): boolean {
      return !root.hidden;
    },

    open,
    close,

    dispose(): void {
      unsubscribe();
      unsubscribeLocale();
      closeButton.removeEventListener('click', onCloseClick);
      close();
      document.removeEventListener('keydown', onKeyDown, true);
      root.remove();
    },
  };
}
