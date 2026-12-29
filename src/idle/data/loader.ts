/**
 * 瀏覽器端配置載入：抓 13 份 `config/idle/*.json` 後交給 `validateIdleConfig` 驗證。
 * Browser config loading: fetches the thirteen `config/idle/*.json` files and runs `validateIdleConfig`.
 */

import { IDLE_CONFIG_FILES, validateIdleConfig, type IdleConfig, type RawIdleFiles } from './config';

export interface LoadIdleConfigOptions {
  readonly baseUrl?: string;
  readonly fetcher?: (input: string) => Promise<Response>;
}

/**
 * 載入並驗證整份掛機配置；任何檔案缺漏、HTTP 失敗或驗證失敗都會拋錯。
 * Loads and validates the whole idle config; missing files, HTTP failures or invalid fields all throw.
 */
export async function loadIdleConfig(options: LoadIdleConfigOptions = {}): Promise<IdleConfig> {
  const base = (options.baseUrl ?? import.meta.env.BASE_URL).replace(/\/?$/, '/');
  const fetcher = options.fetcher ?? ((input: string): Promise<Response> => fetch(input));
  const entries = await Promise.all(
    IDLE_CONFIG_FILES.map(async ({ key, file }): Promise<[keyof RawIdleFiles, unknown]> => {
      const response = await fetcher(`${base}config/idle/${file}`);

      if (!response.ok) throw new Error(`idle config ${file}: HTTP ${String(response.status)}`);

      return [key, (await response.json()) as unknown];
    }),
  );
  const raw = Object.fromEntries(entries) as unknown as RawIdleFiles;

  return validateIdleConfig(raw);
}
