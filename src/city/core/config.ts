/**
 * 城市遊戲配置 v2：型別、內建預設與逐欄驗證，由 `core/configLoader.loadCityConfig()` 呼叫。
 * City game config v2: types, built-in defaults and per-field validation, called by `core/configLoader.loadCityConfig()`.
 */

import type { MessageKey } from '../../i18n/messages';

export interface CityBoardConfig {
  readonly size: number;
}

export interface CityRingConfig {
  /** 圈 1、圈 2… 的加乘；超出長度時用 `floor`。 */
  /** Multipliers for rings 1, 2…; anything past the array uses `floor`. */
  readonly multipliers: readonly number[];
  readonly floor: number;
}

export interface CityCraneConfig {
  readonly centerX: number;
  readonly range: number;
  /** 固定擺動週期（永不加速）。 */
  /** Fixed swing period (never accelerates). */
  readonly periodMs: number;
}

export interface CityBlockConfig {
  readonly artSize: number;
  /** 碰撞核邊長相對立繪的比例（只有中央圓角正方形參與碰撞）。 */
  /** Collision core side as a fraction of the art size (only the central rounded square collides). */
  readonly coreRatio: number;
  readonly coreRadius: number;
  readonly fallMs: number;
}

export interface CityProjectileConfig {
  readonly aimPreview: boolean;
}

export interface CityLandingConfig {
  readonly perfectTol: number;
  readonly goodTol: number;
  readonly crookedTol: number;
  /** 最底層可放置的地基安全區半寬（由中心向左右）。 */
  /** Half-width of the ground safety pad that accepts a bottom-floor landing. */
  readonly groundSafeHalfWidth: number;
}

export interface CityLeanConfig {
  readonly maxTiltDeg: number;
  readonly goodGain: number;
  readonly crookedGain: number;
  readonly perfectRestore: number;
  readonly wobbleDeg: number;
  readonly wobbleMs: number;
}

export interface CityChancesConfig {
  readonly start: number;
  readonly maxCap: number;
}

export interface CitySkillsConfig {
  readonly rewardEveryFloors: number;
  readonly immuneMs: number;
  readonly fixFloors: number;
  readonly chanceAdd: number;
}

export interface CityBuildingType {
  readonly id: string;
  readonly nameKey: MessageKey;
  readonly floors: number;
  readonly base: number;
  readonly unlockAt: number;
  readonly color: string;
  readonly endless: boolean;
}

export interface CityScoringConfig {
  readonly floorExponent: number;
  readonly perfectDivisor: number;
  readonly allPerfectBonus: number;
}

export interface CityAccuracyConfig {
  readonly perfect: number;
  readonly goodMin: number;
  readonly goodMax: number;
  readonly crookedMin: number;
  readonly crookedMax: number;
}

export interface CityMoveConfig {
  readonly attemptsPerToken: number;
}

export interface CityCollapseConfig {
  readonly ms: number;
  readonly gravity: number;
  readonly spreadPx: number;
  readonly liftPx: number;
}

export interface CityConfig {
  readonly board: CityBoardConfig;
  readonly ring: CityRingConfig;
  readonly crane: CityCraneConfig;
  readonly block: CityBlockConfig;
  readonly projectile: CityProjectileConfig;
  readonly landing: CityLandingConfig;
  readonly lean: CityLeanConfig;
  readonly chances: CityChancesConfig;
  readonly skills: CitySkillsConfig;
  readonly buildings: readonly CityBuildingType[];
  readonly scoring: CityScoringConfig;
  readonly accuracy: CityAccuracyConfig;
  readonly move: CityMoveConfig;
  readonly collapse: CityCollapseConfig;
  readonly roster: readonly string[];
}

/**
 * 倒塔動畫硬上限（毫秒）；超過一律被拒。
 * Hard ceiling for the collapse animation (ms); anything larger is rejected.
 */
