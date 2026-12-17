/**
 * 城市測試輔助：掃描吊臂相位，把方團團放到指定落點偏移。
 * City test helper: scans the crane phase to drop a block at a chosen landing offset.
 */

import { DEFAULT_CITY_CONFIG, type CityBuildingType, type CityConfig } from '../src/city/core/config';
import { cellGroup, ringMultiplier } from '../src/city/core/cells';
import type { CityGameMode, CraneMotion } from '../src/city/core/mode';
import { TowerSession } from '../src/city/core/tower';

export interface DropAtOptions {
  readonly tolerance?: number;
  readonly dtMs?: number;
  readonly maxMs?: number;
}

/**
 * 等吊臂掃到「拋物線落點偏移 ≈ targetDistance」時放手，再推進一個飛行時間令其結算。
 * Waits until the crane's projected landing offset is about `targetDistance`, releases, then advances one fall.
 */
export function dropAt(tower: TowerSession, targetDistance: number, options: DropAtOptions = {}): boolean {
  if (tower.phase !== 'ready') return false;

  const tolerance = options.tolerance ?? 1.5;
  const dtMs = options.dtMs ?? 0.5;
  const maxMs = options.maxMs ?? 20_000;
  let waited = 0;
  let matched = false;

  while (waited <= maxMs) {
    const distance = tower.aimLandingX - tower.topX;
    if (Math.abs(distance - targetDistance) <= tolerance) {
      matched = true;
      break;
    }
    tower.step(dtMs);
    waited += dtMs;
  }

  if (!matched) {
    throw new Error(`dropAt: no phase matched offset ${String(targetDistance)} within ${String(maxMs)}ms`);
  }

  const accepted = tower.drop();
  if (accepted) tower.step(tower.config.block.fallMs);
  return accepted;
}

/**
 * 建立一個測試用工地；預設公寓、圈 1、預設配置。
 * Builds a test tower; an apartment on ring 1 with the default config unless overridden.
 */
export function makeTower(options: {
  readonly config?: CityConfig;
  readonly typeId?: string;
  readonly ring?: number;
  readonly cell?: readonly [number, number];
  readonly mode?: CityGameMode;
  readonly motion?: CraneMotion;
} = {}): TowerSession {
  const config = options.config ?? DEFAULT_CITY_CONFIG;
  const type = config.buildings.find((entry) => entry.id === (options.typeId ?? 'apartment')) ?? config.buildings[0]!;
  const [x, y] = options.cell ?? [7, 7];
  return new TowerSession({
    config,
    buildingType: type as CityBuildingType,
    group: cellGroup(x, y, config.roster),
    ringMultiplier: options.ring ?? ringMultiplier(x, y, config.board.size, config.ring),
    ...(options.mode === undefined ? {} : { mode: options.mode }),
    ...(options.motion === undefined ? {} : { motion: options.motion }),
  });
}
