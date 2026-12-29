/**
 * 城市的設定彈窗：沿用主畫面的 `.settings` 兩欄樣式，內含玩法模式、吊臂移動、落點預判與語言。
 * The city settings popup: reuses the main screen's two-column `.settings` style and holds game mode,
 * crane movement, the landing preview and language.
 */

import type { LeaderboardSource } from '../../game/leaderboard';
import { i18n, i18nAriaLabel, i18nText, LOCALE_LABELS, LOCALES, type Locale, type MessageKey } from '../../i18n';
import { appendChildren, el } from '../../ui/dom';
import { createPublishFields, type PublishFields } from '../../ui/publishFields';
import { CITY_GAME_MODES, CRANE_MOTIONS, type CityGameMode, type CraneMotion } from '../core/mode';
import type { CityPrefs } from '../core/store';

export interface CitySettingsOptions {
  /** 掛載點（通常是城市舞台）。 / Mount point (normally the city stage). */
  readonly host: HTMLElement;
  readonly getPrefs: () => CityPrefs;
  readonly getLocale: () => Locale;
  /**
   * 排行榜來源（顯示名稱與分享意願）；提供時設定彈窗多一欄「排行榜」，與主畫面設定一致。
   * The leaderboard source (display name and sharing consent); when provided the popup gains a
   * Leaderboard section, matching the main settings popup.
   */
  readonly leaderboard?: LeaderboardSource;
  readonly onAimPreviewChange: (on: boolean) => void;
  readonly onModeChange: (mode: CityGameMode) => void;
  readonly onMotionChange: (motion: CraneMotion) => void;
  readonly onLocaleChange: (locale: Locale) => void;
}

export interface CitySettingsView {
  open(): void;
  close(): void;
  /** 偏好由外部改動後，把控件拉回來源。 / Pull the controls back from the sources after an external change. */
  refresh(): void;
  readonly visible: boolean;
  dispose(): void;
}

function modeKeys(mode: CityGameMode): { readonly name: MessageKey; readonly note: MessageKey } {
  return mode === 'traditional'
    ? { name: 'city.mode.traditional', note: 'city.mode.traditionalNote' }
    : { name: 'city.mode.new', note: 'city.mode.newNote' };
}

function motionKey(motion: CraneMotion): MessageKey {
  return motion === 'slide' ? 'city.motion.slide' : 'city.motion.pendulum';
}

function category(headingKey: MessageKey, panel: HTMLElement): HTMLElement {
  const heading = el('h3', 'settings__heading');
  i18nText(heading, headingKey);
  const section = el('section', 'settings__category');
  appendChildren(section, heading, panel);
  return section;
}

/**
 * 建立城市設定彈窗並掛到宿主；初始隱藏，由設定鍵呼叫 `open()`。
 * Builds the city settings popup into the host; hidden until a settings button calls `open()`.
 */
