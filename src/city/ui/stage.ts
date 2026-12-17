/**
 * 城市直向舞台：1080×1920 設計畫布，等比縮放置中（桌機兩側留背景）。
 * City portrait stage: a 1080×1920 design canvas scaled uniformly and centred (backdrop fills the sides on desktop).
 */

import { CITY_STAGE_HEIGHT, CITY_STAGE_WIDTH } from '../design';
import { computeStageScale, stageTransform } from '../../ui/scale';
import { el } from '../../ui/dom';

export interface CityStage {
  readonly root: HTMLElement;
  readonly stage: HTMLElement;
  dispose(): void;
}

function viewportSize(): { width: number; height: number } {
  const root = document.documentElement;
  return { width: root.clientWidth, height: root.clientHeight };
}

/**
 * 建立城市舞台並監看視窗尺寸；回傳根節點、舞台與清理函式。
 * Builds the city stage and watches the viewport size; returns the root, the stage and a disposer.
 */
export function createCityStage(host: HTMLElement): CityStage {
  const root = el('div', 'city-viewport');
  const stage = el('div', 'city-stage');
  root.append(stage);
  host.append(root);

  const sync = (): void => {
    const { width, height } = viewportSize();
    const scale = computeStageScale(width, height, CITY_STAGE_WIDTH, CITY_STAGE_HEIGHT);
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
    dispose(): void {
      window.removeEventListener('resize', sync);
      observer.disconnect();
      root.remove();
    },
  };
}
