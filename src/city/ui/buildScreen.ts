/**
 * 工地畫面 DOM：Canvas、返回與設定鍵、目標樓層、機會燈、人口、完工鍵與設定面板。
 * Construction screen DOM: canvas, back and settings buttons, target floors, chance pips, population, finish button and settings panel.
 */

import type { CityBuildingType, CityConfig } from '../core/config';
import type { TowerSession } from '../core/tower';
import { i18nAriaLabel, i18nText, t } from '../../i18n';
import { appendChildren, el } from '../../ui/dom';
import { createAssetIcon, createIcon } from '../../ui/icons';
import { CITY_STAGE_HEIGHT, CITY_STAGE_WIDTH } from '../design';

export interface BuildScreenOptions {
  readonly config: CityConfig;
  readonly type: CityBuildingType;
  readonly aimPreview: boolean;
  readonly onAimPreviewChange: (aimPreview: boolean) => void;
}

export interface BuildScreen {
  readonly root: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly backButton: HTMLButtonElement;
  readonly settingsButton: HTMLButtonElement;
  readonly finishButton: HTMLButtonElement;
  readonly aimPreview: boolean;
  context(): CanvasRenderingContext2D;
  update(tower: TowerSession): void;
  dispose(): void;
}

/**
 * 建立工地畫面（一次建造一份）；Canvas 以 DPR 對齊並保持設計座標 1080×1920。
 * Builds one construction screen per attempt; the canvas is DPR-aware while keeping 1080×1920 design coordinates.
 */
