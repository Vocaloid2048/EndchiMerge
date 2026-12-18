/**
 * 棋盤縮放、錨點縮放與拖曳邊界的測試。
 * Tests for board zoom clamping, anchor zooming and pan limits.
 */

import { describe, expect, it } from 'vitest';
import {
  BOARD_VIEW_RESET,
  BOARD_ZOOM_MAX,
  BOARD_ZOOM_MIN,
  clampPan,
  clampZoom,
  normalizeView,
  panBy,
  zoomAt,
} from '../src/city/ui/boardView';

const SIZE = { width: 800, height: 800 };

describe('clampZoom', () => {
  it('keeps zoom inside 1x–3x and falls back to 1x for bad input', () => {
    expect(clampZoom(0.4)).toBe(BOARD_ZOOM_MIN);
    expect(clampZoom(1)).toBe(1);
    expect(clampZoom(2.2)).toBe(2.2);
    expect(clampZoom(5)).toBe(BOARD_ZOOM_MAX);
    expect(clampZoom(Number.NaN)).toBe(1);
    expect(clampZoom(Number.POSITIVE_INFINITY)).toBe(1);
  });
});

describe('clampPan', () => {
  it('centres the board with zero pan at 1x and clamps overflow at higher zoom', () => {
    expect(clampPan(120, 800, 1)).toBe(0);
    expect(clampPan(-120, 800, 1)).toBe(0);
    expect(clampPan(50, 800, 2)).toBe(0);
    expect(clampPan(-50, 800, 2)).toBe(-50);
    expect(clampPan(-9999, 800, 2)).toBe(-800);
    expect(clampPan(-400, 800, 3)).toBe(-400);
    expect(clampPan(-9999, 800, 3)).toBe(-1600);
  });
});

describe('zoomAt', () => {
  it('keeps the content under the anchor fixed while zooming in', () => {
    const anchorX = 600;
    const anchorY = 200;
    const contentBefore = { x: (anchorX - 0) / 1, y: (anchorY - 0) / 1 };
    const next = zoomAt(BOARD_VIEW_RESET, SIZE, anchorX, anchorY, 2);

    expect(next.zoom).toBe(2);
    expect((anchorX - next.panX) / next.zoom).toBeCloseTo(contentBefore.x, 10);
    expect((anchorY - next.panY) / next.zoom).toBeCloseTo(contentBefore.y, 10);
    expect(next.panX).toBeLessThanOrEqual(0);
    expect(next.panY).toBeLessThanOrEqual(0);
    expect(next.panX).toBeGreaterThanOrEqual(-800);
  });

  it('returns to zero pan when zooming back to 1x', () => {
    const zoomed = zoomAt(BOARD_VIEW_RESET, SIZE, 500, 500, 2.5);
    const back = zoomAt(zoomed, SIZE, 100, 100, 1);
    expect(back).toEqual({ zoom: 1, panX: 0, panY: 0 });
  });

  it('clamps the target zoom and stays anchored near the edge', () => {
    const next = zoomAt(BOARD_VIEW_RESET, SIZE, 0, 0, 99);
    expect(next).toEqual({ zoom: BOARD_ZOOM_MAX, panX: 0, panY: 0 });

    const corner = zoomAt(BOARD_VIEW_RESET, SIZE, 800, 800, 98);
    expect(corner.zoom).toBe(BOARD_ZOOM_MAX);
    expect(corner.panX).toBe(-1600);
    expect(corner.panY).toBe(-1600);
  });
});

describe('panBy / normalizeView', () => {
  it('moves within the overflow bounds and ignores impossible pans at 1x', () => {
    const zoomed = zoomAt(BOARD_VIEW_RESET, SIZE, 400, 400, 2);
    const moved = panBy(zoomed, SIZE, 30, -60);
    expect(moved.panX).toBeCloseTo(zoomed.panX + 30, 10);
    expect(moved.panY).toBeCloseTo(zoomed.panY - 60, 10);

    const clamped = panBy(zoomed, SIZE, 10000, -10000);
    expect(clamped.panX).toBe(0);
    expect(clamped.panY).toBe(-800);

    expect(panBy(BOARD_VIEW_RESET, SIZE, 200, 200)).toEqual(BOARD_VIEW_RESET);
    expect(normalizeView({ zoom: 9, panX: 1, panY: -99999 }, SIZE)).toEqual({
      zoom: 3,
      panX: 0,
      panY: -1600,
    });
  });
});
