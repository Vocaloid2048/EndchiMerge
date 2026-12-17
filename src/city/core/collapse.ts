/**
 * 倒塔飛散運動：各層取得確定性初速，之後沿拋物線飛出並旋轉。
 * Collapse scatter: each floor gets deterministic initial velocities, then flies and spins along a parabola.
 */

import type { CityCollapseConfig } from './config';

export interface CollapseSeed {
  /**
   * 由塔底起算的層索引（0 = 最底層）。
   * Floor index counted from the tower bottom (0 = the lowest floor).
   */
  readonly index: number;
  /**
   * 高度比例（0 = 塔底、1 = 塔頂）。
   * Height ratio (0 = tower bottom, 1 = tower top).
   */
  readonly heightRatio: number;
  readonly x: number;
  readonly y: number;
}

export interface CollapseVelocity {
  readonly vx: number;
  readonly vy: number;
  readonly spinDegPerSec: number;
}

export interface CollapsePose {
  readonly x: number;
  readonly y: number;
  readonly angleDeg: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * 由索引產生的確定性抖動（0.8–1.2），不用隨機數。
 * Deterministic jitter (0.8–1.2) derived from the index, with no random numbers.
 */
function jitterFor(index: number): number {
  const raw = Math.sin((index + 1) * 12.9898) * 43758.5453;
  return 0.8 + 0.4 * (raw - Math.floor(raw));
}

/**
 * 一層的初速：越高的層水平飛越遠、被拋得越高，方向跟隨倒塌方向。
 * Initial velocity of one floor: higher floors fly wider and are lifted higher, in the collapse direction.
 */
export function initialVelocity(
  seed: CollapseSeed,
  direction: 1 | -1,
  config: CityCollapseConfig,
): CollapseVelocity {
  const ratio = clamp01(seed.heightRatio);
  const speed = config.spreadPx * (0.4 + 0.6 * ratio) * jitterFor(seed.index);

  return {
    vx: direction * speed,
    vy: -config.liftPx * (0.5 + ratio),
    spinDegPerSec: direction * 140 * jitterFor(seed.index + 17),
  };
}

/**
 * 某一刻的姿態；`elapsedMs` 夾在 [0, collapse.ms]，時間到即定格。
 * Pose at an instant; `elapsedMs` is clamped to [0, collapse.ms], freezing at the end.
 */
export function collapsePoseAt(
  seed: CollapseSeed,
  direction: 1 | -1,
  config: CityCollapseConfig,
  elapsedMs: number,
): CollapsePose {
  const clamped = Number.isFinite(elapsedMs) ? Math.min(Math.max(0, elapsedMs), config.ms) : 0;
  const seconds = clamped / 1000;
  const { vx, vy, spinDegPerSec } = initialVelocity(seed, direction, config);

  return {
    x: seed.x + vx * seconds,
    y: seed.y + vy * seconds + 0.5 * config.gravity * seconds * seconds,
    angleDeg: spinDegPerSec * seconds,
  };
}
