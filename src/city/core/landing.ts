/**
 * 落點判定、準確率、平衡（lean）與倒塌門檻。
 * Landing classification, accuracy, balance (lean) and the collapse threshold.
 */

import type { CityAccuracyConfig, CityLandingConfig, CityLeanConfig } from './config';

export type LandingVerdict = 'perfect' | 'good' | 'crooked' | 'miss';

/**
 * 依偏移的絕對值判定落點；邊界值歸入較佳的一級，判定對稱。偏移在 `catchTol` 內仍算被接住（CROOKED），
 * 超出才算 MISS；未給 `catchTol` 時退回 `crookedTol`。
 * Classifies a landing by the absolute offset; boundary values fall in the better class, and the rule is
 * symmetric. Offsets within `catchTol` still count as caught (CROOKED); beyond it is a MISS. Without
 * `catchTol` it falls back to `crookedTol`.
 */
export function classifyLanding(
  distance: number,
  landing: CityLandingConfig,
  catchTol: number = landing.crookedTol,
): LandingVerdict {
  const d = Math.abs(distance);
  const caught = Math.max(catchTol, landing.crookedTol);

  if (d <= landing.perfectTol) return 'perfect';
  if (d <= landing.goodTol) return 'good';
  if (d <= caught) return 'crooked';
  return 'miss';
}

/**
 * 方團團實際落下後的 x：PERFECT 吸附到塔頂中心，其餘保留落點。
 * The x the block actually rests at: PERFECT snaps to the tower top centre, everything else keeps its landing point.
 */
export function landedX(verdict: LandingVerdict, xLand: number, topX: number): number {
  return verdict === 'perfect' ? topX : xLand;
}

/**
 * 單層準確率（0–1）：PERFECT 滿分；GOOD／CROOKED 按偏移在區間內線性內插；MISS 為 0。
 * Per-floor accuracy (0–1): PERFECT is full marks; GOOD/CROOKED interpolate linearly within their band; MISS is 0.
 */
export function accuracyFor(
  verdict: LandingVerdict,
  distance: number,
  landing: CityLandingConfig,
  accuracy: CityAccuracyConfig,
): number {
  const d = Math.abs(distance);

  switch (verdict) {
    case 'perfect':
      return accuracy.perfect;
    case 'good': {
      const span = landing.goodTol - landing.perfectTol;
      const t = span <= 0 ? 1 : Math.min(1, Math.max(0, (d - landing.perfectTol) / span));
      return accuracy.goodMin + (accuracy.goodMax - accuracy.goodMin) * t;
    }
    case 'crooked': {
      const span = landing.crookedTol - landing.goodTol;
      const t = span <= 0 ? 1 : Math.min(1, Math.max(0, (d - landing.goodTol) / span));
      return accuracy.crookedMin + (accuracy.crookedMax - accuracy.crookedMin) * t;
    }
    case 'miss':
      return 0;
  }
}

/**
 * 結算後的 `lean`：PERFECT 回復、GOOD／CROOKED 按偏移加傾斜、MISS 不變。
 * The `lean` after settling: PERFECT restores, GOOD/CROOKED add tilt by offset, MISS leaves it unchanged.
 */
export function settleLean(
  lean: number,
  verdict: LandingVerdict,
  distance: number,
  landing: CityLandingConfig,
  leanConfig: CityLeanConfig,
): number {
  switch (verdict) {
    case 'perfect':
      return lean * (1 - leanConfig.perfectRestore);
    case 'good':
      return lean + (distance / landing.crookedTol) * leanConfig.goodGain;
    case 'crooked':
      return lean + (distance / landing.crookedTol) * leanConfig.crookedGain;
    case 'miss':
      return lean;
  }
}

/**
 * 是否已達倒塌門檻：`|lean| >= 1`。
 * Whether the collapse threshold has been reached: `|lean| >= 1`.
 */
export function isCollapsed(lean: number): boolean {
  return Math.abs(lean) >= 1;
}
