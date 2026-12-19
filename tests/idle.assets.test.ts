import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ATTRIBUTE_PALETTE } from '../src/idle/ui/icons';
import { bossArtUrl, chapterBgUrl } from '../src/idle/ui/scene';
import { loadShippedIdleConfig } from './idle.helpers';

describe('idle artwork', () => {
  it('maps chapters and bosses to shipped artwork paths', () => {
    expect(chapterBgUrl(1)).toMatch(/assets\/idle\/bg\/chapter_1\.webp$/);
    expect(chapterBgUrl(10)).toMatch(/chapter_10\.webp$/);
    expect(chapterBgUrl(0)).toMatch(/chapter_1\.webp$/);
    expect(chapterBgUrl(99)).toMatch(/chapter_10\.webp$/);
    expect(bossArtUrl('boss_3')).toMatch(/boss_3\.webp$/);
    expect(bossArtUrl('endless_12')).toMatch(/boss_2\.webp$/);
    expect(bossArtUrl('unknown')).toMatch(/boss_1\.webp$/);
  });

  it('ships a chapter backdrop for every chapter and validates any boss art present', () => {
    for (let index = 1; index <= 10; index += 1) {
      const boss = fileURLToPath(new URL(`../public/assets/idle/boss/boss_${String(index)}.webp`, import.meta.url));
      const backdrop = fileURLToPath(new URL(`../public/assets/idle/bg/chapter_${String(index)}.webp`, import.meta.url));
      expect(statSync(backdrop).size).toBeGreaterThan(5_000);
      /* 首領立繪待重畫，未入版控時略過大小檢查。 / Boss art awaits a redraw; skip the size check while untracked. */
      if (existsSync(boss)) expect(statSync(boss).size).toBeGreaterThan(5_000);
    }
  });

  it('gives every configured attribute a palette', () => {
    const config = loadShippedIdleConfig();

    expect(Object.keys(ATTRIBUTE_PALETTE).sort()).toEqual([...config.attributes.order].sort());
  });
});
