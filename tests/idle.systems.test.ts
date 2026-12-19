/**
 * 系統測試：養成、科技樹、圖鑑、派遣、無盡、二周目。
 * Systems tests: progression, tech tree, compendium, dispatch, endless floors and New Game+.
 */

import { describe, expect, it } from 'vitest';
import { compendiumBonuses, compendiumCompleted, compendiumFragmentReward, type CompendiumContext } from '../src/idle/core/compendium';
import { claimDispatch, emptyDispatchSlots, isDispatchDue, startDispatch, unlockedSlots } from '../src/idle/core/dispatch';
import { endlessBossForFloor, endlessFloorMultiplier, isEndlessBossFloor, rollEndlessDrops } from '../src/idle/core/endless';
import { applyPrestige, canPrestige, prestigeTotals } from '../src/idle/core/prestige';
import {
  ascendItem,
  breakthroughCharacter,
  breakthroughCost,
  characterLevelCost,
  enhanceItem,
  levelCap,
  levelUpCharacter,
} from '../src/idle/core/progression';
import { createRng } from '../src/idle/core/rng';
import { buyNode, isNodeAvailable, techTotals, totalTechCost } from '../src/idle/core/tech';
import type { EquipmentItem, PlayerWallet } from '../src/idle/core/types';
import { loadShippedIdleConfig } from './idle.helpers';

const config = loadShippedIdleConfig();
const balance = config.balance;

function wallet(partial: Partial<PlayerWallet> = {}): PlayerWallet {
  return { gold: 0, exp: 0, essence: 0, techPoints: 0, universalFragments: 0, tickets: 0, ...partial };
}

describe('character progression', () => {
  it('caps levels by breakthrough and scales costs by ten-level tier', () => {
    expect(levelCap(0, balance.growth)).toBe(10);
    expect(levelCap(balance.growth.maxBreakthrough, balance.growth)).toBe(100);
    expect(characterLevelCost(11, balance).gold).toBeGreaterThan(characterLevelCost(10, balance).gold);
    expect(breakthroughCost(2, balance).gold).toBeGreaterThan(breakthroughCost(1, balance).gold);
  });

  it('pays for level-ups and refuses when short on gold, exp or cap', () => {
    const owned = { level: 1, breakthrough: 0, constellation: 0 };
    const cost = characterLevelCost(1, balance);
    expect(levelUpCharacter(owned, wallet({ gold: cost.gold - 1, exp: cost.exp }), balance)).toBeNull();

    const next = levelUpCharacter(owned, wallet({ gold: cost.gold, exp: cost.exp }), balance);
    expect(next?.value.level).toBe(2);
    expect(next?.wallet.gold).toBe(0);
    expect(next?.wallet.exp).toBe(0);

    const capped = { level: 10, breakthrough: 0, constellation: 0 };
    expect(levelUpCharacter(capped, wallet({ gold: 1e12, exp: 1e12 }), balance)).toBeNull();
  });

  it('requires reaching the level cap before a breakthrough', () => {
    const owned = { level: 5, breakthrough: 0, constellation: 0 };
    expect(breakthroughCharacter(owned, wallet({ gold: 1e12, essence: 1e12 }), balance)).toBeNull();

    const atCap = { level: 10, breakthrough: 0, constellation: 0 };
    const cost = breakthroughCost(0, balance);
    const next = breakthroughCharacter(atCap, wallet({ gold: cost.gold, essence: cost.essence }), balance);
    expect(next?.value.breakthrough).toBe(1);
    expect(next?.wallet.gold).toBe(0);
  });

  it('enhances and ascends gear only at the level cap, charging gold and essence', () => {
    const weapon = config.equipment.weapons[0]!;
    const item: EquipmentItem = { uid: 'w', templateId: weapon.id, slot: 'weapon', level: 0, ascension: 0, affix: null };
    const enhanced = enhanceItem(item, wallet({ gold: 1e12 }), balance);
    expect(enhanced?.value.level).toBe(1);
    expect(ascendItem(item, wallet({ gold: 1e12, essence: 1e12 }), balance)).toBeNull();

    const atCap: EquipmentItem = { ...item, level: 10 };
    const ascended = ascendItem(atCap, wallet({ gold: 1e12, essence: 1e12 }), balance);
    expect(ascended?.value.ascension).toBe(1);
  });
});

describe('tech tree', () => {
  it('unlocks tiers in order and rejects unaffordable nodes', () => {
    const first = config.tech.nodes.find((node) => node.branch === 'attack' && node.tier === 1)!;
    const second = config.tech.nodes.find((node) => node.branch === 'attack' && node.tier === 2)!;

    expect(isNodeAvailable({}, second, config.tech)).toBe(false);
    expect(buyNode({}, second.id, 100, config.tech)).toBeNull();
    expect(buyNode({}, first.id, 0, config.tech)).toBeNull();

    const bought = buyNode({}, first.id, first.cost, config.tech);
    expect(bought?.techPoints).toBe(0);
    expect(bought?.state[first.id]).toBe(1);
    expect(isNodeAvailable(bought?.state ?? {}, second, config.tech)).toBe(true);
  });

  it('adds 16h of offline cap and 8% offline bonus when the offline branch is full', () => {
    const state = Object.fromEntries(config.tech.nodes.filter((node) => node.branch === 'offline').map((node) => [node.id, 1]));
    const totals = techTotals(state, config.tech);

    expect(totals.offlineCapHours).toBe(16);
    expect(totals.mods).toContainEqual({ stat: 'offlineBonus', value: 0.08 });
    expect(totalTechCost(config.tech)).toBe(120);
  });
});

