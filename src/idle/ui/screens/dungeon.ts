/**
 * 副本畫面：顯示四種資源副本、今日剩餘次數、每日重置倒數與三個難度的挑戰按鈕。
 * Dungeon screen: displays four resource dungeons, remaining daily attempts, reset countdown and three difficulty tiers.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import {
  challengeDungeon,
  DUNGEONS,
  dungeonRemaining,
  msUntilNextDungeonReset,
  sweepMaxDungeon,
  type DungeonReward,
} from '../../core/dungeon';
import { squadPower } from '../../core/player';
import type { IdleUiContext } from '../context';
import { num } from '../format';
import { resourceIcon, uiIcon } from '../icons';

function formatCountdown(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0) return `${String(hours)}小時 ${String(mins)}分`;

  return `${String(mins)}分`;
}

function rewardSummary(reward: DungeonReward): string {
  const parts: string[] = [];
  if (reward.gold) parts.push(`${t('idle.res.gold')} +${num(reward.gold)}`);
  if (reward.exp) parts.push(`${t('idle.res.exp')} +${num(reward.exp)}`);
  if (reward.materials) parts.push(`${t('idle.res.materials')} +${num(reward.materials)}`);
  if (reward.essence) parts.push(`${t('idle.res.essence')} +${num(reward.essence)}`);
  if (reward.universalFragments) parts.push(`${t('idle.res.fragments')} +${num(reward.universalFragments)}`);
  if (reward.techPoints) parts.push(`${t('idle.res.techPoints')} +${num(reward.techPoints)}`);

  return parts.join(' · ');
}

/** 渲染副本畫面。 / Renders the dungeon screen. */
export function renderDungeon(ctx: IdleUiContext): HTMLElement {
  const nowMs = Date.now();
  const save = ctx.getSave();
  const power = squadPower(save, ctx.config);
  const screen = el('div', 'idle-screen idle-dungeon');

  const head = el('div', 'idle-screen__head');
  const resetBadge = el('span', 'idle-muted idle-shop__reset');
  resetBadge.append(
    uiIcon('clock'),
    el('span', undefined, `每日 04:00（HKT）重置 · 剩餘 ${formatCountdown(msUntilNextDungeonReset(nowMs))} · 戰力 ${num(power)}`),
  );
  appendChildren(head, el('h2', 'idle-screen__title', t('idle.dungeon.title')), resetBadge);
  screen.append(head);

  const grid = el('div', 'idle-dungeon__grid');
  for (const dungeon of DUNGEONS) {
    const remaining = dungeonRemaining(save, dungeon, nowMs);
    const exhausted = remaining <= 0;

    const card = el('div', `idle-card idle-dungeoncard${exhausted ? ' idle-shopcard--sold' : ''}`);
    const top = el('div', 'idle-shopcard__top');
    const icon = el('span', 'idle-shopcard__icon');
    icon.append(resourceIcon(dungeon.icon));
    const text = el('div', 'idle-shopcard__text');
    text.append(
      el('div', 'idle-shopcard__name', dungeon.name),
      el('div', 'idle-muted idle-shopcard__desc', dungeon.desc),
      el('div', `idle-shopcard__quota${exhausted ? ' idle-shopcard__quota--empty' : ''}`, `今日剩餘 ${String(remaining)} / ${String(dungeon.dailyLimit)}`),
    );
    top.append(icon, text);

    const tiers = el('div', 'idle-dungeoncard__tiers');
    for (const tier of dungeon.tiers) {
      const strongEnough = power >= tier.recPower;
      const row = el('div', 'idle-dungeoncard__tier');
      const info = el('div', 'idle-dungeoncard__tierinfo');
      info.append(
        el('div', 'idle-dungeoncard__tiername', `${tier.label} · 推薦戰力 ${num(tier.recPower)}`),
        el('div', 'idle-muted idle-dungeoncard__tierreward', rewardSummary(tier.reward)),
      );
      const tierBtns = el('div', 'idle-dungeoncard__tierbtns');
      const btn = el('button', `idle-btn idle-btn--sm${strongEnough ? ' idle-btn--primary' : ''}`, exhausted ? '今日已用完' : t('idle.dungeon.challenge'));
      btn.type = 'button';
      btn.disabled = exhausted;
      btn.addEventListener('click', (): void => {
        const result = challengeDungeon(ctx.getSave(), dungeon.id, tier.id, ctx.config, Date.now());
        if (result !== null) {
          if (result.won) ctx.commit(result.save);
          ctx.toast(result.message);
        }
      });
      const sweepBtn = el('button', 'idle-btn idle-btn--sm', remaining > 0 ? `一鍵 ×${String(remaining)}` : '一鍵');
      sweepBtn.type = 'button';
      sweepBtn.disabled = exhausted || !strongEnough;
      sweepBtn.addEventListener('click', (): void => {
        const result = sweepMaxDungeon(ctx.getSave(), dungeon.id, tier.id, ctx.config, Date.now());
        if (result !== null) {
          if (result.count > 0) ctx.commit(result.save);
          ctx.toast(result.message);
        }
      });
      tierBtns.append(btn, sweepBtn);
      row.append(info, tierBtns);
      tiers.append(row);
    }

    card.append(top, tiers);
    grid.append(card);
  }
  screen.append(grid);

  return screen;
}
