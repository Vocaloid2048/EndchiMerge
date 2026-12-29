/**
 * 倒塔飛散運動的測試（≤600ms、確定性、拋物線）。
 * Tests for the collapse scatter motion (<=600ms, deterministic, parabolic).
 */

import { describe, expect, it } from 'vitest';
import { DEFAULT_CITY_CONFIG } from '../src/city/core/config';
import { collapsePoseAt, initialVelocity, type CollapseSeed } from '../src/city/core/collapse';

const collapse = DEFAULT_CITY_CONFIG.collapse;

function seed(overrides: Partial<CollapseSeed> = {}): CollapseSeed {
  return { index: 0, heightRatio: 0, x: 540, y: 1400, ...overrides };
}

describe('collapse motion', () => {
  it('is deterministic, follows the direction and lifts higher floors more', () => {
    const a = initialVelocity(seed(), 1, collapse);
    const b = initialVelocity(seed(), 1, collapse);
    const flipped = initialVelocity(seed(), -1, collapse);
    const top = initialVelocity(seed({ index: 4, heightRatio: 1 }), 1, collapse);

    expect(a).toEqual(b);
    expect(a.vx).toBeGreaterThan(0);
    expect(flipped.vx).toBeCloseTo(-a.vx, 10);
    expect(top.vy).toBeLessThan(a.vy);
  });

  it('flies on a parabola and clamps elapsed time to [0, ms]', () => {
    const start = seed({ index: 2, heightRatio: 0.5 });
    const velocity = initialVelocity(start, 1, collapse);
    const pose = collapsePoseAt(start, 1, collapse, 225);

    expect(pose.x).toBeCloseTo(start.x + velocity.vx * 0.225, 8);
    expect(pose.y).toBeCloseTo(start.y + velocity.vy * 0.225 + 0.5 * collapse.gravity * 0.225 * 0.225, 8);
    expect(collapsePoseAt(start, 1, collapse, 0)).toEqual({ x: start.x, y: start.y, angleDeg: 0 });
    expect(collapsePoseAt(start, 1, collapse, collapse.ms + 5000)).toEqual(
      collapsePoseAt(start, 1, collapse, collapse.ms),
    );
  });

  it('ships within the 600ms ceiling', () => {
    expect(collapse.ms).toBeGreaterThan(0);
    expect(collapse.ms).toBeLessThanOrEqual(600);
  });
});
