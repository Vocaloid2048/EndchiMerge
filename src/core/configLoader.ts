/**
 * 執行期配置載入器：唯一允許讀取 `public/config/*.json` 的地方，任何缺漏或非法欄位都降級成內建預設值。
 * Runtime config loader: the only reader of `public/config/*.json`; any missing or invalid field degrades to a built-in default.
 */

import { SP_DEFAULT_MAX, SP_MAX_CEILING, SP_MIN } from './constants';
import { LOCALES } from '../i18n/locale';
import { sanitizeCityConfig, type CityConfig } from '../city/core/config';
import type {
  AllConfig,
  BrandingConfig,
  ContainerConfig,
  GameSettings,
  LevelDef,
  LevelsConfig,
  LocaleNames,
  SkillDef,
  SkillParams,
  SkillsConfig,
  SkillTargeting,
  SkillUnlock,
  SpSettings,
} from './types';

/* -------------------------------------------------------------------------- *
 * 預設值：配置整份壞掉時的最後防線，數值必須與 `public/config/*.json` 同步。
 * Built-in defaults: the last line of defence when a config file is unusable;
 * keep them in sync with `public/config/*.json`.
 * -------------------------------------------------------------------------- */

const DEFAULT_SETTINGS: GameSettings = {
  maxBodies: 80,
  gravityY: 1,
  lockRotation: false,
  spawnBlockEnabled: false,
  overflowPenalty: false,
  mergeCooldownMs: 100,
  overflowGraceMs: 5000,
  dropCooldownMs: 500,
};

const DEFAULT_LEVELS: readonly LevelDef[] = [
  { id: 1, name: '萊萬汀', sprite: 'character/萊萬汀_img.webp', radius: 13.5, density: 0.001, restitution: 0.2, friction: 0.3, frictionAir: 0.005, score: 0, spawnWeight: 70, droppable: true, mergeResult: 2 },
  { id: 2, name: '潔爾佩塔', sprite: 'character/潔爾佩塔_img.webp', radius: 17.3, density: 0.001, restitution: 0.18, friction: 0.3, frictionAir: 0.005, score: 1, spawnWeight: 25, droppable: true, mergeResult: 3 },
  { id: 3, name: '伊馮', sprite: 'character/伊馮_img.webp', radius: 22.1, density: 0.001, restitution: 0.17, friction: 0.3, frictionAir: 0.005, score: 2, spawnWeight: 5, droppable: true, mergeResult: 4 },
  { id: 4, name: '湯湯', sprite: 'character/湯湯_img.webp', radius: 28.3, density: 0.001, restitution: 0.15, friction: 0.3, frictionAir: 0.005, score: 4, spawnWeight: 0, droppable: false, mergeResult: 5 },
  { id: 5, name: '洛茜', sprite: 'character/洛茜_img.webp', radius: 36.2, density: 0.001, restitution: 0.14, friction: 0.3, frictionAir: 0.005, score: 8, spawnWeight: 0, droppable: false, mergeResult: 6 },
  { id: 6, name: '莊方宜', sprite: 'character/莊方宜_img.webp', radius: 46.4, density: 0.001, restitution: 0.12, friction: 0.3, frictionAir: 0.005, score: 16, spawnWeight: 0, droppable: false, mergeResult: 7 },
  { id: 7, name: '弭弗', sprite: 'character/弭弗_img.webp', radius: 59.4, density: 0.001, restitution: 0.11, friction: 0.3, frictionAir: 0.005, score: 32, spawnWeight: 0, droppable: false, mergeResult: 8 },
  { id: 8, name: '卡繆', sprite: 'character/卡繆_img.webp', radius: 76, density: 0.001, restitution: 0.09, friction: 0.3, frictionAir: 0.005, score: 64, spawnWeight: 0, droppable: false, mergeResult: 9 },
  { id: 9, name: '訣', sprite: 'character/訣_img.webp', radius: 97.3, density: 0.001, restitution: 0.08, friction: 0.3, frictionAir: 0.005, score: 128, spawnWeight: 0, droppable: false, mergeResult: 10 },
  { id: 10, name: '梨諾', sprite: 'character/梨諾_img.webp', radius: 124.5, density: 0.001, restitution: 0.06, friction: 0.3, frictionAir: 0.005, score: 256, spawnWeight: 0, droppable: false, mergeResult: null },
];

const DEFAULT_SP: SpSettings = {
  max: SP_DEFAULT_MAX,
  initial: 0,
  gainPerDrop: 0.05,
  gainPerCombo: 0.05,
  overflowAllowed: false,
};

