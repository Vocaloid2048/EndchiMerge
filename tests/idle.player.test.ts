/**
 * 玩家存檔與操作測試：初始檔、推關、首領戰、離線結算、抽卡、養成、裝備、科技、圖鑑、派遣、成就、二周目與本機存檔。
 * Player save and operations tests: initial save, stage push, boss battle, offline settlement, gacha, progression, gear, tech, compendium, dispatch, achievements, loops and the local store.
 */

import { describe, expect, it } from 'vitest';
import { createRng } from '../src/idle/core/rng';
import {
  achievementsState,
  ascendEquipment,
  breakthroughCharacterOnce,
  buyTechNode,
  challengeBossStage,
  claimAchievement,
  claimCompendium,
  claimDispatchAction,
  compendiumSummary,
  craftEquipment,
  createInitialSave,
  dismantleEquipment,
  equipItem,
  enhanceEquipment,
  levelUpCharacterBy,
  nextStageInfo,
  prestigeLoop,
  pullGacha,
  pushNormalStage,
  rerollEquipmentAffix,
  setDesignatedChar,
  setRangeChars,
  setTeamSlot,
  settleOffline,
  squadPower,
  startDispatchAction,
  unequipItem,
  updateSettings,
  useUniversalOn,
  type IdleSave,
} from '../src/idle/core/player';
import { createIdleSaveStore, IDLE_SAVE_KEY } from '../src/idle/save/store';
import { loadShippedIdleConfig } from './idle.helpers';

const config = loadShippedIdleConfig();
const NOW = 1_000_000;
const HOUR = 3600 * 1000;

function freshSave(): IdleSave {
  return createInitialSave(config, NOW);
}

function withMaterials(save: IdleSave, materials: number, gold = save.wallet.gold): IdleSave {
  return { ...save, materials, wallet: { ...save.wallet, gold } };
}

describe('initial save and stage flow', () => {
  it('starts with the reference squad, starter gear and a playable budget', () => {
    const save = freshSave();

    expect(save.version).toBe(1);
    expect(save.team).toEqual(['admin', 'si', 'chenqianyu', 'peilika']);
    expect(Object.keys(save.ledger.owned)).toHaveLength(4);
    expect(save.wallet.tickets).toBe(30);
    expect(save.loadouts['si']?.weapon?.templateId).toBe('w_ember');
    expect(save.loadouts['si']?.head?.templateId).toBe('acc_ember_head');
    expect(squadPower(save, config)).toBeGreaterThan(0);
    expect(nextStageInfo(save, config)).toMatchObject({ stage: 1, chapter: 1, boss: false, mainCleared: false });
  });

  it('pushes normal stages until the boss stage, then stops', () => {
    let save = freshSave();
    const cleared: number[] = [];

    for (let i = 0; i < 12; i += 1) {
      const outcome = pushNormalStage(save, config, NOW + i);
      if (outcome === null) break;
      expect(outcome.won).toBe(true);
      cleared.push(outcome.info.stage);
      save = outcome.save;
    }

    expect(cleared).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(save.progress.highestCleared).toBe(9);
    expect(nextStageInfo(save, config)).toMatchObject({ stage: 10, chapter: 1, boss: true });
    expect(save.wallet.gold).toBeGreaterThan(freshSave().wallet.gold);
    expect(save.wallet.techPoints).toBeGreaterThan(freshSave().wallet.techPoints);
    expect(save.progress.chapter).toBe(1);
    expect(save.progress.stage).toBe(10);
    expect(pushNormalStage(save, config, NOW)).toBeNull();
  });

  it('beats the chapter 1 boss and pays chapter-clear rewards, weapon and drops', () => {
    let save = freshSave();
    for (let i = 0; i < 9; i += 1) save = (pushNormalStage(save, config, NOW) as NonNullable<ReturnType<typeof pushNormalStage>>).save;
    const before = save;
    const outcome = challengeBossStage(save, config, NOW + 10);

    expect(outcome).not.toBeNull();
    if (outcome === null) return;
    expect(outcome.won).toBe(true);
    expect(outcome.chapterFirstClear).toBe(true);
    expect(outcome.weaponTemplateId).toBe(config.equipment.weapons[0]?.id);
    expect(outcome.reward?.tickets).toBeGreaterThanOrEqual(config.balance.drops.chapterClearTickets);
    expect(outcome.save.progress.highestCleared).toBe(10);
    expect(outcome.save.progress.chapter).toBe(2);
    expect(outcome.save.progress.stage).toBe(1);
    expect(outcome.save.compendium.bosses).toContain('boss_1');
    expect(outcome.save.inventory.some((item) => item.templateId === outcome.weaponTemplateId)).toBe(true);
    expect(outcome.save.wallet.tickets).toBeGreaterThan(before.wallet.tickets);
    expect(outcome.save.stats.bestCleared).toBe(10);
    expect(challengeBossStage(outcome.save, config, NOW + 11)).toBeNull();
  });

  it('reports a loss without advancing when the boss is too strong', () => {
    let save = freshSave();
    for (let i = 0; i < 9; i += 1) save = (pushNormalStage(save, config, NOW) as NonNullable<ReturnType<typeof pushNormalStage>>).save;
    const weak: IdleSave = {
      ...save,
      ledger: { ...save.ledger, owned: { ...save.ledger.owned, admin: { level: 1, breakthrough: 0, constellation: 0 } } },
      team: ['admin'],
      loadouts: { admin: { weapon: null, head: null, body: null, legs: null, boots: null } },
    };
    const outcome = challengeBossStage(weak, config, NOW + 10);

    expect(outcome).not.toBeNull();
    expect(outcome?.won).toBe(false);
    expect(outcome?.save.progress.highestCleared).toBe(9);
    expect(outcome?.reward).toBeNull();
  });
});

