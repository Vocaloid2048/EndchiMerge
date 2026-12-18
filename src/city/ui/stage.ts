/**
 * 城市舞台：手機直向用 1080×1920，寬螢幕（含放寬後的小筆電）改用 1920×1080 的 PC 排版，等比縮放並置中。
 * 視窗比例與設計稿不同時保留黑邊（寬螢幕左右留白、窄螢幕上下留白），不拉伸舞台，
 * 視窗由寬變窄時左右留白會先縮小，再進入等比縮小。
 * City stage: portrait phones use 1080×1920 and wider screens (including relaxed small laptops) use
 * the 1920×1080 desktop layout; both scale uniformly and centre. Viewports with a different aspect
 * letterbox instead of stretching, so in wide viewports the side margins shrink first as the window narrows.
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
  /** 版面在直向／桌面之間切換時通知（例如視窗旋轉或跨過斷點）。 */
  /** Notifies when the layout flips between portrait and desktop (rotation or crossing the breakpoint). */
  onLayoutChange(listener: (layout: CityLayout) => void): () => void;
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
 * 建立城市舞台並監看視窗尺寸；回傳根節點、舞台、目前版面與清理函式。
 * Builds the city stage and watches the viewport size; returns the root, the stage, the current layout and a disposer.
 */
export function createCityStage(host: HTMLElement): CityStage {
  const root = el('div', 'city-viewport');
  const stage = el('div', 'city-stage');
  root.append(stage);
  host.append(root);

  let layout: CityLayout = 'portrait';
  const listeners = new Set<(layout: CityLayout) => void>();

  const applyLayout = (next: CityLayout): void => {
    if (next === layout && stage.dataset['layout'] !== undefined) return;
    layout = next;
    stage.dataset['layout'] = next;
    stage.style.width = `${String(next === 'desktop' ? CITY_DESKTOP_WIDTH : CITY_STAGE_WIDTH)}px`;
    stage.style.height = `${String(next === 'desktop' ? CITY_DESKTOP_HEIGHT : CITY_STAGE_HEIGHT)}px`;
    for (const listener of listeners) listener(next);
  };

  const sync = (): void => {
    const { width, height } = viewportSize();
    const next = pickCityLayout(width, height);
    applyLayout(next);

    const stageWidth = next === 'desktop' ? CITY_DESKTOP_WIDTH : CITY_STAGE_WIDTH;
    const stageHeight = next === 'desktop' ? CITY_DESKTOP_HEIGHT : CITY_STAGE_HEIGHT;
    const scale = computeStageScale(width, height, stageWidth, stageHeight);
    if (scale === 0) return;
    stage.style.setProperty('--city-scale', String(scale));
    stage.style.transform = stageTransform(scale);
    stage.dataset['scale'] = scale < 0.6 ? 'small' : 'normal';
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

    onLayoutChange(listener: (next: CityLayout) => void): () => void {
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
