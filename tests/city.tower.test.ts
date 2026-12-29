/**
 * 單棟建造狀態機測試：疊層、機會、固定擺錘、倒塌、三項技能與無盡完工。
 * Tests for the building state machine: stacking, chances, fixed swing, collapse, three skills and endless completion.
 */

import { describe, expect, it } from 'vitest';
import { DEFAULT_CITY_CONFIG } from '../src/city/core/config';
import { TowerSession } from '../src/city/core/tower';
import { dropAt, makeTower } from './city.helpers';

function placePerfect(tower: TowerSession, count: number): void {
  for (let i = 0; i < count; i += 1) expect(dropAt(tower, 0)).toBe(true);
}

describe('TowerSession basics', () => {
  it('stacks ten PERFECT floors and completes an apartment with 1002 population', () => {
    const tower = makeTower();
    const events: string[] = [];
    tower.onEvent((event) => events.push(event.type));

    placePerfect(tower, 10);

    expect(tower.phase).toBe('over');
    expect(tower.endReason).toBe('complete');
    expect(tower.floorCount).toBe(10);
    expect(tower.perfectCount).toBe(10);
    expect(tower.allPerfect).toBe(true);
    expect(tower.population).toBe(1002);
    expect(tower.hasStarted).toBe(true);
    expect(events.filter((type) => type === 'placed')).toHaveLength(10);
    expect(events.at(-1)).toBe('complete');
    expect(tower.drop()).toBe(false);
  });

  it('cycles the four-character group by floor and keeps a fixed swing period', () => {
    const tower = makeTower();
    const seen = new Set<string>();
    const firstPeriod = tower.periodMs;
    for (let i = 0; i < 4; i += 1) {
      seen.add(tower.nextCharacter);
      dropAt(tower, 0);
    }
    expect(seen.size).toBe(4);
    expect(tower.nextCharacter).toBe(tower.floors[0]!.character);
    expect(tower.periodMs).toBe(firstPeriod);
    expect(DEFAULT_CITY_CONFIG.crane.periodMs).toBe(3200);
  });

  it('treats any bottom-floor landing inside the ground safety pad as PERFECT while keeping its landed x', () => {
    for (const offset of [-280, -90, 0, 60, 280]) {
      const tower = makeTower();
      expect(dropAt(tower, offset)).toBe(true);
      expect(tower.floorCount).toBe(1);
      expect(tower.phase).toBe('ready');
      expect(tower.floors[0]!.verdict).toBe('perfect');
      expect(tower.floors[0]!.accuracy).toBe(1);
      expect(Math.abs(tower.floors[0]!.x - (DEFAULT_CITY_CONFIG.crane.centerX + offset))).toBeLessThan(1.6);
      if (offset !== 0) {
        expect(Math.abs(tower.floors[0]!.x - DEFAULT_CITY_CONFIG.crane.centerX)).toBeGreaterThan(0);
      }
      expect(tower.topX).toBe(tower.floors[0]!.x);
      expect(tower.perfectCount).toBe(1);
      expect(tower.allPerfect).toBe(true);
      expect(tower.lean).toBe(0);
      expect(tower.chancesLeft).toBe(3);
    }
  });

  it('accepts upper floors that overlap the lower core even beyond a narrow ground zone', () => {
    const config = {
      ...DEFAULT_CITY_CONFIG,
      landing: { ...DEFAULT_CITY_CONFIG.landing, groundSafeHalfWidth: 100 },
    };
    const tower = makeTower({ config });
    dropAt(tower, 88);
    expect(tower.floorCount).toBe(1);
    expect(Math.abs(tower.floors[0]!.x - (DEFAULT_CITY_CONFIG.crane.centerX + 88))).toBeLessThan(1.6);
    expect(tower.phase).toBe('ready');
    dropAt(tower, 104);
    expect(tower.floors[1]!.verdict).toBe('crooked');
    expect(tower.floors[1]!.x).toBeGreaterThan(
      DEFAULT_CITY_CONFIG.crane.centerX + config.landing.groundSafeHalfWidth,
    );
    expect(tower.floorCount).toBe(2);
    expect(tower.phase).toBe('ready');
  });

  it('counts a bottom floor outside a narrow safety zone as a miss', () => {
    const config = {
      ...DEFAULT_CITY_CONFIG,
      landing: { ...DEFAULT_CITY_CONFIG.landing, groundSafeHalfWidth: 100 },
    };
    const tower = makeTower({ config });
    dropAt(tower, 120);
    expect(tower.floorCount).toBe(0);
    expect(tower.misses).toBe(1);
    expect(tower.chancesLeft).toBe(2);
  });

  it('spends three chances on misses from above and fails on the third', () => {
    const tower = makeTower();
    dropAt(tower, 0);
    expect(tower.floorCount).toBe(1);
    expect(tower.chancesLeft).toBe(3);

    dropAt(tower, 120);
    expect(tower.phase).toBe('ready');
    expect(tower.chancesLeft).toBe(2);
    expect(tower.floorCount).toBe(1);
    dropAt(tower, 120);
    expect(tower.chancesLeft).toBe(1);
    dropAt(tower, 120);
    expect(tower.phase).toBe('over');
    expect(tower.endReason).toBe('miss');
    expect(tower.chancesLeft).toBe(0);
    expect(tower.misses).toBe(3);
    expect(tower.drops).toBe(4);
    expect(tower.hasStarted).toBe(true);
  });

  it('catches edge drops beyond the crooked tolerance while cores still overlap', () => {
    const tower = makeTower({ typeId: 'residential' });
    dropAt(tower, 0);
    dropAt(tower, 95);
    expect(tower.floorCount).toBe(2);
    expect(tower.floors[1]!.verdict).toBe('crooked');
    expect(tower.floors[1]!.accuracy).toBeCloseTo(0.4, 10);
    expect(tower.lean).toBeGreaterThan(0.6);
    expect(tower.phase).toBe('ready');
    expect(tower.misses).toBe(0);
  });

  it('records GOOD and CROOKED accuracy, then collapses after three crooked upper floors', () => {
    const tower = makeTower();
    dropAt(tower, 0);
    dropAt(tower, 30);
    expect(tower.floors[1]!.verdict).toBe('good');
    expect(tower.floors[1]!.accuracy).toBeGreaterThan(0.7);
    expect(tower.floors[1]!.accuracy).toBeLessThan(0.9);
    expect(tower.lean).toBeGreaterThan(0);

    dropAt(tower, 66);
    expect(tower.floors[2]!.verdict).toBe('crooked');
    expect(tower.phase).toBe('ready');
    dropAt(tower, 66);
    expect(tower.phase).toBe('ready');
    dropAt(tower, 66);
    expect(tower.phase).toBe('collapsing');
    expect(tower.collapseDirection).toBe(1);
    expect(tower.lean).toBeGreaterThan(1);

    tower.step(449);
    expect(tower.phase).toBe('collapsing');
    tower.step(1);
    expect(tower.phase).toBe('over');
    expect(tower.endReason).toBe('collapse');
    expect(tower.misses).toBe(0);
  });

  it('splits the live population across floors by accuracy for floor details', () => {
    const tower = makeTower();
    dropAt(tower, 0);
    dropAt(tower, 0);
    dropAt(tower, 66);
    const details = tower.floorDetails;
    expect(details.map((entry) => entry.floor)).toEqual([1, 2, 3]);
    expect(details[2]!.accuracy).toBeLessThan(details[0]!.accuracy);
    expect(details[2]!.residents).toBeLessThan(details[0]!.residents);
    expect(details.reduce((sum, entry) => sum + entry.residents, 0)).toBe(tower.population);
  });

  it('finishes an endless skyscraper manually only after at least one floor', () => {
    const tower = makeTower({ typeId: 'skyscraper' });
    expect(tower.targetFloors).toBe(0);
    expect(tower.complete()).toBe(false);
    dropAt(tower, 0);
    expect(tower.phase).toBe('ready');
    expect(tower.complete()).toBe(true);
    expect(tower.phase).toBe('over');
    expect(tower.endReason).toBe('complete');
    expect(tower.floorCount).toBe(1);
  });
});