describe('offline settlement', () => {
  it('rewards elapsed time once, advances normal stages and stops before the boss', () => {
    const save = freshSave();
    const result = settleOffline(save, config, NOW + 2 * HOUR);

    expect(result.summary).not.toBeNull();
    const summary = result.summary;
    if (summary === null) return;
    expect(summary.elapsedSeconds).toBe(2 * 3600);
    expect(summary.capHours).toBe(config.balance.offline.baseCapHours);
    expect(summary.stagesPushed).toBeGreaterThan(0);
    expect(result.save.progress.highestCleared).toBe(summary.highestCleared);
    expect(result.save.progress.highestCleared).toBeLessThanOrEqual(9);
    expect(result.save.wallet.gold).toBeGreaterThan(save.wallet.gold);
    expect(result.save.lastSeenAt).toBe(NOW + 2 * HOUR);

    const again = settleOffline(result.save, config, NOW + 2 * HOUR);
    expect(again.summary).toBeNull();
  });

  it('ignores short absences and clock rollback', () => {
    const save = freshSave();
    expect(settleOffline(save, config, NOW + 30_000).summary).toBeNull();
    const rollback = settleOffline(save, config, NOW - 5000);
    expect(rollback.summary).toBeNull();
    expect(rollback.save.lastSeenAt).toBe(NOW - 5000);
  });

  it('clamps long absences to the tech-raised cap (24h)', () => {
    const offlineNodes = config.tech.nodes.filter((node) => node.effect.stat === 'offlineCapHours');
    const tech = Object.fromEntries(offlineNodes.map((node) => [node.id, 1]));
    const save: IdleSave = { ...freshSave(), tech };
    const result = settleOffline(save, config, NOW + 100 * HOUR);

    expect(result.summary?.capHours).toBe(24);
    expect(result.summary?.cappedSeconds).toBe(24 * 3600);
    expect(result.summary?.elapsedSeconds).toBe(24 * 3600);
  });
});

