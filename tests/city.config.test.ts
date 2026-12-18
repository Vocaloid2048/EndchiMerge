/**
 * 城市配置 v2 的載入與驗證測試。
 * Tests for loading and validating the city config v2.
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadCityConfig, type FetchLike } from '../src/core/configLoader';
import { CITY_DEFAULT_ROSTER, DEFAULT_CITY_CONFIG, sanitizeCityConfig } from '../src/city/core/config';

function makeFetcher(files: Record<string, string>): FetchLike {
  return async (input: string): Promise<Response> => {
    const name = input.slice(input.lastIndexOf('/') + 1);
    const body = files[name];
    if (body === undefined) return new Response('', { status: 404 });
    return new Response(body, { status: 200 });
  };
}

function collectWarnings(): { warn: (message: string) => void; messages: string[] } {
  const messages: string[] = [];
  return { warn: (message: string): void => void messages.push(message), messages };
}

const SHIPPED_JSON = readFileSync(new URL('../public/config/citybloxx.json', import.meta.url), 'utf8');

describe('shipped config', () => {
  it('keeps the built-in defaults in sync with public/config/citybloxx.json', () => {
    const { warn, messages } = collectWarnings();
    const parsed = sanitizeCityConfig(JSON.parse(SHIPPED_JSON) as unknown, warn);

    expect(messages).toEqual([]);
    expect(parsed).toEqual(DEFAULT_CITY_CONFIG);
  });

  it('ships five buildings with the agreed unlock thresholds and bases', () => {
    const buildings = DEFAULT_CITY_CONFIG.buildings;

    expect(buildings.map((entry) => entry.id)).toEqual([
      'apartment',
      'residential',
      'mansion',
      'highrise',
      'skyscraper',
    ]);
    expect(buildings.map((entry) => entry.unlockAt)).toEqual([0, 2000, 8000, 20000, 50000]);
    expect(buildings.map((entry) => entry.floors)).toEqual([10, 20, 30, 40, 0]);
    expect(buildings.map((entry) => entry.base)).toEqual([2.2, 2.325, 3.625, 3.425, 3.0]);
    expect(buildings.filter((entry) => entry.endless).map((entry) => entry.id)).toEqual(['skyscraper']);
  });

  it('ships eight ring zones from ×4 down to ×1 and a 300px ground safety pad', () => {
    expect(DEFAULT_CITY_CONFIG.ring.multipliers).toEqual([4, 3.5, 3, 2.5, 2, 1.5, 1]);
    expect(DEFAULT_CITY_CONFIG.ring.floor).toBe(1);
    expect(DEFAULT_CITY_CONFIG.landing.groundSafeHalfWidth).toBe(300);
  });

  it('ships all 21 character names in roster order', () => {
    expect(DEFAULT_CITY_CONFIG.roster).toEqual(CITY_DEFAULT_ROSTER);
    expect(DEFAULT_CITY_CONFIG.roster).toHaveLength(21);
    expect(new Set(DEFAULT_CITY_CONFIG.roster).size).toBe(21);
  });
});

describe('loadCityConfig', () => {
  it('fetches only citybloxx.json and returns the parsed config', async () => {
    const asked: string[] = [];
    const fetcher: FetchLike = async (input: string): Promise<Response> => {
      asked.push(input);
      return new Response(SHIPPED_JSON, { status: 200 });
    };
    const { warn, messages } = collectWarnings();

    const config = await loadCityConfig({ baseUrl: '/base/', fetcher, onWarn: warn });

    expect(asked).toEqual(['/base/config/citybloxx.json']);
    expect(config).toEqual(DEFAULT_CITY_CONFIG);
    expect(messages).toEqual([]);
  });

  it('falls back to every default when the file is missing', async () => {
    const { warn, messages } = collectWarnings();

    const config = await loadCityConfig({ fetcher: makeFetcher({}), onWarn: warn });

    expect(config).toEqual(DEFAULT_CITY_CONFIG);
    expect(messages.some((message) => message.includes('404'))).toBe(true);
  });
});

describe('sanitizeCityConfig', () => {
  it('returns defaults silently for null and warns for a non-object', () => {
    const silent = collectWarnings();
    expect(sanitizeCityConfig(null, silent.warn)).toEqual(DEFAULT_CITY_CONFIG);
    expect(silent.messages).toEqual([]);

    const noisy = collectWarnings();
    expect(sanitizeCityConfig([], noisy.warn)).toEqual(DEFAULT_CITY_CONFIG);
    expect(noisy.messages).toHaveLength(1);
  });

  it('falls back only the invalid field', () => {
    const { warn, messages } = collectWarnings();
    const config = sanitizeCityConfig({ chances: { start: 0 }, block: { fallMs: 180 } }, warn);

    expect(config.chances).toEqual(DEFAULT_CITY_CONFIG.chances);
    expect(config.block.fallMs).toBe(180);
    expect(config.crane).toEqual(DEFAULT_CITY_CONFIG.crane);
    expect(messages.some((message) => message.includes('city.chances.start'))).toBe(true);
  });

  it('accepts valid overrides', () => {
    const { warn, messages } = collectWarnings();
    const config = sanitizeCityConfig(
      {
        board: { size: 16 },
        crane: { periodMs: 1800 },
        chances: { start: 4, maxCap: 6 },
        scoring: { floorExponent: 0.4 },
        roster: ['甲', '乙', '丙', '丁', '戊'],
      },
      warn,
    );

    expect(config.crane.periodMs).toBe(1800);
    expect(config.chances).toEqual({ start: 4, maxCap: 6 });
    expect(config.scoring.floorExponent).toBe(0.4);
    expect(config.roster).toEqual(['甲', '乙', '丙', '丁', '戊']);
    expect(messages).toEqual([]);
  });

  it('rejects out-of-order tolerances, tiny core, short range and bad fall time', () => {
    const unordered = collectWarnings();
    expect(sanitizeCityConfig({ landing: { perfectTol: 60, goodTol: 50, crookedTol: 80 } }, unordered.warn).landing).toEqual(
      DEFAULT_CITY_CONFIG.landing,
    );

    const tinyCore = collectWarnings();
    expect(sanitizeCityConfig({ block: { coreRatio: 0.5 } }, tinyCore.warn).block).toEqual(DEFAULT_CITY_CONFIG.block);
    expect(tinyCore.messages.some((message) => message.includes('core'))).toBe(true);

    const shortRange = collectWarnings();
    expect(sanitizeCityConfig({ crane: { range: 40 } }, shortRange.warn).crane).toEqual(DEFAULT_CITY_CONFIG.crane);

    const fastFall = collectWarnings();
    expect(sanitizeCityConfig({ block: { fallMs: 10 } }, fastFall.warn).block.fallMs).toBe(180);
  });

  it('rejects chance caps below the start, bad exponents and over-long collapse', () => {
    const narrowPad = collectWarnings();
    expect(
      sanitizeCityConfig({ landing: { groundSafeHalfWidth: 60 } }, narrowPad.warn).landing,
    ).toEqual(DEFAULT_CITY_CONFIG.landing);

    const cap = collectWarnings();
    expect(sanitizeCityConfig({ chances: { start: 5, maxCap: 4 } }, cap.warn).chances).toEqual(DEFAULT_CITY_CONFIG.chances);

    const exponent = collectWarnings();
    expect(sanitizeCityConfig({ scoring: { floorExponent: 1.05 } }, exponent.warn).scoring).toEqual(
      DEFAULT_CITY_CONFIG.scoring,
    );

    const collapse = collectWarnings();
    expect(sanitizeCityConfig({ collapse: { ms: 601 } }, collapse.warn).collapse).toEqual(DEFAULT_CITY_CONFIG.collapse);
  });

  it('rejects malformed building tables and bad ring multipliers', () => {
    const buildings = collectWarnings();
    expect(sanitizeCityConfig({ buildings: [] }, buildings.warn).buildings).toEqual(DEFAULT_CITY_CONFIG.buildings);

    const twoEndless = collectWarnings();
    const doubled = DEFAULT_CITY_CONFIG.buildings.map((entry) => ({ ...entry, endless: true }));
    expect(sanitizeCityConfig({ buildings: doubled }, twoEndless.warn).buildings).toEqual(DEFAULT_CITY_CONFIG.buildings);

    const ring = collectWarnings();
    expect(sanitizeCityConfig({ ring: { multipliers: [3, 4] } }, ring.warn).ring).toEqual(DEFAULT_CITY_CONFIG.ring);

    const roster = collectWarnings();
    expect(sanitizeCityConfig({ roster: ['甲', '乙'] }, roster.warn).roster).toEqual(CITY_DEFAULT_ROSTER);
  });
});
