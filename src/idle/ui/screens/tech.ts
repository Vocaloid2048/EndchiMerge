/**
 * 科技樹畫面：每個科技為獨立卡片（顯示等級、效果、累計總加成），按一下直接升一級。
 * Tech screen: one card per tech (level, effect, cumulative total) with a direct one-click upgrade button.
 */

import { t, type MessageKey } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { buyTechNode } from '../../core/player';
import { isNodeAvailable } from '../../core/tech';
import type { ModStat, TechBranch, TechNodeDef } from '../../core/types';
import type { IdleUiContext } from '../context';
import { statName, statValue } from '../format';
import { branchIcon, resourceIcon } from '../icons';

const BRANCHES: readonly TechBranch[] = [
  'attack',
  'hp',
  'defPct',
  'offlineCap',
  'offlineYield',
  'drop',
  'breakBonus',
  'healBonus',
  'critRate',
  'critDamage',
  'skillDmg',
  'ultCharge',
  'atkSpeed',
  'startEnergy',
  'cooldownReduce',
];

function nodeStat(node: TechNodeDef): ModStat | 'offlineCapHours' {
  return node.effect.stat === 'offlineCapHours' ? 'offlineCapHours' : (node.effect.stat as ModStat);
}

type TechFilter = 'all' | 'affordable' | 'combat' | 'idle';

const IDLE_BRANCHES = new Set<TechBranch>(['offlineCap', 'offlineYield', 'drop']);
let activeFilter: TechFilter = 'all';

function matchesFilter(filter: TechFilter, branch: TechBranch, canBuy: boolean): boolean {
  if (filter === 'affordable') return canBuy;
  if (filter === 'idle') return IDLE_BRANCHES.has(branch);
  if (filter === 'combat') return !IDLE_BRANCHES.has(branch);

  return true;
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

  const filters = el('div', 'idle-tabs idle-tech__filters');
  const filterItems: readonly { id: TechFilter; label: string }[] = [
    { id: 'all', label: '全部' },
    { id: 'affordable', label: '可升級' },
    { id: 'combat', label: '戰鬥' },
    { id: 'idle', label: '掛機' },
  ];
  for (const item of filterItems) {
    const btn = el('button', `idle-tab${activeFilter === item.id ? ' idle-tab--active' : ''}`, item.label);
    btn.type = 'button';
    btn.addEventListener('click', (): void => {
      activeFilter = item.id;
      ctx.rerender();
    });
    filters.append(btn);
  }
  screen.append(filters);

  const grid = el('div', 'idle-tech__cards idle-tech__cards--flat');
  for (const branch of BRANCHES) {
    const branchLabel = t(`idle.tech.branch.${branch}` as MessageKey);
    const nodes = config.tech.nodes.filter((node) => node.branch === branch).sort((a, b) => a.tier - b.tier);
    if (nodes.length === 0) continue;

    const ownedNodes = nodes.filter((node) => (save.tech[node.id] ?? 0) > 0);
    const level = ownedNodes.length;
    const maxLevel = nodes.length;
    const nextNode = nodes.find((node) => (save.tech[node.id] ?? 0) <= 0 && isNodeAvailable(save.tech, node, config.tech));
    const canBuy = nextNode !== undefined && save.wallet.techPoints >= nextNode.cost;
    if (!matchesFilter(activeFilter, branch, canBuy)) continue;
    const sample = nodes[0] as TechNodeDef;
    const stat = nodeStat(sample);
    const perLevel = statValue(stat, sample.effect.value);
    const total = ownedNodes.reduce((sum, node) => sum + node.effect.value, 0);
    const maxed = level >= maxLevel;

    const card = el('div', `idle-techcard${maxed ? ' idle-techcard--owned' : ' idle-techcard--available'}`);
    const top = el('div', 'idle-techcard__top');
    const nameWrap = el('div', 'idle-techcard__namewrap');
    const badge = el('span', 'idle-techcard__badge');
    badge.append(branchIcon(branch));
    nameWrap.append(badge, el('span', 'idle-techcard__name', branchLabel));
    const levelChip = el('span', 'idle-techcard__level', t('idle.tech.level', { level, max: maxLevel }));
    top.append(nameWrap, levelChip);

    const effectLine = el('div', 'idle-techcard__effect', t('idle.tech.perLevel', { stat: statName(stat), value: perLevel }));
    const totalText =
      stat === 'offlineCapHours'
        ? t('idle.tech.totalCap', { hours: config.balance.offline.baseCapHours + Math.round(total) })
        : t('idle.tech.current', { stat: statName(stat), value: statValue(stat, total) });
    const totalLine = el('div', 'idle-techcard__current', totalText);
    card.append(top, effectLine, totalLine);

    const buy = el('button', 'idle-btn idle-btn--sm idle-techcard__btn');
    buy.type = 'button';
    if (maxed || nextNode === undefined) {
      buy.classList.add('idle-techcard__btn--max');
      buy.disabled = true;
      buy.textContent = t('idle.tech.maxed');
    } else {
      buy.classList.add('idle-btn--primary');
      buy.append(resourceIcon('techPoints'), el('span', undefined, t('idle.tech.upgrade', { cost: nextNode.cost })));
      buy.disabled = save.wallet.techPoints < nextNode.cost;
      buy.addEventListener('click', (): void => {
        const result = buyTechNode(ctx.getSave(), nextNode.id, config);
        if (result !== null) ctx.commit(result);
      });
    }
    card.append(buy);
    grid.append(card);
  }
  screen.append(grid);

  return screen;
}
