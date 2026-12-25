/**
 * 遊戲選單：響應式 Grid 卡片清單（依視窗寬度自動決定每列欄數），直向／橫向皆可操作。
 * The game menu: responsive CSS grid list (columns adapt to viewport width) for portrait and landscape.
 */

import type { GameEntry, GameId } from '../game/gameCatalog';
import { i18nText } from '../i18n';
import { applyDesignTokens } from './designTokens';
import { el } from './dom';

export interface MenuView {
  stage: HTMLElement;
  notice: HTMLElement;
  detachScale: () => void;
}

export interface MenuOptions {
  host: HTMLElement;
  games: readonly GameEntry[];
  onSelect: (id: GameId) => void;
  onOpenSettings?: () => void;
}

function buildTile(entry: GameEntry, onSelect: (id: GameId) => void): HTMLButtonElement {
  const tile = el('button', 'panel menu__tile');
  tile.type = 'button';
  tile.dataset['game'] = entry.id;

  const art = el('span', 'menu__art');
  const image = el('img', 'menu__art-image');
  image.src = `${import.meta.env.BASE_URL}${entry.art}`;
  image.alt = '';
  image.decoding = 'async';
  image.draggable = false;
  image.addEventListener('error', (): void => {
    art.replaceChildren();
    art.classList.add('menu__art--missing');
  });
  art.append(image);

  const name = el('span', 'menu__name');
  i18nText(name, entry.nameKey);

  tile.append(art, name);

  if (entry.status === 'planned') {
    tile.disabled = true;
    const chip = el('span', 'menu__chip');
    i18nText(chip, 'menu.planned');
    tile.append(chip);

    return tile;
  }

  tile.addEventListener('click', (): void => onSelect(entry.id));

  return tile;
}

/**
 * 建立響應式選單並掛到宿主。
 * Builds the responsive menu and mounts it into the host.
 */
export function createMenu(options: MenuOptions): MenuView {
  const stage = el('div', 'menu');
  applyDesignTokens(stage);

  const header = el('header', 'menu__header');
  const title = el('h1', 'menu__title');
  i18nText(title, 'menu.title');
  header.append(title);
  if (options.onOpenSettings !== undefined) {
    const settingsBtn = el('button', 'panel menu__settings-btn', '⚙ 設定');
    settingsBtn.type = 'button';
    settingsBtn.addEventListener('click', options.onOpenSettings);
    header.append(settingsBtn);
  }

  const grid = el('div', 'menu__grid');
  const visible = options.games.filter((entry) => entry.hidden !== true);
  visible.forEach((entry): void => {
    grid.append(buildTile(entry, options.onSelect));
  });

  const notice = el('footer', 'menu__notice');
  notice.dataset['hook'] = 'notice';

  stage.append(header, grid, notice);
  options.host.append(stage);

  return { stage, notice, detachScale: (): void => undefined };
}
