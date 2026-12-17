/**
 * 吊臂運動：左右移動為定點正弦滑行，鐘擺為弧線擺動；兩者週期與擺幅固定、永不加速，相位跨投放延續。
 * Crane motion: side-to-side is a fixed-point sine glide, pendulum swings on an arc; both keep a fixed
 * period and range, never accelerate, and carry the phase across drops.
 */

import type { CityCraneConfig } from './config';
import type { CraneMotion } from './mode';

/** 鐘擺長度相對擺幅的倍數：2.2 倍令最大擺角約 27°、兩端抬高約 68px。 */
/** Pendulum length relative to the range: 2.2x puts the peak angle near 27° and lifts the ends by about 68px. */
const PENDULUM_LENGTH_FACTOR = 2.2;

/**
 * 相位推進一步並回繞到 [0, 1)；非正週期不推進。
 * Advances the phase by one step and wraps it into [0, 1); a non-positive period leaves it unchanged.
 */
export function advancePhase(phase: number, dtMs: number, periodMs: number): number {
  if (!Number.isFinite(phase) || !Number.isFinite(dtMs) || !Number.isFinite(periodMs)) return phase;
  if (periodMs <= 0 || dtMs <= 0) return phase;

  const wrapped = (phase + dtMs / periodMs) % 1;
  return wrapped < 0 ? wrapped + 1 : wrapped;
}

/**
 * 某一相位的吊臂水平位置（左右移動，設計座標）。
 * The crane's horizontal position (side-to-side, design coordinates) at a given phase.
 */
export function craneX(phase: number, crane: CityCraneConfig): number {
  return crane.centerX + crane.range * Math.sin(2 * Math.PI * phase);
}

/**
 * 某一相位的吊臂水平速度（左右移動，px/s），即方團團放手時繼承的速度。
 * The crane's horizontal velocity (side-to-side, px/s) at a given phase, inherited by the block at release.
 */
export function craneVx(phase: number, periodMs: number, crane: CityCraneConfig): number {
  if (periodMs <= 0) return 0;

  const radiansPerSecond = (2 * Math.PI * 1000) / periodMs;
  return crane.range * radiansPerSecond * Math.cos(2 * Math.PI * phase);
}

export interface CranePose {
  /** 吊臂（方團團中心）的水平位置。 */
  /** Horizontal position of the crane (block centre). */
  readonly x: number;
  /** 放手時繼承的水平速度（px/s）。 */
  /** Horizontal velocity inherited on release (px/s). */
  readonly vx: number;
  /** 相對中性高度的垂直位移（負值＝抬高；左右移動恆為 0）。 */
  /** Vertical offset from the neutral height (negative lifts; always 0 for side-to-side). */
  readonly bobY: number;
}

/**
 * 某一相位的完整吊臂姿態，依運動種類換算；鐘擺最大水平偏移與左右移動同為 `range`。
 * Full crane pose at a phase for the chosen motion; the pendulum's peak horizontal offset matches `range`.
 */
export function cranePose(
  phase: number,
  periodMs: number,
  crane: CityCraneConfig,
  motion: CraneMotion,
): CranePose {
  if (motion === 'slide') {
    return { x: craneX(phase, crane), vx: craneVx(phase, periodMs, crane), bobY: 0 };
  }

  const length = crane.range * PENDULUM_LENGTH_FACTOR;
  const maxAngle = Math.asin(Math.min(1, crane.range / length));
  const angle = maxAngle * Math.sin(2 * Math.PI * phase);
  const x = crane.centerX + length * Math.sin(angle);
  const rise = length * (1 - Math.cos(angle));
  const bobY = rise === 0 ? 0 : -rise;
  const omega = periodMs > 0 ? (2 * Math.PI * 1000) / periodMs : 0;
  const vx = length * Math.cos(angle) * maxAngle * omega * Math.cos(2 * Math.PI * phase);

  return { x, vx, bobY };
}