describe('gacha', () => {
  it('pulls the designated pool, spending tickets and crediting the ledger', () => {
    const save = setDesignatedChar(freshSave(), 'si', config);
    expect(save).not.toBeNull();
    if (save === null) return;
    const result = pullGacha(save, config, 'designated', 10, createRng(3));

    expect(result).not.toBeNull();
    if (result === null) return;
    expect(result.outcomes).toHaveLength(10);
    expect(result.save.wallet.tickets).toBe(20);
    expect(result.save.gacha.totalPulls).toBe(10);
    expect(result.outcomes.every((outcome) => outcome.characterId !== undefined)).toBe(true);
    expect(result.save.gacha.designatedPulls).toBeLessThanOrEqual(10);
  });

  it('grants duplicates as constellations and rejects unaffordable or unconfigured pulls', () => {
    const save = setDesignatedChar(freshSave(), 'si', config);
    if (save === null) throw new Error('designated');
    const rich: IdleSave = { ...save, wallet: { ...save.wallet, tickets: 100 } };
    const result = pullGacha(rich, config, 'designated', 50, createRng(11));
    expect(result).not.toBeNull();
    if (result === null) return;
    expect(result.outcomes.some((outcome) => outcome.characterId === 'si')).toBe(true);
    const si = result.save.ledger.owned['si'];
    expect(si?.constellation ?? 0).toBeGreaterThanOrEqual(1);
    expect(result.save.wallet.tickets).toBe(50);

    expect(pullGacha(freshSave(), config, 'designated', 1, createRng(1))).toBeNull();
    expect(pullGacha(rich, config, 'range', 1, createRng(1))).toBeNull();
    const broke: IdleSave = { ...rich, wallet: { ...rich.wallet, tickets: 2 } };
    expect(pullGacha(broke, config, 'range', 10, createRng(1))).toBeNull();
  });

  it('pulls the range pool after picking exactly five characters', () => {
    const ids = config.characters.characters.slice(0, config.gacha.rangeSize).map((entry) => entry.id);
    expect(setRangeChars(freshSave(), ids.slice(0, 3), config)).toBeNull();
    expect(setRangeChars(freshSave(), [...ids.slice(0, 4), ids[0] as string], config)).toBeNull();
    const save = setRangeChars(freshSave(), ids, config);
    expect(save).not.toBeNull();
    if (save === null) return;
    const result = pullGacha(save, config, 'range', 10, createRng(5));

    expect(result?.outcomes).toHaveLength(10);
    expect(result?.save.gacha.rangeIds).toEqual(ids);
    expect(result?.save.wallet.tickets).toBe(20);
  });
});

describe('roster, team and gear', () => {
  it('levels up and breaks through characters with resources', () => {
    const save = freshSave();
    const leveled = levelUpCharacterBy(save, 'si', config, 50);
    expect(leveled?.levels).toBeGreaterThan(0);
    expect(leveled?.save.ledger.owned['si']?.level).toBe((save.ledger.owned['si']?.level ?? 0) + (leveled?.levels ?? 0));
    expect(leveled?.save.wallet.gold).toBeLessThan(save.wallet.gold);

    const capped: IdleSave = {
      ...freshSave(),
      wallet: { ...freshSave().wallet, gold: 1e9, exp: 1e9, essence: 1e9 },
      ledger: { ...freshSave().ledger, owned: { ...freshSave().ledger.owned, si: { level: 10, breakthrough: 0, constellation: 0 } } },
    };
    expect(levelUpCharacterBy(capped, 'si', config, 1)).toBeNull();
    const broken = breakthroughCharacterOnce(capped, 'si', config);
    expect(broken?.ledger.owned['si']?.breakthrough).toBe(1);

    const withUniversal: IdleSave = { ...save, ledger: { ...save.ledger, universalConstellations: 2 } };
    const upgraded = useUniversalOn(withUniversal, 'si', config);
    expect(upgraded?.ledger.owned['si']?.constellation).toBe(1);
    expect(upgraded?.ledger.universalConstellations).toBe(1);
  });

  it('swaps team slots and rejects unowned characters', () => {
    const save = freshSave();
    const swapped = setTeamSlot(save, 0, 'peilika');
    expect(swapped?.team).toContain('peilika');
    expect(swapped?.team).toHaveLength(4);
    expect(swapped?.team).not.toContain('');
    expect(setTeamSlot(save, 0, 'yezhimiao')).toBeNull();
    expect(setTeamSlot(save, 9, 'si')).toBeNull();
  });

  it('crafts, equips, unequips, enhances, ascends, rerolls and dismantles gear', () => {
    const rich = withMaterials(freshSave(), 100, 100_000);
    const crafted = craftEquipment(rich, 'acc_tide_body', config);
    expect(crafted).not.toBeNull();
    if (crafted === null) return;
    expect(crafted.save.materials).toBe(70);
    expect(crafted.save.wallet.gold).toBe(100_000 - config.equipment.craft.goldBase);
    expect(crafted.save.compendium.accessories).toContain('acc_tide_body');
    const uid = crafted.item.uid;

    const equipped = equipItem(crafted.save, 'peilika', uid);
    expect(equipped?.loadouts['peilika']?.body?.uid).toBe(uid);
    const oldBody = equipped?.inventory.length ?? 0;
    expect(oldBody).toBe(0);

    const enhanced = enhanceEquipment(equipped as IdleSave, uid, config);
    expect(enhanced?.item.level).toBe(1);
    expect(enhanced?.save.loadouts['peilika']?.body?.level).toBe(1);

    if (enhanced === null) return;
    const withCap: IdleSave = {
      ...enhanced.save,
      wallet: { ...enhanced.save.wallet, essence: 100_000 },
      loadouts: {
        ...enhanced.save.loadouts,
        peilika: { ...(enhanced.save.loadouts['peilika'] as NonNullable<IdleSave['loadouts'][string]>), body: { ...enhanced.item, level: 10 } },
      },
    };
    const ascended = ascendEquipment(withCap, uid, config);
    expect(ascended?.item.ascension).toBe(1);

    const rerolled = rerollEquipmentAffix(ascended?.save as IdleSave, uid, config, createRng(9));
    expect(rerolled?.kept).not.toBeNull();
    expect(rerolled?.save.wallet.universalFragments).toBe((ascended?.save as IdleSave).wallet.universalFragments - config.balance.shards.rerollCostFragments);

    const unequipped = unequipItem(rerolled?.save as IdleSave, 'peilika', 'body');
    expect(unequipped?.loadouts['peilika']?.body).toBeNull();
    const dismantled = dismantleEquipment(unequipped as IdleSave, uid, config);
    expect(dismantled?.materials).toBeGreaterThan(0);
    expect(dismantled?.save.inventory.some((item) => item.uid === uid)).toBe(false);
  });

  it('replaces a worn item back into the inventory when equipping another', () => {
    const rich = withMaterials(freshSave(), config.equipment.craft.materialBase, 100_000);
    const crafted = craftEquipment(rich, 'w_frost', config);
    expect(crafted).not.toBeNull();
    if (crafted === null) return;
    const uid = crafted.item.uid;
    const swapped = equipItem(crafted.save, 'peilika', uid);

    expect(swapped?.loadouts['peilika']?.weapon?.uid).toBe(uid);
    expect(swapped?.inventory.some((item) => item.templateId === 'w_tide')).toBe(true);
    expect(equipItem(swapped as IdleSave, 'nobody', uid)).toBeNull();
  });
});

