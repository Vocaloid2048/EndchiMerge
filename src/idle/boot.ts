/**
 * 掛機入口：先顯示載入畫面，載入品牌與配置後建立本機存檔層並啟動掛機應用。
 * Idle boot: shows a loading screen, then loads branding and config and starts the idle app with the local save store.
 */

import { loadBranding } from '../core/configLoader';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../core/design';
import type { PreferencesStore } from '../game/preferences';
import { i18n, i18nText, t } from '../i18n';
import { applyDesignTokens } from '../ui/designTokens';
import { appendChildren, el } from '../ui/dom';
import { attachStageScale } from '../ui/scale';
import { loadIdleConfig } from './data/loader';
import { createIdleSaveStore } from './save/store';
import { createIdleApp } from './ui/app';

export interface IdleBootOptions {
  readonly host: HTMLElement;
  readonly preferences: PreferencesStore;
}

/**
 * 啟動掛機玩法並掛到宿主；配置失敗時停在可讀的錯誤畫面。
 * Boots the idle mode into the host; a config failure leaves a readable error screen.
 */
export async function bootIdle(options: IdleBootOptions): Promise<void> {
  const { host, preferences } = options;
  i18n.setLocale(preferences.locale);
  i18n.setDocumentLang();

  const stage = el('div', 'stage-scale idle-loading');
  applyDesignTokens(stage);
  stage.style.width = `${String(DESIGN_WIDTH)}px`;
  stage.style.height = `${String(DESIGN_HEIGHT)}px`;
  const backdrop = el('img', 'idle-loading__bg');
  backdrop.src = `${import.meta.env.BASE_URL}assets/idle/bg/chapter_6.webp`;
  backdrop.alt = '';
  const card = el('div', 'idle-loading__card');
  const hero = el('img', 'idle-loading__hero');
  hero.src = `${import.meta.env.BASE_URL}assets/menu/idle.webp`;
  hero.alt = '';
  const title = el('h1', 'idle-loading__title');
  i18nText(title, 'game.idle.name');
  const status = el('p', 'idle-loading__status');
  i18nText(status, 'idle.loading');
  appendChildren(card, hero, title, status);
  appendChildren(stage, backdrop, card);
  host.append(stage);
  attachStageScale({ stage });

  const [branding, config] = await Promise.all([
    loadBranding(),
    loadIdleConfig().catch((error: unknown) => {
      console.error('idle config failed to load', error);

      return null;
    }),
  ]);

  if (config === null) {
    status.textContent = t('idle.loadError');

    return;
  }

  document.title = `${t('game.idle.name')} · ${branding.gameName}`;
  stage.remove();
  const store = createIdleSaveStore(config);
  createIdleApp({
    host,
    config,
    store,
    notice: { zh: branding.noticeZh, en: branding.notice },
    preferences,
  });
}
