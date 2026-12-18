/**
 * 團團方城市入口：載入配置與品牌、建立棋盤與工地、接上音樂、設定彈窗、返回閘門與本機存檔。
 * Endchi City boot: loads config and branding, builds the board and site, and wires music, the
 * settings popup, the back gate and local persistence.
 */

import { loadBranding, loadCityConfig } from '../core/configLoader';
import type { PreferencesStore } from '../game/preferences';
import { i18n, i18nAriaLabel, t } from '../i18n';
import { attachBackToMenu } from '../ui/backToMenu';
import { createConfirmDialog, type ConfirmDialog, type ConfirmDialogTexts } from '../ui/confirmDialog';
import { el } from '../ui/dom';
import { createAssetIcon } from '../ui/icons';
import { createMusicToggle } from '../ui/music';
import { createNotice } from '../ui/notice';
import { cellGroup, ringMultiplier } from './core/cells';
import { City, type CityBuildingRecord } from './core/city';
import type { CityConfig } from './core/config';
import { motionForMode, type CraneMotion } from './core/mode';
import { createCityPersistence, type CityPrefs } from './core/store';
import { TowerSession } from './core/tower';
import { CITY_SITE } from './design';
import { loadCityArt } from './render/assets';
import { drawCitySite, type SiteFlash, type SiteMiss, type SiteWobble } from './render/site';
import { createBoardScreen } from './ui/boardScreen';
import { createBuildScreen, type BuildScreen } from './ui/buildScreen';
import { createCityCompareDialog, type CityCompareSide } from './ui/compare';
import { createCityHelp } from './ui/help';
import { createCityResult } from './ui/result';
import { createCitySettings } from './ui/settings';
import { createCityStage } from './ui/stage';

export interface CityBootOptions {
  readonly host: HTMLElement;
  readonly preferences: PreferencesStore;
}

interface ActiveBuild {
  readonly tower: TowerSession;
  readonly screen: BuildScreen;
  refresh(): void;
  dispose(): void;
}

/**
 * 啟動城市遊戲並掛到宿主；返回鍵重新載入回選單。
 * Boots the city game into the host; the back button reloads the menu.
 */
