/**
 * 棋盤畫面：頂欄、16×16 棋盤（可縮放拖曳）、地格卡（建造／重蓋／搬遷）、樓型選單、比較視窗與新城市。
 * Board screen: top bar, zoomable 16×16 grid, cell card (build / rebuild / move), building sheet, compare dialog and new city.
 */

import { cellGroup, ringMultiplier, ringOf } from '../core/cells';
import type { City } from '../core/city';
import type { CityBuildingType, CityConfig } from '../core/config';
import { i18nAriaLabel, i18nText, t } from '../../i18n';
import { appendChildren, el } from '../../ui/dom';
import { createAssetIcon, createIcon } from '../../ui/icons';
import { cityBoardLayout, type CityLayout } from '../design';
import { characterArtUrl } from '../render/assets';
import { BOARD_VIEW_RESET, normalizeView, panBy, zoomAt, type BoardViewState } from './boardView';

export interface BoardScreenOptions {
  readonly config: CityConfig;
  readonly city: City;
  readonly layout: CityLayout;
  /** 初始舞台設計寬度（寬視窗時大於 1920）；未給時用版面的基準寬。 */
  /** Initial design stage width (> 1920 on wide viewports); falls back to the layout's base width. */
  readonly stageWidth?: number;
  readonly onBuild: (typeId: string, x: number, y: number) => void;
  readonly onMoveBuilding: (fromX: number, fromY: number, toX: number, toY: number) => boolean;
  readonly onNewCity: () => void;
  readonly onOpenSettings: () => void;
  /** 頂欄獎盃鍵：開啟城市排行榜（或首次的發布詢問）。 */
  /** The top-bar trophy button: opens the city leaderboard (or the first-run publish prompt). */
  readonly onOpenLeaderboard: () => void;
}

export interface BoardScreen {
  readonly root: HTMLElement;
  readonly backButton: HTMLButtonElement;
  setLayout(layout: CityLayout, stageWidth?: number): void;
  update(): void;
  /** 清空選取、搬遷模式與視角（新城市後用）。 */
  /** Clears the selection, move mode and view (used after a new city). */
  reset(): void;
}

function formatMultiplier(value: number): string {
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
}

function place(node: HTMLElement, rect: { x: number; y: number; width: number; height: number }): void {
  node.style.left = `${String(rect.x)}px`;
  node.style.top = `${String(rect.y)}px`;
  node.style.width = `${String(rect.width)}px`;
  node.style.height = `${String(rect.height)}px`;
}

interface PointerPoint {
  readonly x: number;
  readonly y: number;
}

interface PinchState {
  readonly distance: number;
  readonly midX: number;
  readonly midY: number;
}

/**
 * 建立棋盤畫面並回傳根節點、返回鍵與重繪／重設函式。
 * Builds the board screen and returns its root, back button and refresh/reset functions.
 */
