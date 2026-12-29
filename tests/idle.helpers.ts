/**
 * 測試助手：由磁碟讀入 13 份掛機配置並驗證，回傳強型別 `IdleConfig`。
 * Test helper: reads the thirteen idle config files from disk, validates them and returns the typed `IdleConfig`.
 */

import { readFileSync } from 'node:fs';
import { IDLE_CONFIG_FILES, validateIdleConfig, type IdleConfig, type RawIdleFiles } from '../src/idle/data/config';

/** 讀入已出貨的 `public/config/idle/*.json` 並驗證。 / Loads and validates the shipped `public/config/idle/*.json` files. */
export function loadShippedIdleConfig(): IdleConfig {
  const raw: Record<string, unknown> = {};

  for (const { key, file } of IDLE_CONFIG_FILES) {
    raw[key] = JSON.parse(readFileSync(new URL(`../public/config/idle/${file}`, import.meta.url), 'utf8')) as unknown;
  }

  return validateIdleConfig(raw as unknown as RawIdleFiles);
}