export const CITY_COLLAPSE_MAX_MS = 600;
export const CITY_FALL_MS_MIN = 60;
export const CITY_FALL_MS_MAX = 400;
export const CITY_BUILDING_COUNT = 5;
export const CITY_GROUP_SIZE = 4;
export const CITY_FLOOR_EXPONENT_MIN = 0.3;
export const CITY_FLOOR_EXPONENT_MAX = 0.7;

const DEFAULT_BOARD: CityBoardConfig = { size: 16 };
const DEFAULT_RING: CityRingConfig = { multipliers: [4.0, 3.5, 3.0, 2.5, 2.0, 1.5, 1.0], floor: 1.0 };
const DEFAULT_CRANE: CityCraneConfig = { centerX: 540, range: 280, periodMs: 3200 };
const DEFAULT_BLOCK: CityBlockConfig = { artSize: 132, coreRatio: 0.8, coreRadius: 18, fallMs: 180 };
const DEFAULT_PROJECTILE: CityProjectileConfig = { aimPreview: false };
const DEFAULT_LANDING: CityLandingConfig = { perfectTol: 22, goodTol: 52, crookedTol: 80, groundSafeHalfWidth: 300 };
const DEFAULT_LEAN: CityLeanConfig = {
  maxTiltDeg: 12,
  goodGain: 0.22,
  crookedGain: 0.55,
  perfectRestore: 0.45,
  wobbleDeg: 3.5,
  wobbleMs: 500,
};
const DEFAULT_CHANCES: CityChancesConfig = { start: 3, maxCap: 5 };
const DEFAULT_SKILLS: CitySkillsConfig = { rewardEveryFloors: 5, immuneMs: 10000, fixFloors: 3, chanceAdd: 1 };

const DEFAULT_BUILDINGS: readonly CityBuildingType[] = [
  {
    id: 'apartment',
    nameKey: 'city.type.apartment',
    floors: 10,
    base: 2.2,
    unlockAt: 0,
    color: '#4a90d9',
    endless: false,
  },
  {
    id: 'residential',
    nameKey: 'city.type.residential',
    floors: 20,
    base: 2.325,
    unlockAt: 2000,
    color: '#4caf6e',
    endless: false,
  },
  {
    id: 'mansion',
    nameKey: 'city.type.mansion',
    floors: 30,
    base: 3.625,
    unlockAt: 8000,
    color: '#f2994a',
    endless: false,
  },
  {
    id: 'highrise',
    nameKey: 'city.type.highrise',
    floors: 40,
    base: 3.425,
    unlockAt: 20000,
    color: '#e05252',
    endless: false,
  },
  {
    id: 'skyscraper',
    nameKey: 'city.type.skyscraper',
    floors: 0,
    base: 3.0,
    unlockAt: 50000,
    color: '#f2c94c',
    endless: true,
  },
];

const DEFAULT_SCORING: CityScoringConfig = { floorExponent: 0.5, perfectDivisor: 5, allPerfectBonus: 1.2 };
const DEFAULT_ACCURACY: CityAccuracyConfig = { perfect: 1.0, goodMin: 0.9, goodMax: 0.7, crookedMin: 0.7, crookedMax: 0.4 };
const DEFAULT_MOVE: CityMoveConfig = { attemptsPerToken: 5 };
const DEFAULT_COLLAPSE: CityCollapseConfig = { ms: 450, gravity: 2400, spreadPx: 320, liftPx: 220 };

export const CITY_DEFAULT_ROSTER: readonly string[] = [
  '伊馮',
  '佩麗卡',
  '別禮',
  '卡繆',
  '夜芷喵',
  '弭弗',
  '提弗洛斯',
  '晝雪',
  '梨諾',
  '洛茜',
  '湯湯',
  '潔爾佩塔',
  '祀',
  '管理員',
  '艾爾黛拉',
  '莊方宜',
  '萊萬汀',
  '訣',
  '陳千語',
  '餘燼',
  '黎風',
  '厄什栗',
  '法索',
  '艾維文娜',
  '賽希',
  '阿芙',
];

