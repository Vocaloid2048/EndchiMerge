import { statSync } from 'node:fs';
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
    expect(bossArtUrl('boss_1')).toMatch(/assets\/character\/賽希_img\.webp$/);
    expect(bossArtUrl('boss_3')).toMatch(/assets\/character\/湯湯_img\.webp$/);
    expect(bossArtUrl('endless_12')).toMatch(/assets\/character\/艾維文娜_img\.webp$/);
    expect(bossArtUrl('unknown')).toMatch(/assets\/character\/賽希_img\.webp$/);
  });

  it('ships a chapter backdrop for every chapter and an Endchi portrait for every boss', () => {
    for (let index = 1; index <= 10; index += 1) {
      const backdrop = fileURLToPath(new URL(`../public/assets/idle/bg/chapter_${String(index)}.webp`, import.meta.url));
      expect(statSync(backdrop).size).toBeGreaterThan(5_000);
      const bossFile = bossArtUrl(`boss_${String(index)}`).split('/assets/')[1];
      const portrait = fileURLToPath(new URL(`../public/assets/${String(bossFile)}`, import.meta.url));
      expect(statSync(portrait).size).toBeGreaterThan(5_000);
    }
  });

  it('gives every configured attribute a palette', () => {
    const config = loadShippedIdleConfig();

    expect(Object.keys(ATTRIBUTE_PALETTE).sort()).toEqual([...config.attributes.order].sort());
  });
});
