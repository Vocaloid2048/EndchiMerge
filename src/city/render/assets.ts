/**
 * 城市角色素材載入：按名冊載入 `public/assets/character/<名>_img.webp`，失敗留佔位不用死圖。
 * City character art: loads `public/assets/character/<name>_img.webp` for the roster and marks failures for placeholders.
 */

export interface CityArtEntry {
  readonly image: HTMLImageElement;
  readonly ok: boolean;
}

export type CityArtMap = ReadonlyMap<string, CityArtEntry>;

export interface CityArtOptions {
  readonly baseUrl?: string;
  readonly onWarn?: (message: string) => void;
}

/**
 * 角色立繪的網址；`baseUrl` 已含部署根路徑。
 * URL for a character's art; `baseUrl` already includes the deployment root.
 */
export function characterArtUrl(name: string, baseUrl: string): string {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${base}assets/character/${encodeURIComponent(name)}_img.webp`;
}

/**
 * 並行載入名冊上的立繪；單張失敗記為不可用，繪製時退回佔位方團團。
 * Loads every roster portrait in parallel; a failed image is marked unusable and drawn as a placeholder block.
 */
export async function loadCityArt(roster: readonly string[], options: CityArtOptions = {}): Promise<CityArtMap> {
  const baseUrl = options.baseUrl ?? import.meta.env.BASE_URL;
  const onWarn = options.onWarn ?? ((message: string): void => console.warn(`[assets] ${message}`));

  const entries = await Promise.all(
    roster.map(async (name): Promise<[string, CityArtEntry]> => {
      const image = new Image();
      image.decoding = 'async';
      const ok = await new Promise<boolean>((resolve): void => {
        image.onload = (): void => resolve(true);
        image.onerror = (): void => resolve(false);
        image.src = characterArtUrl(name, baseUrl);
      });
      if (!ok) onWarn(`character art for ${name} failed to load; using a placeholder.`);
      return [name, { image, ok }];
    }),
  );

  return new Map(entries);
}
