/**
 * 掛機本機存檔：localStorage 讀寫、形狀檢查與新檔建立。
 * Idle local save: localStorage read/write, shape check and fresh-save creation.
 */

import { createInitialSave, isIdleSaveShape, normalizeSave, type IdleSave } from '../core/player';
import type { IdleConfig } from '../data/config';

export const IDLE_SAVE_KEY = 'endchimerge:idle-save';

export interface IdleSaveStore {
  /**
   * 讀檔；無檔或壞檔時用 `now` 建新檔。
   * Loads the save; builds a fresh one at `now` when missing or corrupt.
   */
  load(): { save: IdleSave; fresh: boolean };
  write(save: IdleSave): void;
  clear(): void;
}

/**
 * 建立本機存檔層；`storage` 可注入（測試用記憶體版本）。
 * Builds the local save layer; `storage` is injectable for tests.
 */
export function createIdleSaveStore(config: IdleConfig, storage: Storage = window.localStorage, now: () => number = () => Date.now()): IdleSaveStore {
  return {
    load(): { save: IdleSave; fresh: boolean } {
      try {
        const raw = storage.getItem(IDLE_SAVE_KEY);
        if (raw !== null) {
          const parsed: unknown = JSON.parse(raw);
          if (isIdleSaveShape(parsed)) return { save: normalizeSave(parsed), fresh: false };
        }
      } catch {
        /* 壞 JSON 或 storage 被封鎖：當作新檔。 / Bad JSON or blocked storage: treat as fresh. */
      }

      return { save: createInitialSave(config, now()), fresh: true };
    },
    write(save: IdleSave): void {
      try {
        storage.setItem(IDLE_SAVE_KEY, JSON.stringify(save));
      } catch {
        /* 配額不足或私隱模式：遊戲繼續，只是不持久。 / Quota or private mode: keep playing without persistence. */
      }
    },
    clear(): void {
      try {
        storage.removeItem(IDLE_SAVE_KEY);
      } catch {
        /* 同上。 / Same as above. */
      }
    },
  };
}
