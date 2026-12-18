/**
 * 工地畫面 DOM：Canvas、返回與設定鍵、目標樓層、吊臂切換、技能列、機會燈、人口與完工鍵。
 * Construction screen DOM: canvas, back and settings buttons, target floors, crane toggle, skill bar,
 * chance pips, population and finish button.
 */

import type { CityBuildingType, CityConfig } from '../core/config';
import type { TowerSession, TowerSkillId } from '../core/tower';
import { i18n, i18nAriaLabel, i18nText, t, type MessageKey } from '../../i18n';
import { appendChildren, el } from '../../ui/dom';
import { createAssetIcon, createIcon, type IconName } from '../../ui/icons';
import { CITY_STAGE_HEIGHT, CITY_STAGE_WIDTH } from '../design';
import { balanceState } from '../render/balance';

export interface BuildScreenOptions {
  readonly config: CityConfig;
  readonly type: CityBuildingType;
  /** 新模式才顯示技能列；傳統模式整個隱藏。 */
  /** Only new mode shows the skill bar; traditional mode hides it altogether. */
  readonly showSkills: boolean;
  readonly onOpenSettings: () => void;
  readonly onUseSkill: (skill: TowerSkillId) => void;
  /** 新模式提供吊臂切換；傳統模式不傳（按鈕隱藏）。 */
  /** New mode passes the crane toggle; traditional omits it (the button stays hidden). */
  readonly onMotionToggle?: () => void;
}

export interface BuildScreen {
  readonly root: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly backButton: HTMLButtonElement;
  readonly settingsButton: HTMLButtonElement;
  readonly finishButton: HTMLButtonElement;
  readonly motionButton: HTMLButtonElement;
  /** 目前舞台的設計寬度（直向 ≥ 1080）；Canvas 背板與場景會跟著加寬。 */
  /** Current design stage width (>= 1080 in portrait); the canvas backing store and scene widen with it. */
  readonly viewWidth: number;
  context(): CanvasRenderingContext2D;
  update(tower: TowerSession): void;
  dispose(): void;
}

const SKILL_DEFS: readonly {
  readonly id: TowerSkillId;
  readonly icon: IconName;
  readonly labelKey: MessageKey;
}[] = [
  { id: 'immune', icon: 'shield', labelKey: 'city.skill.immune' },
  { id: 'fix', icon: 'align', labelKey: 'city.skill.fix' },
  { id: 'chance', icon: 'bonus', labelKey: 'city.skill.chance' },
];

interface SkillButton {
  readonly button: HTMLButtonElement;
  readonly meta: HTMLSpanElement;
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
  let viewWidth = CITY_STAGE_WIDTH;
  canvas.width = CITY_STAGE_WIDTH * dpr;
  canvas.height = CITY_STAGE_HEIGHT * dpr;
  root.append(canvas);

  const context = canvas.getContext('2d');
  if (context !== null) {
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.imageSmoothingEnabled = false;
  }

  /* 舞台比直向設計稿寬時，同步放大 Canvas 背板；場景由 site.ts 依 viewWidth 置中並延伸兩側。 */
  /* When the stage is wider than the portrait design, widen the canvas backing store; site.ts centres the scene via viewWidth and extends both sides. */
  const applyViewWidth = (width: number): void => {
    const next = Math.max(CITY_STAGE_WIDTH, Math.round(width));
    if (next === viewWidth) return;
    viewWidth = next;
    canvas.width = next * dpr;
    canvas.height = CITY_STAGE_HEIGHT * dpr;
    if (context !== null) {
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.imageSmoothingEnabled = false;
    }
  };
  const resizeObserver =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver((): void => {
          applyViewWidth(root.offsetWidth);
        });
  resizeObserver?.observe(root);

  const back = el('button', 'city-iconbtn city-back');
  back.type = 'button';
  i18nAriaLabel(back, 'city.back');
  back.append(createIcon('back'));

  const settingsButton = el('button', 'city-iconbtn city-settings-btn');
  settingsButton.type = 'button';
  i18nAriaLabel(settingsButton, 'city.settings.title');
  settingsButton.append(createAssetIcon('settings'));
  settingsButton.addEventListener('click', (): void => options.onOpenSettings());

  const target = el('div', 'city-build__target');
  const typeName = el('span', 'city-build__type');
  i18nText(typeName, type.nameKey);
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

