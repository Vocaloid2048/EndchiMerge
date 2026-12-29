/**
 * 副本邏輯：每日重置（香港時間 04:00），四種資源副本各有三個難度，挑戰勝利即發放獎勵（失敗不扣次數）。
 * Dungeon core logic: daily reset at 04:00 HKT, four resource dungeons with three tiers each (defeat keeps attempts).
 */

import type { IdleConfig } from '../data/config';
import { squadPower, type DungeonState, type IdleSave } from './player';

export interface DungeonReward {
  readonly gold?: number;
  readonly exp?: number;
  readonly essence?: number;
  readonly materials?: number;
  readonly universalFragments?: number;
  readonly techPoints?: number;
}

export interface DungeonTier {
  readonly id: string;
  readonly label: string;
  readonly recPower: number;
  readonly reward: DungeonReward;
}

export interface DungeonDef {
  readonly id: string;
  readonly name: string;
  readonly desc: string;
  readonly icon: 'gold' | 'exp' | 'materials' | 'fragments';
  readonly dailyLimit: number;
  readonly tiers: readonly DungeonTier[];
}

const HKT_OFFSET_MS = 8 * 3600 * 1000;
const RESET_HOUR_HKT = 4;
const SHIFT_MS = HKT_OFFSET_MS - RESET_HOUR_HKT * 3600 * 1000;

export const DUNGEONS: readonly DungeonDef[] = [
  {
    id: 'gold_vault',
    name: '金幣試煉',
    desc: '大量金幣來源，適合強化與商店採購。',
    icon: 'gold',
    dailyLimit: 3,
    tiers: [
      { id: 't1', label: '簡單', recPower: 80, reward: { gold: 500 } },
      { id: 't2', label: '普通', recPower: 280, reward: { gold: 1800 } },
      { id: 't3', label: '困難', recPower: 800, reward: { gold: 6000 } },
    ],
  },
  {
    id: 'exp_library',
    name: '經驗秘境',
    desc: '穩定產出經驗，加速角色等級提升。',
    icon: 'exp',
    dailyLimit: 3,
    tiers: [
      { id: 't1', label: '簡單', recPower: 80, reward: { exp: 400 } },
      { id: 't2', label: '普通', recPower: 280, reward: { exp: 1500 } },
      { id: 't3', label: '困難', recPower: 800, reward: { exp: 5000 } },
    ],
  },
  {
    id: 'forge_quarry',
    name: '素材工坊',
    desc: '取得裝備素材與突破素材，用於鍛造與突破。',
    icon: 'materials',
    dailyLimit: 3,
    tiers: [
      { id: 't1', label: '簡單', recPower: 120, reward: { materials: 12, essence: 5 } },
      { id: 't2', label: '普通', recPower: 360, reward: { materials: 30, essence: 14 } },
      { id: 't3', label: '困難', recPower: 960, reward: { materials: 75, essence: 35 } },
    ],
  },
  {
    id: 'shard_sanctum',
    name: '碎片聖殿',
    desc: '獲取通用碎片與科技點，強化命座與科技樹。',
    icon: 'fragments',
    dailyLimit: 3,
    tiers: [
      { id: 't1', label: '簡單', recPower: 180, reward: { universalFragments: 8, techPoints: 1 } },
      { id: 't2', label: '普通', recPower: 450, reward: { universalFragments: 20, techPoints: 2 } },
      { id: 't3', label: '困難', recPower: 1100, reward: { universalFragments: 45, techPoints: 4 } },
    ],
  },
];

/** 取得目前香港時間「每日 04:00」為界線的日期鍵值 (YYYY-MM-DD)。 / Current day key anchored at 04:00 HKT. */
export function currentDungeonDayKey(nowMs: number = Date.now()): string {
  const shifted = new Date(nowMs + SHIFT_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');

  return `${String(y)}-${m}-${d}`;
}

/** 距離下一次香港時間每日 04:00 重置的毫秒數。 / Milliseconds until next daily 04:00 HKT reset. */
export function msUntilNextDungeonReset(nowMs: number = Date.now()): number {
  const shifted = new Date(nowMs + SHIFT_MS);
  const next = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() + 1, 0, 0, 0);

  return Math.max(0, next - SHIFT_MS - nowMs);
}