export function createBuildScreen(options: BuildScreenOptions): BuildScreen {
  const { type } = options;

  const root = el('div', 'city-build');

  const canvas = el('canvas', 'city__canvas');
  canvas.tabIndex = 0;
  i18nAriaLabel(canvas, 'city.canvasAria');
  const dpr = Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, 2);
  canvas.width = CITY_STAGE_WIDTH * dpr;
  canvas.height = CITY_STAGE_HEIGHT * dpr;
  root.append(canvas);

  const context = canvas.getContext('2d');
  if (context !== null) {
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.imageSmoothingEnabled = false;
  }

  const back = el('button', 'city-iconbtn city-back');
  back.type = 'button';
  i18nAriaLabel(back, 'city.back');
  back.append(createIcon('back'));

  const settingsButton = el('button', 'city-iconbtn city-settings-btn');
  settingsButton.type = 'button';
  i18nAriaLabel(settingsButton, 'city.settings.title');
  settingsButton.append(createAssetIcon('settings'));

  const target = el('div', 'city-build__target');
  const typeName = el('span', 'city-build__type', t(type.nameKey));
  const floorValue = el('span', 'city-build__floors');
  target.append(typeName, floorValue);

  const meta = el('div', 'city-build__meta');
  const accuracyValue = el('span', 'city-build__meta-item');
  const perfectValue = el('span', 'city-build__meta-item');
  meta.append(accuracyValue, perfectValue);

  const finish = el('button', 'city-btn city-btn--gold city-finish');
  finish.type = 'button';
  i18nText(finish, 'city.build.finish');
  finish.hidden = !type.endless;

  const bottom = el('div', 'city-build__bottom');
  const chances = el('div', 'city-build__chances');
  const chancesLabel = el('span', 'city-build__label');
  i18nText(chancesLabel, 'city.build.chances');
  const pips = el('div', 'city-pips');
  chances.append(chancesLabel, pips);

  const hint = el('p', 'city-build__hint');
  i18nText(hint, 'city.build.hint');

  const pop = el('div', 'city-build__pop');
  const popLabel = el('span', 'city-build__label');
  i18nText(popLabel, 'city.board.population');
  const popValue = el('strong', 'city-build__popvalue');
  pop.append(popLabel, popValue);
  appendChildren(bottom, chances, hint, pop);

  const settings = el('div', 'city-settings');
  settings.hidden = true;
  const settingsCard = el('div', 'city-settings__card');
  settingsCard.setAttribute('role', 'dialog');
  settingsCard.setAttribute('aria-modal', 'true');
  const settingsTitle = el('h2', 'city-settings__title');
  i18nText(settingsTitle, 'city.settings.title');
  const toggleRow = el('label', 'city-settings__row');
  const aimToggle = el('input', 'city-settings__toggle');
  aimToggle.type = 'checkbox';
  aimToggle.checked = options.aimPreview;
  const toggleText = el('span', 'city-settings__label');
  i18nText(toggleText, 'city.settings.aimPreview');
  toggleRow.append(aimToggle, toggleText);
  const settingsClose = el('button', 'city-btn city-btn--ghost city-settings__close');
  settingsClose.type = 'button';
  i18nText(settingsClose, 'city.settings.close');
  settingsCard.append(settingsTitle, toggleRow, settingsClose);
  settings.append(settingsCard);

  root.append(back, settingsButton, target, meta, finish, bottom, settings);

  let aimPreviewValue = options.aimPreview;
  let pipCount = -1;
  const last = { floors: '', accuracy: '', perfect: '', population: '', hintHidden: false, finishDisabled: false, pips: '' };

  aimToggle.addEventListener('change', (): void => {
    aimPreviewValue = aimToggle.checked;
    options.onAimPreviewChange(aimPreviewValue);
  });
  settingsButton.addEventListener('click', (): void => {
    settings.hidden = !settings.hidden;
  });
  settingsClose.addEventListener('click', (): void => {
    settings.hidden = true;
  });

  return {
    root,
    canvas,
    backButton: back,
    settingsButton,
    finishButton: finish,
    get aimPreview(): boolean {
      return aimPreviewValue;
    },

    context(): CanvasRenderingContext2D {
      if (context === null) throw new Error('2D canvas context is unavailable.');
      return context;
    },

    update(tower: TowerSession): void {
      const count = tower.floorCount;
      const floorsText = type.endless ? `${String(count)} · ${t('city.type.endless')}` : `${String(count)} / ${String(type.floors)}`;
      if (floorsText !== last.floors) {
        last.floors = floorsText;
        floorValue.textContent = floorsText;
      }

      const accuracyText =
        count > 0 ? `${t('city.board.accuracy')} ${String(Math.round((tower.accuracySum / count) * 100))}%` : `${t('city.board.accuracy')} —`;
      if (accuracyText !== last.accuracy) {
        last.accuracy = accuracyText;
        accuracyValue.textContent = accuracyText;
      }
      const perfectText = `${t('city.board.perfect')} ${String(tower.perfectCount)}`;
      if (perfectText !== last.perfect) {
        last.perfect = perfectText;
        perfectValue.textContent = perfectText;
      }

      const populationText = tower.population.toLocaleString('en-US');
      if (populationText !== last.population) {
        last.population = populationText;
        popValue.textContent = populationText;
      }

      const hintHidden = tower.drops > 0;
      if (hintHidden !== last.hintHidden) {
        last.hintHidden = hintHidden;
        hint.hidden = hintHidden;
      }

      if (type.endless) {
        const disabled = !(tower.phase === 'ready' && count >= 1);
        if (disabled !== last.finishDisabled) {
          last.finishDisabled = disabled;
          finish.disabled = disabled;
        }
      }

      const cap = tower.chanceCap;
      const pipKey = `${String(cap)}:${String(tower.chancesLeft)}`;
      if (cap !== pipCount) {
        pipCount = cap;
        pips.replaceChildren();
        for (let i = 0; i < cap; i += 1) pips.append(el('span', 'city-pip'));
      }
      if (pipKey !== last.pips) {
        last.pips = pipKey;
        const nodes = pips.children;
        for (let i = 0; i < nodes.length; i += 1) {
          const node = nodes[i];
          if (node !== undefined) node.classList.toggle('city-pip--lost', i >= tower.chancesLeft);
        }
      }
    },

    dispose(): void {
      root.remove();
    },
  };
}
