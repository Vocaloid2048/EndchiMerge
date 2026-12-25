/**
 * 商店邏輯：每週限購（香港時間星期一 04:00 重置），以金幣／通用碎片／裝備素材兌換補給、抽卡券、科技點與高級裝備。
 * Shop core logic: weekly limits (reset Mon 04:00 HKT), spend gold/fragments/materials for supplies, tickets, tech points and high-tier gear.
 */

import { addPotion, type PotionId } from './potions';
import { makeItem } from './equipment';
import type { IdleSave, ShopState } from './player';
import type { IdleConfig } from '../data/config';
import type { EquipmentItem } from './types';

export type ShopCurrency = 'gold' | 'fragments' | 'materials';

export type ShopReward =
  | { readonly kind: 'materials'; readonly amount: number }
  | { readonly kind: 'essence'; readonly amount: number }
  | { readonly kind: 'exp'; readonly amount: number }
  | { readonly kind: 'techPoints'; readonly amount: number }
  | { readonly kind: 'tickets'; readonly amount: number }
  | { readonly kind: 'potion'; readonly potionId: PotionId; readonly amount: number }
  | { readonly kind: 'highWeapon' }
  | { readonly kind: 'highAccessory' };

export interface ShopOffer {
  readonly id: string;
  readonly name: string;
  readonly desc: string;
  readonly currency: ShopCurrency;
  readonly cost: number;
  /** 遞增價格（若設定則依本週已購次數索引）。 / Escalating prices indexed by weekly purchase count. */
  readonly costs?: readonly number[];
  readonly weeklyLimit: number;
  readonly unlimited?: boolean;
  readonly reward: ShopReward;
}

const HKT_OFFSET_MS = 8 * 3600 * 1000;
const RESET_HOUR_HKT = 4;
const SHIFT_MS = HKT_OFFSET_MS - RESET_HOUR_HKT * 3600 * 1000;

export const SHOP_OFFERS: readonly ShopOffer[] = [
  { id: 'mat_pack', name: '裝備素材包', desc: '獲得裝備素材 ×15', currency: 'gold', cost: 500, weeklyLimit: 10, reward: { kind: 'materials', amount: 15 } },
  { id: 'essence_pack', name: '突破素材包', desc: '獲得突破素材 ×10', currency: 'gold', cost: 800, weeklyLimit: 10, reward: { kind: 'essence', amount: 10 } },
  { id: 'exp_pack', name: '經驗補給包', desc: '獲得經驗 ×800', currency: 'gold', cost: 600, weeklyLimit: 10, reward: { kind: 'exp', amount: 800 } },
  { id: 'tech_point', name: '研究筆記', desc: '獲得科技點 ×1', currency: 'gold', cost: 2500, weeklyLimit: 10, reward: { kind: 'techPoints', amount: 1 } },
  {
    id: 'ticket_gold',
    name: '抽卡券（金幣）',
    desc: '獲得抽卡券 ×1（遞增：1k/2k/4k/8k/16k）',
    currency: 'gold',
    cost: 1000,
    costs: [1000, 2000, 4000, 8000, 16000],
    weeklyLimit: 5,
    reward: { kind: 'tickets', amount: 1 },
  },
  { id: 'ticket_frag', name: '抽卡券（碎片）', desc: '獲得抽卡券 ×1', currency: 'fragments', cost: 15, weeklyLimit: 5, reward: { kind: 'tickets', amount: 1 } },
  { id: 'high_weapon', name: '精鍛武器箱', desc: '隨機高級武器（Lv.5・突破 1）', currency: 'materials', cost: 60, weeklyLimit: 5, reward: { kind: 'highWeapon' } },
  { id: 'high_accessory', name: '精鍛飾物箱', desc: '隨機高級飾物（Lv.5・突破 1）', currency: 'fragments', cost: 20, weeklyLimit: 20, reward: { kind: 'highAccessory' } },
  { id: 'potion_small', name: '小治療藥水', desc: '戰鬥自動使用：回復 25% 生命（不限購）', currency: 'gold', cost: 150, weeklyLimit: 999999, unlimited: true, reward: { kind: 'potion', potionId: 'small', amount: 1 } },
  { id: 'potion_medium', name: '中治療藥水', desc: '戰鬥自動使用：回復 50% 生命（不限購）', currency: 'gold', cost: 400, weeklyLimit: 999999, unlimited: true, reward: { kind: 'potion', potionId: 'medium', amount: 1 } },
  { id: 'potion_large', name: '大治療藥水', desc: '戰鬥自動使用：回復 85% 生命（不限購）', currency: 'gold', cost: 900, weeklyLimit: 999999, unlimited: true, reward: { kind: 'potion', potionId: 'large', amount: 1 } },
];

