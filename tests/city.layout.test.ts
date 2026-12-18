/**
 * 城市舞台版面：直向／桌面版面的選擇門檻與寬舞台棋盤矩形。
 * City stage layout: portrait/desktop selection thresholds and board rects on widened stages.
 */

import { describe, expect, it } from 'vitest';
import { CITY_BOARD_LAYOUTS, cityBoardLayout } from '../src/city/design';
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

describe('cityBoardLayout', () => {
  it('returns the base rects when the stage is not wider than its design width', () => {
    expect(cityBoardLayout('desktop', 1920)).toEqual(CITY_BOARD_LAYOUTS.desktop);
    expect(cityBoardLayout('portrait', 1080)).toEqual(CITY_BOARD_LAYOUTS.portrait);
    expect(cityBoardLayout('desktop')).toEqual(CITY_BOARD_LAYOUTS.desktop);
  });

  it('splits extra desktop width evenly around the centred columns', () => {
    const wide = cityBoardLayout('desktop', 2400);
    expect(wide.top).toEqual({ x: 64, y: 44, width: 2272, height: 96 });
    expect(wide.board.x).toBe(80 + 240);
    expect(wide.stats.x).toBe(1040 + 240);
    expect(wide.card.x).toBe(1040 + 240);
    expect(wide.stats.width).toBe(816);
    expect(wide.card.width).toBe(816);
  });

  it('stretches the portrait side panels and centres the grid on a wider stage', () => {
    const wide = cityBoardLayout('portrait', 1440);
    expect(wide.top).toEqual({ x: 44, y: 44, width: 1352, height: 96 });
    expect(wide.stats).toMatchObject({ x: 44, width: 1352 });
    expect(wide.card).toMatchObject({ x: 44, width: 1352 });
    expect(wide.board).toMatchObject({ x: 240, width: 960, height: 960 });
  });
});
