/**
 * 派遣：按章節解鎖隊列，選 1–24 小時，到期領取素材、金幣、科技點與低機率抽卡券。
 * Dispatch: slots unlock by chapter; pick 1–24 hours and claim materials, gold, tech points and rare tickets on return.
 */

import type { DispatchConfig } from './types';
import type { Rng } from './rng';

export interface DispatchSlotState {
  readonly slot: number;
  readonly startedAt: number | null;
  readonly durationH: number | null;
}

export interface DispatchReward {
  readonly gold: number;
  readonly exp: number;
  readonly techPoints: number;
  readonly materials: number;
  readonly universalFragments: number;
  readonly tickets: number;
}

/** 該章節已解鎖的派遣隊數。 / Number of dispatch slots unlocked at a chapter. */
export function unlockedSlots(chapter: number, cfg: DispatchConfig): number {
  const index = Math.min(Math.max(0, Math.floor(chapter) - 1), cfg.slotsByChapter.length - 1);

  return cfg.slotsByChapter[index] ?? 1;
}

/** 建立全部隊列（閒置）；`count` 預設為全章節最大隊數。 / Builds the idle slot list (max slots unless `count` given). */
export function emptyDispatchSlots(cfg: DispatchConfig, count = Math.max(...cfg.slotsByChapter)): DispatchSlotState[] {
  return Array.from({ length: count }, (_unused, slot) => ({ slot, startedAt: null, durationH: null }));
}

/** 把指定隊列派出；不可用或時長不合法回 `null`。 / Starts a dispatch; `null` when locked, busy or the duration is unknown. */
export function startDispatch(
  slots: readonly DispatchSlotState[],
  slotIndex: number,
  durationH: number,
  nowMs: number,
  chapter: number,
  cfg: DispatchConfig,
): DispatchSlotState[] | null {
  const target = slots[slotIndex];

  if (target === undefined || slotIndex >= unlockedSlots(chapter, cfg) || target.startedAt !== null) return null;
  if (!cfg.durations.includes(durationH)) return null;

  return slots.map((entry) => (entry.slot === slotIndex ? { slot: slotIndex, startedAt: nowMs, durationH } : entry));
}

/** 該隊列是否已到期。 / Whether a slot's timer has elapsed. */
export function isDispatchDue(slot: DispatchSlotState, nowMs: number): boolean {
  return slot.startedAt !== null && slot.durationH !== null && nowMs >= slot.startedAt + slot.durationH * 3600 * 1000;
}

/**
 * 領取已到期隊伍的獎勵並清空該格；未到期或空置回 `null`。
 * Claims one due slot and clears it; `null` when idle or not finished yet.
 */
export function claimDispatch(
  slots: readonly DispatchSlotState[],
  slotIndex: number,
  nowMs: number,
  chapter: number,
  cfg: DispatchConfig,
  rng: Rng,
): { slots: DispatchSlotState[]; reward: DispatchReward } | null {
  const target = slots[slotIndex];

  if (target === undefined || !isDispatchDue(target, nowMs) || target.durationH === null) return null;

  const hours = target.durationH;
  const chapterMult = Math.pow(10, Math.max(0, chapter - 1));
  const bonuses = cfg.rewards;
  const ticketChance = bonuses.ticketChanceByDuration[String(hours)] ?? 0;
  const reward: DispatchReward = {
    gold: Math.round(bonuses.goldPerHourBase * hours * chapterMult),
    exp: Math.round(bonuses.expPerHourBase * hours * chapterMult),
    techPoints: Math.floor(bonuses.techPointPerHour * hours),
    materials: Math.floor(bonuses.materialPerHour * hours),
    universalFragments: Math.floor(bonuses.universalFragmentChancePerHour * hours),
    tickets: rng.next() < ticketChance ? 1 : 0,
  };
  const next = slots.map((entry) => (entry.slot === slotIndex ? { slot: slotIndex, startedAt: null, durationH: null } : entry));

  return { slots: next, reward };
}