  const motionButton = el('button', 'city-btn city-btn--ghost city-motion');
  motionButton.type = 'button';
  motionButton.hidden = options.onMotionToggle === undefined;
  motionButton.addEventListener('click', (): void => options.onMotionToggle?.());
  const motionHint = el('p', 'city-motion-hint');
  motionHint.id = 'city-motion-hint';
  i18nText(motionHint, 'city.build.motionHint');
  motionHint.hidden = options.onMotionToggle === undefined;
  if (options.onMotionToggle !== undefined) motionButton.setAttribute('aria-describedby', 'city-motion-hint');

  const skills = el('div', 'city-skills');
  skills.hidden = !options.showSkills;
  const skillsPoints = el('div', 'city-skills__points');
  const skillsLabel = el('span', 'city-skills__label');
  i18nText(skillsLabel, 'city.build.skillPoints');
  const skillsCount = el('strong', 'city-skills__count', '0');
  skillsPoints.append(skillsLabel, skillsCount);

  const skillsList = el('div', 'city-skills__list');
  const skillButtons = new Map<TowerSkillId, SkillButton>();
  for (const def of SKILL_DEFS) {
    const button = el('button', 'city-skill');
    button.type = 'button';
    button.dataset['skill'] = def.id;
    i18nAriaLabel(button, def.labelKey);

    const iconWrap = el('span', 'city-skill__icon');
    iconWrap.append(createIcon(def.icon));
    const label = el('span', 'city-skill__label');
    i18nText(label, def.labelKey);
    const skillMeta = el('span', 'city-skill__meta');
    button.append(iconWrap, label, skillMeta);
    button.addEventListener('click', (): void => options.onUseSkill(def.id));

    skillButtons.set(def.id, { button, meta: skillMeta });
    skillsList.append(button);
  }
  skills.append(skillsPoints, skillsList);

  const bottom = el('div', 'city-build__bottom');
  const chances = el('div', 'city-build__chances');
  chances.setAttribute('role', 'status');
  const chancesLabel = el('span', 'city-build__label');
  i18nText(chancesLabel, 'city.build.chances');
  const pips = el('div', 'city-pips');
  pips.setAttribute('aria-hidden', 'true');
  chances.append(chancesLabel, pips);

  const hint = el('p', 'city-build__hint');
  hint.textContent = t('city.build.hint');

  const pop = el('div', 'city-build__pop');
  const popLabel = el('span', 'city-build__label');
  i18nText(popLabel, 'city.board.population');
  const popValue = el('strong', 'city-build__popvalue');
  pop.append(popLabel, popValue);

  /* 樓層明細：顯示當前層與下方最多 9 層的準確率與住戶數（最新一層在最上）。 */
  /* Floor details: latest floor plus up to nine below it, showing accuracy and residents (newest first). */
  const floorsPanel = el('div', 'city-floor-panel');
  floorsPanel.hidden = true;
  const floorsTitle = el('span', 'city-floor-panel__title');
  i18nText(floorsTitle, 'city.build.floorsTitle');
  const floorsList = el('div', 'city-floor-list');
  floorsPanel.append(floorsTitle, floorsList);

  /* 平衡計：PC 版嵌在「人口」下方拉寬成整欄；直向維持懸在工地右側的小卡。兩者皆由 `balanceState` 分級。 */
  /* Balance meter: on desktop it sits full-width right under population; in portrait the compact card stays beside the site. */
  const balance = el('div', 'city-balance');
  balance.dataset['tier'] = 'safe';
  balance.setAttribute('role', 'meter');
  balance.setAttribute('aria-valuemin', '-100');
  balance.setAttribute('aria-valuemax', '100');
  balance.setAttribute('aria-valuenow', '0');
  i18nAriaLabel(balance, 'city.build.balance');
  const balanceTitle = el('span', 'city-balance__title');
  i18nText(balanceTitle, 'city.build.balance');
  const balanceTrack = el('div', 'city-balance__track');
  balanceTrack.setAttribute('aria-hidden', 'true');
  const balanceCenter = el('span', 'city-balance__center');
  const balanceMarker = el('span', 'city-balance__marker');
  balanceTrack.append(balanceCenter, balanceMarker);
  const balanceValue = el('strong', 'city-balance__value', '100%');
  balance.append(balanceTitle, balanceTrack, balanceValue);

  appendChildren(bottom, chances, hint, pop, balance, floorsPanel);

  root.append(back, settingsButton, target, meta, motionButton, motionHint, finish, skills, bottom);

  let pipCount = -1;
  const last = {
    floors: '',
    accuracy: '',
    perfect: '',
    population: '',
    hint: '',
    finishDisabled: false,
    pips: '',
    skillPoints: '',
    skillKey: '',
    motionKey: '',
    floorsKey: '',
    floorsHidden: true,
    balance: '',
  };

