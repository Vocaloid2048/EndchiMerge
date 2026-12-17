/**
 * 拋物線投放：放手後方團團保留吊臂水平速度，水平等速、垂直等加速。
 * Projectile drop: after release the block keeps the crane's horizontal velocity — constant horizontally, accelerating vertically.
 */

export interface FlightPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * 放手後的水平落點：`x0 + vx × t_fall`。
 * Horizontal landing point after release: `x0 + vx × t_fall`.
 */
export function landingX(x0: number, vx: number, fallMs: number): number {
  return x0 + vx * (fallMs / 1000);
}

/**
 * 垂直加速度（px/s²）：令方團團在 `fallMs` 內剛好跌完 `gap` 的距離。
 * Vertical acceleration (px/s²) that makes the block cover `gap` in exactly `fallMs`.
 */
export function fallAcceleration(gap: number, fallMs: number): number {
  const seconds = fallMs / 1000;
  if (seconds <= 0) return 0;

  return (2 * gap) / (seconds * seconds);
}

function clampElapsed(elapsedMs: number, fallMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  if (elapsedMs >= fallMs) return fallMs;
  return elapsedMs;
}

/**
 * 飛行中某一刻的位置；`elapsedMs` 夾在 [0, fallMs]，到點即落點。
 * Position at an instant of the flight; `elapsedMs` is clamped to [0, fallMs], landing at the end.
 */
export function flightAt(
  x0: number,
  y0: number,
  vx: number,
  gap: number,
  fallMs: number,
  elapsedMs: number,
): FlightPoint {
  const elapsed = clampElapsed(elapsedMs, fallMs);
  const seconds = elapsed / 1000;

  return {
    x: x0 + vx * seconds,
    y: y0 + 0.5 * fallAcceleration(gap, fallMs) * seconds * seconds,
  };
}