const DEFAULT_SKILLS: readonly SkillDef[] = [
  { id: 'discard', name: '當棄即棄！', cost: 1, targeting: 'user_pick', pickCount: 1, unlock: { kind: 'sp' }, params: {} },
  { id: 'ascend', name: '一步登天', cost: 1, targeting: 'user_pick', pickCount: 1, unlock: { kind: 'sp' }, params: {} },
  { id: 'protocol_float', name: '協議：浮動', cost: 2, targeting: 'immediate', pickCount: 0, unlock: { kind: 'sp' }, params: { durationMs: 1500, liftFactor: 1.6 } },
  { id: 'scramble', name: '乾坤挪移', cost: 2, targeting: 'immediate', pickCount: 0, unlock: { kind: 'sp' }, params: {} },
  { id: 'combo_grace', name: '連勢不墜', cost: 2, targeting: 'immediate', pickCount: 0, unlock: { kind: 'sp' }, params: { drops: 3 } },
  { id: 'shake', name: '搖晃！', cost: 3, targeting: 'immediate', pickCount: 0, unlock: { kind: 'sp' }, params: { durationMs: 2000, revolutions: 5, radiusFactor: 0.12, axisTiltDeg: 15, upwardFactor: 0.1 } },
  { id: 'reshuffle', name: '天翻地覆', cost: 3, targeting: 'immediate', pickCount: 0, unlock: { kind: 'sp' }, params: { count: 30 } },
  { id: 'fate_swap', name: '命運互換', cost: 0, targeting: 'user_pick', pickCount: 2, unlock: { kind: 'cumulativeSpent', threshold: 6 }, params: { disturbance: 6 } },
  { id: 'shrink_all', name: '縮地成寸', cost: 0, targeting: 'immediate', pickCount: 0, unlock: { kind: 'cumulativeUses', threshold: 8 }, params: { radius: 37.5 } },
  { id: 'square_core', name: '以方代圓', cost: 0, targeting: 'immediate', pickCount: 0, unlock: { kind: 'cumulativeSpent', threshold: 12 }, params: { sizeFactor: 1 } },
];

const DEFAULT_CONTAINER: ContainerConfig = {
  cornerRadius: 16,
  strokeWidth: 10,
  strokeColor: '#FFFFFF',
  fill: 'rgba(255, 255, 255, 0.20)',
  topOffset: 80,
  spawnGap: 8,
  dropAboveRim: 40,
  overflowAboveRim: 30,
  floatCeilingBelowRim: 20,
  bottomOffset: 0,
  leftOffset: 50,
  rightOffset: 50,
  aspectMin: 0.62,
  aspectMax: 1.45,
};

const DEFAULT_BRANDING: BrandingConfig = {
  gameName: 'EndchiMerge',
  gameNameZh: '方團團大作戰',
  version: '0.0.0',
  notice: 'Unofficial fan project. All character names and artwork remain the property of their respective owners.',
  noticeZh: '非官方粉絲作品，所有角色名稱與美術版權歸原權利人所有。',
  repoUrl: '',
};

/* -------------------------------------------------------------------------- *
 * 小工具
 * Small helpers
 * -------------------------------------------------------------------------- */

/** 降級警告的回報器；測試可替換成收集用的函式。
 * Warning sink for every degradation; tests swap in a collector. */
export type ConfigWarning = (message: string) => void;

/** 可注入的 `fetch` 形狀，供測試餵入假回應。
 * An injectable `fetch` shape so tests can feed fake responses. */
export type FetchLike = (input: string) => Promise<Response>;

export interface LoadConfigOptions {
  /** 配置檔的基底路徑；預設為 Vite 的 `BASE_URL`。
   * Base URL for the config files; defaults to Vite's `BASE_URL`. */
  baseUrl?: string;
  /**
   * 等級表檔案（相對於 `baseUrl`）；預設 `config/levels_new.json`。
   * The level table file (relative to `baseUrl`); defaults to `config/levels_new.json`.
   */
  levelsFile?: string;
  /** 取代全域 `fetch`；測試用。
   * Replaces global `fetch`; for tests. */
  fetcher?: FetchLike;
  /** 取代 `console.warn`；測試用來斷言降級訊息。
   * Replaces `console.warn`; tests use it to assert degradation messages. */
  onWarn?: ConfigWarning;
}

/** 未指定模式時的等級表：新玩法。 */
const DEFAULT_LEVELS_FILE = 'config/levels_new.json';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 每個欄位的讀取器：缺欄位就用 fallback 且不警告，有欄位但不合法才警告後用 fallback（因為那是作者填錯）。
 * Per-field readers: a missing key falls back silently, an invalid one warns and then falls back.
 */
function makeReader(warn: ConfigWarning, section: string) {
  return {
    number(
      source: Record<string, unknown>,
      key: string,
      fallback: number,
      limits: { min?: number; max?: number; integer?: boolean } = {},
    ): number {
      if (!(key in source)) return fallback;
      const value = source[key];
      let valid = typeof value === 'number' && Number.isFinite(value);
      if (valid && limits.integer === true) valid = Number.isInteger(value as number);
      if (valid && limits.min !== undefined) valid = (value as number) >= limits.min;
      if (valid && limits.max !== undefined) valid = (value as number) <= limits.max;
      if (!valid) {
        warn(`${section}.${key} is invalid (${JSON.stringify(value)}); using ${String(fallback)}.`);
        return fallback;
      }
      return value as number;
    },

    string(source: Record<string, unknown>, key: string, fallback: string): string {
      if (!(key in source)) return fallback;
      const value = source[key];
      if (typeof value !== 'string' || value.trim() === '') {
        warn(`${section}.${key} is invalid (${JSON.stringify(value)}); using the default.`);
        return fallback;
      }
      return value;
    },

    boolean(source: Record<string, unknown>, key: string, fallback: boolean): boolean {
      if (!(key in source)) return fallback;
      const value = source[key];
      if (typeof value !== 'boolean') {
        warn(`${section}.${key} is invalid (${JSON.stringify(value)}); using ${String(fallback)}.`);
        return fallback;
      }
      return value;
    },
  };
}

