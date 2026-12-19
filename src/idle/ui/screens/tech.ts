/**
 * 科技樹畫面：四分支直欄、卡片式節點（等級、效果、目前加成與升級按鈕）。
 * Tech screen: four branch columns with card-style nodes (level, effect, current bonus and upgrade button).
 */

import { t, type MessageKey } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { buyTechNode } from '../../core/player';
import { isNodeAvailable } from '../../core/tech';
import type { ModStat, TechBranch, TechNodeDef } from '../../core/types';
import type { IdleUiContext } from '../context';
import { statName, statValue } from '../format';
import { branchIcon, resourceIcon, uiIcon } from '../icons';

const BRANCHES: readonly TechBranch[] = ['offline', 'attack', 'hp', 'drop'];
const NODE_MAX_LEVEL = 1;

function nodeStat(node: TechNodeDef): ModStat | 'offlineCapHours' {
  return node.effect.stat === 'offlineCapHours' ? 'offlineCapHours' : (node.effect.stat as ModStat);
}

function ownedTotal(ctx: IdleUiContext, node: TechNodeDef, save: ReturnType<IdleUiContext['getSave']>): number {
  const stat = nodeStat(node);
  let sum = 0;
  for (const other of ctx.config.tech.nodes) {
    if (other.branch !== node.branch || nodeStat(other) !== stat) continue;
    if ((save.tech[other.id] ?? 0) > 0) sum += other.effect.value;
  }

  return sum;
}

/** 渲染科技樹畫面。 / Renders the tech tree screen. */
export function renderTech(ctx: IdleUiContext): HTMLElement {
  const config = ctx.config;
  const save = ctx.getSave();
  const screen = el('div', 'idle-screen idle-tech');
  const head = el('div', 'idle-screen__head');
  const points = el('span', 'idle-tech__points');
  points.append(resourceIcon('techPoints'), document.createTextNode(t('idle.tech.points', { count: save.wallet.techPoints })));
  appendChildren(head, el('h2', 'idle-screen__title', t('idle.tech.title')), points);
  screen.append(head);

  const grid = el('div', 'idle-tech__grid');
  for (const branch of BRANCHES) {
    const branchLabel = t(`idle.tech.branch.${branch}` as MessageKey);
    const nodes = config.tech.nodes.filter((node) => node.branch === branch).sort((a, b) => a.tier - b.tier);
    const ownedCount = nodes.filter((node) => (save.tech[node.id] ?? 0) > 0).length;
    const column = el('section', `idle-tech__col idle-tech__col--${branch}`);

    const colHead = el('div', 'idle-tech__colhead');
    const colTitle = el('h3', 'idle-tech__coltitle');
    colTitle.append(branchIcon(branch), el('span', undefined, branchLabel));
    colHead.append(colTitle, el('span', 'idle-tech__colcount', `${String(ownedCount)} / ${String(nodes.length)}`));
    column.append(colHead);

    const cards = el('div', 'idle-tech__cards');
    for (const node of nodes) {
      const level = save.tech[node.id] ?? 0;
      const owned = level > 0;
      const available = !owned && isNodeAvailable(save.tech, node, config.tech);
      const stat = nodeStat(node);
      const value = statValue(stat, node.effect.value);
      const card = el('div', `idle-techcard${owned ? ' idle-techcard--owned' : available ? ' idle-techcard--available' : ' idle-techcard--locked'}`);

      const top = el('div', 'idle-techcard__top');
      const nameWrap = el('div', 'idle-techcard__namewrap');
      const badge = el('span', 'idle-techcard__badge');
      badge.append(branchIcon(branch));
      nameWrap.append(badge, el('span', 'idle-techcard__name', t('idle.tech.tier', { branch: branchLabel, tier: node.tier })));
      const levelChip = el('span', 'idle-techcard__level', t('idle.tech.level', { level, max: NODE_MAX_LEVEL }));
      top.append(nameWrap, levelChip);

      const effectLine = el('div', 'idle-techcard__effect', t('idle.tech.effect', { stat: statName(stat), value }));
      card.append(top, effectLine);

      if (owned) {
        const total = ownedTotal(ctx, node, save);
        card.append(el('div', 'idle-techcard__current', t('idle.tech.current', { stat: statName(stat), value: statValue(stat, total) })));
      }

      const buy = el('button', 'idle-btn idle-btn--sm idle-techcard__btn');
      buy.type = 'button';
      if (owned) {
        buy.classList.add('idle-techcard__btn--max');
        buy.disabled = true;
        buy.textContent = t('idle.tech.maxed');
      } else if (available) {
        buy.classList.add('idle-btn--primary');
        buy.append(resourceIcon('techPoints'), el('span', undefined, t('idle.tech.upgrade', { cost: node.cost })));
        buy.disabled = save.wallet.techPoints < node.cost;
        buy.addEventListener('click', (): void => {
          const next = buyTechNode(ctx.getSave(), node.id, config);
          if (next !== null) ctx.commit(next);
        });
      } else {
        buy.disabled = true;
        buy.append(uiIcon('lock'), el('span', undefined, t('idle.tech.lockedPrev')));
      }
      card.append(buy);
      cards.append(card);
    }
    column.append(cards);
    grid.append(column);
  }
  screen.append(grid);

  return screen;
}
