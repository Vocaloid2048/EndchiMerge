/**
 * 城市本機儲存：整座城市的快照與遊戲偏好（預判點輔助）；壞檔退回空值，寫入失敗不拋錯。
 * Local persistence for the city: the whole city snapshot and game preferences (aim preview); corrupt saves fall back and failed writes never throw.
 */

import { STORAGE_PREFIX } from '../../core/constants';
import type { CitySnapshot } from './city';
import {
  DEFAULT_CITY_GAME_MODE,
  DEFAULT_CRANE_MOTION,
  isCityGameMode,
  isCraneMotion,
  type CityGameMode,
  type CraneMotion,
} from './mode';

export const CITY_STATE_KEY = `${STORAGE_PREFIX}:citybloxx:city`;
export const CITY_PREFS_KEY = `${STORAGE_PREFIX}:citybloxx:prefs`;

/** 儲存體的最小介面；`localStorage` 在結構上已滿足。 */
/** The least a storage backend must offer; `localStorage` satisfies it structurally. */
export interface CityStorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface CityPrefs {
  readonly aimPreview: boolean;
  readonly gameMode: CityGameMode;
  readonly motion: CraneMotion;
}

export interface CityStoreOptions {
  /**
   * `undefined` ＝ 用 `localStorage`（不可用時退回記憶體）；`null` ＝ 明確只用記憶體。
   * `undefined` uses `localStorage` (memory when unavailable); `null` means explicitly memory-only.
   */
  storage?: CityStorageBackend | null;
  cityKey?: string;
  prefsKey?: string;
  defaultAimPreview?: boolean;
}

export interface CityPersistence {
  /** 上次存下的城市快照（未經校驗；由 `City` 建構時驗）；沒有或壞 JSON 回 `null`。 */
  /** Last saved city snapshot (unvalidated; `City` validates on construction); `null` when absent or corrupt. */
  loadCity(): unknown | null;
  saveCity(snapshot: CitySnapshot): void;
  loadPrefs(): CityPrefs;
  savePrefs(prefs: CityPrefs): void;
}

function browserStorage(): CityStorageBackend | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function memoryStorage(): CityStorageBackend {
  const cells = new Map<string, string>();
  return {
    getItem: (key): string | null => cells.get(key) ?? null,
    setItem: (key, value): void => {
      cells.set(key, value);
    },
  };
}

function readText(backend: CityStorageBackend, key: string): string | null {
  try {
    return backend.getItem(key);
  } catch {
    return null;
  }
}

function parseJson(text: string | null): unknown {
  if (text === null) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * 建立城市儲存；寫入失敗時記憶體仍是本次 session 的權威。
 * Creates the city persistence; in-memory state stays authoritative for the session when a write fails.
 */
export function createCityPersistence(options: CityStoreOptions = {}): CityPersistence {
  const resolved = options.storage === undefined ? browserStorage() : options.storage;
  const backend = resolved ?? memoryStorage();
  const cityKey = options.cityKey ?? CITY_STATE_KEY;
  const prefsKey = options.prefsKey ?? CITY_PREFS_KEY;
  const defaultAimPreview = options.defaultAimPreview ?? false;

  return {
    loadCity(): unknown | null {
      return parseJson(readText(backend, cityKey));
    },

    saveCity(snapshot: CitySnapshot): void {
      try {
        backend.setItem(cityKey, JSON.stringify(snapshot));
      } catch {
        /* 寫不進儲存體：忽略，記憶體值仍是本次 session 的權威。 */
      }
    },

    loadPrefs(): CityPrefs {
      const parsed = parseJson(readText(backend, prefsKey));
      const defaults: CityPrefs = {
        aimPreview: defaultAimPreview,
        gameMode: DEFAULT_CITY_GAME_MODE,
        motion: DEFAULT_CRANE_MOTION,
      };
      if (parsed === null) return defaults;

      const record = parsed as Record<string, unknown>;
      const aimPreview = record['aimPreview'];
      const gameMode = record['gameMode'];
      const motion = record['motion'];

      return {
        aimPreview: typeof aimPreview === 'boolean' ? aimPreview : defaults.aimPreview,
        gameMode: isCityGameMode(gameMode) ? gameMode : defaults.gameMode,
        motion: isCraneMotion(motion) ? motion : defaults.motion,
      };
    },

    savePrefs(prefs: CityPrefs): void {
      try {
        backend.setItem(
          prefsKey,
          JSON.stringify({
            aimPreview: prefs.aimPreview,
            gameMode: prefs.gameMode,
            motion: prefs.motion,
          }),
        );
      } catch {
        /* 同上：失敗不拋錯。 */
      }
    },
  };
}
