/**
 * 棋盤畫面：頂欄、16×16 棋盤、地格卡、樓型選單與解鎖提示。
 * Board screen: top bar, 16×16 grid, cell card, building-type sheet and unlock toast.
 */

import { cellGroup, ringMultiplier, ringOf } from '../core/cells';
import type { City } from '../core/city';
import type { CityBuildingType, CityConfig } from '../core/config';
import { i18nAriaLabel, i18nText, t } from '../../i18n';
import { appendChildren, el } from '../../ui/dom';
import { createAssetIcon, createIcon } from '../../ui/icons';
import { CITY_BOARD_LAYOUTS, type CityLayout } from '../design';
import { characterArtUrl } from '../render/assets';

export interface BoardScreenOptions {
  readonly config: CityConfig;
  readonly city: City;
  readonly layout: CityLayout;
  readonly onBuild: (typeId: string, x: number, y: number) => void;
  readonly onOpenSettings: () => void;
}

export interface BoardScreen {
  readonly root: HTMLElement;
  readonly backButton: HTMLButtonElement;
  setLayout(layout: CityLayout): void;
  update(): void;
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

/**
 * 建立棋盤畫面並回傳根節點、返回鍵與重繪函式。
 * Builds the board screen and returns its root, back button and refresh function.
 */
export function createBoardScreen(options: BoardScreenOptions): BoardScreen {
  const { config, city } = options;
  const size = config.board.size;

  const root = el('div', 'city-board');

  const top = el('header', 'city-board__top');
  const back = el('button', 'city-iconbtn city-back');
  back.type = 'button';
  i18nAriaLabel(back, 'city.back');
  back.append(createIcon('back'));
  const title = el('h1', 'city-board__title');
  i18nText(title, 'game.citybloxx.name');
  const spacer = el('span', 'city-board__spacer');
  appendChildren(top, back, title, spacer);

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
  statsSide.append(statsProgress, statsBuildings);
  stats.append(statsMain, statsSide);

  const wrap = el('div', 'city-board__wrap');
  const grid = el('div', 'city-board__grid');
  grid.setAttribute('role', 'grid');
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
      cell.addEventListener('click', (): void => {
        selected = { x, y };
        update();
      });
      grid.append(cell);
      cells.push(cell);
    }
  }
  wrap.append(grid);

  /* 底部資訊卡：未選格顯示提示、圖例與加成範圍，選格後顯示座標、圈加成、四隻角色與動作；兩者下方都列出各類樓宇統計。 */
  /* Bottom card: hint, legend and bonus zones when nothing is selected; the cell, ring bonus, four characters and action when selected; both end with per-type city stats. */
  const card = el('section', 'city-card city-board__card');
  const defaultBox = el('div', 'city-board__default');
  const hint = el('p', 'city-board__hint');
  i18nText(hint, 'city.board.pickHint');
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
  defaultBox.append(hint, legend, ringsTitle, ringLegend);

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
  actions.append(buildBtn, builtChip);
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
  const sheetTitle = el('h2', 'city-sheet__title');
  i18nText(sheetTitle, 'city.sheet.title');
  const sheetList = el('div', 'city-sheet__list');
  const sheetClose = el('button', 'city-btn city-btn--ghost city-sheet__close');
  sheetClose.type = 'button';
  i18nText(sheetClose, 'city.sheet.close');
  sheetPanel.append(sheetTitle, sheetList, sheetClose);
  sheet.append(sheetBackdrop, sheetPanel);
  sheetBackdrop.addEventListener('click', closeSheet);
  sheetClose.addEventListener('click', closeSheet);

  function setLayout(layout: CityLayout): void {
    const rects = CITY_BOARD_LAYOUTS[layout];
    place(top, rects.top);
    place(stats, rects.stats);
    place(wrap, rects.board);
    place(card, rects.card);
  }
  setLayout(options.layout);

  root.append(top, settingsButton, stats, wrap, card, toast, sheet);

  let selected: { x: number; y: number } | null = null;
  let avatarKey = '';
  let lastUnlockedCount = city.unlockedTypes.length;
  let toastTimer: number | null = null;

  function closeSheet(): void {
    sheet.hidden = true;
  }

  function showToast(name: string): void {
    toast.textContent = t('city.unlock.toast', { name });
    toast.hidden = false;
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout((): void => {
      toast.hidden = true;
      toastTimer = null;
    }, 2600);
  }

  function openSheet(): void {
    if (selected === null) return;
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
  }

  buildBtn.addEventListener('click', openSheet);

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
      cell.classList.toggle('city-cell--selected', isSelected);
      cell.classList.toggle('city-cell--built', building !== undefined);

      if (building !== undefined) {
        const type = city.typeById(building.typeId);
        if (type !== undefined) cell.style.setProperty('--type-color', type.color);
        cell.textContent = String(building.floors);
        cell.setAttribute(
          'aria-label',
          `${type !== undefined ? t(type.nameKey) : building.typeId} · ${String(building.floors)}`,
        );
      } else {
        cell.style.removeProperty('--type-color');
        cell.textContent = '';
        cell.setAttribute(
          'aria-label',
          `(${String(x)}, ${String(y)}) ${t('city.board.ring', {
            multiplier: formatMultiplier(ringMultiplier(x, y, size, config.ring)),
          })}`,
        );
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
    if (building === undefined) {
      info.hidden = true;
      info.textContent = '';
      buildBtn.hidden = false;
      builtChip.hidden = true;
    } else {
      const type = city.typeById(building.typeId);
      const typeName = type === undefined ? building.typeId : t(type.nameKey);
      info.hidden = false;
      info.textContent = `${typeName} · ${t('city.type.floors', { floors: building.floors })} · ${t('city.board.accuracy')} ${String(Math.round((building.accuracySum / building.floors) * 100))}% · ${t('city.board.population')} ${city.populationOf(building).toLocaleString('en-US')}`;
      buildBtn.hidden = true;
      builtChip.hidden = false;
    }
  }

  update();

  return { root, backButton: back, setLayout, update };
}