/* -------------------------------------------------------------------------- *
 * 各段配置的清理
 * Per-section sanitisers
 * -------------------------------------------------------------------------- */

function sanitizeSettings(raw: unknown, warn: ConfigWarning): GameSettings {
  if (!isRecord(raw)) {
    if (raw !== undefined) warn('levels.settings is not an object; using defaults.');
    return { ...DEFAULT_SETTINGS };
  }
  const read = makeReader(warn, 'levels.settings');
  return {
    maxBodies: read.number(raw, 'maxBodies', DEFAULT_SETTINGS.maxBodies, { min: 1, integer: true }),
    /* 重力允許 0（無重力）與負值（反向），只要是有限數即可，故不設 min。
     * Gravity may be 0 or negative (inverted), so no `min` is set. */
    gravityY: read.number(raw, 'gravityY', DEFAULT_SETTINGS.gravityY),
    lockRotation: read.boolean(raw, 'lockRotation', DEFAULT_SETTINGS.lockRotation),
    spawnBlockEnabled: read.boolean(raw, 'spawnBlockEnabled', DEFAULT_SETTINGS.spawnBlockEnabled),
    overflowPenalty: read.boolean(raw, 'overflowPenalty', DEFAULT_SETTINGS.overflowPenalty),
    mergeCooldownMs: read.number(raw, 'mergeCooldownMs', DEFAULT_SETTINGS.mergeCooldownMs, { min: 0 }),
    overflowGraceMs: read.number(raw, 'overflowGraceMs', DEFAULT_SETTINGS.overflowGraceMs, { min: 0 }),
    dropCooldownMs: read.number(raw, 'dropCooldownMs', DEFAULT_SETTINGS.dropCooldownMs, { min: 0 }),
  };
}

/**
 * 讀取逐語系的名稱覆寫表：只收支援的語系與非空字串，其餘略過並警告。
 * Read the per-locale name overrides; only supported locales and non-empty strings are kept.
 *
 * 整份 `names` 沒有可用條目時回傳 `undefined`，讓「還沒翻譯」與「翻譯了但全是空的」在資料上沒有分別。
 * When nothing usable remains the whole map is `undefined`, so "not yet translated" and "translated to nothing" are indistinguishable.
 */
function sanitizeNames(
  raw: Record<string, unknown>,
  section: string,
  warn: ConfigWarning,
): LocaleNames | undefined {
  const value = raw['names'];
  if (value === undefined) return undefined;

  if (!isRecord(value)) {
    warn(`${section}.names is not an object; ignoring it.`);
    return undefined;
  }

  const names: LocaleNames = {};
  for (const locale of LOCALES) {
    const text = value[locale];
    if (text === undefined) continue;

    if (typeof text === 'string' && text.trim() !== '') names[locale] = text;
    else warn(`${section}.names.${locale} is not a non-empty string; ignoring it.`);
  }

  return Object.keys(names).length > 0 ? names : undefined;
}

function sanitizeLevel(raw: unknown, index: number, warn: ConfigWarning): LevelDef {
  const fallback = DEFAULT_LEVELS[index] ?? (DEFAULT_LEVELS[DEFAULT_LEVELS.length - 1] as LevelDef);
  if (!isRecord(raw)) {
    warn(`levels[${index}] is not an object; using the built-in level ${fallback.id}.`);
    return { ...fallback };
  }
  const read = makeReader(warn, `levels[${index}]`);

  const id = read.number(raw, 'id', fallback.id, { min: 1, integer: true });

  /* mergeResult 是唯一允許 null 的欄位：null 代表終端等級，不再合成。
   * `mergeResult` is the only nullable field: `null` marks the terminal level. */
  let mergeResult: number | null = fallback.mergeResult;
  if ('mergeResult' in raw) {
    const value = raw.mergeResult;
    if (value === null) {
      mergeResult = null;
    } else if (typeof value === 'number' && Number.isInteger(value) && value >= 1) {
      mergeResult = value;
    } else {
      warn(`levels[${index}].mergeResult is invalid (${JSON.stringify(value)}); using ${String(mergeResult)}.`);
    }
  }

  const names = sanitizeNames(raw, `levels[${index}]`, warn);

  return {
    id,
    name: read.string(raw, 'name', fallback.name),
    names,
    sprite: read.string(raw, 'sprite', fallback.sprite),
    radius: read.number(raw, 'radius', fallback.radius, { min: 0.5 }),
    density: read.number(raw, 'density', fallback.density, { min: 0 }),
    restitution: read.number(raw, 'restitution', fallback.restitution, { min: 0, max: 1 }),
    friction: read.number(raw, 'friction', fallback.friction, { min: 0, max: 1 }),
    frictionAir: read.number(raw, 'frictionAir', fallback.frictionAir, { min: 0 }),
    score: read.number(raw, 'score', fallback.score, { min: 0, integer: true }),
    spawnWeight: read.number(raw, 'spawnWeight', fallback.spawnWeight, { min: 0 }),
    droppable: read.boolean(raw, 'droppable', fallback.droppable),
    mergeResult,
  };
}