/** 取得目前香港時間「星期一 04:00」為界線的週次鍵值 (YYYY-MM-DD)。 / Current shop week key anchored at Monday 04:00 HKT. */
export function currentShopWeekKey(nowMs: number = Date.now()): string {
  const shifted = new Date(nowMs + SHIFT_MS);
  const diffToMon = (shifted.getUTCDay() + 6) % 7;
  shifted.setUTCDate(shifted.getUTCDate() - diffToMon);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');

  return `${String(y)}-${m}-${d}`;
}

/** 距離下一次香港時間星期一 04:00 重置的毫秒數。 / Milliseconds until next Monday 04:00 HKT reset. */
export function msUntilNextShopReset(nowMs: number = Date.now()): number {
  const shifted = new Date(nowMs + SHIFT_MS);
  const day = shifted.getUTCDay();
  const diffToNextMon = ((8 - day) % 7) || 7;
  const next = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() + diffToNextMon, 0, 0, 0);

  return Math.max(0, next - SHIFT_MS - nowMs);
}

/** 取得目前週次有效的商店紀錄（跨週自動歸零）。 / Active weekly shop state (auto-resets on a new week). */
export function getShopState(save: IdleSave, nowMs: number = Date.now()): ShopState {
  const weekKey = currentShopWeekKey(nowMs);
  if (save.shop !== undefined && save.shop.weekKey === weekKey) {
    return save.shop;
  }

  return { weekKey, bought: {} };
}

export function offerBoughtCount(save: IdleSave, offerId: string, nowMs: number = Date.now()): number {
  return getShopState(save, nowMs).bought[offerId] ?? 0;
}

export function offerRemaining(save: IdleSave, offer: ShopOffer, nowMs: number = Date.now()): number {
  if (offer.unlimited === true) return 999999;

  return Math.max(0, offer.weeklyLimit - offerBoughtCount(save, offer.id, nowMs));
}

export function offerCurrentCost(save: IdleSave, offer: ShopOffer, nowMs: number = Date.now()): number {
  if (offer.costs !== undefined && offer.costs.length > 0) {
    const bought = offerBoughtCount(save, offer.id, nowMs);
    const idx = Math.min(bought, offer.costs.length - 1);

    return offer.costs[idx] ?? offer.cost;
  }

  return offer.cost;
}

export function currencyBalance(save: IdleSave, currency: ShopCurrency): number {
  if (currency === 'gold') return save.wallet.gold;
  if (currency === 'fragments') return save.wallet.universalFragments;

  return save.materials;
}

export function canAffordOffer(save: IdleSave, offer: ShopOffer, nowMs: number = Date.now()): boolean {
  if (offerRemaining(save, offer, nowMs) <= 0) return false;

  return currencyBalance(save, offer.currency) >= offerCurrentCost(save, offer, nowMs);
}

