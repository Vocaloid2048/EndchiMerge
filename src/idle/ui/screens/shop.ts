/**
 * 商店畫面：每週限購（香港時間星期一 04:00 重置），以金幣、通用碎片與裝備素材兌換補給、抽卡券、科技點與高級裝備。
 * Shop screen: weekly limits (reset Mon 04:00 HKT), spend gold/fragments/materials for supplies, tickets, tech points and high-tier gear.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { potionCount } from '../../core/potions';
import {
  buyMaxShopOffer,
  buyShopOffer,
  canAffordOffer,
  maxBuyableCount,
  msUntilNextShopReset,
  offerCurrentCost,
  offerRemaining,
  SHOP_OFFERS,
  type ShopOffer,
} from '../../core/shop';
import type { IdleUiContext } from '../context';
import { num } from '../format';
import { localCountdown, localShopDesc, localShopName } from '../i18nData';
import { resourceIcon, uiIcon } from '../icons';

function rewardIcon(offer: ShopOffer): HTMLElement {
  switch (offer.reward.kind) {
    case 'materials':
      return resourceIcon('materials');
    case 'essence':
      return resourceIcon('essence');
    case 'exp':
      return resourceIcon('exp');
    case 'techPoints':
      return resourceIcon('techPoints');
    case 'tickets':
      return resourceIcon('tickets');
    case 'potion':
      return uiIcon('star');
    case 'highWeapon':
    case 'highAccessory':
      return uiIcon('gift');
  }
}

function formatResetCountdown(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${String(days)}天 ${String(hours)}小時`;
  if (hours > 0) return `${String(hours)}小時 ${String(mins)}分`;

  return `${String(mins)}分`;
}

/** 渲染商店畫面。 / Renders the shop screen. */
export function renderShop(ctx: IdleUiContext): HTMLElement {
  const nowMs = Date.now();
  const save = ctx.getSave();
  const screen = el('div', 'idle-screen idle-shop');

  const head = el('div', 'idle-screen__head');
  const resetBadge = el('span', 'idle-muted idle-shop__reset');
  resetBadge.append(uiIcon('clock'), el('span', undefined, t('idle.shop.resetBanner', { time: localCountdown(msUntilNextShopReset(nowMs)) })));
  appendChildren(head, el('h2', 'idle-screen__title', t('idle.shop.title')), resetBadge);
  screen.append(head);

  const grid = el('div', 'idle-shop__grid');
  for (const offer of SHOP_OFFERS) {
    const remaining = offerRemaining(save, offer, nowMs);
    const soldOut = offer.unlimited !== true && remaining <= 0;
    const cost = offerCurrentCost(save, offer, nowMs);

    const card = el('div', `idle-card idle-shopcard${soldOut ? ' idle-shopcard--sold' : ''}`);
    const top = el('div', 'idle-shopcard__top');
    const icon = el('span', 'idle-shopcard__icon');
    icon.append(rewardIcon(offer));
    const text = el('div', 'idle-shopcard__text');
    const metaRow = el('div', 'idle-shopcard__meta');
    const quotaText =
      offer.unlimited === true
        ? offer.reward.kind === 'potion'
          ? t('idle.shop.unlimitedOwned', { count: potionCount(save, offer.reward.potionId) })
          : t('idle.shop.unlimited')
        : t('idle.shop.weeklyRemaining', { left: remaining, limit: offer.weeklyLimit });
    metaRow.append(
      el('span', `idle-shopcard__quota${soldOut ? ' idle-shopcard__quota--empty' : ''}`, quotaText),
    );
    text.append(
      el('div', 'idle-shopcard__name', localShopName(offer.id, offer.name)),
      el('div', 'idle-muted idle-shopcard__desc', localShopDesc(offer.id, offer.desc)),
      metaRow,
    );
    top.append(icon, text);

    const actions = el('div', 'idle-shopcard__actions');
    const buy = el('button', 'idle-btn idle-btn--sm idle-btn--primary idle-shopcard__btn');
    buy.type = 'button';
    buy.disabled = soldOut || !canAffordOffer(save, offer, nowMs);
    if (soldOut) {
      buy.append(el('span', undefined, t('idle.shop.soldOut')));
    } else {
      buy.append(resourceIcon(offer.currency), el('span', undefined, `${t('idle.shop.buy')}（${num(cost)}）`));
    }
    buy.addEventListener('click', (): void => {
      const result = buyShopOffer(ctx.getSave(), offer.id, ctx.config, Date.now());
      if (result !== null) {
        ctx.commit(result.save);
        ctx.toast(result.message);
      }
    });

    const maxCount = maxBuyableCount(save, offer.id, nowMs);
    const buyMax = el('button', 'idle-btn idle-btn--sm idle-shopcard__btnmax', maxCount > 0 ? t('idle.shop.buyMaxCount', { count: maxCount }) : t('idle.shop.buyMax'));
    buyMax.type = 'button';
    buyMax.disabled = maxCount <= 0;
    buyMax.addEventListener('click', (): void => {
      const result = buyMaxShopOffer(ctx.getSave(), offer.id, ctx.config, Date.now());
      if (result !== null) {
        ctx.commit(result.save);
        ctx.toast(result.message);
      }
    });

    actions.append(buy, buyMax);
    card.append(top, actions);
    grid.append(card);
  }
  screen.append(grid);

  return screen;
}
