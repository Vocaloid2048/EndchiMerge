/**
 * 玩家存檔與操作測試：初始檔、隊伍、推關、首領戰與第二章贈角、離線自動結算、抽卡、養成、裝備、科技、圖鑑、派遣、成就、二周目與本機存檔。
 * Player save and operations tests: initial save, team, stage push, boss battles and chapter-2 gifts, offline auto settlement, gacha, progression, gear, tech, compendium, achievements, loops and the local store.
 */

import { describe, expect, it } from 'vitest';
import { createRng } from '../src/idle/core/rng';
import {
  achievementsState,
  ascendEquipment,
  assignTeamSlot,
  breakthroughCharacterOnce,
  buyTechNode,
  challengeBossStage,
  claimAchievement,
  claimCompendium,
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
  quickTeam,
  removeTeamSlot,
  rerollEquipmentAffix,
  setDesignatedChar,
  setRangeChars,
  setTeamSlot,
  settleOffline,
  simulateStageAt,
  squadPower,
  swapTeamSlots,
  unequipItem,
  updateSettings,
  useUniversalOn,
  withHighestCleared,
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

function withOwned(save: IdleSave, ids: readonly string[]): IdleSave {
  const owned = { ...save.ledger.owned };
  for (const id of ids) {
    if (config.characters.characters.some((entry) => entry.id === id) && owned[id] === undefined) {
      owned[id] = { level: 1, breakthrough: 0, constellation: 0 };
    }
  }

  return { ...save, ledger: { ...save.ledger, owned } };
}

function refTeamSave(): IdleSave {
  const owned = withOwned(freshSave(), ['si', 'chenqianyu', 'peilika']);

  return { ...owned, team: ['admin', 'si', 'chenqianyu', 'peilika'] };
}

describe('initial save and stage flow', () => {
  it('starts with only 管理員 deployed, starter gear and 10 tickets', () => {
    const save = freshSave();

    expect(save.version).toBe(1);
    expect(save.team).toEqual(['admin']);
    expect(Object.keys(save.ledger.owned)).toEqual(['admin']);
    expect(save.gifts).toEqual([]);
    expect(save.wallet.tickets).toBe(10);
    expect(save.wallet.gold).toBe(500);
    expect(save.loadouts['admin']?.weapon?.templateId).toBe('w_dawn');
    expect(save.inventory.map((item) => item.templateId)).toEqual(['w_ember', 'w_thunder', 'w_tide', 'acc_ember_head', 'acc_ember_legs']);
    expect(save.settings).toEqual({ speed: 1, autoPush: true, autoBoss: true });
    expect(squadPower(save, config)).toBeGreaterThan(0);
    expect(nextStageInfo(save, config)).toMatchObject({ stage: 1, chapter: 1, boss: false, mainCleared: false });
  });

  function leveledSave(level = 30, breakthrough = 2): IdleSave {
    const base = freshSave();

    return {
      ...base,
      ledger: { ...base.ledger, owned: { ...base.ledger.owned, admin: { level, breakthrough, constellation: 0 } } },
    };
  }

  it('pushes normal stages until the boss stage, then stops', () => {
    let save = leveledSave();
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
    let save = leveledSave();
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

  it('lets the starter solo team clear stages 1–2 and stops by stage 4', () => {
    const save = freshSave();
    expect(simulateStageAt(save, config, 1)?.result.won, 'stage 1').toBe(true);
    expect(simulateStageAt(save, config, 2)?.result.won, 'stage 2').toBe(true);
    expect(simulateStageAt(save, config, 4)?.result.won, 'stage 4').toBe(false);
  });

  it('reports a loss without advancing when the boss is too strong', () => {
    const base: IdleSave = {
      ...freshSave(),
      progress: withHighestCleared(freshSave().progress, 19, config),
    };
    const weak: IdleSave = {
      ...base,
      ledger: { ...base.ledger, owned: { ...base.ledger.owned, admin: { level: 1, breakthrough: 0, constellation: 0 } } },
      team: ['admin'],
      loadouts: { admin: { weapon: null, head: null, body: null, legs: null, boots: null } },
    };
    const outcome = challengeBossStage(weak, config, NOW + 10);

    expect(outcome).not.toBeNull();
    expect(outcome?.won).toBe(false);
    expect(outcome?.save.progress.highestCleared).toBe(19);
    expect(outcome?.reward).toBeNull();
    expect(outcome?.giftedCharIds).toEqual([]);
  });

  it('gifts 佩麗卡 and 陳千語 once on the first chapter 2 clear', () => {
    const base: IdleSave = {
      ...freshSave(),
      progress: withHighestCleared(freshSave().progress, 19, config),
      ledger: { ...freshSave().ledger, owned: { admin: { level: 50, breakthrough: 4, constellation: 5 } } },
    };
    const outcome = challengeBossStage(base, config, NOW);

    expect(outcome?.won).toBe(true);
    expect(outcome?.giftedCharIds).toEqual(['peilika', 'chenqianyu']);
    expect(outcome?.save.gifts).toEqual(['peilika', 'chenqianyu']);
    expect(outcome?.save.ledger.owned['peilika']).toBeDefined();
    expect(outcome?.save.ledger.owned['chenqianyu']).toBeDefined();
    expect(outcome?.save.progress.highestCleared).toBe(20);

    const replay: IdleSave = {
      ...(outcome as NonNullable<typeof outcome>).save,
      progress: withHighestCleared((outcome as NonNullable<typeof outcome>).save.progress, 19, config),
      ledger: {
        ...(outcome as NonNullable<typeof outcome>).save.ledger,
        owned: { ...(outcome as NonNullable<typeof outcome>).save.ledger.owned, admin: { level: 50, breakthrough: 4, constellation: 5 } },
      },
    };
    const again = challengeBossStage(replay, config, NOW);
    expect(again?.won).toBe(true);
    expect(again?.giftedCharIds).toEqual([]);
    expect(again?.save.ledger.owned['peilika']?.constellation).toBe(0);
  });
});

describe('offline settlement', () => {
  it('auto-pushes and auto-challenges the boss by default, then settles once', () => {
    const base = freshSave();
    const save: IdleSave = {
      ...base,
      ledger: { ...base.ledger, owned: { ...base.ledger.owned, admin: { level: 30, breakthrough: 2, constellation: 0 } } },
    };
    const result = settleOffline(save, config, NOW + 2 * HOUR);

    expect(result.summary).not.toBeNull();
    const summary = result.summary;
    if (summary === null) return;
    expect(summary.elapsedSeconds).toBe(2 * 3600);
    expect(summary.capHours).toBe(config.balance.offline.baseCapHours);
    expect(summary.stagesPushed).toBeGreaterThan(9);
    expect(summary.bossesCleared).toBeGreaterThanOrEqual(1);
    expect(summary.highestCleared).toBeGreaterThan(9);
    expect(result.save.progress.highestCleared).toBe(summary.highestCleared);
    expect(result.save.wallet.gold).toBeGreaterThan(save.wallet.gold);
    expect(summary.reward.tickets).toBeGreaterThan(0);
    expect(result.save.lastSeenAt).toBe(NOW + 2 * HOUR);

    const again = settleOffline(result.save, config, NOW + 2 * HOUR);
    expect(again.summary).toBeNull();
  });

  it('stops before the boss when autoBoss is off', () => {
    const base = freshSave();
    const save = updateSettings(
      { ...base, ledger: { ...base.ledger, owned: { ...base.ledger.owned, admin: { level: 30, breakthrough: 2, constellation: 0 } } } },
      { autoBoss: false },
    );
    const result = settleOffline(save, config, NOW + 2 * HOUR);

    expect(result.summary?.bossesCleared).toBe(0);
    expect(result.summary?.stagesPushed).toBe(9);
    expect(result.save.progress.highestCleared).toBe(9);
    expect(result.summary?.farmStage).toBe(9);
  });

  it('only farms when both auto toggles are off', () => {
    const save = updateSettings(freshSave(), { autoPush: false, autoBoss: false });
    const result = settleOffline(save, config, NOW + 2 * HOUR);

    expect(result.summary?.stagesPushed).toBe(0);
    expect(result.summary?.bossesCleared).toBe(0);
    expect(result.save.progress.highestCleared).toBe(0);
    expect(result.summary?.farmStage).toBe(1);
    expect(result.save.wallet.gold).toBeGreaterThan(save.wallet.gold);
  });

  it('still challenges a boss waiting at the boundary when only autoPush is off', () => {
    const base = freshSave();
    const save = updateSettings(
      {
        ...base,
        progress: withHighestCleared(base.progress, 9, config),
        ledger: { ...base.ledger, owned: { ...base.ledger.owned, admin: { level: 30, breakthrough: 2, constellation: 0 } } },
      },
      { autoPush: false, autoBoss: true },
    );
    const result = settleOffline(save, config, NOW + 2 * HOUR);

    expect(result.summary?.bossesCleared).toBe(1);
    expect(result.summary?.stagesPushed).toBe(1);
    expect(result.save.progress.highestCleared).toBe(10);
  });

  it('stops at the boss and farms the previous stage when the boss cannot be beaten', () => {
    const weak: IdleSave = {
      ...updateSettings(freshSave(), { autoBoss: true }),
      progress: withHighestCleared(freshSave().progress, 19, config),
      team: ['admin'],
      loadouts: { admin: { weapon: null, head: null, body: null, legs: null, boots: null } },
    };
    const result = settleOffline(weak, config, NOW + 2 * HOUR);

    expect(result.summary?.bossesCleared).toBe(0);
    expect(result.summary?.stagesPushed).toBe(0);
    expect(result.save.progress.highestCleared).toBe(19);
    expect(result.summary?.farmStage).toBe(19);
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
    expect(result.save.wallet.tickets).toBe(0);
    expect(result.save.gacha.totalPulls).toBe(10);
    expect(result.outcomes.every((outcome) => outcome.characterId !== undefined)).toBe(true);
    expect(result.save.gacha.designatedPulls).toBeLessThanOrEqual(10);
    expect(pullGacha(result.save, config, 'designated', 1, createRng(4))).toBeNull();
  });

  it('grants duplicates as constellations and rejects unaffordable or unconfigured pulls', () => {
    const save = setDesignatedChar(freshSave(), 'si', config);
    if (save === null) throw new Error('designated');
    const owned = withOwned(save, ['si']);
    const rich: IdleSave = { ...owned, wallet: { ...owned.wallet, tickets: 100 } };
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
    const ids = config.characters.characters
      .filter((entry) => entry.id !== 'admin' && entry.rarity >= config.gacha.designatedRarity)
      .slice(0, config.gacha.rangeSize)
      .map((entry) => entry.id);
    expect(setRangeChars(freshSave(), ids.slice(0, 3), config)).toBeNull();
    expect(setRangeChars(freshSave(), [...ids.slice(0, 4), ids[0] as string], config)).toBeNull();
    const save = setRangeChars(freshSave(), ids, config);
    expect(save).not.toBeNull();
    if (save === null) return;
    const result = pullGacha(save, config, 'range', 10, createRng(5));

    expect(result?.outcomes).toHaveLength(10);
    expect(result?.save.gacha.rangeIds).toEqual(ids);
    expect(result?.save.wallet.tickets).toBe(0);
  });
});

describe('roster, team and gear', () => {
  it('levels up and breaks through characters with resources', () => {
    const save = withOwned(freshSave(), ['si']);
    const leveled = levelUpCharacterBy(save, 'si', config, 50);
    expect(leveled?.levels).toBeGreaterThan(0);
    expect(leveled?.save.ledger.owned['si']?.level).toBe((save.ledger.owned['si']?.level ?? 0) + (leveled?.levels ?? 0));
    expect(leveled?.save.wallet.gold).toBeLessThan(save.wallet.gold);

    const capped: IdleSave = {
      ...save,
      wallet: { ...save.wallet, gold: 1e9, exp: 1e9, essence: 1e9 },
      ledger: { ...save.ledger, owned: { ...save.ledger.owned, si: { level: 10, breakthrough: 0, constellation: 0 } } },
    };
    expect(levelUpCharacterBy(capped, 'si', config, 1)).toBeNull();
    const broken = breakthroughCharacterOnce(capped, 'si', config);
    expect(broken?.ledger.owned['si']?.breakthrough).toBe(1);

    const withUniversal: IdleSave = { ...leveled?.save as IdleSave, ledger: { ...(leveled?.save as IdleSave).ledger, universalConstellations: 2 } };
    const upgraded = useUniversalOn(withUniversal, 'si', config);
    expect(upgraded?.ledger.owned['si']?.constellation).toBe(1);
    expect(upgraded?.ledger.universalConstellations).toBe(1);
  });

  it('swaps team slots and rejects unowned characters', () => {
    const save = refTeamSave();
    const swapped = setTeamSlot(save, 0, 'peilika');
    expect(swapped?.team).toContain('peilika');
    expect(swapped?.team).toHaveLength(4);
    expect(swapped?.team).not.toContain('');
    expect(swapped?.team[0]).toBe('peilika');
    expect(swapped?.team[3]).toBe('admin');
    expect(setTeamSlot(save, 0, 'yezhimiao')).toBeNull();
    expect(setTeamSlot(save, 9, 'si')).toBeNull();
  });

  it('keeps the team between one and four, swaps positions and quick-picks the strongest', () => {
    const base = withOwned(freshSave(), ['si', 'chenqianyu', 'peilika', 'yezhimiao']);
    expect(base.team).toEqual(['admin']);
    expect(removeTeamSlot(base, 0)).toBeNull();
    expect(swapTeamSlots(base, 0, 0)).toBeNull();

    let save = base;
    save = assignTeamSlot(save, save.team.length, 'si') as IdleSave;
    save = assignTeamSlot(save, save.team.length, 'chenqianyu') as IdleSave;
    save = assignTeamSlot(save, save.team.length, 'peilika') as IdleSave;
    expect(save.team).toEqual(['admin', 'si', 'chenqianyu', 'peilika']);
    expect(assignTeamSlot(save, 4, 'yezhimiao')).toBeNull();

    const swapped = assignTeamSlot(save, 0, 'peilika');
    expect(swapped?.team).toEqual(['peilika', 'si', 'chenqianyu', 'admin']);
    expect(swapTeamSlots(save, 0, 3)?.team).toEqual(['peilika', 'si', 'chenqianyu', 'admin']);
    const replaced = assignTeamSlot(save, 1, 'yezhimiao');
    expect(replaced?.team).toEqual(['admin', 'yezhimiao', 'chenqianyu', 'peilika']);

    let shrinking = removeTeamSlot(save, 1) as IdleSave;
    expect(shrinking.team).toEqual(['admin', 'chenqianyu', 'peilika']);
    shrinking = removeTeamSlot(shrinking, 2) as IdleSave;
    shrinking = removeTeamSlot(shrinking, 1) as IdleSave;
    expect(shrinking.team).toEqual(['admin']);
    expect(removeTeamSlot(shrinking, 0)).toBeNull();

    const quick = quickTeam(base, config);
    expect(quick.team).toHaveLength(4);
    expect(new Set(quick.team).size).toBe(4);
    expect(quick.team.every((id) => base.ledger.owned[id] !== undefined)).toBe(true);
  });

  it('crafts, equips, unequips, enhances, ascends, rerolls and dismantles gear', () => {
    const rich = withOwned(withMaterials(freshSave(), 100, 100_000), ['peilika']);
    const crafted = craftEquipment(rich, 'acc_tide_body', config);
    expect(crafted).not.toBeNull();
    if (crafted === null) return;
    expect(crafted.save.materials).toBe(70);
    expect(crafted.save.wallet.gold).toBe(100_000 - config.equipment.craft.goldBase);
    expect(crafted.save.compendium.accessories).toContain('acc_tide_body');
    const uid = crafted.item.uid;

    const beforeEquip = crafted.save.inventory.length;
    const equipped = equipItem(crafted.save, 'peilika', uid);
    expect(equipped?.loadouts['peilika']?.body?.uid).toBe(uid);
    expect(equipped?.inventory.length).toBe(beforeEquip - 1);

    const enhanced = enhanceEquipment(equipped as IdleSave, uid, config);
    expect(enhanced?.item.level).toBe(1);
    expect(enhanced?.save.loadouts['peilika']?.body?.level).toBe(1);

    if (enhanced === null) return;
    const withCap: IdleSave = {
      ...enhanced.save,
      wallet: { ...enhanced.save.wallet, essence: 100_000 },
      loadouts: {
        ...enhanced.save.loadouts,
        peilika: { ...(enhanced.save.loadouts['peilika'] as NonNullable<IdleSave['loadouts'][string]>), body: { ...enhanced.item, level: 20 } },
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
    const rich = withOwned(withMaterials(freshSave(), config.equipment.craft.materialBase, 100_000), ['peilika']);
    const starterWeapon = rich.inventory.find((item) => item.templateId === 'w_tide');
    expect(starterWeapon).toBeDefined();
    if (starterWeapon === undefined) return;
    const wearing = equipItem(rich, 'peilika', starterWeapon.uid);
    expect(wearing?.loadouts['peilika']?.weapon?.uid).toBe(starterWeapon.uid);
    const crafted = craftEquipment(wearing as IdleSave, 'w_frost', config);
    expect(crafted).not.toBeNull();
    if (crafted === null) return;
    const uid = crafted.item.uid;
    const swapped = equipItem(crafted.save, 'peilika', uid);

    expect(swapped?.loadouts['peilika']?.weapon?.uid).toBe(uid);
    expect(swapped?.inventory.some((item) => item.templateId === 'w_tide')).toBe(true);
    expect(equipItem(swapped as IdleSave, 'nobody', uid)).toBeNull();
  });
});

describe('tech, compendium, achievements and loops', () => {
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
    expect(Object.keys(looped?.ledger.owned ?? {})).toEqual(['admin']);
    expect(looped?.gifts).toEqual([]);
  });

  it('updates settings immutably', () => {
    const save = freshSave();
    const next = updateSettings(save, { speed: 3, autoPush: false });
    expect(next.settings).toEqual({ speed: 3, autoPush: false, autoBoss: true });
    expect(save.settings).toEqual({ speed: 1, autoPush: true, autoBoss: true });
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

  it('normalizes older saves: default auto toggles, empty gift log and a non-empty owned team', () => {
    const storage = memoryStorage();
    const store = createIdleSaveStore(config, storage, () => NOW);
    const raw = JSON.parse(JSON.stringify(freshSave())) as Record<string, unknown>;
    raw['settings'] = { speed: 2 };
    delete raw['gifts'];
    raw['team'] = [];
    raw['ledger'] = { owned: { si: { level: 3, breakthrough: 0, constellation: 0 } }, shards: {}, universalConstellations: 0 };
    storage.setItem(IDLE_SAVE_KEY, JSON.stringify(raw));

    const loaded = store.load();
    expect(loaded.fresh).toBe(false);
    expect(loaded.save.settings).toEqual({ speed: 2, autoPush: true, autoBoss: true });
    expect(loaded.save.gifts).toEqual([]);
    expect(loaded.save.team).toEqual(['si']);
  });
});
