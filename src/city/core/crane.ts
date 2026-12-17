/**
 * 吊臂的定點正弦擺動：週期與擺幅固定，永不加速，相位跨投放延續。
 * The crane's fixed-point sine swing: constant period and range, never accelerating, phase carried across drops.
 */

import type { CityCraneConfig } from './config';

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
 * 某一相位的吊臂水平位置（設計座標）。
 * The crane's horizontal position (design coordinates) at a given phase.
 */
export function craneX(phase: number, crane: CityCraneConfig): number {
  return crane.centerX + crane.range * Math.sin(2 * Math.PI * phase);
}

/**
 * 某一相位的吊臂水平速度（px/s），即方團團放手時繼承的速度。
 * The crane's horizontal velocity (px/s) at a given phase, inherited by the block at release.
 */
export function craneVx(phase: number, periodMs: number, crane: CityCraneConfig): number {
  if (periodMs <= 0) return 0;

  const radiansPerSecond = (2 * Math.PI * 1000) / periodMs;
  return crane.range * radiansPerSecond * Math.cos(2 * Math.PI * phase);
}
