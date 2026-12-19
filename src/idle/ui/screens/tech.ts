/**
 * 科技樹畫面：四分支（離線／攻擊／生命／掉落）逐級解鎖與購買。
 * Tech screen: four branches (offline, attack, hp, drops) bought tier by tier.
 */

import { t, type MessageKey } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { buyTechNode } from '../../core/player';
import { isNodeAvailable } from '../../core/tech';
import type { ModStat, TechBranch } from '../../core/types';
import type { IdleUiContext } from '../context';
import { statName, statValue } from '../format';

const BRANCHES: readonly TechBranch[] = ['offline', 'attack', 'hp', 'drop'];

/** 渲染科技樹畫面。 / Renders the tech tree screen. */
export function renderTech(ctx: IdleUiContext): HTMLElement {
  const config = ctx.config;
  const save = ctx.getSave();
  const screen = el('div', 'idle-screen idle-tech');
  const head = el('div', 'idle-screen__head');
  appendChildren(head, el('h2', 'idle-screen__title', t('idle.tech.title')), el('span', 'idle-muted', t('idle.tech.points', { count: save.wallet.techPoints })));
  screen.append(head);

  const grid = el('div', 'idle-tech__grid');
  for (const branch of BRANCHES) {
    const branchLabel = t(`idle.tech.branch.${branch}` as MessageKey);
    const card = el('div', 'idle-card');
    card.append(el('h3', 'idle-card__title', branchLabel));
    const nodes = config.tech.nodes.filter((node) => node.branch === branch).sort((a, b) => a.tier - b.tier);
    for (const node of nodes) {
      const owned = (save.tech[node.id] ?? 0) > 0;
      const row = el('div', `idle-tech__node${owned ? ' idle-tech__node--owned' : ''}`);
      const effect = node.effect.stat === 'offlineCapHours'
        ? `${statName('offlineCapHours')} +${statValue('offlineCapHours', node.effect.value)}`
        : `${statName(node.effect.stat as ModStat)} +${statValue(node.effect.stat as ModStat, node.effect.value)}`;
      const info = el('div', 'idle-tech__info');
      appendChildren(info, el('div', 'idle-tech__name', t('idle.tech.tier', { branch: branchLabel, tier: node.tier })), el('div', 'idle-muted', effect));
      row.append(info);
      if (owned) {
        row.append(el('span', 'idle-chip idle-chip--good', t('idle.tech.owned')));
      } else if (isNodeAvailable(save.tech, node, config.tech)) {
        const buy = el('button', 'idle-btn idle-btn--sm', t('idle.tech.buy', { cost: node.cost }));
        buy.type = 'button';
        buy.disabled = save.wallet.techPoints < node.cost;
        buy.addEventListener('click', (): void => {
          const next = buyTechNode(ctx.getSave(), node.id, config);
          if (next !== null) ctx.commit(next);
        });
        row.append(buy);
      } else {
        row.append(el('span', 'idle-muted', t('idle.tech.locked')));
      }
      card.append(row);
    }
    grid.append(card);
  }
  screen.append(grid);

  return screen;
}