export function buyShopOffer(
  save: IdleSave,
  offerId: string,
  config: IdleConfig,
  nowMs: number = Date.now(),
): { save: IdleSave; message: string } | null {
  const offer = SHOP_OFFERS.find((entry) => entry.id === offerId);
  if (offer === undefined || !canAffordOffer(save, offer, nowMs)) return null;

  const cost = offerCurrentCost(save, offer, nowMs);
  const shopState = getShopState(save, nowMs);
  const nextShop: ShopState = {
    weekKey: shopState.weekKey,
    bought: { ...shopState.bought, [offer.id]: (shopState.bought[offer.id] ?? 0) + 1 },
  };

  const wallet = { ...save.wallet };
  let materials = save.materials;
  if (offer.currency === 'gold') wallet.gold -= cost;
  else if (offer.currency === 'fragments') wallet.universalFragments -= cost;
  else materials -= cost;

  const inventory: EquipmentItem[] = [...save.inventory];
  let seed = save.seed;
  let message = `已購買：${offer.name}`;

  switch (offer.reward.kind) {
    case 'materials':
      materials += offer.reward.amount;
      break;
    case 'essence':
      wallet.essence += offer.reward.amount;
      break;
    case 'exp':
      wallet.exp += offer.reward.amount;
      break;
    case 'techPoints':
      wallet.techPoints += offer.reward.amount;
      break;
    case 'tickets':
      wallet.tickets += offer.reward.amount;
      break;
    case 'potion': {
      const updated = addPotion({ ...save, wallet, materials, inventory, seed, shop: nextShop }, offer.reward.potionId, offer.reward.amount);

      return { save: updated, message };
    }
    case 'highWeapon': {
      const weapons = config.equipment.weapons;
      const picked = weapons[Math.abs(seed) % weapons.length] ?? weapons[0];
      seed += 1;
      if (picked !== undefined) {
        const uid = `shop_w_${String(nowMs)}_${String(inventory.length)}`;
        const item = { ...makeItem(uid, picked, config.balance.growth), level: 5, ascension: 1 };
        inventory.push(item);
        message = `獲得高級武器：${picked.name}（Lv.5・突破 1）`;
      }
      break;
    }
    case 'highAccessory': {
      const accessories = config.equipment.accessories;
      const picked = accessories[Math.abs(seed) % accessories.length] ?? accessories[0];
      seed += 1;
      if (picked !== undefined) {
        const uid = `shop_a_${String(nowMs)}_${String(inventory.length)}`;
        const base = makeItem(uid, picked, config.balance.growth);
        const item: EquipmentItem = { ...base, level: 5, ascension: 1 };
        inventory.push(item);
        message = `獲得高級飾物：${picked.name}（Lv.5・突破 1）`;
      }
      break;
    }
  }

  return { save: { ...save, wallet, materials, inventory, seed, shop: nextShop }, message };
}

/** 計算目前最多可購買幾次（受本週限購與當前資源限制）。 / Calculates max affordable purchases within weekly limit. */
export function maxBuyableCount(save: IdleSave, offerId: string, nowMs: number = Date.now()): number {
  const offer = SHOP_OFFERS.find((entry) => entry.id === offerId);
  if (offer === undefined) return 0;
  const remaining = offerRemaining(save, offer, nowMs);
  if (remaining <= 0) return 0;

  let balance = currencyBalance(save, offer.currency);
  const bought = offerBoughtCount(save, offer.id, nowMs);
  let count = 0;
  const maxIter = Math.min(remaining, offer.unlimited === true ? 99 : remaining);
  for (let i = 0; i < maxIter; i += 1) {
    const cost =
      offer.costs !== undefined && offer.costs.length > 0
        ? (offer.costs[Math.min(bought + i, offer.costs.length - 1)] ?? offer.cost)
        : offer.cost;
    if (balance < cost) break;
    balance -= cost;
    count += 1;
  }

  return count;
}

/** 一鍵購買目前最高可買數量。 / Buys as many copies as currently affordable within weekly limit. */
export function buyMaxShopOffer(
  save: IdleSave,
  offerId: string,
  config: IdleConfig,
  nowMs: number = Date.now(),
): { save: IdleSave; count: number; message: string } | null {
  const offer = SHOP_OFFERS.find((entry) => entry.id === offerId);
  if (offer === undefined) return null;
  let current = save;
  let count = 0;
  const cap = offer.unlimited === true ? 99 : offer.weeklyLimit;
  for (; count < cap; ) {
    const result = buyShopOffer(current, offerId, config, nowMs);
    if (result === null) break;
    current = result.save;
    count += 1;
  }
  if (count === 0) return null;

  return { save: current, count, message: `已一鍵購買：${offer.name} ×${String(count)}` };
}