export async function bootCity(options: CityBootOptions): Promise<void> {
  const { preferences } = options;
  const [config, branding] = await Promise.all([loadCityConfig(), loadBranding()]);

  i18n.setLocale(preferences.locale);
  const titleFor = (): string => `${t('game.citybloxx.name')} · ${branding.gameName}`;
  document.title = titleFor();

  const stage = createCityStage(options.host);
  const persistence = createCityPersistence({ defaultAimPreview: config.projectile.aimPreview });
  const city = new City({ config, snapshot: persistence.loadCity() });
  let prefs: CityPrefs = persistence.loadPrefs();

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionQuery.matches;
  motionQuery.addEventListener('change', (event): void => {
    reducedMotion = event.matches;
  });

  function effectiveConfig(): CityConfig {
    return reducedMotion ? { ...config, collapse: { ...config.collapse, ms: 0 } } : config;
  }

  const art = await loadCityArt(config.roster);

  /* 全域音樂鍵：棋盤與工地共用同一顆與同一個播放器，靜音偏好沿用共用設定。 */
  /* Global music toggle: the board and the site share one button and one player, with the shared mute preference. */
  const musicButton = el('button', 'city-iconbtn city-music');
  musicButton.type = 'button';
  i18nAriaLabel(musicButton, 'chrome.music');
  musicButton.append(createAssetIcon('music'));
  const musicToggle = createMusicToggle({
    button: musicButton,
    src: `${import.meta.env.BASE_URL}assets/music/take-a-walk.mp3`,
    muted: preferences.musicMuted,
    onMutedChange: preferences.setMusicMuted,
  });

  const noticeWrap = el('footer', 'city-notice');
  noticeWrap.append(createNotice({ zh: branding.noticeZh, en: branding.notice }));

  /* 遊戲說明鍵：與設定鍵並排的「?」，棋盤與工地共用同一顆與同一個彈窗。 */
  /* Help button: a "?" beside the settings button, shared across the board and the site with one popup. */
  const help = createCityHelp({ host: stage.stage });
  const helpButton = el('button', 'city-iconbtn city-help-btn');
  helpButton.type = 'button';
  i18nAriaLabel(helpButton, 'toolbar.help');
  helpButton.append(createAssetIcon('help'));
  helpButton.addEventListener('click', (): void => {
    help.open();
  });

  let active: ActiveBuild | null = null;

  const settings = createCitySettings({
    host: stage.stage,
    getPrefs: (): CityPrefs => prefs,
    getLocale: () => preferences.locale,
    onAimPreviewChange: (on): void => {
      prefs = { ...prefs, aimPreview: on };
      persistence.savePrefs(prefs);
    },
    onModeChange: (mode): void => {
      prefs = { ...prefs, gameMode: mode };
      persistence.savePrefs(prefs);
    },
    onMotionChange: (motion): void => {
      prefs = { ...prefs, motion };
      persistence.savePrefs(prefs);
      if (active !== null && active.tower.mode === 'new') active.tower.setMotion(motion);
    },
    onLocaleChange: (locale): void => {
      preferences.setLocale(locale);
    },
  });

  const board = createBoardScreen({
    config,
    city,
    layout: stage.layout,
    onBuild: (typeId, x, y): void => startBuild(typeId, x, y),
    onMoveBuilding: (fromX, fromY, toX, toY): boolean => {
      const moved = city.moveBuilding(fromX, fromY, toX, toY);
      if (moved) persistence.saveCity(city.toSnapshot());
      return moved;
    },
    onNewCity: (): void => openNewCity(),
    onOpenSettings: (): void => settings.open(),
  });
  const result = createCityResult();
  let pendingRebuild: { readonly old: CityBuildingRecord; readonly next: CityBuildingRecord } | null = null;
  let newCityDialog: ConfirmDialog | null = null;
  const compare = createCityCompareDialog({
    host: stage.stage,
    onKeep: (): void => resolveRebuild(false),
    onReplace: (): void => resolveRebuild(true),
  });

  stage.stage.append(board.root, noticeWrap, result.root, helpButton, musicButton);
  stage.onLayoutChange((layout): void => board.setLayout(layout));

  function compareSideOf(record: CityBuildingRecord): CityCompareSide {
    return {
      floors: record.floors,
      accuracyPct: record.floors > 0 ? Math.round((record.accuracySum / record.floors) * 100) : 0,
      perfectCount: record.perfectCount,
      population: city.populationOf(record),
    };
  }

  function resolveRebuild(replace: boolean): void {
    const pending = pendingRebuild;
    pendingRebuild = null;
    compare.close();
    if (pending !== null && replace) city.replaceBuilding(pending.next);
    persistence.saveCity(city.toSnapshot());
    showBoard();
  }

  function newCityTexts(): ConfirmDialogTexts {
    return {
      title: t('city.newCity.title'),
      message: t('city.newCity.message'),
      confirmLabel: t('city.newCity.confirm'),
      cancelLabel: t('common.cancel'),
    };
  }

  function openNewCity(): void {
    if (newCityDialog === null) {
      newCityDialog = createConfirmDialog({
        host: stage.stage,
        ...newCityTexts(),
        tone: 'danger',
        holdMs: 0,
        onConfirm: (): void => {
          city.newCity();
          persistence.saveCity(city.toSnapshot());
          board.reset();
        },
      });
    }
    newCityDialog.open();
  }

  let rafId = 0;

  const devState: { readonly city: City; tower: TowerSession | null; readonly prefs: CityPrefs } = {
    city,
    tower: null,
    get prefs(): CityPrefs {
      return prefs;
    },
  };
  if (import.meta.env.DEV) {
    (window as unknown as { __city?: typeof devState }).__city = devState;
  }

  attachBackToMenu({
    button: board.backButton,
    host: stage.stage,
    hasStarted: (): boolean => false,
    onLeave: (): void => {
      persistence.saveCity(city.toSnapshot());
      window.location.assign(window.location.pathname);
    },
  });

  result.closeButton.addEventListener('click', (): void => {
    if (active !== null && active.tower.phase === 'over') showBoard();
  });

  function stopRaf(): void {
    if (rafId !== 0) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function showBoard(): void {
    stopRaf();
    if (active !== null) active.dispose();
    result.hide();
    board.root.hidden = false;
    board.update();
  }

  function startBuild(typeId: string, x: number, y: number): void {
    const type = config.buildings.find((entry) => entry.id === typeId);
    if (type === undefined) return;
    const existing = city.buildingAt(x, y);
    if (existing !== undefined && existing.typeId !== type.id) return;
    pendingRebuild = null;

    stopRaf();
    result.hide();

    const towerConfig = effectiveConfig();
    const mode = prefs.gameMode;
    const tower = new TowerSession({
      config: towerConfig,
      buildingType: type,
      group: cellGroup(x, y, config.roster),
      ringMultiplier: ringMultiplier(x, y, config.board.size, config.ring),
      mode,
      motion: motionForMode(mode, prefs.motion),
    });
    const screen = createBuildScreen({
      config: towerConfig,
      type,
      showSkills: mode === 'new',
      onOpenSettings: (): void => settings.open(),
      onUseSkill: (skill): void => {
        tower.useSkill(skill);
      },
      ...(mode === 'new'
        ? {
            onMotionToggle: (): void => {
              const next: CraneMotion = tower.motion === 'pendulum' ? 'slide' : 'pendulum';
              if (!tower.setMotion(next)) return;
              prefs = { ...prefs, motion: next };
              persistence.savePrefs(prefs);
              settings.refresh();
            },
          }
        : {}),
    });

    board.root.hidden = true;
    stage.stage.insertBefore(screen.root, noticeWrap);
    devState.tower = tower;

    let wobble: SiteWobble | null = null;
    let flash: SiteFlash | null = null;
    let miss: SiteMiss | null = null;
    let camera = 0;
    let finished = false;
    let quitDialog: ConfirmDialog | null = null;
    let finishDialog: ConfirmDialog | null = null;
    let lastTime = performance.now();

    const session: ActiveBuild = {
      tower,
      screen,
      refresh(): void {
        quitDialog?.dispose();
        finishDialog?.dispose();
        quitDialog = null;
        finishDialog = null;
        screen.update(tower);
      },
      dispose(): void {
        stopRaf();
        quitDialog?.dispose();
        finishDialog?.dispose();
        quitDialog = null;
        finishDialog = null;
        screen.dispose();
        if (devState.tower === tower) devState.tower = null;
        if (active === session) active = null;
      },
    };

    const leaveBuild = (countAttempt: boolean): void => {
      if (countAttempt) {
        city.recordAttempt();
        persistence.saveCity(city.toSnapshot());
      }
      showBoard();
    };

    const endAttempt = (success: boolean, reason: 'miss' | 'collapse' | null): void => {
      if (finished) return;
      finished = true;

      city.recordAttempt();
      if (success) {
        const record: CityBuildingRecord = {
          x,
          y,
          typeId: type.id,
          floors: tower.floorCount,
          accuracySum: tower.accuracySum,
          perfectCount: tower.perfectCount,
          allPerfect: tower.allPerfect,
        };
        if (existing !== undefined) {
          pendingRebuild = { old: existing, next: record };
          persistence.saveCity(city.toSnapshot());
          compare.open(compareSideOf(existing), compareSideOf(record));
          return;
        }
        city.addBuilding(record);
      }
      persistence.saveCity(city.toSnapshot());

      const count = tower.floorCount;
      result.show({
        success,
        typeName: t(type.nameKey),
        floors: count,
        accuracyPct: count > 0 ? Math.round((tower.accuracySum / count) * 100) : 0,
        perfectCount: tower.perfectCount,
        population: tower.population,
        reason,
      });
    };

    tower.onEvent((event): void => {
      switch (event.type) {
        case 'placed':
          if (event.verdict === 'perfect') flash = { ageMs: 0 };
          else wobble = { ageMs: 0, direction: event.distance >= 0 ? 1 : -1 };
          break;
        case 'miss':
          miss = { x: tower.topX + event.distance, character: event.character, ageMs: 0, durationMs: 380 };
          wobble = null;
          break;
        case 'collapseStart':
          wobble = null;
          flash = null;
          miss = null;
          break;
        case 'complete':
          endAttempt(true, null);
          break;
        case 'failed':
          endAttempt(false, event.reason);
          break;
        case 'skill':
          break;
      }
    });

    screen.backButton.addEventListener('click', (): void => {
      if (!tower.hasStarted) {
        leaveBuild(false);
        return;
      }
      if (quitDialog === null) {
        quitDialog = createConfirmDialog({
          host: stage.stage,
          title: t('city.build.quitTitle'),
          message: t('city.build.quitMessage'),
          confirmLabel: t('city.build.quitConfirm'),
          cancelLabel: t('common.cancel'),
          tone: 'accent',
          holdMs: 5000,
          onConfirm: (): void => leaveBuild(true),
        });
      }
      quitDialog.open();
    });

    screen.finishButton.addEventListener('click', (): void => {
      if (!type.endless || tower.phase !== 'ready' || tower.floorCount < 1) return;
      if (finishDialog === null) {
        finishDialog = createConfirmDialog({
          host: stage.stage,
          title: t('city.build.finishTitle'),
          message: t('city.build.finishMessage'),
          confirmLabel: t('city.build.finishConfirm'),
          cancelLabel: t('common.cancel'),
          tone: 'accent',
          holdMs: 0,
          onConfirm: (): void => {
            tower.complete();
          },
        });
      }
      finishDialog.open();
    });

    const onPointerDown = (event: PointerEvent): void => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      screen.canvas.focus({ preventScroll: true });
      if (tower.phase === 'ready') tower.drop();
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.repeat) return;
      if (event.code !== 'Space' && event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      if (tower.phase === 'ready') tower.drop();
    };
    screen.canvas.addEventListener('pointerdown', onPointerDown);
    screen.canvas.addEventListener('keydown', onKeyDown);

    const frame = (now: number): void => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(Math.max(now - lastTime, 0), 50);
      lastTime = now;

      if (!settings.visible && !help.visible) {
        tower.step(dt);
        if (wobble !== null) {
          wobble.ageMs += dt;
          if (wobble.ageMs >= towerConfig.lean.wobbleMs) wobble = null;
        }
        if (flash !== null) {
          flash.ageMs += dt;
          if (flash.ageMs >= 800) flash = null;
        }
        if (miss !== null) {
          miss.ageMs += dt;
          if (miss.ageMs >= miss.durationMs) miss = null;
        }
      }

      const target = Math.max(
        0,
        CITY_SITE.planeAnchorY - (CITY_SITE.groundY - tower.floorCount * towerConfig.block.artSize),
      );
      if (reducedMotion) {
        camera = target;
      } else {
        camera += (target - camera) * Math.min(1, dt / 90);
        if (Math.abs(target - camera) < 0.5) camera = target;
      }

      screen.update(tower);
      drawCitySite(screen.context(), {
        config: towerConfig,
        tower,
        art,
        reducedMotion,
        aimPreview: prefs.aimPreview,
        cameraY: camera,
        wobble,
        flash,
        miss,
      });
    };

    active = session;
    screen.canvas.focus({ preventScroll: true });
    rafId = requestAnimationFrame(frame);
  }

  /*
   * 語系切換：`applyTo()` 重寫所有靜態文字，動態文字由各畫面重畫，對話框重新建立以換語系。
   * Locale change: `applyTo()` rewrites static copy, dynamic text is refreshed per screen, and dialogs rebuild for the new locale.
   */
  const unsubscribeI18n = i18n.subscribe((): void => {
    i18n.applyTo(stage.stage);
    i18n.setDocumentLang();
    document.title = titleFor();
    board.update();
    compare.refresh();
    newCityDialog?.setTexts(newCityTexts());
    active?.refresh();
    settings.refresh();
  });

  /* 共用偏好：語系寫入 `i18n`，音樂靜音同步按鈕；設定彈窗只改偏好，不直接碰 i18n。 */
  /* Shared preferences: locale goes to `i18n`, mute syncs the button; the settings popup writes preferences only. */
  const unsubscribePreferences = preferences.subscribe((): void => {
    if (i18n.locale !== preferences.locale) i18n.setLocale(preferences.locale);
    musicToggle.setMuted(preferences.musicMuted);
  });
  void unsubscribeI18n;
  void unsubscribePreferences;
}