export function createCitySettings(options: CitySettingsOptions): CitySettingsView {
  const root = el('section', 'settings city-settings');
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'city-settings-title');

  const title = el('h2', 'settings__title');
  title.id = 'city-settings-title';
  i18nText(title, 'city.settings.title');

  const closeButton = el('button', 'settings__close', '×');
  closeButton.type = 'button';
  i18nAriaLabel(closeButton, 'city.settings.close');

  const header = el('header', 'settings__header');
  appendChildren(header, title, closeButton);

  const body = el('div', 'settings__body');

  /* ── 遊玩模式 / Game mode ─────────────────────────────────────────── */

  const modeList = el('div', 'settings__modes');
  modeList.setAttribute('role', 'radiogroup');
  i18nAriaLabel(modeList, 'city.settings.mode.heading');
  const modeInputs = new Map<CityGameMode, HTMLInputElement>();

  for (const mode of CITY_GAME_MODES) {
    const input = el('input', 'settings__language-input');
    input.type = 'radio';
    input.name = 'city-game-mode';
    input.value = mode;

    const keys = modeKeys(mode);
    const name = el('span', 'settings__mode-name');
    i18nText(name, keys.name);
    const note = el('span', 'settings__mode-note');
    i18nText(note, keys.note);
    const text = el('span', 'settings__mode-body');
    appendChildren(text, name, note);

    const option = el('label', 'settings__mode');
    appendChildren(option, input, text);
    input.addEventListener('change', (): void => {
      if (!input.checked) return;
      options.onModeChange(mode);
      sync();
    });

    modeInputs.set(mode, input);
    modeList.append(option);
  }

  const motionList = el('div', 'settings__modes');
  motionList.setAttribute('role', 'radiogroup');
  i18nAriaLabel(motionList, 'city.settings.motion.subtitle');
  const motionInputs = new Map<CraneMotion, HTMLInputElement>();

  for (const motion of CRANE_MOTIONS) {
    const input = el('input', 'settings__language-input');
    input.type = 'radio';
    input.name = 'city-crane-motion';
    input.value = motion;

    const name = el('span', 'settings__mode-name');
    i18nText(name, motionKey(motion));
    const option = el('label', 'settings__mode city-motion-option');
    appendChildren(option, input, name);
    input.addEventListener('change', (): void => {
      if (!input.checked || input.disabled) return;
      options.onMotionChange(motion);
      sync();
    });

    motionInputs.set(motion, input);
    motionList.append(option);
  }

  const modePanel = el('div', 'settings__panel');
  const modeSubtitle = el('p', 'settings__subtitle');
  i18nText(modeSubtitle, 'city.settings.mode.subtitle');
  const modeNote = el('p', 'settings__note');
  i18nText(modeNote, 'city.settings.mode.note');
  const motionSubtitle = el('p', 'settings__subtitle');
  i18nText(motionSubtitle, 'city.settings.motion.subtitle');
  const motionNote = el('p', 'settings__note');
  i18nText(motionNote, 'city.settings.motion.note');
  appendChildren(modePanel, modeSubtitle, modeList, modeNote, motionSubtitle, motionList, motionNote);

  /* ── 畫面 / Display ───────────────────────────────────────────────── */

  const aimInput = el('input', 'settings__switch-input');
  aimInput.type = 'checkbox';
  aimInput.setAttribute('role', 'switch');
  i18nAriaLabel(aimInput, 'city.settings.aimPreview');
  const aimTrack = el('span', 'settings__switch-track');
  aimTrack.setAttribute('aria-hidden', 'true');
  const aimSwitch = el('label', 'settings__switch');
  appendChildren(aimSwitch, aimInput, aimTrack);
  const aimLabel = el('span', 'settings__item-label');
  i18nText(aimLabel, 'city.settings.aimPreview');
  const aimHead = el('div', 'settings__item-head');
  appendChildren(aimHead, aimLabel, aimSwitch);
  const aimNote = el('p', 'settings__note');
  i18nText(aimNote, 'city.settings.aimPreviewNote');
  const aimItem = el('div', 'settings__item');
  appendChildren(aimItem, aimHead, aimNote);
  aimInput.addEventListener('change', (): void => {
    options.onAimPreviewChange(aimInput.checked);
    sync();
  });
  const displayPanel = el('div', 'settings__panel');
  displayPanel.append(aimItem);

  /* ── 語言 / Language ──────────────────────────────────────────────── */

  const languageList = el('div', 'settings__languages');
  languageList.setAttribute('role', 'radiogroup');
  i18nAriaLabel(languageList, 'settings.language.heading');
  const languageInputs = new Map<Locale, HTMLInputElement>();

  for (const locale of LOCALES) {
    const input = el('input', 'settings__language-input');
    input.type = 'radio';
    input.name = 'city-locale';
    input.value = locale;

    const name = el('span', 'settings__language-name', LOCALE_LABELS[locale]);
    const option = el('label', 'settings__language');
    appendChildren(option, input, name);
    input.addEventListener('change', (): void => {
      if (!input.checked) return;
      options.onLocaleChange(locale);
      sync();
    });

    languageInputs.set(locale, input);
    languageList.append(option);
  }

  const languagePanel = el('div', 'settings__panel');
  const languageSubtitle = el('p', 'settings__subtitle');
  i18nText(languageSubtitle, 'settings.language.subtitle');
  const languageNote = el('p', 'settings__note');
  i18nText(languageNote, 'settings.language.note');
  appendChildren(languagePanel, languageSubtitle, languageList, languageNote);

  /* ── 排行榜（名稱／分享）：沿用主畫面的發布欄位；城市自己的榜也走同一套設定 ── */
  /* Leaderboard (name / sharing): reuses the main publish fields, so the city board shares one set of player settings. */
  let publishFields: PublishFields | null = null;
  let leaderboardPanel: HTMLElement | null = null;

  if (options.leaderboard !== undefined) {
    publishFields = createPublishFields({ source: options.leaderboard });
    const leaderboardSubtitle = el('p', 'settings__subtitle');
    i18nText(leaderboardSubtitle, 'settings.leaderboard.subtitle');
    const leaderboardNote = el('p', 'settings__note');
    i18nText(leaderboardNote, 'settings.leaderboard.note');
    leaderboardPanel = el('div', 'settings__panel');
    appendChildren(leaderboardPanel, leaderboardSubtitle, publishFields.element, leaderboardNote);
  }

  const categories: HTMLElement[] = [
    category('city.settings.mode.heading', modePanel),
    category('city.settings.display.heading', displayPanel),
    category('settings.language.heading', languagePanel),
  ];
  if (leaderboardPanel !== null) {
    categories.push(category('settings.leaderboard.heading', leaderboardPanel));
  }
  appendChildren(body, ...categories);

  const card = el('div', 'settings__card');
  appendChildren(card, header, body);
  root.append(card);
  options.host.append(root);

  let previouslyFocused: HTMLElement | null = null;

  function sync(): void {
    const prefs = options.getPrefs();
    for (const [mode, input] of modeInputs) input.checked = mode === prefs.gameMode;

    const motionLocked = prefs.gameMode === 'traditional';
    const activeMotion: CraneMotion = motionLocked ? 'pendulum' : prefs.motion;
    motionList.classList.toggle('city-motion-list--locked', motionLocked);
    for (const [motion, input] of motionInputs) {
      input.checked = motion === activeMotion;
      input.disabled = motionLocked;
      input.setAttribute('aria-disabled', String(motionLocked));
    }

    aimInput.checked = prefs.aimPreview;
    aimInput.setAttribute('aria-checked', String(prefs.aimPreview));

    const locale = options.getLocale();
    for (const [value, input] of languageInputs) input.checked = value === locale;

    publishFields?.sync();
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  };

  const onBackdropPointerDown = (event: PointerEvent): void => {
    if (event.target === root) close();
  };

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
    previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    sync();
    root.hidden = false;
    document.addEventListener('keydown', onKeyDown, true);
    root.addEventListener('pointerdown', onBackdropPointerDown);
    closeButton.focus();
  }

  closeButton.addEventListener('click', close);

  /*
   * 語系切換後重跑同步與（若已開啟）焦點不變；文字由全域的 `applyTo()` 更新。
   * After a locale change resync without stealing focus; the copy is updated by the global `applyTo()`.
   */
  const unsubscribeLocale = i18n.subscribe(sync);
  const unsubscribeLeaderboard =
    options.leaderboard?.subscribe((): void => {
      if (!root.hidden) publishFields?.sync();
    }) ?? ((): void => {});
  sync();

  return {
    open,
    close,
    refresh: sync,
    get visible(): boolean {
      return !root.hidden;
    },
    dispose(): void {
      unsubscribeLocale();
      unsubscribeLeaderboard();
      publishFields?.dispose();
      closeButton.removeEventListener('click', close);
      document.removeEventListener('keydown', onKeyDown, true);
      close();
      root.remove();
    },
  };
}