describe('tech, compendium, dispatch, achievements and loops', () => {
  it('buys tech nodes in tier order and rejects locked or unaffordable nodes', () => {
    const save = freshSave();
    expect(buyTechNode(save, 'attack_2', config)).toBeNull();
    const bought = buyTechNode(save, 'attack_1', config);
    expect(bought?.tech['attack_1']).toBe(1);
    expect(bought?.wallet.techPoints).toBe(save.wallet.techPoints - (config.tech.nodes.find((node) => node.id === 'attack_1')?.cost ?? 0));
    const noPoints: IdleSave = { ...save, wallet: { ...save.wallet, techPoints: 0 } };
    expect(buyTechNode(noPoints, 'attack_1', config)).toBeNull();
  });

  it('claims compendium fragments once when groups complete', () => {
    expect(claimCompendium(freshSave(), config)).toBeNull();
    const all: IdleSave = {
      ...freshSave(),
      ledger: { ...freshSave().ledger, owned: Object.fromEntries(config.characters.characters.map((entry) => [entry.id, { level: 1, breakthrough: 0, constellation: 0 }])) },
      compendium: {
        bosses: config.bosses.bosses.map((boss) => boss.id),
        accessories: config.equipment.accessories.map((entry) => entry.id),
        claimedFragments: 0,
      },
    };
    const summary = compendiumSummary(all, config);
    expect(summary.characterGroups).toBe(8);
    expect(summary.bossCount).toBe(10);
    expect(summary.accessorySets).toBe(4);
    const claimed = claimCompendium(all, config);
    expect(claimed?.fragments).toBe(summary.owedFragments);
    expect(claimed?.save.wallet.universalFragments).toBe(all.wallet.universalFragments + summary.owedFragments);
    expect(claimCompendium(claimed?.save as IdleSave, config)).toBeNull();
  });

  it('starts and claims dispatch slots once due, respecting chapter unlocks', () => {
    const save = freshSave();
    expect(startDispatchAction(save, 1, 4, config, NOW)).toBeNull();
    expect(startDispatchAction(save, 0, 3, config, NOW)).toBeNull();
    const started = startDispatchAction(save, 0, 4, config, NOW);
    expect(started?.dispatch[0]?.startedAt).toBe(NOW);
    expect(claimDispatchAction(started as IdleSave, 0, config, NOW + HOUR, createRng(1))).toBeNull();
    const claimed = claimDispatchAction(started as IdleSave, 0, config, NOW + 4 * HOUR, createRng(1));
    expect(claimed).not.toBeNull();
    expect(claimed?.reward.gold).toBeGreaterThan(0);
    expect(claimed?.save.dispatch[0]?.startedAt).toBeNull();
    expect(claimed?.save.wallet.gold).toBe((started as IdleSave).wallet.gold + (claimed?.reward.gold ?? 0));
  });

  it('unlocks achievements, claims their rewards once, and rejects locked ones', () => {
    const fresh = freshSave();
    const locked = achievementsState(fresh, config).find((entry) => entry.def.id === 'tech_full');
    expect(locked?.unlocked).toBe(false);
    expect(claimAchievement(fresh, 'tech_full', config)).toBeNull();

    const maxed: IdleSave = { ...fresh, tech: Object.fromEntries(config.tech.nodes.map((node) => [node.id, 1])) };
    const unlocked = achievementsState(maxed, config).find((entry) => entry.def.id === 'tech_full');
    expect(unlocked?.unlocked).toBe(true);
    const claimed = claimAchievement(maxed, 'tech_full', config);
    expect(claimed?.wallet.universalFragments).toBe(maxed.wallet.universalFragments + (unlocked?.def.reward.universalFragments ?? 0));
    expect(claimAchievement(claimed as IdleSave, 'tech_full', config)).toBeNull();
    expect(achievementsState(claimed as IdleSave, config).find((entry) => entry.def.id === 'tech_full')?.claimed).toBe(true);
  });

  it('opens a loop after stage 100 and resets only main-line progress', () => {
    const base = freshSave();
    expect(prestigeLoop(base, config)).toBeNull();
    const cleared: IdleSave = {
      ...base,
      progress: { chapter: 10, stage: 10, highestCleared: 100, endlessFloor: 130, loopCount: 0 },
      wallet: { ...base.wallet, gold: 99999 },
      stats: { bestCleared: 100 },
    };
    const looped = prestigeLoop(cleared, config);
    expect(looped?.progress).toEqual({ chapter: 1, stage: 1, highestCleared: 0, endlessFloor: 130, loopCount: 1 });
    expect(looped?.wallet.gold).toBe(99999);
    expect(Object.keys(looped?.ledger.owned ?? {})).toHaveLength(4);
  });

  it('updates settings immutably', () => {
    const save = freshSave();
    const next = updateSettings(save, { speed: 3, skipBattle: true });
    expect(next.settings).toEqual({ speed: 3, skipBattle: true });
    expect(save.settings).toEqual({ speed: 1, skipBattle: false });
  });
});

describe('local save store', () => {
  function memoryStorage(): Storage {
    const data = new Map<string, string>();

    return {
      get length(): number {
        return data.size;
      },
      clear: (): void => data.clear(),
      getItem: (key: string): string | null => data.get(key) ?? null,
      key: (index: number): string | null => [...data.keys()][index] ?? null,
      removeItem: (key: string): void => {
        data.delete(key);
      },
      setItem: (key: string, value: string): void => {
        data.set(key, value);
      },
    };
  }

  it('creates a fresh save, round-trips it and survives corrupt data', () => {
    const storage = memoryStorage();
    const store = createIdleSaveStore(config, storage, () => NOW);
    const first = store.load();

    expect(first.fresh).toBe(true);
    expect(first.save.version).toBe(1);
    store.write({ ...first.save, wallet: { ...first.save.wallet, gold: 777 } });
    const second = store.load();
    expect(second.fresh).toBe(false);
    expect(second.save.wallet.gold).toBe(777);

    storage.setItem(IDLE_SAVE_KEY, '{broken');
    expect(store.load().fresh).toBe(true);
    store.write(first.save);
    store.clear();
    expect(storage.getItem(IDLE_SAVE_KEY)).toBeNull();
  });
});