/**
 * 解析模式限定的技能名單；缺欄位＝不限（全部技能），格式錯也退回不限 —— 寧可多給技能，也不要開出一個沒有技能的模式。
 * Parses the mode's skill roster; a missing key means "no restriction", and a malformed one falls back to
 * the same — better too many skills than a mode with none.
 */
function sanitizeSkillIds(raw: unknown, warn: ConfigWarning): string[] | undefined {
  if (raw === undefined) return undefined;

  if (!Array.isArray(raw)) {
    warn('levels.skillIds is not an array; every skill stays available.');
    return undefined;
  }

  const ids: string[] = [];
  for (const entry of raw) {
    if (typeof entry === 'string' && entry.trim() !== '') ids.push(entry.trim());
    else warn(`levels.skillIds contains an invalid entry (${JSON.stringify(entry)}); ignored.`);
  }

  if (ids.length === 0) {
    warn('levels.skillIds is empty; every skill stays available.');
    return undefined;
  }

  return [...new Set(ids)];
}

function sanitizeLevels(raw: unknown, warn: ConfigWarning): LevelsConfig {
  if (!isRecord(raw)) {
    warn('levels.json could not be read; using the built-in level table.');
    return { settings: { ...DEFAULT_SETTINGS }, levels: DEFAULT_LEVELS.map((level) => ({ ...level })) };
  }

  const settings = sanitizeSettings(raw.settings, warn);
  const rawLevels = raw.levels;
  const skillIds = sanitizeSkillIds(raw.skillIds, warn);
  const roster = skillIds === undefined ? {} : { skillIds };

  if (!Array.isArray(rawLevels) || rawLevels.length === 0) {
    warn('levels.levels is missing or empty; using the built-in level table.');
    return { settings, levels: DEFAULT_LEVELS.map((level) => ({ ...level })), ...roster };
  }

  const levels = rawLevels.map((entry, index) => sanitizeLevel(entry, index, warn)).sort((a, b) => a.id - b.id);

  return { settings, levels, ...roster };
}

function sanitizeSp(raw: unknown, warn: ConfigWarning): SpSettings {
  if (!isRecord(raw)) {
    if (raw !== undefined) warn('skills.sp is not an object; using defaults.');
    return { ...DEFAULT_SP };
  }
  const read = makeReader(warn, 'skills.sp');

  /*
   * `sp.max` 必須是 1 到硬上限之間的正整數：超出範圍就鉗制並警告，非整數則四捨五入並警告，
   * 而不是整份退回預設。兩個方向都要吵，因為這個數字同時決定技力條段數。
   * `sp.max` must be a positive integer within [1, the hard ceiling]: out of range is clamped with
   * a warning and non-integers are rounded, never rejected outright — the cap also fixes the
   * meter's segment count.
   */
  let max = DEFAULT_SP.max;
  const rawMax = raw['max'];
  if (rawMax !== undefined) {
    if (typeof rawMax === 'number' && Number.isFinite(rawMax)) {
      const rounded = Math.round(rawMax);
      if (rounded < SP_MIN || rounded > SP_MAX_CEILING) {
        max = Math.min(Math.max(rounded, SP_MIN), SP_MAX_CEILING);
        warn(`skills.sp.max (${rawMax}) is outside [${SP_MIN}, ${SP_MAX_CEILING}]; clamped to ${max}.`);
      } else if (rounded !== rawMax) {
        max = rounded;
        warn(`skills.sp.max (${rawMax}) must be a whole number; rounded to ${max}.`);
      } else {
        max = rounded;
      }
    } else {
      warn(`skills.sp.max is invalid (${JSON.stringify(rawMax)}); using ${DEFAULT_SP.max}.`);
    }
  }

  const initial = read.number(raw, 'initial', DEFAULT_SP.initial, { min: 0 });
  if (initial > max) warn(`skills.sp.initial (${initial}) exceeds sp.max (${max}); it will be clamped at runtime.`);

  return {
    max,
    initial,
    gainPerDrop: read.number(raw, 'gainPerDrop', DEFAULT_SP.gainPerDrop, { min: 0 }),
    gainPerCombo: read.number(raw, 'gainPerCombo', DEFAULT_SP.gainPerCombo, { min: 0 }),
    overflowAllowed: read.boolean(raw, 'overflowAllowed', DEFAULT_SP.overflowAllowed),
  };
}

