/**
 * 城市舞台版面的選擇：寬螢幕走 PC 橫向，手機與直向平板維持直向舞台。
 * Stage layout choice: wide screens use the desktop landscape layout; phones and portrait tablets keep the portrait stage.
 */

import { describe, expect, it } from 'vitest';
import { pickCityLayout } from '../src/city/ui/stage';

describe('pickCityLayout', () => {
  it('uses the desktop layout on wide landscape viewports', () => {
    expect(pickCityLayout(1920, 1080)).toBe('desktop');
    expect(pickCityLayout(1600, 900)).toBe('desktop');
    expect(pickCityLayout(1280, 720)).toBe('desktop');
    expect(pickCityLayout(1024, 768)).toBe('desktop');
  });

  it('keeps the portrait stage on phones, small windows and portrait tablets', () => {
    expect(pickCityLayout(390, 844)).toBe('portrait');
    expect(pickCityLayout(844, 390)).toBe('portrait');
    expect(pickCityLayout(768, 1024)).toBe('portrait');
    expect(pickCityLayout(800, 600)).toBe('portrait');
  });
});
