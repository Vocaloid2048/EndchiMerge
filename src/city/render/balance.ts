/**
 * 平衡計與傾斜警示：由 lean 換算危險度、穩定度、震動幅度與警示色。
 * Balance meter and tilt warning: turns `lean` into danger, stability, tremble offset and warning colour.
 */

export type BalanceTier = 'safe' | 'warning' | 'danger';

export interface BalanceState {
  /** 有號比例：lean / 倒塌門檻（通常 1），夾在 −1..1。 / Signed ratio, clamped to −1..1. */
  readonly ratio: number;
  /** 距離倒塌的危險度 0..1（0 = 完全平衡、1 = 倒塌門檻）。 / Danger 0..1 (0 balanced, 1 at collapse). */
  readonly danger: number;
  /** 距倒塌的穩定度百分比（100 = 最穩、0 = 倒塌）。 / Stability percentage (100 safest, 0 collapsed). */
  readonly stability: number;
  readonly tier: BalanceTier;
}

export interface TrembleOffset {
  readonly x: number;
  readonly y: number;
}

export interface DangerTint {
  readonly color: string;
  readonly alpha: number;
}

/** 警示分級：≥ 0.7 危險、≥ 0.35 注意。 / Tiers: 0.7+ danger, 0.35+ warning. */
export const BALANCE_WARNING_AT = 0.35;
export const BALANCE_DANGER_AT = 0.7;

const AMBER: readonly [number, number, number] = [255, 205, 86];
const ORANGE: readonly [number, number, number] = [255, 138, 61];
const RED: readonly [number, number, number] = [255, 76, 66];

function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * 由 lean 算出平衡狀態；非有限值、門檻 ≤ 0 一律視為平衡。
 * Derives the balance state from `lean`; non-finite values or a non-positive threshold count as balanced.
 */
export function balanceState(lean: number, threshold = 1): BalanceState {
  const ratio =
    Number.isFinite(lean) && Number.isFinite(threshold) && threshold > 0
      ? Math.max(-1, Math.min(1, lean / threshold))
      : 0;
  const danger = Math.abs(ratio);
  const tier: BalanceTier =
    danger >= BALANCE_DANGER_AT ? 'danger' : danger >= BALANCE_WARNING_AT ? 'warning' : 'safe';

  return {
    ratio,
    danger,
    stability: Math.round((1 - danger) * 100),
    tier,
  };
}

/**
 * 每層方團團的震動偏移（設計像素）：危險度越高震幅越大（危險度 1 時最多約 ±5）。
 * 用一對不同頻率的正弦疊加，依層號錯開相位，不需要隨機數。
 * Tremble offset per block in design pixels: the closer to collapse, the larger the shake
 * (about ±5 at danger 1), summing two sine waves with an index-based phase and no randomness.
 */
export function trembleOffset(elapsedMs: number, danger: number, index: number): TrembleOffset {
  const amp = clamp01(danger);
  if (amp <= 0) return { x: 0, y: 0 };

  const envelope = Math.pow(amp, 1.4);
  const seconds = (Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0) / 1000;
  const phase = (Number.isFinite(index) ? index : 0) * 1.731;

  return {
    x: envelope * (3.6 * Math.sin(seconds * 47 + phase) + 1.4 * Math.sin(seconds * 73 + phase * 0.6)),
    y: envelope * 1.2 * Math.sin(seconds * 41 + phase * 1.3),
  };
}

function mix(
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  t: number,
): string {
  const r = Math.round(from[0] + (to[0] - from[0]) * t);
  const g = Math.round(from[1] + (to[1] - from[1]) * t);
  const b = Math.round(from[2] + (to[2] - from[2]) * t);
  return `rgb(${String(r)}, ${String(g)}, ${String(b)})`;
}

/**
 * 依危險度回傳方塊覆蓋的警示色與透明度；危險度 ≤ 0.05 不回傳（不染色）。
 * 顏色由琥珀過渡到橙，再在接近倒塌時轉紅。
 * Warning overlay colour and alpha for blocks by danger; `null` at ≤ 0.05 (no tint).
 * The colour moves from amber through orange to red as collapse approaches.
 */
export function dangerTint(danger: number): DangerTint | null {
  const level = clamp01(danger);
  if (level <= 0.05) return null;

  const alpha = Math.min(0.28, (level - 0.05) * 0.3);
  const color = level < 0.55
    ? mix(AMBER, ORANGE, (level - 0.05) / 0.5)
    : mix(ORANGE, RED, Math.min(1, (level - 0.55) / 0.45));

  return { color, alpha };
}
