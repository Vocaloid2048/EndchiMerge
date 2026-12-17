/**
 * 城市棋盤狀態：16×16 格上的樓宇、總人口、解鎖、搬遷令與建造次數，含快照校驗。
 * City board state: buildings on a 16×16 grid, total population, unlocks, move tokens and attempt counts, with snapshot validation.
 */

import { DEFAULT_CITY_CONFIG, type CityBuildingType, type CityConfig } from './config';
import { ringMultiplier } from './cells';
import { buildingPopulation, maxBuildingPopulation } from './score';

export const CITY_SNAPSHOT_VERSION = 1;

export interface CityBuildingRecord {
  readonly x: number;
  readonly y: number;
  readonly typeId: string;
  readonly floors: number;
  readonly accuracySum: number;
  readonly perfectCount: number;
  readonly allPerfect: boolean;
}

export interface CitySnapshot {
  readonly version: number;
  readonly buildings: readonly CityBuildingRecord[];
  readonly attempts: number;
  readonly moveTokens: number;
  readonly peakPopulation: number;
}

export interface CityOptions {
  readonly config?: CityConfig;
  readonly snapshot?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteCount(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
}

function validBuilding(raw: unknown, config: CityConfig): CityBuildingRecord | null {
  if (!isRecord(raw)) return null;

  const size = config.board.size;
  const x = raw['x'];
  const y = raw['y'];
  if (!Number.isInteger(x) || !Number.isInteger(y)) return null;
  if ((x as number) < 0 || (y as number) < 0 || (x as number) >= size || (y as number) >= size) return null;

  const type = config.buildings.find((entry) => entry.id === raw['typeId']);
  if (type === undefined) return null;

  const floors = finiteCount(raw['floors']);
  const perfectCount = finiteCount(raw['perfectCount']);
  const accuracySum = raw['accuracySum'];
  const allPerfectRaw = raw['allPerfect'];
  if (floors === null || floors < 1 || floors > 100000) return null;
  if (perfectCount === null || perfectCount > floors) return null;
  if (typeof accuracySum !== 'number' || !Number.isFinite(accuracySum) || accuracySum < 0) return null;
  if (typeof allPerfectRaw !== 'boolean') return null;

  return {
    x: x as number,
    y: y as number,
    typeId: type.id,
    floors,
    accuracySum: Math.min(floors, accuracySum),
    perfectCount,
    allPerfect: allPerfectRaw && perfectCount === floors,
  };
}

function emptyState(): {
  buildings: CityBuildingRecord[];
  attempts: number;
  moveTokens: number;
  peakPopulation: number;
} {
  return { buildings: [], attempts: 0, moveTokens: 0, peakPopulation: 0 };
}

/**
 * 城市狀態（純邏輯）；建構時可載入快照，非法或舊版快照退回空城市。
 * City state (pure logic); a snapshot may be loaded at construction, and invalid or old snapshots fall back to an empty city.
 */
export class City {
  readonly config: CityConfig;
  private buildings: CityBuildingRecord[] = [];
  private attempts = 0;
  private moveTokens = 0;
  private peak = 0;

  constructor(options: CityOptions = {}) {
    this.config = options.config ?? DEFAULT_CITY_CONFIG;
    if (options.snapshot !== undefined && options.snapshot !== null) this.loadSnapshot(options.snapshot);
  }

  get buildingRecords(): readonly CityBuildingRecord[] {
    return this.buildings;
  }

  get attemptCount(): number {
    return this.attempts;
  }

  get tokenCount(): number {
    return this.moveTokens;
  }

  get peakPopulation(): number {
    return this.peak;
  }

  /**
   * 場上所有已建成樓宇的人口總和。
   * Total population of all completed buildings on the board.
   */
  get totalPopulation(): number {
    let total = 0;
    for (const building of this.buildings) total += this.populationOf(building);
    return total;
  }

  get maxRingMultiplier(): number {
    const list = this.config.ring.multipliers;
    return list.length > 0 ? Math.max(...list) : this.config.ring.floor;
  }

  typeById(typeId: string): CityBuildingType | undefined {
    return this.config.buildings.find((entry) => entry.id === typeId);
  }

  /** 已解鎖樓型（依城市峰值人口，只升不降）。 */
  /** Unlocked types (by peak city population, monotonic). */
  get unlockedTypes(): readonly CityBuildingType[] {
    return this.config.buildings.filter((entry) => entry.unlockAt <= this.peak);
  }

  isTypeUnlocked(typeId: string): boolean {
    const type = this.typeById(typeId);
    return type !== undefined && type.unlockAt <= this.peak;
  }

  inBounds(x: number, y: number): boolean {
    return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < this.config.board.size && y < this.config.board.size;
  }

  buildingAt(x: number, y: number): CityBuildingRecord | undefined {
    return this.buildings.find((building) => building.x === x && building.y === y);
  }

  canPlace(x: number, y: number): boolean {
    return this.inBounds(x, y) && this.buildingAt(x, y) === undefined;
  }