export function createBoardScreen(options: BoardScreenOptions): BoardScreen {
  const { config, city } = options;
  const size = config.board.size;

  const root = el('div', 'city-board');

  let selected: { x: number; y: number } | null = null;
  let moveFrom: { x: number; y: number } | null = null;
  let avatarKey = '';
  let lastUnlockedCount = city.unlockedTypes.length;
  let toastTimer: number | null = null;
  let view: BoardViewState = BOARD_VIEW_RESET;

  const top = el('header', 'city-board__top');
  const back = el('button', 'city-iconbtn city-back');
  back.type = 'button';
  i18nAriaLabel(back, 'city.back');
  back.append(createIcon('back'));
  const newCityBtn = el('button', 'city-btn city-btn--ghost city-board__new');
  newCityBtn.type = 'button';
  i18nText(newCityBtn, 'city.board.newCity');
  const title = el('h1', 'city-board__title');
  i18nText(title, 'game.citybloxx.name');
  const spacer = el('span', 'city-board__spacer');
  appendChildren(top, back, title, spacer, newCityBtn);

  const settingsButton = el('button', 'city-iconbtn city-settings-btn');
  settingsButton.type = 'button';
  i18nAriaLabel(settingsButton, 'city.settings.title');
  settingsButton.append(createAssetIcon('settings'));
  settingsButton.addEventListener('click', (): void => options.onOpenSettings());

  const stats = el('section', 'city-card city-board__stats');
  const statsMain = el('div', 'city-board__stats-main');
  const statsLabel = el('p', 'city-card__label');
  i18nText(statsLabel, 'city.stats.population');
  const statsValue = el('p', 'city-card__value');
  statsMain.append(statsLabel, statsValue);
  const statsSide = el('div', 'city-board__stats-side');
  const statsProgress = el('p', 'city-board__progress');
  const statsBuildings = el('p', 'city-board__buildings');
  const statsTokens = el('p', 'city-board__tokens');
  statsSide.append(statsProgress, statsBuildings, statsTokens);
  stats.append(statsMain, statsSide);

  /* 排行榜獎盃鍵與「?」、設定、音樂同排（舞臺頂欄右上角），不再獨佔統計卡第二行。 */
  /* The leaderboard trophy shares the top row with "?", settings and music instead of sitting alone in the stats card's second row. */
  const statsLeaderboard = el('button', 'city-iconbtn city-board__leaderboard');
  statsLeaderboard.type = 'button';
  i18nAriaLabel(statsLeaderboard, 'toolbar.leaderboard');
  statsLeaderboard.append(createAssetIcon('trophy'));
  statsLeaderboard.addEventListener('click', (): void => options.onOpenLeaderboard());

  const wrap = el('div', 'city-board__wrap');
  const grid = el('div', 'city-board__grid');
  grid.setAttribute('role', 'grid');
  i18nAriaLabel(grid, 'city.board.gridAria');
  const cells: HTMLButtonElement[] = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const cell = el('button', 'city-cell');
      cell.type = 'button';
      cell.setAttribute('role', 'gridcell');
      cell.dataset['x'] = String(x);
      cell.dataset['y'] = String(y);
      const ring = ringOf(x, y, size);
      cell.dataset['ring'] = String(ring);
      const edges: string[] = [];
      if (y > 0 && ringOf(x, y - 1, size) < ring) edges.push('t');
      if (y < size - 1 && ringOf(x, y + 1, size) < ring) edges.push('b');
      if (x > 0 && ringOf(x - 1, y, size) < ring) edges.push('l');
      if (x < size - 1 && ringOf(x + 1, y, size) < ring) edges.push('r');
      if (edges.length > 0) cell.dataset['edges'] = edges.join(' ');
      if ((x + y) % 2 === 0) cell.classList.add('city-cell--alt');
      cell.addEventListener('click', (): void => pickCell(x, y));
      grid.append(cell);
      cells.push(cell);
    }
  }
  wrap.append(grid);

  /* 棋盤縮放與拖曳：雙指縮放、單指／滑鼠拖曳、滾輪縮放；只作用在棋盤畫面。 */
  /* Board zoom and pan: pinch zoom, one-finger / mouse drag and wheel zoom; only on the board screen. */
  const pointers = new Map<number, PointerPoint>();
  let pinch: PinchState | null = null;
  let dragMoved = false;
  let suppressClick = false;
  let lastPointer: PointerPoint | null = null;
  let downPointer: PointerPoint | null = null;
  let clearClickTimer: number | null = null;

  function layoutScale(): number {
    const width = root.offsetWidth;
    return width > 0 ? root.getBoundingClientRect().width / width : 1;
  }

  function anchorPoint(clientX: number, clientY: number): { x: number; y: number } {
    const scale = layoutScale();
    const rect = wrap.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / scale - grid.offsetLeft,
      y: (clientY - rect.top) / scale - grid.offsetTop,
    };
  }

  function viewSize(): { width: number; height: number } {
    return { width: grid.clientWidth, height: grid.clientHeight };
  }

  function applyView(next: BoardViewState): void {
    view = normalizeView(next, viewSize());
    grid.style.transform = `translate(${view.panX}px, ${view.panY}px) scale(${view.zoom})`;
    wrap.classList.toggle('city-board__wrap--zoomed', view.zoom > 1.001);
  }

  function resetView(): void {
    pointers.clear();
    pinch = null;
    lastPointer = null;
    downPointer = null;
    dragMoved = false;
    suppressClick = false;
    if (clearClickTimer !== null) {
      window.clearTimeout(clearClickTimer);
      clearClickTimer = null;
    }
    applyView(BOARD_VIEW_RESET);
  }

  function readPinch(): PinchState | null {
    const points = [...pointers.values()];
    if (points.length < 2) return null;
    const a = points[0]!;
    const b = points[1]!;
    return {
      distance: Math.hypot(b.x - a.x, b.y - a.y),
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2,
    };
  }

  function onWrapPointerDown(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (clearClickTimer !== null) {
      window.clearTimeout(clearClickTimer);
      clearClickTimer = null;
    }
    suppressClick = false;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      dragMoved = false;
      lastPointer = { x: event.clientX, y: event.clientY };
      downPointer = lastPointer;
      pinch = null;
    } else if (pointers.size === 2) {
      dragMoved = true;
      suppressClick = true;
      lastPointer = null;
      downPointer = null;
      pinch = readPinch();
    }
  }

  function onWindowPointerMove(event: PointerEvent): void {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size >= 2) {
      const nextPinch = readPinch();
      if (pinch !== null && nextPinch !== null) {
        const anchor = anchorPoint(nextPinch.midX, nextPinch.midY);
        const ratio = nextPinch.distance / Math.max(1, pinch.distance);
        applyView(zoomAt(view, viewSize(), anchor.x, anchor.y, view.zoom * ratio));
      }
      pinch = nextPinch;
      return;
    }

    if (lastPointer === null || downPointer === null) return;
    if (!dragMoved) {
      const travelled = Math.hypot(event.clientX - downPointer.x, event.clientY - downPointer.y);
      lastPointer = { x: event.clientX, y: event.clientY };
      if (travelled <= 6) return;
      dragMoved = true;
      suppressClick = true;
    }
    const scale = Math.max(0.0001, layoutScale());
    const dx = (event.clientX - lastPointer.x) / scale;
    const dy = (event.clientY - lastPointer.y) / scale;
    lastPointer = { x: event.clientX, y: event.clientY };
    if (view.zoom > 1.001) applyView(panBy(view, viewSize(), dx, dy));
  }

  function onWindowPointerEnd(event: PointerEvent): void {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    if (pointers.size === 1) {
      const remaining = [...pointers.values()][0]!;
      lastPointer = { x: remaining.x, y: remaining.y };
      downPointer = null;
      dragMoved = true;
      pinch = null;
      return;
    }
    if (pointers.size === 0) {
      pinch = null;
      lastPointer = null;
      downPointer = null;
      clearClickTimer = window.setTimeout((): void => {
        suppressClick = false;
        clearClickTimer = null;
      }, 0);
    }
  }

  function onWrapWheel(event: WheelEvent): void {
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
    const factor = Math.exp(-event.deltaY * unit * 0.0015);
    const anchor = anchorPoint(event.clientX, event.clientY);
    applyView(zoomAt(view, viewSize(), anchor.x, anchor.y, view.zoom * factor));
  }

  function onWrapClickCapture(event: MouseEvent): void {
    if (!suppressClick) return;
    event.stopPropagation();
    event.preventDefault();
    suppressClick = false;
  }

  wrap.addEventListener('pointerdown', onWrapPointerDown);
  window.addEventListener('pointermove', onWindowPointerMove);
  window.addEventListener('pointerup', onWindowPointerEnd);
  window.addEventListener('pointercancel', onWindowPointerEnd);
  wrap.addEventListener('wheel', onWrapWheel, { passive: false });
  wrap.addEventListener('click', onWrapClickCapture, true);

  /* 底部資訊卡：未選格顯示提示、圖例與加成範圍，選格後顯示座標、圈加成、四隻角色與動作；兩者下方都列出各類樓宇統計。 */
  /* Bottom card: hint, legend and bonus zones when nothing is selected; the cell, ring bonus, four characters and action when selected; both end with per-type city stats. */
  const card = el('section', 'city-card city-board__card');
  const defaultBox = el('div', 'city-board__default');
  const hint = el('p', 'city-board__hint');
  i18nText(hint, 'city.board.pickHint');
  const tipLine = el('p', 'city-board__tip');
  i18nText(tipLine, 'city.board.tipLine');
  const legend = el('div', 'city-board__legend');
  const legendItems = new Map<string, HTMLElement>();
  for (const type of config.buildings) {
    const item = el('span', 'city-legend__item');
    const swatch = el('span', 'city-legend__swatch');
    swatch.style.background = type.color;
    const name = el('span', 'city-legend__name');
    i18nText(name, type.nameKey);
    item.dataset['type'] = type.id;
    appendChildren(item, swatch, name);
    legend.append(item);
    legendItems.set(type.id, item);
  }

  const ringsTitle = el('p', 'city-board__subtitle');
  i18nText(ringsTitle, 'city.board.bonusZones');
  const ringLegend = el('div', 'city-board__rings');
  const ringCount = Math.ceil(size / 2);
  for (let ring = 1; ring <= ringCount; ring += 1) {
    const chip = el('span', 'city-ring-chip');
    chip.dataset['ring'] = String(ring);
    const swatch = el('span', 'city-ring-chip__swatch');
    const label = el('span', 'city-ring-chip__label', t('city.board.ring', {
      multiplier: formatMultiplier(config.ring.multipliers[ring - 1] ?? config.ring.floor),
    }));
    appendChildren(chip, swatch, label);
    ringLegend.append(chip);
  }
  defaultBox.append(hint, tipLine, legend, ringsTitle, ringLegend);

  const cellBox = el('div', 'city-board__cell');
  cellBox.hidden = true;
  const head = el('div', 'city-board__cellhead');
  const coord = el('span', 'city-board__coord');
  const ringLabel = el('span', 'city-board__ring');
  head.append(coord, ringLabel);
  const avatars = el('div', 'city-board__avatars');
  const info = el('p', 'city-board__info');
  const actions = el('div', 'city-board__actions');
  const buildBtn = el('button', 'city-btn city-btn--primary city-board__build');
  buildBtn.type = 'button';
  i18nText(buildBtn, 'city.board.build');
  const builtChip = el('span', 'city-chip');
  i18nText(builtChip, 'city.board.built');
  builtChip.hidden = true;
  const rebuildBtn = el('button', 'city-btn city-btn--ghost city-board__rebuild');
  rebuildBtn.type = 'button';
  i18nText(rebuildBtn, 'city.board.rebuild');
  rebuildBtn.hidden = true;
  const moveBtn = el('button', 'city-btn city-btn--ghost city-board__move');
  moveBtn.type = 'button';
  i18nText(moveBtn, 'city.board.move');
  moveBtn.hidden = true;
  const cancelMoveBtn = el('button', 'city-btn city-btn--ghost city-board__cancel-move');
  cancelMoveBtn.type = 'button';
  i18nText(cancelMoveBtn, 'city.board.moveCancel');
  cancelMoveBtn.hidden = true;
  appendChildren(actions, buildBtn, builtChip, rebuildBtn, moveBtn, cancelMoveBtn);
  cellBox.append(head, avatars, info, actions);

  const statsSection = el('section', 'city-stats');
  const statsTitle = el('p', 'city-stats__title');
  i18nText(statsTitle, 'city.stats.byType');
  const statsList = el('div', 'city-stats__list');
  const statValues = new Map<string, HTMLElement>();
  const statTiles = new Map<string, HTMLElement>();
  for (const type of config.buildings) {
    const tile = el('div', 'city-stat');
    tile.dataset['type'] = type.id;
    const swatch = el('span', 'city-stat__swatch');
    swatch.style.background = type.color;
    const text = el('span', 'city-stat__text');
    const name = el('span', 'city-stat__name');
    i18nText(name, type.nameKey);
    const value = el('span', 'city-stat__value');
    text.append(name, value);
    appendChildren(tile, swatch, text);
    statsList.append(tile);
    statValues.set(type.id, value);
    statTiles.set(type.id, tile);
  }
  statsSection.append(statsTitle, statsList);

  card.append(defaultBox, cellBox, statsSection);

  const toast = el('div', 'city-toast');
  toast.hidden = true;
  toast.setAttribute('role', 'status');

  const sheet = el('div', 'city-sheet');
  sheet.hidden = true;
  const sheetBackdrop = el('div', 'city-sheet__backdrop');
  const sheetPanel = el('div', 'city-sheet__panel');
  sheetPanel.setAttribute('role', 'dialog');
  sheetPanel.setAttribute('aria-modal', 'true');
  sheetPanel.setAttribute('aria-labelledby', 'city-sheet-title');
  const sheetTitle = el('h2', 'city-sheet__title');
  sheetTitle.id = 'city-sheet-title';
  i18nText(sheetTitle, 'city.sheet.title');
  const sheetList = el('div', 'city-sheet__list');
  const sheetClose = el('button', 'city-btn city-btn--ghost city-sheet__close');
  sheetClose.type = 'button';
  i18nText(sheetClose, 'city.sheet.close');
  sheetPanel.append(sheetTitle, sheetList, sheetClose);
  sheet.append(sheetBackdrop, sheetPanel);
  sheetBackdrop.addEventListener('click', closeSheet);
  sheetClose.addEventListener('click', closeSheet);

  function setLayout(layout: CityLayout, stageWidth: number | undefined = options.stageWidth): void {
    const rects = cityBoardLayout(layout, stageWidth);
    place(top, rects.top);
    place(stats, rects.stats);
    place(wrap, rects.board);
    place(card, rects.card);
    applyView(view);
  }
  setLayout(options.layout, options.stageWidth);

  root.append(top, settingsButton, statsLeaderboard, stats, wrap, card, toast, sheet);

  let sheetReturnFocus: HTMLElement | null = null;

  function closeSheet(): void {
    if (sheet.hidden) return;
    sheet.hidden = true;
    if (sheetReturnFocus !== null && sheetReturnFocus.isConnected) sheetReturnFocus.focus();
    sheetReturnFocus = null;
  }

  root.addEventListener('keydown', (event): void => {
    if (!sheet.hidden && event.key === 'Escape') {
      event.preventDefault();
      closeSheet();
    }
  });

  function showMessage(message: string): void {
    toast.textContent = message;
    toast.hidden = false;
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout((): void => {
      toast.hidden = true;
      toastTimer = null;
    }, 2600);
  }

  function showToast(name: string): void {
    showMessage(t('city.unlock.toast', { name }));
  }

  function openSheet(): void {
    if (selected === null || moveFrom !== null) return;
    sheetList.replaceChildren();

    for (const type of config.buildings) {
      const unlocked = city.isTypeUnlocked(type.id);
      const button = el('button', 'city-type');
      button.type = 'button';
      button.dataset['type'] = type.id;

      const swatch = el('span', 'city-type__swatch');
      swatch.style.background = type.color;
      const textBox = el('span', 'city-type__text');
      const name = el('span', 'city-type__name', t(type.nameKey));
      const meta = el('span', 'city-type__meta');
      if (unlocked) {
        meta.textContent = type.endless ? t('city.type.endless') : t('city.type.floors', { floors: type.floors });
      } else {
        meta.textContent = t('city.type.locked', { threshold: type.unlockAt.toLocaleString('en-US') });
      }
      textBox.append(name, meta);
      appendChildren(button, swatch, textBox);

      if (!unlocked) {
        button.disabled = true;
        button.classList.add('city-type--locked');
      } else {
        button.addEventListener('click', (): void => {
          const at = selected;
          closeSheet();
          if (at !== null) options.onBuild(type.id, at.x, at.y);
        });
      }
      sheetList.append(button);
    }

    sheet.hidden = false;
    sheetReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : buildBtn;
    const firstChoice = sheetList.querySelector<HTMLButtonElement>('.city-type:not(:disabled)');
    (firstChoice ?? sheetClose).focus();
  }

  buildBtn.addEventListener('click', openSheet);

  rebuildBtn.addEventListener('click', (): void => {
    if (selected === null || moveFrom !== null) return;
    const at = selected;
    const building = city.buildingAt(at.x, at.y);
    if (building !== undefined) options.onBuild(building.typeId, at.x, at.y);
  });

  moveBtn.addEventListener('click', (): void => {
    if (selected === null || moveFrom !== null || city.tokenCount <= 0) return;
    const at = selected;
    if (city.buildingAt(at.x, at.y) === undefined) return;
    moveFrom = { x: at.x, y: at.y };
    closeSheet();
    update();
  });

  cancelMoveBtn.addEventListener('click', (): void => {
    if (moveFrom === null) return;
    moveFrom = null;
    update();
  });

  newCityBtn.addEventListener('click', (): void => {
    closeSheet();
    options.onNewCity();
  });

  function pickCell(x: number, y: number): void {
    if (moveFrom !== null) {
      if (moveFrom.x === x && moveFrom.y === y) {
        moveFrom = null;
        selected = { x, y };
        update();
        return;
      }
      if (city.buildingAt(x, y) !== undefined) {
        showMessage(t('city.move.needEmpty'));
        return;
      }
      const from = moveFrom;
      if (options.onMoveBuilding(from.x, from.y, x, y)) {
        moveFrom = null;
        selected = { x, y };
        showMessage(t('city.move.done'));
        update();
      } else {
        showMessage(t('city.move.needEmpty'));
      }
      return;
    }
    selected = { x, y };
    update();
  }

  function updateAvatars(x: number, y: number): void {
    const key = `${String(x)},${String(y)}`;
    if (key === avatarKey) return;
    avatarKey = key;
    avatars.replaceChildren();
    const baseUrl = import.meta.env.BASE_URL;
    for (const name of cellGroup(x, y, config.roster)) {
      const chip = el('span', 'city-avatar');
      chip.title = name;
      const image = el('img', 'city-avatar__img');
      image.src = characterArtUrl(name, baseUrl);
      image.alt = name;
      image.draggable = false;
      chip.append(image);
      avatars.append(chip);
    }
  }

  function update(): void {
    const population = city.totalPopulation;
    statsValue.textContent = population.toLocaleString('en-US');
    statsBuildings.textContent = t('city.stats.buildings', { count: city.buildingRecords.length });
    statsTokens.textContent = t('city.board.tokens', { count: city.tokenCount });

    const nextLocked: CityBuildingType | undefined = config.buildings.find((entry) => !city.isTypeUnlocked(entry.id));
    if (nextLocked === undefined) {
      statsProgress.textContent = t('city.unlock.all');
    } else {
      statsProgress.textContent = t('city.unlock.progress', {
        name: t(nextLocked.nameKey),
        remaining: Math.max(0, nextLocked.unlockAt - city.peakPopulation).toLocaleString('en-US'),
      });
    }

    for (const [id, item] of legendItems) item.classList.toggle('city-legend__item--locked', !city.isTypeUnlocked(id));

    const byType = new Map<string, { count: number; population: number }>();
    for (const type of config.buildings) byType.set(type.id, { count: 0, population: 0 });
    for (const record of city.buildingRecords) {
      const entry = byType.get(record.typeId);
      if (entry === undefined) continue;
      entry.count += 1;
      entry.population += city.populationOf(record);
    }
    for (const type of config.buildings) {
      const entry = byType.get(type.id);
      const value = statValues.get(type.id);
      const tile = statTiles.get(type.id);
      if (entry === undefined) continue;
      if (value !== undefined) {
        value.textContent = t('city.stats.byTypeValue', {
          count: entry.count,
          population: entry.population.toLocaleString('en-US'),
        });
      }
      if (tile !== undefined) tile.classList.toggle('city-stat--locked', !city.isTypeUnlocked(type.id));
    }

    const unlockedCount = city.unlockedTypes.length;
    if (unlockedCount > lastUnlockedCount) {
      const newest = city.unlockedTypes[unlockedCount - 1];
      if (newest !== undefined) showToast(t(newest.nameKey));
    }
    lastUnlockedCount = unlockedCount;

    for (const cell of cells) {
      const x = Number(cell.dataset['x']);
      const y = Number(cell.dataset['y']);
      const building = city.buildingAt(x, y);
      const isSelected = selected !== null && selected.x === x && selected.y === y;
      const isMoveSource = moveFrom !== null && moveFrom.x === x && moveFrom.y === y;
      const isMoveTarget = moveFrom !== null && building === undefined;
      cell.classList.toggle('city-cell--selected', isSelected);
      cell.classList.toggle('city-cell--built', building !== undefined);
      cell.classList.toggle('city-cell--move-source', isMoveSource);
      cell.classList.toggle('city-cell--move-target', isMoveTarget);
      cell.setAttribute('aria-selected', String(isSelected));

      if (building !== undefined) {
        const type = city.typeById(building.typeId);
        if (type !== undefined) cell.style.setProperty('--type-color', type.color);
        cell.textContent = String(building.floors);
        const floorText = type?.endless
          ? t('city.type.endless')
          : t('city.type.floors', { floors: building.floors });
        cell.setAttribute(
          'aria-label',
          `(${String(x)}, ${String(y)}) ${type !== undefined ? t(type.nameKey) : building.typeId} · ${floorText}`,
        );
      } else {
        cell.style.removeProperty('--type-color');
        cell.textContent = '';
        const baseLabel = `(${String(x)}, ${String(y)}) ${t('city.board.ring', {
          multiplier: formatMultiplier(ringMultiplier(x, y, size, config.ring)),
        })}`;
        cell.setAttribute('aria-label', isMoveTarget ? `${baseLabel} · ${t('city.move.pickTarget')}` : baseLabel);
      }
    }

    if (selected === null) {
      defaultBox.hidden = false;
      cellBox.hidden = true;
      return;
    }

    const { x, y } = selected;
    defaultBox.hidden = true;
    cellBox.hidden = false;
    coord.textContent = `(${String(x)}, ${String(y)})`;
    ringLabel.textContent = t('city.board.ring', {
      multiplier: formatMultiplier(ringMultiplier(x, y, size, config.ring)),
    });
    updateAvatars(x, y);

    const building = city.buildingAt(x, y);
    info.classList.remove('city-board__info--move');
    if (building === undefined) {
      moveFrom = null;
      info.hidden = true;
      info.textContent = '';
      buildBtn.hidden = false;
      builtChip.hidden = true;
      rebuildBtn.hidden = true;
      moveBtn.hidden = true;
      cancelMoveBtn.hidden = true;
      return;
    }

    buildBtn.hidden = true;
    builtChip.hidden = false;
    if (moveFrom !== null) {
      info.hidden = false;
      info.classList.add('city-board__info--move');
      info.textContent = t('city.move.pickTarget');
      rebuildBtn.hidden = true;
      moveBtn.hidden = true;
      cancelMoveBtn.hidden = false;
      return;
    }

    const type = city.typeById(building.typeId);
    const typeName = type === undefined ? building.typeId : t(type.nameKey);
    info.hidden = false;
    info.textContent = `${typeName} · ${t('city.type.floors', { floors: building.floors })} · ${t('city.board.accuracy')} ${String(Math.round((building.accuracySum / building.floors) * 100))}% · ${t('city.board.population')} ${city.populationOf(building).toLocaleString('en-US')}`;
    rebuildBtn.hidden = false;
    rebuildBtn.title = t('city.board.rebuildHint');
    moveBtn.hidden = false;
    cancelMoveBtn.hidden = true;
    moveBtn.disabled = city.tokenCount <= 0;
    moveBtn.title = city.tokenCount <= 0 ? t('city.move.noTokens') : t('city.board.moveHint');
  }

  function reset(): void {
    selected = null;
    moveFrom = null;
    avatarKey = '';
    closeSheet();
    toast.hidden = true;
    if (toastTimer !== null) {
      window.clearTimeout(toastTimer);
      toastTimer = null;
    }
    resetView();
    update();
  }

  update();

  return { root, backButton: back, setLayout, update, reset };
}