/** 取得當日有效的副本紀錄（跨日自動歸零）。 / Active daily dungeon state (auto-resets on a new day). */
export function getDungeonState(save: IdleSave, nowMs: number = Date.now()): DungeonState {
  const dayKey = currentDungeonDayKey(nowMs);
  if (save.dungeons !== undefined && save.dungeons.dayKey === dayKey) {
    return save.dungeons;
  }

  return { dayKey, used: {} };
}

export function dungeonRemaining(save: IdleSave, dungeon: DungeonDef, nowMs: number = Date.now()): number {
  const used = getDungeonState(save, nowMs).used[dungeon.id] ?? 0;

  return Math.max(0, dungeon.dailyLimit - used);
}

export interface DungeonChallengeResult {
  readonly won: boolean;
  readonly save: IdleSave;
  readonly message: string;
}

export function challengeDungeon(
  save: IdleSave,
  dungeonId: string,
  tierId: string,
  config: IdleConfig,
  nowMs: number = Date.now(),
): DungeonChallengeResult | null {
  const dungeon = DUNGEONS.find((d) => d.id === dungeonId);
  if (dungeon === undefined) return null;
  const tier = dungeon.tiers.find((t) => t.id === tierId);
  if (tier === undefined) return null;
  if (dungeonRemaining(save, dungeon, nowMs) <= 0) return null;

  const power = squadPower(save, config);
  if (power < tier.recPower) {
    return {
      won: false,
      save,
      message: `戰力不足（${String(power)} / 推薦 ${String(tier.recPower)}），未扣除次數。`,
    };
  }

  const state = getDungeonState(save, nowMs);
  const nextDungeons: DungeonState = {
    dayKey: state.dayKey,
    used: { ...state.used, [dungeon.id]: (state.used[dungeon.id] ?? 0) + 1 },
  };
  const wallet = { ...save.wallet };
  let materials = save.materials;
  const parts: string[] = [];

  if (tier.reward.gold !== undefined && tier.reward.gold > 0) {
    wallet.gold += tier.reward.gold;
    parts.push(`金幣 +${String(tier.reward.gold)}`);
  }
  if (tier.reward.exp !== undefined && tier.reward.exp > 0) {
    wallet.exp += tier.reward.exp;
    parts.push(`經驗 +${String(tier.reward.exp)}`);
  }
  if (tier.reward.essence !== undefined && tier.reward.essence > 0) {
    wallet.essence += tier.reward.essence;
    parts.push(`突破素材 +${String(tier.reward.essence)}`);
  }
  if (tier.reward.materials !== undefined && tier.reward.materials > 0) {
    materials += tier.reward.materials;
    parts.push(`裝備素材 +${String(tier.reward.materials)}`);
  }
  if (tier.reward.universalFragments !== undefined && tier.reward.universalFragments > 0) {
    wallet.universalFragments += tier.reward.universalFragments;
    parts.push(`通用碎片 +${String(tier.reward.universalFragments)}`);
  }
  if (tier.reward.techPoints !== undefined && tier.reward.techPoints > 0) {
    wallet.techPoints += tier.reward.techPoints;
    parts.push(`科技點 +${String(tier.reward.techPoints)}`);
  }

  return {
    won: true,
    save: { ...save, wallet, materials, dungeons: nextDungeons },
    message: `通關 ${dungeon.name}（${tier.label}）：${parts.join('、')}`,
  };
}

/** 一鍵挑戰指定副本與難度，消耗當日所有剩餘次數。 / Sweeps all remaining daily attempts for the given dungeon tier. */
export function sweepMaxDungeon(
  save: IdleSave,
  dungeonId: string,
  tierId: string,
  config: IdleConfig,
  nowMs: number = Date.now(),
): { save: IdleSave; count: number; message: string } | null {
  const dungeon = DUNGEONS.find((d) => d.id === dungeonId);
  if (dungeon === undefined) return null;
  const tier = dungeon.tiers.find((t) => t.id === tierId);
  if (tier === undefined) return null;
  const remaining = dungeonRemaining(save, dungeon, nowMs);
  if (remaining <= 0) return null;

  let current = save;
  let count = 0;
  for (let i = 0; i < remaining; i += 1) {
    const res = challengeDungeon(current, dungeonId, tierId, config, nowMs);
    if (res === null) break;
    if (!res.won) {
      if (count === 0) return { save, count: 0, message: res.message };
      break;
    }
    current = res.save;
    count += 1;
  }

  return {
    save: current,
    count,
    message: `已一鍵通關 ${dungeon.name}（${tier.label}）×${String(count)}`,
  };
}
