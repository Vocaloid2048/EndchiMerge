/**
 * 掛機配置驗證測試：出貨 JSON 全數通過、關鍵數量與分佈符合設計、壞資料會被拒。
 * Idle config validation tests: shipped JSON passes, key counts/distributions match the design, bad data is rejected.
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { IDLE_CONFIG_FILES, validateIdleConfig, type RawIdleFiles } from '../src/idle/data/config';
import { loadShippedIdleConfig } from './idle.helpers';

function rawShipped(): RawIdleFiles {
  const raw: Record<string, unknown> = {};

  for (const { key, file } of IDLE_CONFIG_FILES) {
    raw[key] = JSON.parse(readFileSync(new URL(`../public/config/idle/${file}`, import.meta.url), 'utf8')) as unknown;
  }

  return raw as unknown as RawIdleFiles;
}

describe('idle shipped config', () => {
  it('loads and validates all thirteen files', () => {
    const config = loadShippedIdleConfig();

    expect(config.attributes.order).toHaveLength(8);
    expect(config.characters.characters).toHaveLength(21);
    expect(config.bosses.bosses).toHaveLength(10);
    expect(config.endlessBosses.bosses).toHaveLength(10);
    expect(config.equipment.weapons).toHaveLength(10);
    expect(config.equipment.accessories).toHaveLength(16);
    expect(config.sets.sets).toHaveLength(4);
    expect(config.tech.nodes).toHaveLength(314);
    expect(config.achievements.achievements).toHaveLength(12);
  });

  it('matches the agreed rarity spread and attribute coverage', () => {
    const config = loadShippedIdleConfig();
    const byRarity = new Map<number, number>();
    const byAttribute = new Map<string, number>();

    for (const character of config.characters.characters) {
      byRarity.set(character.rarity, (byRarity.get(character.rarity) ?? 0) + 1);
      byAttribute.set(character.attribute, (byAttribute.get(character.attribute) ?? 0) + 1);
    }

    expect(byRarity.get(3)).toBe(5);
    expect(byRarity.get(2)).toBe(6);
    expect(byRarity.get(1)).toBe(10);
    for (const attribute of config.attributes.order) {
      const count = byAttribute.get(attribute) ?? 0;
      expect(count).toBeGreaterThanOrEqual(2);
      expect(count).toBeLessThanOrEqual(3);
    }
  });

  it('covers every role and keeps skill references valid', () => {
    const config = loadShippedIdleConfig();
    const skillIds = new Set(config.skills.skills.map((skill) => skill.id));
    const roles = new Set(config.characters.characters.map((character) => character.role));

    expect(roles.size).toBe(5);
    for (const character of config.characters.characters) {
      expect(skillIds.has(character.activeSkillId)).toBe(true);
      expect(skillIds.has(character.ultimateSkillId)).toBe(true);
      expect(character.passive.mods.length).toBeGreaterThan(0);
    }
  });

  it('offers four tech offline-cap nodes totaling 16h (8h → 24h)', () => {
    const config = loadShippedIdleConfig();
    const capNodes = config.tech.nodes.filter((node) => node.effect.stat === 'offlineCapHours');

    expect(capNodes).toHaveLength(4);
    expect(capNodes.reduce((sum, node) => sum + node.effect.value, 0)).toBe(16);
    expect(config.balance.offline.baseCapHours + 16).toBe(config.balance.offline.maxCapHours);
  });
});

describe('idle config rejection', () => {
  it('rejects gacha rates that do not sum to 100', () => {
    const raw = rawShipped();
    const gacha = raw.gacha as { rates: Record<string, number> };
    gacha.rates['1'] = 50;

    expect(() => validateIdleConfig(raw)).toThrow(/gacha\.rates/);
  });

  it('rejects a character pointing at a missing skill', () => {
    const raw = rawShipped();
    const characters = raw.characters as { characters: { activeSkillId: string }[] };
    characters.characters[0]!.activeSkillId = 'missing_skill';

    expect(() => validateIdleConfig(raw)).toThrow(/activeSkillId/);
  });

  it('rejects duplicate character ids', () => {
    const raw = rawShipped();
    const characters = raw.characters as { characters: { id: string }[] };
    characters.characters[1]!.id = characters.characters[0]!.id;

    expect(() => validateIdleConfig(raw)).toThrow(/duplicate character id/);
  });

  it('rejects a gap in boss chapters', () => {
    const raw = rawShipped();
    const bosses = raw.bosses as { bosses: { chapter: number }[] };
    bosses.bosses[4]!.chapter = 99;

    expect(() => validateIdleConfig(raw)).toThrow(/bosses\.bosses/);
  });

  it('rejects an unknown attribute in attributes.json', () => {
    const raw = rawShipped();
    const attributes = raw.attributes as { order: string[] };
    attributes.order[0] = 'water';

    expect(() => validateIdleConfig(raw)).toThrow(/attributes\.order/);
  });

  it('rejects an empty boss pattern', () => {
    const raw = rawShipped();
    const bosses = raw.bosses as { bosses: { pattern: unknown[] }[] };
    bosses.bosses[0]!.pattern = [];

    expect(() => validateIdleConfig(raw)).toThrow(/pattern must not be empty/);
  });
});
