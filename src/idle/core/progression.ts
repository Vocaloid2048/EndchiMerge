/**
 * 角色與裝備養成：等級、突破、強化與突破的成本、上限與購買。
 * Character and gear progression: cost, caps and purchases for levels, breakthroughs, enhancing and ascending.
 */

import type { BalanceConfig, EquipmentItem, GrowthConfig, OwnedCharacter, PlayerWallet } from './types';
import { ascensionCost, enhanceCost, itemLevelCap } from './equipment';

export interface WalletResult<T> {
  readonly value: T;
  readonly wallet: PlayerWallet;
}

function costScale(tier: number, balance: BalanceConfig): number {
  const index = Math.min(Math.max(0, Math.floor(tier)), balance.economy.chapterCostScale.length - 1);

  return balance.economy.chapterCostScale[index] ?? 1;
}

/** 角色在目前突破下的等級上限。 / Character level cap at a breakthrough tier. */
export function levelCap(breakthrough: number, growth: GrowthConfig): number {
  const tier = Math.min(Math.max(0, breakthrough), growth.maxBreakthrough);

  return (tier + 1) * growth.levelCapPerBreakthrough;
}

/** 升一級所需的金幣與經驗（依等級所屬十級區間放大）。 / Gold and exp for one level (scaled by ten-level tier). */
export function characterLevelCost(level: number, balance: BalanceConfig): { readonly gold: number; readonly exp: number } {
  const tier = Math.floor(Math.max(0, level - 1) / 10);
  const ramp = 1 + balance.economy.characterLevel.perLevelRamp * (Math.max(0, level - 1) % 10);
  const scale = costScale(tier, balance) * ramp;

  return {
    gold: Math.round(balance.economy.characterLevel.goldBase * scale),
    exp: Math.round(balance.economy.characterLevel.expBase * scale),
  };
}

/** 突破一次所需的金幣與突破素材。 / Gold and essence for one breakthrough. */
export function breakthroughCost(breakthrough: number, balance: BalanceConfig): { readonly gold: number; readonly essence: number } {
  const scale = costScale(breakthrough, balance);

  return {
    gold: Math.round(balance.economy.breakthrough.goldBase * scale),
    essence: Math.round(balance.economy.breakthrough.essenceBase * scale),
  };
}

function pay(wallet: PlayerWallet, cost: { readonly gold?: number; readonly exp?: number; readonly essence?: number }): PlayerWallet | null {
  const gold = cost.gold ?? 0;
  const exp = cost.exp ?? 0;
  const essence = cost.essence ?? 0;

  if (wallet.gold < gold || wallet.exp < exp || wallet.essence < essence) return null;

  return { ...wallet, gold: wallet.gold - gold, exp: wallet.exp - exp, essence: wallet.essence - essence };
}

/** 升一級；已達等級上限或資源不足回 `null`。 / Levels up once; `null` at the cap or when short of resources. */
export function levelUpCharacter(owned: OwnedCharacter, wallet: PlayerWallet, balance: BalanceConfig): WalletResult<OwnedCharacter> | null {
  if (owned.level >= levelCap(owned.breakthrough, balance.growth)) return null;
  const nextWallet = pay(wallet, characterLevelCost(owned.level, balance));

  if (nextWallet === null) return null;

  return { value: { ...owned, level: owned.level + 1 }, wallet: nextWallet };
}

/** 突破一級：需先升到目前等級上限；資源不足或已達上限回 `null`。 / Breakthrough: requires maxing the current level cap first. */
export function breakthroughCharacter(owned: OwnedCharacter, wallet: PlayerWallet, balance: BalanceConfig): WalletResult<OwnedCharacter> | null {
  if (owned.breakthrough >= balance.growth.maxBreakthrough) return null;
  if (owned.level < levelCap(owned.breakthrough, balance.growth)) return null;
  const nextWallet = pay(wallet, breakthroughCost(owned.breakthrough, balance));

  if (nextWallet === null) return null;

  return { value: { ...owned, breakthrough: owned.breakthrough + 1 }, wallet: nextWallet };
}

/** 裝備強化一級；已達等級上限或金幣不足回 `null`。 / Enhances an item once; `null` at the level cap or short of gold. */
export function enhanceItem(item: EquipmentItem, wallet: PlayerWallet, balance: BalanceConfig): WalletResult<EquipmentItem> | null {
  if (item.level >= itemLevelCap(item, balance.growth)) return null;
  const nextWallet = pay(wallet, { gold: enhanceCost(item, balance) });

  if (nextWallet === null) return null;

  return { value: { ...item, level: item.level + 1 }, wallet: nextWallet };
}

/** 裝備突破一級：需先強到目前等級上限。 / Ascends an item once: requires hitting the current level cap first. */
export function ascendItem(item: EquipmentItem, wallet: PlayerWallet, balance: BalanceConfig): WalletResult<EquipmentItem> | null {
  const table = item.slot === 'weapon' ? balance.growth.weapon : balance.growth.accessory;

  if (item.ascension >= table.maxAscension) return null;
  if (item.level < itemLevelCap(item, balance.growth)) return null;
  const nextWallet = pay(wallet, ascensionCost(item, balance));

  if (nextWallet === null) return null;

  return { value: { ...item, ascension: item.ascension + 1 }, wallet: nextWallet };
}