describe('TowerSession skills', () => {
  it('grants one skill point every five placed floors only', () => {
    const tower = makeTower({ typeId: 'residential' });
    placePerfect(tower, 4);
    expect(tower.skillPoints).toBe(0);
    dropAt(tower, 120);
    expect(tower.skillPoints).toBe(0);
    placePerfect(tower, 1);
    expect(tower.skillPoints).toBe(1);
    expect(tower.canUseSkill('immune')).toBe(true);
  });

  it('raises the chance cap to 5 and refills with the chance skill', () => {
    const tower = makeTower({ typeId: 'residential' });
    expect(tower.useSkill('chance')).toBe(false);
    placePerfect(tower, 5);
    expect(tower.useSkill('chance')).toBe(true);
    expect(tower.chanceCap).toBe(4);
    expect(tower.chancesLeft).toBe(4);
    expect(tower.skillPoints).toBe(0);

    dropAt(tower, 120);
    expect(tower.chancesLeft).toBe(3);
    placePerfect(tower, 5);
    expect(tower.useSkill('chance')).toBe(true);
    expect(tower.chanceCap).toBe(5);
    expect(tower.chancesLeft).toBe(5);

    placePerfect(tower, 5);
    expect(tower.canUseSkill('chance')).toBe(false);
    dropAt(tower, 120);
    expect(tower.chancesLeft).toBe(4);
    expect(tower.useSkill('chance')).toBe(true);
    expect(tower.chanceCap).toBe(5);
    expect(tower.chancesLeft).toBe(5);
  });

  it('blocks misses and collapse for the immunity window, then restores them', () => {
    const config = {
      ...DEFAULT_CITY_CONFIG,
      skills: { ...DEFAULT_CITY_CONFIG.skills, immuneMs: 60000 },
    };
    const tower: TowerSession = makeTower({ config, typeId: 'residential' });
    placePerfect(tower, 5);
    expect(tower.useSkill('immune')).toBe(true);
    expect(tower.isImmune).toBe(true);

    dropAt(tower, 120);
    dropAt(tower, 120);
    dropAt(tower, 120);
    expect(tower.chancesLeft).toBe(3);
    expect(tower.misses).toBe(3);
    expect(tower.phase).toBe('ready');

    dropAt(tower, 66);
    dropAt(tower, 66);
    dropAt(tower, 66);
    expect(tower.phase).toBe('ready');
    expect(Math.abs(tower.lean)).toBeLessThanOrEqual(0.99);

    tower.step(60000);
    expect(tower.isImmune).toBe(false);
    dropAt(tower, 66);
    expect(tower.phase).toBe('collapsing');
  });

  it('fixes the newest three floors to PERFECT aligned to the fourth, recalculating lean', () => {
    const tower = makeTower({ typeId: 'residential' });
    placePerfect(tower, 2);
    dropAt(tower, 60);
    dropAt(tower, 30);
    dropAt(tower, 25);
    expect(tower.floorCount).toBe(5);
    expect(tower.skillPoints).toBe(1);
    expect(tower.lean).toBeGreaterThan(0.4);
    expect(tower.floors[2]!.verdict).toBe('crooked');

    const anchorX = tower.floors[1]!.x;
    expect(tower.useSkill('fix')).toBe(true);

    for (let i = 2; i < 5; i += 1) {
      expect(tower.floors[i]!.verdict).toBe('perfect');
      expect(tower.floors[i]!.x).toBe(anchorX);
      expect(tower.floors[i]!.distance).toBe(0);
      expect(tower.floors[i]!.accuracy).toBe(1);
    }
    expect(tower.perfectCount).toBe(5);
    expect(tower.allPerfect).toBe(true);
    expect(tower.lean).toBe(0);
    expect(tower.skillPoints).toBe(0);
    expect(tower.canUseSkill('fix')).toBe(false);
  });

  it('anchors the fix skill to an off-centre first floor instead of snapping it to the ground centre', () => {
    const tower = makeTower({ typeId: 'residential' });
    dropAt(tower, 240);
    const groundX = tower.floors[0]!.x;
    expect(groundX).not.toBeCloseTo(DEFAULT_CITY_CONFIG.crane.centerX, 0);
    for (let floor = 2; floor <= 5; floor += 1) dropAt(tower, 0);
    expect(tower.floorCount).toBe(5);
    expect(tower.useSkill('fix')).toBe(true);
    expect(tower.floors[0]!.x).toBe(groundX);
    const anchorX = tower.floors[1]!.x;
    for (let i = 2; i < 5; i += 1) {
      expect(tower.floors[i]!.x).toBe(anchorX);
      expect(tower.floors[i]!.verdict).toBe('perfect');
    }
  });
});

