/**
 * 城市本機儲存（快照與偏好）的測試。
 * Tests for the local city persistence (snapshot and preferences).
 */

import { describe, expect, it } from 'vitest';
import { City } from '../src/city/core/city';
import {
  CITY_PREFS_KEY,
  CITY_STATE_KEY,
  createCityPersistence,
  type CityStorageBackend,
} from '../src/city/core/store';

class FakeStorage implements CityStorageBackend {
  private readonly map = new Map<string, string>();
  failOnWrite = false;

  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.failOnWrite) throw new Error('quota exceeded');
    this.map.set(key, value);
  }

  seed(key: string, value: string): void {
    this.map.set(key, value);
  }
}

describe('createCityPersistence', () => {
  it('uses the dedicated city and prefs keys and round-trips a snapshot', () => {
    const storage = new FakeStorage();
    const persistence = createCityPersistence({ storage });
    const city = new City();
    city.recordAttempt();
    city.addBuilding({
      x: 7,
      y: 7,
      typeId: 'apartment',
      floors: 10,
      accuracySum: 10,
      perfectCount: 10,
      allPerfect: true,
    });
    persistence.saveCity(city.toSnapshot());

    expect(CITY_STATE_KEY).toBe('endchimerge:citybloxx:city');
    expect(CITY_PREFS_KEY).toBe('endchimerge:citybloxx:prefs');
    expect(storage.getItem(CITY_STATE_KEY)).not.toBeNull();

    const reloaded = new City({ snapshot: persistence.loadCity() });
    expect(reloaded.totalPopulation).toBe(1002);
    expect(reloaded.attemptCount).toBe(1);
  });

  it('returns null for missing or corrupt city JSON', () => {
    const storage = new FakeStorage();
    const persistence = createCityPersistence({ storage });

    expect(persistence.loadCity()).toBeNull();
    storage.seed(CITY_STATE_KEY, '{not json');
    expect(persistence.loadCity()).toBeNull();
    storage.seed(CITY_STATE_KEY, '[]');
    expect(persistence.loadCity()).toBeNull();
  });

  it('defaults and validates the aim-preview preference', () => {
    const storage = new FakeStorage();
    const persistence = createCityPersistence({ storage, defaultAimPreview: false });
    expect(persistence.loadPrefs()).toEqual({ aimPreview: false, gameMode: 'new', motion: 'pendulum' });

    persistence.savePrefs({ aimPreview: true, gameMode: 'traditional', motion: 'slide' });
    expect(createCityPersistence({ storage }).loadPrefs()).toEqual({
      aimPreview: true,
      gameMode: 'traditional',
      motion: 'slide',
    });

    storage.seed(CITY_PREFS_KEY, '{"aimPreview":"yes","gameMode":"x","motion":7}');
    expect(persistence.loadPrefs()).toEqual({ aimPreview: false, gameMode: 'new', motion: 'pendulum' });
    storage.seed(CITY_PREFS_KEY, 'broken');
    expect(persistence.loadPrefs()).toEqual({ aimPreview: false, gameMode: 'new', motion: 'pendulum' });
  });

  it('swallows write failures and keeps working in memory-only mode', () => {
    const storage = new FakeStorage();
    storage.failOnWrite = true;
    const persistence = createCityPersistence({ storage });
    expect(() =>
      persistence.savePrefs({ aimPreview: true, gameMode: 'new', motion: 'slide' }),
    ).not.toThrow();
    expect(() => persistence.saveCity(new City().toSnapshot())).not.toThrow();
    expect(persistence.loadPrefs()).toEqual({ aimPreview: false, gameMode: 'new', motion: 'pendulum' });

    const memory = createCityPersistence({ storage: null });
    expect(memory.loadCity()).toBeNull();
    memory.savePrefs({ aimPreview: true, gameMode: 'traditional', motion: 'pendulum' });
    expect(memory.loadPrefs()).toEqual({ aimPreview: true, gameMode: 'traditional', motion: 'pendulum' });
  });
});
