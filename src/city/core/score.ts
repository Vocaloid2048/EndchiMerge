/**
 * 計分：單棟樓的人口貢獻（準確率 × 樓層指數 × 基數 × Perfect 加成 × 圈加成 × 全 Perfect 獎勵）。
 * Scoring: one building's population contribution (accuracy × floor exponent × base × perfect bonus × ring bonus × all-perfect bonus).
 */

import type { CityScoringConfig } from './config';

export interface BuildingPopulationInput {
  readonly floors: number;
  /** 各層準確率之和。 */
  /** Sum of per-floor accuracy. */
  readonly accuracySum: number;
  readonly perfectCount: number;
  readonly allPerfect: boolean;
  readonly ringMultiplier: number;
  readonly base: number;
}

/**
 * 一棟樓的人口；樓層數 ≤ 0 回 0，其餘四捨五入至整數。
 * Population of one building; zero floors give 0, everything else rounds to an integer.
 */
export function buildingPopulation(input: BuildingPopulationInput, scoring: CityScoringConfig): number {
  if (!Number.isFinite(input.floors) || input.floors <= 0) return 0;

  const raw =
    input.accuracySum *
    Math.pow(input.floors, scoring.floorExponent) *
    input.base *
    (1 + input.perfectCount / scoring.perfectDivisor) *
    input.ringMultiplier *
    (input.allPerfect ? scoring.allPerfectBonus : 1);

  return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
}

/**
 * 同一樓型在給定樓層數的理論上限（全 Perfect、最大圈加成），供理性檢查封頂。
 * Theoretical ceiling for a type at a floor count (all PERFECT, best ring), used as a sanity cap.
 */
export function maxBuildingPopulation(
  base: number,
  floors: number,
  maxRingMultiplier: number,
  scoring: CityScoringConfig,
): number {
  return buildingPopulation(
    {
      floors,
      accuracySum: floors,
      perfectCount: floors,
      allPerfect: true,
      ringMultiplier: maxRingMultiplier,
      base,
    },
    scoring,
  );
}
