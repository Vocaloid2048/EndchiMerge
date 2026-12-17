/**
 * 固定擺錘與拋物線投放的測試。
 * Tests for the fixed crane swing and the projectile drop.
 */

import { describe, expect, it } from 'vitest';
import { DEFAULT_CITY_CONFIG } from '../src/city/core/config';
import { advancePhase, cranePose, craneVx, craneX } from '../src/city/core/crane';
import { fallAcceleration, flightAt, landingX } from '../src/city/core/projectile';

const crane = DEFAULT_CITY_CONFIG.crane;

describe('fixed crane swing', () => {
  it('has constant period and amplitude regardless of floor count', () => {
    expect(crane.periodMs).toBe(3200);
    expect(craneX(0, crane)).toBe(crane.centerX);
    expect(craneX(0.25, crane)).toBeCloseTo(crane.centerX + crane.range, 8);
    expect(craneX(0.75, crane)).toBeCloseTo(crane.centerX - crane.range, 8);
    expect(craneVx(0, crane.periodMs, crane)).toBeCloseTo((2 * Math.PI * crane.range) / 3.2, 8);
    expect(craneVx(0.25, crane.periodMs, crane)).toBeCloseTo(0, 8);
  });

  it('advances and wraps the phase continuously', () => {
    expect(advancePhase(0, 600, crane.periodMs)).toBeCloseTo(0.1875, 10);
    expect(advancePhase(0.9, 480, crane.periodMs)).toBeCloseTo(0.05, 10);
    expect(advancePhase(0.5, 0, crane.periodMs)).toBe(0.5);
    expect(advancePhase(0.5, 100, 0)).toBe(0.5);
  });

  it('swings as a pendulum on an arc while the slide stays level', () => {
    const level = cranePose(0.25, crane.periodMs, crane, 'slide');
    expect(level.x).toBeCloseTo(crane.centerX + crane.range, 8);
    expect(level.bobY).toBe(0);
    expect(level.vx).toBeCloseTo(0, 8);

    const centre = cranePose(0, crane.periodMs, crane, 'pendulum');
    const right = cranePose(0.25, crane.periodMs, crane, 'pendulum');
    const left = cranePose(0.75, crane.periodMs, crane, 'pendulum');

    expect(centre.x).toBeCloseTo(crane.centerX, 8);
    expect(centre.bobY).toBe(0);
    expect(centre.vx).toBeGreaterThan(0);
    expect(right.x).toBeCloseTo(crane.centerX + crane.range, 8);
    expect(left.x).toBeCloseTo(crane.centerX - crane.range, 8);
    expect(right.bobY).toBeLessThan(0);
    expect(left.bobY).toBeCloseTo(right.bobY, 10);
    expect(right.vx).toBeCloseTo(0, 8);
  });
});

describe('projectile', () => {
  it('projects the landing point from the inherited horizontal velocity', () => {
    const fallMs = DEFAULT_CITY_CONFIG.block.fallMs;
    expect(landingX(540, 0, fallMs)).toBe(540);
    expect(landingX(540, 300, fallMs)).toBeCloseTo(540 + 300 * 0.18, 10);
    expect(landingX(540, -300, fallMs)).toBeCloseTo(540 - 54, 10);
  });

  it('flies a horizontal line with vertical acceleration and clamps elapsed time', () => {
    const gap = 300;
    const fallMs = 180;
    const accel = fallAcceleration(gap, fallMs);
    const mid = flightAt(100, 0, 200, gap, fallMs, 90);
    const end = flightAt(100, 0, 200, gap, fallMs, 180);

    expect(mid.x).toBeCloseTo(100 + 200 * 0.09, 8);
    expect(mid.y).toBeCloseTo(0.5 * accel * 0.09 * 0.09, 8);
    expect(end.y).toBeCloseTo(gap, 8);
    expect(flightAt(100, 0, 200, gap, fallMs, 999).y).toBe(end.y);
    expect(flightAt(100, 0, 200, gap, fallMs, -5).y).toBe(0);
  });
});
