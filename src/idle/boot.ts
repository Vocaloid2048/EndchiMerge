/**
 * 掛機遊戲入口：載入配置與品牌，建立大廳畫面，返回鍵回到選單。
 * Idle entry: loads config and branding, renders the lobby screen, and returns to the menu from the back button.
 */

import { loadBranding } from '../core/configLoader';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../core/design';
import { i18nText, t } from '../i18n';
import { applyDesignTokens } from '../ui/designTokens';
import { appendChildren, el } from '../ui/dom';
import { createNotice } from '../ui/notice';
import { attachStageScale } from '../ui/scale';
import { loadIdleConfig } from './data/loader';

export interface IdleBootOptions {
  readonly host: HTMLElement;
}

/**
 * 啟動掛機畫面並掛到宿主；配置非同步載入，載入完成前先顯示外殼。
 * Boots the idle screen into the host; config loads asynchronously and the shell shows first.
 */
export async function bootIdle(options: IdleBootOptions): Promise<void> {
  const stage = el('div', 'stage-scale idle-lobby');
  applyDesignTokens(stage);
  stage.style.width = `${String(DESIGN_WIDTH)}px`;
  stage.style.height = `${String(DESIGN_HEIGHT)}px`;

  const root = el('div', 'idle-lobby__root');

  const title = el('h1', 'idle-lobby__title');
  i18nText(title, 'game.idle.name');

  const tagline = el('p', 'idle-lobby__tagline');
  i18nText(tagline, 'idle.lobby.tagline');

  const panel = el('section', 'panel idle-lobby__panel');
  const heading = el('h2', 'idle-lobby__heading');
  i18nText(heading, 'idle.lobby.heading');
  const note = el('p', 'idle-lobby__note');
  i18nText(note, 'idle.lobby.note');
  const preview = el('p', 'idle-lobby__preview');
  preview.dataset['hook'] = 'preview';
  appendChildren(panel, heading, note, preview);

  const back = el('button', 'idle-lobby__back');
  back.type = 'button';
  i18nText(back, 'chrome.back');
  back.addEventListener('click', (): void => {
    window.location.assign(window.location.pathname);
  });

  const noticeHost = el('footer', 'layout__notice');
  noticeHost.dataset['hook'] = 'notice';

  appendChildren(root, title, tagline, panel, back, noticeHost);
  stage.append(root);
  options.host.append(stage);

  attachStageScale({ stage });

  const [branding, config] = await Promise.all([
    loadBranding(),
    loadIdleConfig().catch((error: unknown) => {
      console.error('idle config failed to load', error);

      return null;
    }),
  ]);

  document.title = `${t('game.idle.name')} · ${branding.gameName}`;

  if (config === null) {
    preview.dataset['state'] = 'error';
    preview.textContent = t('idle.lobby.loadError');
  } else {
    preview.dataset['state'] = 'ready';
    preview.textContent = t('idle.lobby.preview', {
      characters: config.characters.characters.length,
      chapters: config.stages.chapters,
      bosses: config.bosses.bosses.length,
    });
  }

  noticeHost.append(createNotice({ zh: branding.noticeZh, en: branding.notice }));
}