  return {
    root,
    canvas,
    backButton: back,
    settingsButton,
    finishButton: finish,
    motionButton,

    get viewWidth(): number {
      return viewWidth;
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

      /* 提示文字常駐：第一次投放前提示操作，之後改成 Perfect 與傾斜的提醒。 */
      /* Persistent hint: the first drop prompt is swapped for the PERFECT / tilt reminder afterwards. */
      const hintText = t(tower.drops === 0 ? 'city.build.hint' : 'city.build.hintAfter');
      if (hintText !== last.hint) {
        last.hint = hintText;
        hint.textContent = hintText;
      }

      const balanceInfo = balanceState(tower.lean);
      const balanceKey = `${i18n.locale}:${balanceInfo.ratio.toFixed(3)}:${String(balanceInfo.stability)}:${balanceInfo.tier}`;
      if (balanceKey !== last.balance) {
        last.balance = balanceKey;
        balanceMarker.style.left = `${String(50 + balanceInfo.ratio * 43)}%`;
        balanceValue.textContent = `${String(balanceInfo.stability)}%`;
        balance.dataset['tier'] = balanceInfo.tier;
        balance.setAttribute('aria-valuenow', String(Math.round(balanceInfo.ratio * 100)));
        balance.setAttribute('aria-valuetext', t('city.build.balanceAria', { value: balanceInfo.stability }));
      }

      if (count === 0) {
        if (!last.floorsHidden) {
          last.floorsHidden = true;
          floorsPanel.hidden = true;
        }
        last.floorsKey = '';
      } else {
        if (last.floorsHidden) {
          last.floorsHidden = false;
          floorsPanel.hidden = false;
        }
        const floorsKey = `${i18n.locale}:${String(count)}:${String(tower.accuracySum)}:${String(tower.perfectCount)}:${String(tower.population)}`;
        if (floorsKey !== last.floorsKey) {
          last.floorsKey = floorsKey;
          floorsList.replaceChildren();
          const details = tower.floorDetails;
          const start = Math.max(0, details.length - 10);
          for (let i = details.length - 1; i >= start; i -= 1) {
            const detail = details[i];
            if (detail === undefined) continue;
            const row = el('div', 'city-floor-row');
            const floorCell = el('span', 'city-floor-row__floor', t('city.build.floorLabel', { floor: detail.floor }));
            const accCell = el('span', 'city-floor-row__acc', `${String(Math.round(detail.accuracy * 100))}%`);
            const popCell = el('span', 'city-floor-row__pop', t('city.build.residents', {
              count: detail.residents.toLocaleString('en-US'),
            }));
            appendChildren(row, floorCell, accCell, popCell);
            floorsList.append(row);
          }
        }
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
        chances.setAttribute('aria-label', t('city.build.chancesAria', {
          left: tower.chancesLeft,
          cap,
        }));
        const nodes = pips.children;
        for (let i = 0; i < nodes.length; i += 1) {
          const node = nodes[i];
          if (node !== undefined) node.classList.toggle('city-pip--lost', i >= tower.chancesLeft);
        }
      }

      if (options.showSkills) {
        const pointsText = String(tower.skillPoints);
        if (pointsText !== last.skillPoints) {
          last.skillPoints = pointsText;
          skillsCount.textContent = pointsText;
        }

        const immuneSeconds = tower.isImmune ? Math.ceil(tower.immuneRemainingMs / 1000) : 0;
        const skillKey = [
          tower.phase,
          tower.skillPoints,
          tower.chancesLeft,
          tower.chanceCap,
          tower.floorCount,
          immuneSeconds,
        ].join(':');
        if (skillKey !== last.skillKey) {
          last.skillKey = skillKey;
          for (const [id, entry] of skillButtons) {
            entry.button.disabled = !tower.canUseSkill(id);
            entry.button.classList.toggle('city-skill--active', id === 'immune' && tower.isImmune);
            if (id === 'immune') entry.meta.textContent = immuneSeconds > 0 ? `${String(immuneSeconds)}s` : '';
          }
        }
      }

      if (options.onMotionToggle !== undefined) {
        const motionText = t('city.build.motionCurrent', {
          motion: t(tower.motion === 'slide' ? 'city.motion.slide' : 'city.motion.pendulum'),
        });
        const motionKey = `${motionText}:${String(tower.phase !== 'ready')}`;
        if (motionKey !== last.motionKey) {
          last.motionKey = motionKey;
          motionButton.textContent = motionText;
          motionButton.disabled = tower.phase !== 'ready';
        }
      }
    },

    dispose(): void {
      resizeObserver?.disconnect();
      root.remove();
    },
  };
}
