/**
 * 城市舞台版面：直向／桌面版面的選擇門檻。
 * City stage layout: portrait/desktop selection thresholds.
 */

import { describe, expect, it } from 'vitest';
import { pickCityLayout } from '../src/city/ui/stage';

describe('pickCityLayout', () => {
  it('uses the desktop layout on wide landscape viewports, including relaxed 900px laptops', () => {
    expect(pickCityLayout(1920, 1080)).toBe('desktop');
    expect(pickCityLayout(1600, 900)).toBe('desktop');
    expect(pickCityLayout(1280, 720)).toBe('desktop');
    expect(pickCityLayout(1024, 768)).toBe('desktop');
    expect(pickCityLayout(1024, 600)).toBe('desktop');
    expect(pickCityLayout(960, 600)).toBe('desktop');
    expect(pickCityLayout(900, 600)).toBe('desktop');
  });

  it('keeps the portrait stage on phones, small windows and portrait tablets', () => {
    expect(pickCityLayout(390, 844)).toBe('portrait');
    expect(pickCityLayout(844, 390)).toBe('portrait');
    expect(pickCityLayout(768, 1024)).toBe('portrait');
    expect(pickCityLayout(800, 600)).toBe('portrait');
    expect(pickCityLayout(896, 600)).toBe('portrait');
    expect(pickCityLayout(900, 450)).toBe('portrait');
  });
});