/**
 * 內建預設：配置檔缺失或整段壞掉時的最後防線。
 * Built-in defaults: the last line of defence when the file is missing or a section is broken.
 */
export const DEFAULT_CITY_CONFIG: CityConfig = {
  board: DEFAULT_BOARD,
  ring: DEFAULT_RING,
  crane: DEFAULT_CRANE,
  block: DEFAULT_BLOCK,
  projectile: DEFAULT_PROJECTILE,
  landing: DEFAULT_LANDING,
  lean: DEFAULT_LEAN,
  chances: DEFAULT_CHANCES,
  skills: DEFAULT_SKILLS,
  buildings: DEFAULT_BUILDINGS,
  scoring: DEFAULT_SCORING,
  accuracy: DEFAULT_ACCURACY,
  move: DEFAULT_MOVE,
  collapse: DEFAULT_COLLAPSE,
  roster: CITY_DEFAULT_ROSTER,
};

export type CityConfigWarning = (message: string) => void;

interface NumberLimits {
  readonly min?: number;
  readonly max?: number;
  readonly integer?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readNumber(
  source: Record<string, unknown>,
  section: string,
  key: string,
  fallback: number,
  limits: NumberLimits,
  warn: CityConfigWarning,
): number {
  if (!(key in source)) return fallback;

  const value = source[key];
  let valid = typeof value === 'number' && Number.isFinite(value);

  if (valid && limits.integer === true) valid = Number.isInteger(value);
  if (valid && limits.min !== undefined) valid = (value as number) >= limits.min;
  if (valid && limits.max !== undefined) valid = (value as number) <= limits.max;

  if (!valid) {
    warn(`${section}.${key} is invalid (${JSON.stringify(value)}); using ${String(fallback)}.`);
    return fallback;
  }

  return value as number;
}

function readBoolean(
  source: Record<string, unknown>,
  section: string,
  key: string,
  fallback: boolean,
  warn: CityConfigWarning,
): boolean {
  if (!(key in source)) return fallback;

  const value = source[key];
  if (typeof value !== 'boolean') {
    warn(`${section}.${key} is invalid (${JSON.stringify(value)}); using ${String(fallback)}.`);
    return fallback;
  }

  return value;
}

function readString(
  source: Record<string, unknown>,
  section: string,
  key: string,
  fallback: string,
  warn: CityConfigWarning,
): string {
  if (!(key in source)) return fallback;

  const value = source[key];
  if (typeof value !== 'string' || value.trim() === '') {
    warn(`${section}.${key} is invalid (${JSON.stringify(value)}); using ${JSON.stringify(fallback)}.`);
    return fallback;
  }

  return value.trim();
}

function sectionObject(raw: unknown, name: string, warn: CityConfigWarning): Record<string, unknown> | null {
  if (raw === undefined) return null;
  if (!isRecord(raw)) {
    warn(`city.${name} is not an object; using defaults.`);
    return null;
  }
  return raw;
}

function sanitizeBoard(raw: unknown, warn: CityConfigWarning): CityBoardConfig {
  const source = sectionObject(raw, 'board', warn);
  if (source === null) return { ...DEFAULT_BOARD };
  return {
    size: readNumber(source, 'city.board', 'size', DEFAULT_BOARD.size, { min: 4, max: 32, integer: true }, warn),
  };
}

function sanitizeRing(raw: unknown, warn: CityConfigWarning): CityRingConfig {
  const source = sectionObject(raw, 'ring', warn);
  if (source === null) return { multipliers: [...DEFAULT_RING.multipliers], floor: DEFAULT_RING.floor };

  const rawList = source['multipliers'];
  let multipliers: number[] | null = null;
  if (Array.isArray(rawList) && rawList.length > 0) {
    const parsed: number[] = [];
    for (const entry of rawList) {
      if (typeof entry !== 'number' || !Number.isFinite(entry) || entry < 1) {
        parsed.length = 0;
        break;
      }
      parsed.push(entry);
    }
    if (parsed.length === rawList.length && parsed.every((value, index) => index === 0 || value < parsed[index - 1]!)) {
      multipliers = parsed;
    }
  }

  if (multipliers === null) {
    warn('city.ring.multipliers must be a non-empty strictly decreasing array of numbers >= 1; using defaults.');
    multipliers = [...DEFAULT_RING.multipliers];
  }

  return {
    multipliers,
    floor: readNumber(source, 'city.ring', 'floor', DEFAULT_RING.floor, { min: 1 }, warn),
  };
}

function sanitizeCrane(raw: unknown, goodTol: number, warn: CityConfigWarning): CityCraneConfig {
  const source = sectionObject(raw, 'crane', warn);
  if (source === null) return { ...DEFAULT_CRANE };

  const crane: CityCraneConfig = {
    centerX: readNumber(source, 'city.crane', 'centerX', DEFAULT_CRANE.centerX, {}, warn),
    range: readNumber(source, 'city.crane', 'range', DEFAULT_CRANE.range, { min: 1 }, warn),
    periodMs: readNumber(source, 'city.crane', 'periodMs', DEFAULT_CRANE.periodMs, { min: 200 }, warn),
  };

  if (crane.range <= goodTol) {
    warn(`city.crane.range must exceed landing.goodTol; using ${String(DEFAULT_CRANE.range)}.`);
    return { ...crane, range: DEFAULT_CRANE.range };
  }

  return crane;
}

function sanitizeBlock(raw: unknown, landing: CityLandingConfig, warn: CityConfigWarning): CityBlockConfig {
  const source = sectionObject(raw, 'block', warn);
  if (source === null) return { ...DEFAULT_BLOCK };

  const block: CityBlockConfig = {
    artSize: readNumber(source, 'city.block', 'artSize', DEFAULT_BLOCK.artSize, { min: 8 }, warn),
    coreRatio: readNumber(source, 'city.block', 'coreRatio', DEFAULT_BLOCK.coreRatio, { min: 0.4, max: 1 }, warn),
    coreRadius: readNumber(source, 'city.block', 'coreRadius', DEFAULT_BLOCK.coreRadius, { min: 0 }, warn),
    fallMs: readNumber(
      source,
      'city.block',
      'fallMs',
      DEFAULT_BLOCK.fallMs,
      { min: CITY_FALL_MS_MIN, max: CITY_FALL_MS_MAX },
      warn,
    ),
  };

  const coreSize = block.artSize * block.coreRatio;
  if (landing.crookedTol >= coreSize) {
    warn('city.block collision core must exceed landing.crookedTol; using default block.');
    return { ...DEFAULT_BLOCK };
  }

  return block;
}

function sanitizeProjectile(raw: unknown, warn: CityConfigWarning): CityProjectileConfig {
  const source = sectionObject(raw, 'projectile', warn);
  if (source === null) return { ...DEFAULT_PROJECTILE };
  return {
    aimPreview: readBoolean(source, 'city.projectile', 'aimPreview', DEFAULT_PROJECTILE.aimPreview, warn),
  };
}

function sanitizeLanding(raw: unknown, warn: CityConfigWarning): CityLandingConfig {
  const source = sectionObject(raw, 'landing', warn);
  if (source === null) return { ...DEFAULT_LANDING };

  const landing: CityLandingConfig = {
    perfectTol: readNumber(source, 'city.landing', 'perfectTol', DEFAULT_LANDING.perfectTol, { min: 0 }, warn),
    goodTol: readNumber(source, 'city.landing', 'goodTol', DEFAULT_LANDING.goodTol, { min: 0 }, warn),
    crookedTol: readNumber(source, 'city.landing', 'crookedTol', DEFAULT_LANDING.crookedTol, { min: 0 }, warn),
    groundSafeHalfWidth: readNumber(
      source,
      'city.landing',
      'groundSafeHalfWidth',
      DEFAULT_LANDING.groundSafeHalfWidth,
      { min: 1 },
      warn,
    ),
  };

  const ordered =
    landing.perfectTol > 0 &&
    landing.perfectTol < landing.goodTol &&
    landing.goodTol < landing.crookedTol &&
    landing.groundSafeHalfWidth >= landing.crookedTol;

  if (!ordered) {
    warn('city.landing tolerances must satisfy 0 < perfectTol < goodTol < crookedTol <= groundSafeHalfWidth; using defaults.');
    return { ...DEFAULT_LANDING };
  }

  return landing;
}

function sanitizeLean(raw: unknown, warn: CityConfigWarning): CityLeanConfig {
  const source = sectionObject(raw, 'lean', warn);
  if (source === null) return { ...DEFAULT_LEAN };
  return {
    maxTiltDeg: readNumber(source, 'city.lean', 'maxTiltDeg', DEFAULT_LEAN.maxTiltDeg, { min: 0, max: 45 }, warn),
    goodGain: readNumber(source, 'city.lean', 'goodGain', DEFAULT_LEAN.goodGain, { min: 0, max: 1 }, warn),
    crookedGain: readNumber(source, 'city.lean', 'crookedGain', DEFAULT_LEAN.crookedGain, { min: 0, max: 1 }, warn),
    perfectRestore: readNumber(
      source,
      'city.lean',
      'perfectRestore',
      DEFAULT_LEAN.perfectRestore,
      { min: 0, max: 1 },
      warn,
    ),
    wobbleDeg: readNumber(source, 'city.lean', 'wobbleDeg', DEFAULT_LEAN.wobbleDeg, { min: 0, max: 45 }, warn),
    wobbleMs: readNumber(source, 'city.lean', 'wobbleMs', DEFAULT_LEAN.wobbleMs, { min: 0, max: 5000 }, warn),
  };
}

function sanitizeChances(raw: unknown, warn: CityConfigWarning): CityChancesConfig {
  const source = sectionObject(raw, 'chances', warn);
  if (source === null) return { ...DEFAULT_CHANCES };

  const chances: CityChancesConfig = {
    start: readNumber(source, 'city.chances', 'start', DEFAULT_CHANCES.start, { min: 1, max: 10, integer: true }, warn),
    maxCap: readNumber(source, 'city.chances', 'maxCap', DEFAULT_CHANCES.maxCap, { min: 1, max: 10, integer: true }, warn),
  };

  if (chances.maxCap < chances.start) {
    warn('city.chances.maxCap is below start; using defaults.');
    return { ...DEFAULT_CHANCES };
  }

  return chances;
}

function sanitizeSkills(raw: unknown, warn: CityConfigWarning): CitySkillsConfig {
  const source = sectionObject(raw, 'skills', warn);
  if (source === null) return { ...DEFAULT_SKILLS };
  return {
    rewardEveryFloors: readNumber(
      source,
      'city.skills',
      'rewardEveryFloors',
      DEFAULT_SKILLS.rewardEveryFloors,
      { min: 1, integer: true },
      warn,
    ),
    immuneMs: readNumber(source, 'city.skills', 'immuneMs', DEFAULT_SKILLS.immuneMs, { min: 0 }, warn),
    fixFloors: readNumber(source, 'city.skills', 'fixFloors', DEFAULT_SKILLS.fixFloors, { min: 1, integer: true }, warn),
    chanceAdd: readNumber(source, 'city.skills', 'chanceAdd', DEFAULT_SKILLS.chanceAdd, { min: 1, integer: true }, warn),
  };
}

function sanitizeBuildings(raw: unknown, warn: CityConfigWarning): readonly CityBuildingType[] {
  const fallback = (): readonly CityBuildingType[] => DEFAULT_BUILDINGS.map((building) => ({ ...building }));
  if (raw === undefined) return fallback();
  if (!Array.isArray(raw) || raw.length !== CITY_BUILDING_COUNT) {
    warn(`city.buildings must be an array of ${String(CITY_BUILDING_COUNT)} entries; using defaults.`);
    return fallback();
  }

  const parsed: CityBuildingType[] = [];
  const ids = new Set<string>();

  for (const [index, entry] of raw.entries()) {
    const section = `city.buildings[${String(index)}]`;
    if (!isRecord(entry)) {
      warn(`${section} is not an object; using defaults.`);
      return fallback();
    }

    const endless = readBoolean(entry, section, 'endless', false, warn);
    const building: CityBuildingType = {
      id: readString(entry, section, 'id', '', warn),
      nameKey: readString(entry, section, 'nameKey', '', warn) as CityBuildingType['nameKey'],
      floors: readNumber(entry, section, 'floors', endless ? 0 : 1, endless ? { min: 0, integer: true } : { min: 1, integer: true }, warn),
      base: readNumber(entry, section, 'base', 1, { min: 0.0001 }, warn),
      unlockAt: readNumber(entry, section, 'unlockAt', 0, { min: 0 }, warn),
      color: readString(entry, section, 'color', DEFAULT_BUILDINGS[index]!.color, warn),
      endless,
    };

    if (building.id === '' || ids.has(building.id)) {
      warn(`${section} has an empty or duplicated id; using defaults.`);
      return fallback();
    }
    if (index > 0 && building.unlockAt < parsed[index - 1]!.unlockAt) {
      warn(`${section}.unlockAt must not decrease; using defaults.`);
      return fallback();
    }

    ids.add(building.id);
    parsed.push(building);
  }

  if (parsed.filter((building) => building.endless).length !== 1) {
    warn('city.buildings must contain exactly one endless type; using defaults.');
    return fallback();
  }

  return parsed;
}

function sanitizeScoring(raw: unknown, warn: CityConfigWarning): CityScoringConfig {
  const source = sectionObject(raw, 'scoring', warn);
  if (source === null) return { ...DEFAULT_SCORING };
  return {
    floorExponent: readNumber(
      source,
      'city.scoring',
      'floorExponent',
      DEFAULT_SCORING.floorExponent,
      { min: CITY_FLOOR_EXPONENT_MIN, max: CITY_FLOOR_EXPONENT_MAX },
      warn,
    ),
    perfectDivisor: readNumber(source, 'city.scoring', 'perfectDivisor', DEFAULT_SCORING.perfectDivisor, { min: 1 }, warn),
    allPerfectBonus: readNumber(
      source,
      'city.scoring',
      'allPerfectBonus',
      DEFAULT_SCORING.allPerfectBonus,
      { min: 1 },
      warn,
    ),
  };
}

function sanitizeAccuracy(raw: unknown, warn: CityConfigWarning): CityAccuracyConfig {
  const source = sectionObject(raw, 'accuracy', warn);
  if (source === null) return { ...DEFAULT_ACCURACY };

  const accuracy: CityAccuracyConfig = {
    perfect: readNumber(source, 'city.accuracy', 'perfect', DEFAULT_ACCURACY.perfect, { min: 0.01, max: 1 }, warn),
    goodMin: readNumber(source, 'city.accuracy', 'goodMin', DEFAULT_ACCURACY.goodMin, { min: 0.01, max: 1 }, warn),
    goodMax: readNumber(source, 'city.accuracy', 'goodMax', DEFAULT_ACCURACY.goodMax, { min: 0.01, max: 1 }, warn),
    crookedMin: readNumber(source, 'city.accuracy', 'crookedMin', DEFAULT_ACCURACY.crookedMin, { min: 0.01, max: 1 }, warn),
    crookedMax: readNumber(source, 'city.accuracy', 'crookedMax', DEFAULT_ACCURACY.crookedMax, { min: 0.01, max: 1 }, warn),
  };

  const ordered =
    accuracy.goodMin >= accuracy.goodMax &&
    accuracy.goodMax >= accuracy.crookedMin &&
    accuracy.crookedMin >= accuracy.crookedMax &&
    accuracy.goodMin <= accuracy.perfect;

  if (!ordered) {
    warn('city.accuracy must satisfy perfect >= goodMin >= goodMax >= crookedMin >= crookedMax; using defaults.');
    return { ...DEFAULT_ACCURACY };
  }

  return accuracy;
}

function sanitizeMove(raw: unknown, warn: CityConfigWarning): CityMoveConfig {
  const source = sectionObject(raw, 'move', warn);
  if (source === null) return { ...DEFAULT_MOVE };
  return {
    attemptsPerToken: readNumber(
      source,
      'city.move',
      'attemptsPerToken',
      DEFAULT_MOVE.attemptsPerToken,
      { min: 1, integer: true },
      warn,
    ),
  };
}

function sanitizeCollapse(raw: unknown, warn: CityConfigWarning): CityCollapseConfig {
  const source = sectionObject(raw, 'collapse', warn);
  if (source === null) return { ...DEFAULT_COLLAPSE };
  return {
    ms: readNumber(
      source,
      'city.collapse',
      'ms',
      DEFAULT_COLLAPSE.ms,
      { min: 0, max: CITY_COLLAPSE_MAX_MS, integer: true },
      warn,
    ),
    gravity: readNumber(source, 'city.collapse', 'gravity', DEFAULT_COLLAPSE.gravity, { min: 0 }, warn),
    spreadPx: readNumber(source, 'city.collapse', 'spreadPx', DEFAULT_COLLAPSE.spreadPx, { min: 0 }, warn),
    liftPx: readNumber(source, 'city.collapse', 'liftPx', DEFAULT_COLLAPSE.liftPx, { min: 0 }, warn),
  };
}

function sanitizeRoster(raw: unknown, warn: CityConfigWarning): readonly string[] {
  if (raw === undefined) return [...CITY_DEFAULT_ROSTER];
  if (!Array.isArray(raw) || raw.length < CITY_GROUP_SIZE) {
    warn(`city.roster must be an array of at least ${String(CITY_GROUP_SIZE)} names; using defaults.`);
    return [...CITY_DEFAULT_ROSTER];
  }

  const roster: string[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (typeof entry !== 'string' || entry.trim() === '' || seen.has(entry.trim())) {
      warn('city.roster contains an empty or duplicated name; using defaults.');
      return [...CITY_DEFAULT_ROSTER];
    }
    seen.add(entry.trim());
    roster.push(entry.trim());
  }

  return roster;
}

/**
 * 把任意 JSON 清成一份合法配置；缺欄位靜默用預設，有欄位但不合法才警告後退回。
 * Sanitises arbitrary JSON into a valid config; a missing key falls back silently, an invalid one warns and then falls back.
 */
export function sanitizeCityConfig(raw: unknown, warn: CityConfigWarning): CityConfig {
  if (!isRecord(raw)) {
    if (raw !== undefined && raw !== null) warn('city config is not an object; using defaults.');
    return sanitizeCityConfig({}, warn);
  }

  const landing = sanitizeLanding(raw['landing'], warn);
  const block = sanitizeBlock(raw['block'], landing, warn);
  const crane = sanitizeCrane(raw['crane'], landing.goodTol, warn);

  return {
    board: sanitizeBoard(raw['board'], warn),
    ring: sanitizeRing(raw['ring'], warn),
    crane,
    block,
    projectile: sanitizeProjectile(raw['projectile'], warn),
    landing,
    lean: sanitizeLean(raw['lean'], warn),
    chances: sanitizeChances(raw['chances'], warn),
    skills: sanitizeSkills(raw['skills'], warn),
    buildings: sanitizeBuildings(raw['buildings'], warn),
    scoring: sanitizeScoring(raw['scoring'], warn),
    accuracy: sanitizeAccuracy(raw['accuracy'], warn),
    move: sanitizeMove(raw['move'], warn),
    collapse: sanitizeCollapse(raw['collapse'], warn),
    roster: sanitizeRoster(raw['roster'], warn),
  };
}
