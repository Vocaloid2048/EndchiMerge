/**
 * 命座與碎片帳本：角色、重複抽卡、命座碎片（10 合 1）與通用命座。
 * Constellation ledger: characters, duplicate pulls, character shards (10 for 1) and universal constellations.
 */

import type { OwnedCharacter, ShardsConfig } from './types';

export interface ConstellationWallet {
  readonly owned: Readonly<Record<string, OwnedCharacter>>;
  /** 未集齊或未擁有的角色碎片（角色 id → 碎片數）。 */
  /** Shards per character id (also kept before the character is owned). */
  readonly shards: Readonly<Record<string, number>>;
  readonly universalConstellations: number;
}

function cloneWallet(wallet: ConstellationWallet): {
  owned: Record<string, OwnedCharacter>;
  shards: Record<string, number>;
  universalConstellations: number;
} {
  return {
    owned: { ...wallet.owned },
    shards: { ...wallet.shards },
    universalConstellations: wallet.universalConstellations,
  };
}

function settleShards(owned: OwnedCharacter, shards: number, cfg: ShardsConfig): { owned: OwnedCharacter; shards: number; universal: number } {
  let constellation = owned.constellation;
  let rest = shards;
  let universal = 0;

  while (constellation < cfg.maxConstellation && rest >= cfg.shardsPerConstellation) {
    constellation += 1;
    rest -= cfg.shardsPerConstellation;
  }
  if (constellation >= cfg.maxConstellation) {
    universal += Math.floor(rest / cfg.shardsPerConstellation);
    rest %= cfg.shardsPerConstellation;
  }

  return { owned: { ...owned, constellation }, shards: rest, universal };
}

/**
 * 發放一名角色：未擁有則解鎖並結算既有碎片；已擁有則命座 +1，滿命轉通用命座。
 * Grants a character: unlocks and settles stored shards if new, otherwise +1 constellation or a universal one at max.
 */
export function grantCharacter(wallet: ConstellationWallet, charId: string, cfg: ShardsConfig): ConstellationWallet {
  const next = cloneWallet(wallet);
  const existing = next.owned[charId];

  if (existing === undefined) {
    const settled = settleShards({ level: 1, breakthrough: 0, constellation: 0 }, next.shards[charId] ?? 0, cfg);
    next.owned[charId] = settled.owned;
    next.shards[charId] = settled.shards;
    next.universalConstellations += settled.universal;

    return next;
  }

  if (existing.constellation < cfg.maxConstellation) {
    next.owned[charId] = { ...existing, constellation: existing.constellation + 1 };
  } else {
    next.universalConstellations += 1;
  }

  return next;
}

/**
 * 發放角色命座碎片：自動 10 合 1；滿命後每 10 片轉 1 個通用命座。
 * Grants character shards: auto-combines 10 into a constellation; past max, every 10 shards becomes a universal constellation.
 */
export function grantCharacterShard(wallet: ConstellationWallet, charId: string, count: number, cfg: ShardsConfig): ConstellationWallet {
  if (!Number.isFinite(count) || count <= 0) return wallet;

  const next = cloneWallet(wallet);
  const total = (next.shards[charId] ?? 0) + Math.floor(count);
  const owned = next.owned[charId];

  if (owned === undefined) {
    next.shards[charId] = total;

    return next;
  }

  const settled = settleShards(owned, total, cfg);
  next.owned[charId] = settled.owned;
  next.shards[charId] = settled.shards;
  next.universalConstellations += settled.universal;

  return next;
}

/**
 * 發放一個指定角色的命座；角色未擁有時等值存入 10 片碎片。
 * Grants one constellation for a character; an unowned character receives 10 shards instead.
 */
export function grantConstellation(wallet: ConstellationWallet, charId: string, cfg: ShardsConfig): ConstellationWallet {
  const owned = wallet.owned[charId];

  if (owned === undefined) return grantCharacterShard(wallet, charId, cfg.shardsPerConstellation, cfg);
  if (owned.constellation >= cfg.maxConstellation) {
    return { ...wallet, universalConstellations: wallet.universalConstellations + 1 };
  }

  return { ...wallet, owned: { ...wallet.owned, [charId]: { ...owned, constellation: owned.constellation + 1 } } };
}

/**
 * 用一個通用命座代替指定角色的一層命座；條件不足回 `null`。
 * Spends one universal constellation on a character layer; returns `null` when not allowed.
 */
export function useUniversalConstellation(wallet: ConstellationWallet, charId: string, cfg: ShardsConfig): ConstellationWallet | null {
  const owned = wallet.owned[charId];

  if (owned === undefined || wallet.universalConstellations < 1 || owned.constellation >= cfg.maxConstellation) return null;

  return {
    owned: { ...wallet.owned, [charId]: { ...owned, constellation: owned.constellation + 1 } },
    shards: wallet.shards,
    universalConstellations: wallet.universalConstellations - 1,
  };
}
