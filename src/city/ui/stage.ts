/**
 * 城市舞台：手機直向用 1080×1920，寬螢幕（含放寬後的小筆電）改用 1920×1080 的 PC 排版；
 * 等比縮放後把舞台設計寬度拉到剛好填滿視窗寬度，避免寬高比大於設計稿時左右留白。
 * City stage: portrait phones use 1080×1920 and wider screens (including relaxed small laptops) use
 * the 1920×1080 desktop layout. After uniform scaling the design width expands to fill the viewport
 * width, so viewports wider than the design aspect leave no side bars.
 */

import {
  CITY_DESKTOP_HEIGHT,
  CITY_DESKTOP_WIDTH,
  CITY_STAGE_HEIGHT,
  CITY_STAGE_WIDTH,
  type CityLayout,
} from '../design';
import { computeStageScale, stageTransform } from '../../ui/scale';
import { el } from '../../ui/dom';

export interface CityStage {
  readonly root: HTMLElement;
  readonly stage: HTMLElement;
  readonly layout: CityLayout;
  /** 目前舞台的設計寬度（≥ 1080／1920；填滿視窗時更寬）。 */
  /** Current design width of the stage (>= 1080 / 1920; wider when filling the viewport). */
  readonly width: number;
  /** 版面在直向／桌面或舞台寬度改變時通知（旋轉、縮放或跨過斷點）。 */
  /** Notifies when the layout flips between portrait and desktop or the stage width changes (rotation, resize or crossing the breakpoint). */
  onLayoutChange(listener: (layout: CityLayout, width: number) => void): () => void;
  dispose(): void;
}

/** PC 版面的最低寬度（放寬自 1024）與最短高度；橫放手機維持直向排版。 */
/** Minimum width for the desktop layout (relaxed from 1024) and minimum height; landscape phones keep portrait. */
export const CITY_DESKTOP_MIN_WIDTH = 900;
export const CITY_DESKTOP_MIN_HEIGHT = 500;

/**
 * 寬螢幕（≥ 900 寬、≥ 500 高且明顯橫向）才啟用 PC 版面；手機與小視窗維持直向排版。
 * The desktop layout only kicks in on reasonably wide, clearly landscape viewports; phones and small windows keep portrait.
 */
export function pickCityLayout(width: number, height: number): CityLayout {
  return width >= CITY_DESKTOP_MIN_WIDTH && height >= CITY_DESKTOP_MIN_HEIGHT && width > height * 1.2
    ? 'desktop'
    : 'portrait';
}

function viewportSize(): { width: number; height: number } {
  const root = document.documentElement;
  return { width: root.clientWidth, height: root.clientHeight };
}

/**
 * 建立城市舞台並監看視窗尺寸；回傳根節點、舞台、目前版面、舞台設計寬度與清理函式。
 * Builds the city stage and watches the viewport size; returns the root, stage, current layout, design width and a disposer.
 */
export function createCityStage(host: HTMLElement): CityStage {
  const root = el('div', 'city-viewport');
  const stage = el('div', 'city-stage');
  root.append(stage);
  host.append(root);

  let layout: CityLayout = 'portrait';
  let width = CITY_STAGE_WIDTH;
  const listeners = new Set<(layout: CityLayout, width: number) => void>();

  const sync = (): void => {
    const viewport = viewportSize();
    const next = pickCityLayout(viewport.width, viewport.height);
    const baseWidth = next === 'desktop' ? CITY_DESKTOP_WIDTH : CITY_STAGE_WIDTH;
    const baseHeight = next === 'desktop' ? CITY_DESKTOP_HEIGHT : CITY_STAGE_HEIGHT;
    const scale = computeStageScale(viewport.width, viewport.height, baseWidth, baseHeight);
    if (scale === 0) return;

    /* 高度受限時（視窗比設計稿更寬）把設計寬度放大到 viewportWidth / scale，舞台便填滿左右。 */
    /* When height-limited (viewport wider than the design aspect) widen the design to viewportWidth / scale so it fills both sides. */
    const nextWidth = Math.max(baseWidth, viewport.width / scale);
    const changed = next !== layout || Math.abs(nextWidth - width) > 0.01 || stage.dataset['layout'] === undefined;
    layout = next;
    width = nextWidth;

    stage.dataset['layout'] = next;
    stage.style.width = `${String(nextWidth)}px`;
    stage.style.height = `${String(baseHeight)}px`;
    stage.style.setProperty('--city-scale', String(scale));
    stage.style.transform = stageTransform(scale);
    stage.dataset['scale'] = scale < 0.6 ? 'small' : 'normal';

    if (changed) {
      for (const listener of listeners) listener(next, nextWidth);
    }
  };

  window.addEventListener('resize', sync);
  const observer = new ResizeObserver(sync);
  observer.observe(document.documentElement);
  sync();

  return {
    root,
    stage,

    get layout(): CityLayout {
      return layout;
    },

    get width(): number {
      return width;
    },

    onLayoutChange(listener: (next: CityLayout, nextWidth: number) => void): () => void {
      listeners.add(listener);
      return (): void => {
        listeners.delete(listener);
      };
    },

    dispose(): void {
      window.removeEventListener('resize', sync);
      observer.disconnect();
      listeners.clear();
      root.remove();
    },
  };
}