describe('TowerSession modes', () => {
  it('gives traditional mode no skill points or skills and locks the pendulum', () => {
    const tower = makeTower({ mode: 'traditional', motion: 'slide' });
    expect(tower.mode).toBe('traditional');
    expect(tower.skillsEnabled).toBe(false);
    expect(tower.motion).toBe('pendulum');
    expect(tower.setMotion('slide')).toBe(false);

    placePerfect(tower, 5);
    expect(tower.skillPoints).toBe(0);
    expect(tower.canUseSkill('immune')).toBe(false);
    expect(tower.useSkill('immune')).toBe(false);
    expect(tower.phase).toBe('ready');
  });

  it('lets new mode switch freely between pendulum and side-to-side only while ready', () => {
    const tower = makeTower({ mode: 'new', motion: 'pendulum' });
    expect(tower.motion).toBe('pendulum');
    expect(tower.setMotion('pendulum')).toBe(false);

    tower.step(123);
    expect(tower.swingPhase).toBeGreaterThan(0);
    expect(tower.setMotion('slide')).toBe(true);
    expect(tower.motion).toBe('slide');
    expect(tower.swingPhase).toBe(0);

    expect(tower.drop()).toBe(true);
    expect(tower.setMotion('pendulum')).toBe(false);
    tower.step(tower.config.block.fallMs);
    expect(tower.setMotion('pendulum')).toBe(true);
    expect(tower.motion).toBe('pendulum');
  });

  it('keeps pendulum landings and skills working in new mode', () => {
    const tower = makeTower({ mode: 'new', motion: 'pendulum' });
    placePerfect(tower, 5);
    expect(tower.skillPoints).toBe(1);
    expect(tower.useSkill('chance')).toBe(true);
    expect(tower.chanceCap).toBe(4);
  });
});