describe('compendium', () => {
  const ctx: CompendiumContext = {
    characters: config.characters.characters,
    attributes: config.attributes,
    bossChapters: Object.fromEntries(config.bosses.bosses.map((boss) => [boss.id, boss.chapter])),
    sets: config.sets.sets,
    accessoryTemplates: config.equipment.accessories,
  };

  it('completes eight attribute groups, ten bosses and four accessory sets when everything is collected', () => {
    const state = {
      characters: config.characters.characters.map((entry) => entry.id),
      bosses: config.bosses.bosses.map((entry) => entry.id),
      accessories: config.equipment.accessories.map((entry) => entry.id),
    };
    const completed = compendiumCompleted(state, ctx);
    const bonuses = compendiumBonuses(state, ctx, balance);

    expect(completed.characterGroups).toHaveLength(8);
    expect(completed.accessorySets).toHaveLength(4);
    expect(completed.bossCount).toBe(10);
    expect(bonuses.attributeDamageBonus.flame).toBeCloseTo(balance.compendium.characterGroupDamageBonus);
    expect(bonuses.mods).toContainEqual({ stat: 'atkPct', value: 10 * balance.compendium.chapterBossAtkPct + 4 * balance.compendium.accessorySetFlatBonus });
    expect(compendiumFragmentReward(state, ctx, balance)).toBe(
      8 * balance.compendium.characterGroupFragments + 10 * balance.compendium.chapterBossFragments + 4 * balance.compendium.accessorySetFragments,
    );
  });

  it('grants nothing for an empty collection', () => {
    const bonuses = compendiumBonuses({ characters: [], bosses: [], accessories: [] }, ctx, balance);

    expect(bonuses.mods).toEqual([]);
    expect(bonuses.attributeDamageBonus).toEqual({});
  });
});

describe('dispatch', () => {
  it('unlocks slots by chapter and validates duration, slot and state', () => {
    expect(unlockedSlots(1, config.dispatch)).toBe(1);
    expect(unlockedSlots(5, config.dispatch)).toBe(2);
    expect(unlockedSlots(10, config.dispatch)).toBe(3);

    const slots = emptyDispatchSlots(config.dispatch);
    expect(slots).toHaveLength(3);
    expect(startDispatch(slots, 1, 4, 0, 1, config.dispatch)).toBeNull();
    expect(startDispatch(slots, 0, 3, 0, 1, config.dispatch)).toBeNull();
    expect(startDispatch(slots, 0, 4, 0, 1, config.dispatch)?.[0]?.startedAt).toBe(0);
  });

  it('claims a due slot with chapter-scaled gold, exp and materials', () => {
    const started = startDispatch(emptyDispatchSlots(config.dispatch), 0, 4, 1000, 1, config.dispatch)!;
    expect(isDispatchDue(started[0]!, 1000 + 4 * 3600 * 1000 - 1)).toBe(false);
    const due = 1000 + 4 * 3600 * 1000;
    expect(claimDispatch(started, 0, due - 1, 1, config.dispatch, createRng(1))).toBeNull();

    const claim = claimDispatch(started, 0, due, 3, config.dispatch, createRng(1));
    expect(claim).not.toBeNull();
    expect(claim?.slots[0]?.startedAt).toBeNull();
    expect(claim?.reward.gold).toBe(Math.round(config.dispatch.rewards.goldPerHourBase * 4 * 100));
    expect(claim?.reward.materials).toBe(Math.floor(config.dispatch.rewards.materialPerHour * 4));
    expect(claim?.reward.tickets).toBeLessThanOrEqual(1);
  });
});

describe('endless and New Game+', () => {
  it('starts at 101 and puts a boss every ten floors with ×10 per ten floors', () => {
    expect(isEndlessBossFloor(100, config.stages)).toBe(false);
    expect(isEndlessBossFloor(101, config.stages)).toBe(false);
    expect(isEndlessBossFloor(110, config.stages)).toBe(true);
    expect(endlessFloorMultiplier(110, config.stages) / endlessFloorMultiplier(100, config.stages)).toBeCloseTo(10);
    expect(endlessBossForFloor(110, config.stages, config.endlessBosses).id).toBe(config.endlessBosses.bosses[0]!.id);
    expect(endlessBossForFloor(210, config.stages, config.endlessBosses).id).toBe(config.endlessBosses.bosses[0]!.id);
  });

  it('keeps endless boss drops rare', () => {
    const rng = createRng(77);
    let drops = 0;
    for (let i = 0; i < 2000; i += 1) drops += rollEndlessDrops(rng, balance).shards;
    expect(drops).toBeGreaterThan(0);
    expect(drops).toBeLessThan(60);
  });

  it('opens New Game+ only after stage 100 and resets only the main line', () => {
    const locked = { chapter: 10, stage: 10, highestCleared: 99, endlessFloor: 130, loopCount: 0 };
    expect(canPrestige(locked.highestCleared, balance.prestige)).toBe(false);
    expect(applyPrestige(locked, balance.prestige)).toBeNull();

    const open = { ...locked, highestCleared: 100 };
    expect(canPrestige(open.highestCleared, balance.prestige)).toBe(true);
    expect(applyPrestige(open, balance.prestige)).toEqual({ chapter: 1, stage: 1, highestCleared: 0, endlessFloor: 130, loopCount: 1 });
    const totals = prestigeTotals(1, balance.prestige);
    expect(totals.damageMult).toBeCloseTo(balance.prestige.damageMultPerLoop);
    expect(totals.enemyMult).toBeCloseTo(balance.prestige.enemyMultPerLoop);
    expect(prestigeTotals(0, balance.prestige).damageMult).toBe(1);
  });
});
