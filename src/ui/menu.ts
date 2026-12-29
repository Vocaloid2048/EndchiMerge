/**
 * 遊戲選單（方案 A + C）：
 * - 動態氛圍星點與柔光背景（Scheme C，支援 prefers-reduced-motion）
 * - 頂部列：標題、Google 帳號狀態徽章、音樂靜音鈕與設定鈕
 * - 精選主卡（Featured Hero）：主打「方團團：團圓遠征」
 * - 響應式 Grid 卡片清單：自動依寬度決定每列欄數
 */

import { getAuthState, signInWithGoogle, subscribeAuth } from '../game/auth';
import type { GameEntry, GameId } from '../game/gameCatalog';
import { i18nAriaLabel, i18nText, t, type MessageKey } from '../i18n';
import { applyDesignTokens } from './designTokens';
import { el } from './dom';

export interface MenuView {
  stage: HTMLElement;
  notice: HTMLElement;
  musicButton: HTMLButtonElement;
  detachScale: () => void;
}

export interface MenuOptions {
  host: HTMLElement;
  games: readonly GameEntry[];
  onSelect: (id: GameId) => void;
  onOpenSettings?: () => void;
}

const GAME_META: Partial<Record<GameId, { readonly tagKey: MessageKey; readonly descKey: MessageKey }>> = {
  idle: { tagKey: 'menu.tag.idle', descKey: 'menu.desc.idle' },
  merge: { tagKey: 'menu.tag.merge', descKey: 'menu.desc.merge' },
  citybloxx: { tagKey: 'menu.tag.citybloxx', descKey: 'menu.desc.citybloxx' },
};

function buildAmbient(): HTMLElement {
  const layer = el('div', 'menu__ambient');
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 14; i += 1) {
    const dot = el('span', 'menu__spark');
    dot.style.left = `${String((i * 19 + 7) % 94 + 3)}%`;
    dot.style.top = `${String((i * 29 + 11) % 88 + 6)}%`;
    dot.style.animationDelay = `${String(-(i * 0.85))}s`;
    dot.style.animationDuration = `${String(6 + (i % 5) * 1.4)}s`;
    layer.append(dot);
  }

  return layer;
}

function buildHero(entry: GameEntry, onSelect: (id: GameId) => void): HTMLElement {
  const meta = GAME_META[entry.id];
  const hero = el('button', 'panel menu__hero');
  hero.type = 'button';
  hero.dataset['game'] = entry.id;

  const info = el('div', 'menu__hero-info');
  const badgeRow = el('div', 'menu__hero-badges');
  const featuredBadge = el('span', 'menu__badge menu__badge--gold');
  i18nText(featuredBadge, 'menu.featured');
  badgeRow.append(featuredBadge);
  if (meta !== undefined) {
    const tag = el('span', 'menu__badge');
    i18nText(tag, meta.tagKey);
    badgeRow.append(tag);
  }
  const name = el('h2', 'menu__hero-title');
  i18nText(name, entry.nameKey);
  info.append(badgeRow, name);
  if (meta !== undefined) {
    const desc = el('p', 'menu__hero-desc');
    i18nText(desc, meta.descKey);
    info.append(desc);
  }
  const cta = el('span', 'menu__hero-cta');
  i18nText(cta, 'menu.playNow');
  info.append(cta);

  const art = el('div', 'menu__hero-art');
  const img = el('img', 'menu__art-image');
  img.src = `${import.meta.env.BASE_URL}${entry.art}`;
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  img.addEventListener('error', (): void => {
    art.replaceChildren();
    art.classList.add('menu__art--missing');
  });
  art.append(img);

  hero.append(info, art);
  hero.addEventListener('click', (): void => onSelect(entry.id));

  return hero;
}

function buildTile(entry: GameEntry, onSelect: (id: GameId) => void): HTMLButtonElement {
  const meta = GAME_META[entry.id];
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

  const text = el('div', 'menu__tile-text');
  if (meta !== undefined) {
    const tag = el('span', 'menu__badge');
    i18nText(tag, meta.tagKey);
    text.append(tag);
  }
  const name = el('span', 'menu__name');
  i18nText(name, entry.nameKey);
  text.append(name);
  if (meta !== undefined) {
    const desc = el('p', 'menu__desc');
    i18nText(desc, meta.descKey);
    text.append(desc);
  }

  tile.append(art, text);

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

export function createMenu(options: MenuOptions): MenuView {
  const stage = el('div', 'menu');
  applyDesignTokens(stage);

  const header = el('header', 'menu__header');
  const title = el('h1', 'menu__title');
  i18nText(title, 'menu.title');
  header.append(title);

  const actions = el('div', 'menu__header-actions');
  const accountPill = el('button', 'panel menu__account-pill');
  accountPill.type = 'button';
  const renderAccountPill = (): void => {
    const auth = getAuthState();
    accountPill.replaceChildren();
    if (auth.status === 'signed_in' && auth.user !== null) {
      if (auth.user.photoURL !== null) {
        const av = el('img', 'menu__account-avatar');
        av.src = auth.user.photoURL;
        av.alt = auth.user.displayName;
        accountPill.append(av);
      }
      accountPill.append(el('span', 'menu__account-name', auth.user.displayName));
    } else {
      accountPill.append(el('span', 'menu__account-name', t('menu.login')));
    }
  };
  renderAccountPill();
  accountPill.addEventListener('click', (): void => {
    const auth = getAuthState();
    if (auth.status === 'signed_in' && auth.user !== null) {
      options.onOpenSettings?.();
    } else {
      void signInWithGoogle();
    }
  });
  const unsubscribeAuth = subscribeAuth(renderAccountPill);
  actions.append(accountPill);

  const musicButton = el('button', 'panel menu__icon-btn', '♪');
  musicButton.type = 'button';
  i18nAriaLabel(musicButton, 'menu.music');
  actions.append(musicButton);
  if (options.onOpenSettings !== undefined) {
    const settingsBtn = el('button', 'panel menu__settings-btn', `⚙ ${t('menu.settings')}`);
    settingsBtn.type = 'button';
    settingsBtn.addEventListener('click', options.onOpenSettings);
    actions.append(settingsBtn);
  }
  header.append(actions);

  const visible = options.games.filter((entry) => entry.hidden !== true);
  const featured = visible.find((entry) => entry.id === 'merge' && entry.status === 'playable');
  const others = featured !== undefined ? visible.filter((entry) => entry.id !== featured.id) : visible;

  const content = el('main', 'menu__content');
  if (featured !== undefined) content.append(buildHero(featured, options.onSelect));

  const grid = el('div', 'menu__grid');
  others.forEach((entry): void => {
    grid.append(buildTile(entry, options.onSelect));
  });
  content.append(grid);

  const notice = el('footer', 'menu__notice');
  notice.dataset['hook'] = 'notice';

  stage.append(buildAmbient(), header, content, notice);
  options.host.append(stage);

  return {
    stage,
    notice,
    musicButton,
    detachScale: (): void => {
      unsubscribeAuth();
    },
  };
}
