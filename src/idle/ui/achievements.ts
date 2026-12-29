/**
 * 成就列表：解鎖狀態、獎勵與領取（圖鑑頁的「成就」分頁使用）。
 * Achievement list: unlock state, rewards and claiming, used by the compendium screen's achievements tab.
 */

import { t } from '../../i18n';
import { appendChildren, el } from '../../ui/dom';
import { achievementsState, claimAchievement, type IdleSave } from '../core/player';
import type { IdleUiContext } from './context';
import { num } from './format';
import { localAchievementDesc, localAchievementName } from './i18nData';
import { resourceIcon, uiIcon } from './icons';

/**
 * 建立成就清單。
 * Builds the achievement list.
 */
export function buildAchievementList(ctx: IdleUiContext, save: IdleSave): HTMLElement {
  const config = ctx.config;
  const card = el('div', 'idle-card idle-achievements');
  for (const entry of achievementsState(save, config)) {
    const row = el('div', `idle-achievement${entry.claimed ? ' idle-achievement--claimed' : ''}${entry.unlocked ? ' idle-achievement--unlocked' : ''}`);
    const icon = el('div', 'idle-achievement__icon');
    icon.append(uiIcon('trophy'));
    const info = el('div', 'idle-achievement__info');
    const rewardRow = el('div', 'idle-achievement__rewards');
    if (entry.def.reward.universalFragments !== undefined) {
      const chip = el('span', 'idle-achreward');
      chip.append(resourceIcon('fragments'), document.createTextNode(`×${num(entry.def.reward.universalFragments)}`));
      rewardRow.append(chip);
    }
    if (entry.def.reward.tickets !== undefined) {
      const chip = el('span', 'idle-achreward');
      chip.append(resourceIcon('tickets'), document.createTextNode(`×${num(entry.def.reward.tickets)}`));
      rewardRow.append(chip);
    }
    appendChildren(
      info,
      el('div', 'idle-achievement__name', localAchievementName(entry.def.id, entry.def.name)),
      el('div', 'idle-muted', localAchievementDesc(entry.def.id, entry.def.description)),
      rewardRow,
    );
    row.append(icon, info);
    if (entry.claimed) row.append(el('span', 'idle-chip idle-chip--good', t('idle.more.claimed')));
    else if (entry.unlocked) {
      const claim = el('button', 'idle-btn idle-btn--sm idle-btn--primary', t('idle.more.claim'));
      claim.type = 'button';
      claim.addEventListener('click', (): void => {
        const next = claimAchievement(ctx.getSave(), entry.def.id, config);
        if (next !== null) ctx.commit(next);
      });
      row.append(claim);
    } else {
      row.append(el('span', 'idle-muted', t('idle.more.locked')));
    }
    card.append(row);
  }

  return card;
}