  /**
   * 單棟樓的人口貢獻（含目前格位的圈層加乘）。
   * One building's population contribution (with its cell's ring multiplier).
   */
  populationOf(record: CityBuildingRecord): number {
    const type = this.typeById(record.typeId);
    if (type === undefined) return 0;
    return buildingPopulation(
      {
        floors: record.floors,
        accuracySum: record.accuracySum,
        perfectCount: record.perfectCount,
        allPerfect: record.allPerfect,
        ringMultiplier: ringMultiplier(record.x, record.y, this.config.board.size, this.config.ring),
        base: type.base,
      },
      this.config.scoring,
    );
  }

  /** 場上樓宇的理論人口上限總和（伺服器/測試封頂用）。 */
  /** Sum of theoretical population ceilings on the board (for server/test caps). */
  populationCeiling(): number {
    let total = 0;
    for (const building of this.buildings) {
      const type = this.typeById(building.typeId);
      if (type !== undefined) {
        total += maxBuildingPopulation(type.base, building.floors, this.maxRingMultiplier, this.config.scoring);
      }
    }
    return total;
  }

  /**
   * 在空格置入一棟樓；不計建造次數（由 `recordAttempt()` 負責）。
   * Places a building on an empty cell; does not count an attempt (`recordAttempt()` does).
   */
  addBuilding(record: CityBuildingRecord): boolean {
    const normalized = validBuilding(record, this.config);
    if (normalized === null || !this.canPlace(normalized.x, normalized.y)) return false;
    this.buildings = [...this.buildings, normalized];
    this.refreshPeak();
    return true;
  }

  /**
   * 覆蓋同格、同樓型的既有樓宇（重蓋成功並選擇覆蓋）。
   * Replaces the existing building on the same cell with the same type (a rebuild chosen to overwrite).
   */
  replaceBuilding(record: CityBuildingRecord): boolean {
    const normalized = validBuilding(record, this.config);
    if (normalized === null) return false;

    const index = this.buildings.findIndex((entry) => entry.x === normalized.x && entry.y === normalized.y);
    if (index < 0 || this.buildings[index]!.typeId !== normalized.typeId) return false;

    this.buildings = this.buildings.map((entry, i) => (i === index ? normalized : entry));
    this.refreshPeak();
    return true;
  }

  /**
   * 把一棟樓搬到另一空格，消耗 1 枚搬遷令；圈層加乘按新格重算。
   * Moves a building to another empty cell for one move token; the ring multiplier follows the new cell.
   */
  moveBuilding(fromX: number, fromY: number, toX: number, toY: number): boolean {
    if (this.moveTokens <= 0) return false;
    if (!this.inBounds(fromX, fromY) || !this.inBounds(toX, toY)) return false;
    if (fromX === toX && fromY === toY) return false;
    const source = this.buildingAt(fromX, fromY);
    if (source === undefined || this.buildingAt(toX, toY) !== undefined) return false;

    this.buildings = this.buildings.map((entry) =>
      entry.x === fromX && entry.y === fromY ? { ...entry, x: toX, y: toY } : entry,
    );
    this.moveTokens -= 1;
    this.refreshPeak();
    return true;
  }

  /**
   * 記錄一次建造嘗試（成功或失敗皆計）；每滿 `attemptsPerToken` 次發 1 枚搬遷令。
   * Records one construction attempt (success or failure); each full `attemptsPerToken` grants a move token.
   */
  recordAttempt(): void {
    this.attempts += 1;
    const perToken = this.config.move.attemptsPerToken;
    if (this.attempts % perToken === 0) this.moveTokens += 1;
  }

  /** 清空整座城市（新城市）。 */
  /** Clears the whole city (new city). */
  newCity(): void {
    const fresh = emptyState();
    this.buildings = fresh.buildings;
    this.attempts = fresh.attempts;
    this.moveTokens = fresh.moveTokens;
    this.peak = fresh.peakPopulation;
  }

  toSnapshot(): CitySnapshot {
    return {
      version: CITY_SNAPSHOT_VERSION,
      buildings: this.buildings.map((building) => ({ ...building })),
      attempts: this.attempts,
      moveTokens: this.moveTokens,
      peakPopulation: this.peak,
    };
  }

  private refreshPeak(): void {
    this.peak = Math.max(this.peak, this.totalPopulation);
  }

  private loadSnapshot(raw: unknown): void {
    if (!isRecord(raw) || raw['version'] !== CITY_SNAPSHOT_VERSION) return;

    const rawBuildings = raw['buildings'];
    const list: CityBuildingRecord[] = [];
    if (Array.isArray(rawBuildings)) {
      for (const entry of rawBuildings) {
        const building = validBuilding(entry, this.config);
        if (building === null) continue;
        if (list.some((existing) => existing.x === building.x && existing.y === building.y)) continue;
        list.push(building);
      }
    }

    this.buildings = list;
    this.attempts = finiteCount(raw['attempts']) ?? 0;
    this.moveTokens = finiteCount(raw['moveTokens']) ?? 0;
    const storedPeak = finiteCount(raw['peakPopulation']) ?? 0;
    this.peak = Math.max(storedPeak, this.totalPopulation);
  }
}