function sanitizeParams(raw: unknown, fallback: SkillParams, section: string, warn: ConfigWarning): SkillParams {
  if (raw === undefined) return { ...fallback };
  if (!isRecord(raw)) {
    warn(`${section}.params is not an object; using the default.`);
    return { ...fallback };
  }
  /**
   * 選填數值：缺欄位就沿用 fallback 且不警告，有欄位但非法才警告後用 fallback。
   * Optional numbers: a missing key inherits the fallback silently, an invalid one warns.
   */
  const optional = (key: keyof SkillParams, fallbackValue: number | undefined): number | undefined => {
    if (!(key in raw)) return fallbackValue;
    const value = raw[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    warn(`${section}.params.${key} is invalid (${JSON.stringify(value)}); using ${String(fallbackValue)}.`);
    return fallbackValue;
  };
  return {
    durationMs: optional('durationMs', fallback.durationMs),
    liftFactor: optional('liftFactor', fallback.liftFactor),
    catchupFactor: optional('catchupFactor', fallback.catchupFactor),
    revolutions: optional('revolutions', fallback.revolutions),
    radiusFactor: optional('radiusFactor', fallback.radiusFactor),
    axisTiltDeg: optional('axisTiltDeg', fallback.axisTiltDeg),
    upwardFactor: optional('upwardFactor', fallback.upwardFactor),
    disturbance: optional('disturbance', fallback.disturbance),
    count: optional('count', fallback.count),
    drops: optional('drops', fallback.drops),
    radius: optional('radius', fallback.radius),
    sizeFactor: optional('sizeFactor', fallback.sizeFactor),
  };
}

/**
 * 解析解鎖條件；無法辨識時退回 `{ kind: 'sp' }`，因為那是預設語意（當前技力值 ≥ 消耗），最不容易誤鎖。
 * Parse the unlock condition; an unrecognised value falls back to `{ kind: 'sp' }` (current SP ≥ cost), the least likely to lock a skill out.
 */
function sanitizeUnlock(raw: unknown, fallback: SkillUnlock | undefined, section: string, warn: ConfigWarning): SkillUnlock {
  if (raw === undefined) return fallback ?? { kind: 'sp' };
  if (!isRecord(raw)) {
    warn(`${section}.unlock is not an object; using the default unlock.`);
    return fallback ?? { kind: 'sp' };
  }

  const kind = raw['kind'];
  if (kind === 'sp') return { kind: 'sp' };

  if (kind === 'cumulativeSpent' || kind === 'cumulativeUses') {
    const threshold = raw['threshold'];
    if (typeof threshold === 'number' && Number.isFinite(threshold) && threshold > 0) {
      return kind === 'cumulativeSpent'
        ? { kind: 'cumulativeSpent', threshold }
        : { kind: 'cumulativeUses', threshold };
    }
    warn(`${section}.unlock.threshold is invalid (${JSON.stringify(threshold)}); using 1.`);
    return kind === 'cumulativeSpent'
      ? { kind: 'cumulativeSpent', threshold: 1 }
      : { kind: 'cumulativeUses', threshold: 1 };
  }

  warn(`${section}.unlock.kind is invalid (${JSON.stringify(kind)}); using the default unlock.`);
  return fallback ?? { kind: 'sp' };
}

function sanitizeSkill(raw: unknown, index: number, warn: ConfigWarning): SkillDef | null {
  const fallback = DEFAULT_SKILLS[index] ?? null;
  if (!isRecord(raw)) {
    warn(`skills[${index}] is not an object; skipping it.`);
    return null;
  }
  const read = makeReader(warn, `skills[${index}]`);

  /* `id` 沒有預設值：它是對應技能實作的鍵，猜錯等於接錯效果，寧可整條丟掉。
   * `id` has no default: it keys the skill implementation, so a wrong guess wires the wrong effect — the entry is dropped instead. */
  const id = read.string(raw, 'id', '');
  if (id === '') {
    warn(`skills[${index}] has no usable id; skipping it.`);
    return null;
  }

  const targetingRaw = raw.targeting;
  let targeting: SkillTargeting = fallback?.targeting ?? 'immediate';
  if (targetingRaw === 'user_pick' || targetingRaw === 'immediate') {
    targeting = targetingRaw;
  } else if (targetingRaw !== undefined) {
    warn(`skills[${index}].targeting is invalid (${JSON.stringify(targetingRaw)}); using "${targeting}".`);
  }

  const defaultPick = targeting === 'user_pick' ? (fallback?.pickCount ?? 1) : 0;
  const pickCount = read.number(raw, 'pickCount', defaultPick, { min: 0, integer: true });

  const skill: SkillDef = {
    id,
    name: read.string(raw, 'name', fallback?.name ?? id),
    names: sanitizeNames(raw, `skills[${index}]`, warn),
    cost: read.number(raw, 'cost', fallback?.cost ?? 1, { min: 0 }),
    targeting,
    pickCount: targeting === 'immediate' ? 0 : pickCount,
    unlock: sanitizeUnlock(raw.unlock, fallback?.unlock, `skills[${index}]`, warn),
    params: sanitizeParams(raw.params, fallback?.params ?? {}, `skills[${index}]`, warn),
  };

  if ('sortOrder' in raw) {
    const sortOrder = raw.sortOrder;
    if (typeof sortOrder === 'number' && Number.isFinite(sortOrder)) skill.sortOrder = sortOrder;
    else warn(`skills[${index}].sortOrder is invalid (${JSON.stringify(sortOrder)}); using automatic order.`);
  }

  return skill;
}

/**
 * 技能排序：`sortOrder` 覆寫 > 免費／特殊條件技能殿後 > 消耗技力遞增 > 即時技能先於需選取技能。
 * Skill ordering: explicit `sortOrder` wins, then free / condition-gated skills last, then ascending cost, then immediate before user-pick.
 */
function sortSkills(skills: SkillDef[]): SkillDef[] {
  const isSpecial = (skill: SkillDef): number => (skill.unlock.kind === 'sp' ? 0 : 1);

  return [...skills].sort((a, b) => {
    const orderA = a.sortOrder ?? Number.POSITIVE_INFINITY;
    const orderB = b.sortOrder ?? Number.POSITIVE_INFINITY;
    if (orderA !== orderB) return orderA - orderB;
    if (isSpecial(a) !== isSpecial(b)) return isSpecial(a) - isSpecial(b);
    if (a.cost !== b.cost) return a.cost - b.cost;
    return (a.pickCount > 0 ? 1 : 0) - (b.pickCount > 0 ? 1 : 0);
  });
}

function sanitizeSkills(raw: unknown, warn: ConfigWarning): SkillsConfig {
  if (!isRecord(raw)) {
    warn('skills.json could not be read; using the built-in skill table.');
    return { sp: { ...DEFAULT_SP }, skills: sortSkills(DEFAULT_SKILLS.map((skill) => ({ ...skill }))) };
  }

  const sp = sanitizeSp(raw.sp, warn);
  const rawSkills = raw.skills;

  if (!Array.isArray(rawSkills) || rawSkills.length === 0) {
    warn('skills.skills is missing or empty; using the built-in skill table.');
    return { sp, skills: sortSkills(DEFAULT_SKILLS.map((skill) => ({ ...skill }))) };
  }

  const skills = rawSkills
    .map((entry, index) => sanitizeSkill(entry, index, warn))
    .filter((skill): skill is SkillDef => skill !== null);

  if (skills.length === 0) {
    warn('every skills.skills entry was unusable; using the built-in skill table.');
    return { sp, skills: sortSkills(DEFAULT_SKILLS.map((skill) => ({ ...skill }))) };
  }

  return { sp, skills: sortSkills(skills) };
}

function sanitizeContainer(raw: unknown, warn: ConfigWarning): ContainerConfig {
  if (!isRecord(raw)) {
    if (raw !== undefined) warn('container.json could not be read; using defaults.');
    return { ...DEFAULT_CONTAINER };
  }
  const read = makeReader(warn, 'container');
  const aspectMin = read.number(raw, 'aspectMin', DEFAULT_CONTAINER.aspectMin, { min: 0.05, max: 10 });
  const aspectMax = read.number(raw, 'aspectMax', DEFAULT_CONTAINER.aspectMax, { min: 0.05, max: 10 });

  /* 上下限倒過來時只否決這一組，其他欄位照樣沿用作者填的值。
   * An inverted range rejects only these two fields; the rest keep the author's values. */
  const usableRange = aspectMin < aspectMax;
  if (!usableRange) {
    warn(`container aspect range is inverted (${aspectMin} >= ${aspectMax}); using the default range.`);
  }

  return {
    cornerRadius: read.number(raw, 'cornerRadius', DEFAULT_CONTAINER.cornerRadius, { min: 0 }),
    strokeWidth: read.number(raw, 'strokeWidth', DEFAULT_CONTAINER.strokeWidth, { min: 0 }),
    strokeColor: read.string(raw, 'strokeColor', DEFAULT_CONTAINER.strokeColor),
    fill: read.string(raw, 'fill', DEFAULT_CONTAINER.fill),
    topOffset: read.number(raw, 'topOffset', DEFAULT_CONTAINER.topOffset, { min: 0 }),
    spawnGap: read.number(raw, 'spawnGap', DEFAULT_CONTAINER.spawnGap, { min: 0 }),
    dropAboveRim: read.number(raw, 'dropAboveRim', DEFAULT_CONTAINER.dropAboveRim, { min: 0 }),
    overflowAboveRim: read.number(raw, 'overflowAboveRim', DEFAULT_CONTAINER.overflowAboveRim, { min: 0 }),
    floatCeilingBelowRim: read.number(raw, 'floatCeilingBelowRim', DEFAULT_CONTAINER.floatCeilingBelowRim, { min: 0 }),
    bottomOffset: read.number(raw, 'bottomOffset', DEFAULT_CONTAINER.bottomOffset, { min: 0 }),
    leftOffset: read.number(raw, 'leftOffset', DEFAULT_CONTAINER.leftOffset, { min: 0 }),
    rightOffset: read.number(raw, 'rightOffset', DEFAULT_CONTAINER.rightOffset, { min: 0 }),
    aspectMin: usableRange ? aspectMin : DEFAULT_CONTAINER.aspectMin,
    aspectMax: usableRange ? aspectMax : DEFAULT_CONTAINER.aspectMax,
  };
}

function sanitizeBranding(raw: unknown, warn: ConfigWarning): BrandingConfig {
  if (!isRecord(raw)) {
    if (raw !== undefined) warn('branding.json could not be read; using defaults.');
    return { ...DEFAULT_BRANDING };
  }
  const read = makeReader(warn, 'branding');
  return {
    gameName: read.string(raw, 'gameName', DEFAULT_BRANDING.gameName),
    gameNameZh: read.string(raw, 'gameNameZh', DEFAULT_BRANDING.gameNameZh),
    version: read.string(raw, 'version', DEFAULT_BRANDING.version),
    notice: read.string(raw, 'notice', DEFAULT_BRANDING.notice),
    /* 非官方聲明是法定緩衝，不允許被空字串抹掉。
     * The non-official notice is a legal buffer and must not be erased by an empty string. */
    noticeZh: read.string(raw, 'noticeZh', DEFAULT_BRANDING.noticeZh),
    repoUrl: typeof raw.repoUrl === 'string' ? raw.repoUrl : DEFAULT_BRANDING.repoUrl,
  };
}

/**
 * 載入期語意檢查：消耗超過技力上限的技能永遠解鎖不了。
 * Semantic check: a skill costing more than `sp.max` can never be unlocked.
 *
 * 只檢查 `sp` 那一種解鎖：免費／`cumulativeSpent` 技能不看 `sp.max`，否則命運互換（消耗 0）也會被誤報。
 * Only the `sp` kind is checked; free / `cumulativeSpent` skills ignore `sp.max` and must not trip this warning.
 */
function checkSkillUnlockability(skills: SkillsConfig, warn: ConfigWarning): void {
  for (const skill of skills.skills) {
    if (skill.unlock.kind !== 'sp') continue;
    if (skill.cost > skills.sp.max) {
      warn(
        `skill "${skill.id}" costs ${skill.cost} SP but sp.max is ${skills.sp.max}; it can never be unlocked.`,
      );
    }
  }
}

/**
 * 載入期語意檢查：免費／特殊條件技能不該同時收費。
 * Semantic check: a condition-gated skill must not also charge SP.
 *
 * 兩者同時存在時「免費」與「扣費」互相矛盾，所以當成配置錯誤指出來。
 * With both present, "free" and "charges SP" contradict each other, so the combination is reported as a config error.
 */
function checkFreeSkillCost(skills: SkillsConfig, warn: ConfigWarning): void {
  for (const skill of skills.skills) {
    if (skill.unlock.kind === 'sp') continue;
    if (skill.cost > 0) {
      warn(
        `skill "${skill.id}" is gated by ${skill.unlock.kind} but still costs ${skill.cost} SP; it is meant to be free.`,
      );
    }
  }
}

/**
 * 載入期語意檢查：投放點必須高於溢位線。
 * Semantic check: the drop point must sit above the overflow line.
 *
 * 兩者都量自 U 形頂緣上方，所以「投放高度 > 溢位高度」才對；倒過來的話每一顆方團團一出現就越線。
 * Both are measured upward from the rim, so the drop height must exceed the line height; inverted, every dumpling crosses it on spawn.
 */
function checkDropClearsOverflow(container: ContainerConfig, warn: ConfigWarning): void {
  if (container.dropAboveRim <= container.overflowAboveRim) {
    warn(
      `container.dropAboveRim (${container.dropAboveRim}) is not above overflowAboveRim ` +
        `(${container.overflowAboveRim}); dumplings would overshoot from the drop point.`,
    );
  }
}

/* -------------------------------------------------------------------------- *
 * 抓取
 * Fetching
 * -------------------------------------------------------------------------- */

function joinUrl(base: string, path: string): string {
  return `${base.endsWith('/') ? base : `${base}/`}${path}`;
}

/**
 * 抓一份 JSON。任何失敗（網路、狀態碼、HTML 回應、parse 錯誤）都回傳 null，由呼叫端退回預設值 —— 這裡不拋錯。
 * Fetch one JSON file; every failure (network, status, HTML body, parse error) returns null so the caller falls back — never fatal.
 */
async function fetchJson(fetcher: FetchLike, url: string, warn: ConfigWarning): Promise<unknown> {
  let response: Response;
  try {
    response = await fetcher(url);
  } catch (error) {
    warn(`${url} could not be fetched (${String(error)}); using defaults.`);
    return null;
  }

  if (!response.ok) {
    warn(`${url} responded ${response.status}; using defaults.`);
    return null;
  }

  let text: string;
  try {
    text = await response.text();
  } catch (error) {
    warn(`${url} body could not be read (${String(error)}); using defaults.`);
    return null;
  }

  /* SPA fallback 會以 200 回傳 HTML，parse 前先擋掉，否則會被靜默吞掉。
   * A wrong path returns the SPA fallback as HTML with a 200, so it is rejected before parsing; otherwise it is silently swallowed. */
  if (text.trimStart().startsWith('<')) {
    warn(`${url} returned HTML instead of JSON (wrong path or SPA fallback); using defaults.`);
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    warn(`${url} is not valid JSON (${String(error)}); using defaults.`);
    return null;
  }
}

/**
 * 依模式的 `skillIds` 收窄技能清單；沒有名單就原樣回傳。
 * Narrows the skill list to the mode's `skillIds`; with no roster the list is returned untouched.
 */
function restrictSkills(
  levels: LevelsConfig,
  skills: SkillsConfig,
  warn: ConfigWarning,
): SkillsConfig {
  const ids = levels.skillIds;
  if (ids === undefined) return skills;

  const wanted = new Set(ids);
  const kept = skills.skills.filter((skill) => wanted.has(skill.id));

  for (const id of ids) {
    if (!skills.skills.some((skill) => skill.id === id)) {
      warn(`levels.skillIds lists unknown skill "${id}"; ignored.`);
    }
  }

  /* 一個都不認得時退回全部：模式少一個技能還能玩，沒有技能則整列都是空的。 */
  /* Zero matches falls back to every skill: a mode missing one skill still plays, an empty one does not. */
  if (kept.length === 0) {
    warn('levels.skillIds matched no skill; every skill stays available.');

    return skills;
  }

  return { ...skills, skills: kept };
}

/**
 * 載入全部配置：四份檔案並行抓取，各自獨立降級 —— 一份壞掉不影響其他三份。
 * Load every config file: the four fetches run in parallel and degrade independently, so one broken file does not take the rest down.
 */
export async function loadConfig(options: LoadConfigOptions = {}): Promise<AllConfig> {
  const warn: ConfigWarning = options.onWarn ?? ((message: string): void => console.warn(`[config] ${message}`));
  const base = options.baseUrl ?? import.meta.env.BASE_URL;
  const fetcher: FetchLike = options.fetcher ?? ((input: string): Promise<Response> => fetch(input));

  const [levelsRaw, skillsRaw, containerRaw, brandingRaw] = await Promise.all([
    fetchJson(fetcher, joinUrl(base, options.levelsFile ?? DEFAULT_LEVELS_FILE), warn),
    fetchJson(fetcher, joinUrl(base, 'config/skills.json'), warn),
    fetchJson(fetcher, joinUrl(base, 'config/container.json'), warn),
    fetchJson(fetcher, joinUrl(base, 'config/branding.json'), warn),
  ]);

  const levels = sanitizeLevels(levelsRaw, warn);
  const skills = restrictSkills(levels, sanitizeSkills(skillsRaw, warn), warn);
  const container = sanitizeContainer(containerRaw, warn);

  checkSkillUnlockability(skills, warn);
  checkFreeSkillCost(skills, warn);
  checkDropClearsOverflow(container, warn);

  return {
    levels,
    skills,
    container,
    branding: sanitizeBranding(brandingRaw, warn),
  };
}

/**
 * 只載入品牌資訊（選單用）：名稱與非官方聲明，不碰等級表、技能與容器。
 * Loads branding alone (for the menu): the names and the unofficial notice, touching neither the levels, the skills nor the container.
 *
 * 選單不建遊戲，所以不該為了顯示一行聲明而抓三份用不到的配置；路徑仍走同一個 `loadConfig` 的檔案佈局。
 * The menu does not build the game, so it must not fetch three unused configs just to show one line of notice; the path follows the same layout as `loadConfig`.
 */
export async function loadBranding(options: LoadConfigOptions = {}): Promise<BrandingConfig> {
  const warn: ConfigWarning = options.onWarn ?? ((message: string): void => console.warn(`[config] ${message}`));
  const base = options.baseUrl ?? import.meta.env.BASE_URL;
  const fetcher: FetchLike = options.fetcher ?? ((input: string): Promise<Response> => fetch(input));

  const raw = await fetchJson(fetcher, joinUrl(base, 'config/branding.json'), warn);

  return sanitizeBranding(raw, warn);
}

/**
 * 只載入城市遊戲的配置（`config/citybloxx.json`），缺檔或壞欄位逐項退回預設。
 * Loads the city game's config alone (`config/citybloxx.json`), degrading a missing file or bad field to defaults.
 */
export async function loadCityConfig(options: LoadConfigOptions = {}): Promise<CityConfig> {
  const warn: ConfigWarning = options.onWarn ?? ((message: string): void => console.warn(`[config] ${message}`));
  const base = options.baseUrl ?? import.meta.env.BASE_URL;
  const fetcher: FetchLike = options.fetcher ?? ((input: string): Promise<Response> => fetch(input));

  const raw = await fetchJson(fetcher, joinUrl(base, 'config/citybloxx.json'), warn);

  return sanitizeCityConfig(raw, warn);
}
