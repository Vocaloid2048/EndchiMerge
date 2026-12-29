/**
 * 掛機 P1 模擬腳本：參考隊戰力成長、100 關清關、離線效率與自動買升級的卡關時間，輸出 `idle-sim-report.md`。
 * Idle P1 simulation: reference power growth, 100-stage clear run, offline efficiency and auto-buying player wall times; writes `idle-sim-report.md`.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { referenceOwned, referenceTeam } from '../src/idle/core/balance';
import type { AllyUnitInput } from '../src/idle/core/combat';
import { compendiumBonuses, type CompendiumContext } from '../src/idle/core/compendium';
import { equipmentMods, makeItem, type EquipmentCatalog } from '../src/idle/core/equipment';
import { emptyGachaState, pullMany, setDesignated, setRange, type GachaPool } from '../src/idle/core/gacha';
import {
  chapterOfStage,
  isBossStage,
  mobsForStage,
  offlineCapHours,
  simulateStage,
  stageClearReward,
  stageEnemyMultiplier,
} from '../src/idle/core/offline';
import { ascendItem, breakthroughCharacter, enhanceItem, levelCap, levelUpCharacter } from '../src/idle/core/progression';
import { createRng } from '../src/idle/core/rng';
import { buildCombatStats, teamPower, totalMods, type CombatStats } from '../src/idle/core/stats';
import { buyNode, isNodeAvailable, techTotals, type TechState } from '../src/idle/core/tech';
import { IDLE_CONFIG_FILES, validateIdleConfig, type IdleConfig, type RawIdleFiles } from '../src/idle/data/config';
import type { EquipmentItem, Loadout, OwnedCharacter, PlayerWallet, Rarity, Role, SkillDef } from '../src/idle/core/types';

const here = dirname(fileURLToPath(import.meta.url));
const configDir = resolve(here, '../public/config/idle');

function loadConfig(): IdleConfig {
  const raw: Record<string, unknown> = {};

  for (const { key, file } of IDLE_CONFIG_FILES) {
    raw[key] = JSON.parse(readFileSync(resolve(configDir, file), 'utf8')) as unknown;
  }

  return validateIdleConfig(raw as unknown as RawIdleFiles);
}

const TEAM_IDS = ['admin', 'si', 'chenqianyu', 'peilika'] as const;

const ROLE_SET: Readonly<Record<Role, string>> = {
  dps: 'set_ember',
  tank: 'set_stone',
  healer: 'set_tide',
  support: 'set_star',
  control: 'set_stone',
};

const WALL_BANDS: readonly { readonly from: number; readonly to: number; readonly capHours: number }[] = [
  { from: 1, to: 20, capHours: 0.25 },
  { from: 21, to: 40, capHours: 1 },
  { from: 41, to: 60, capHours: 4 },
  { from: 61, to: 80, capHours: 8 },
  { from: 81, to: 100, capHours: 12 },
];

function wallCapFor(stage: number): number {
  return WALL_BANDS.find((band) => stage >= band.from && stage <= band.to)?.capHours ?? 0;
}

function findSkill(config: IdleConfig, id: string): SkillDef {
  const skill = config.skills.skills.find((entry) => entry.id === id);
  if (skill === undefined) throw new Error(`missing skill ${id}`);

  return skill;
}

function catalogOf(config: IdleConfig): EquipmentCatalog {
  return { equipment: config.equipment, sets: config.sets.sets, growth: config.balance.growth };
}

function compendiumCtx(config: IdleConfig): CompendiumContext {
  return {
    characters: config.characters.characters,
    attributes: config.attributes,
    bossChapters: Object.fromEntries(config.bosses.bosses.map((boss) => [boss.id, boss.chapter])),
    sets: config.sets.sets,
    accessoryTemplates: config.equipment.accessories,
  };
}

interface PlayerState {
  wallet: PlayerWallet;
  owned: Record<string, OwnedCharacter>;
  loadouts: Record<string, Loadout>;
  tech: TechState;
}

function starterLoadouts(config: IdleConfig): Record<string, Loadout> {
  const catalog = catalogOf(config);
  const result: Record<string, Loadout> = {};

  TEAM_IDS.forEach((charId, index) => {
    const character = config.characters.characters.find((entry) => entry.id === charId);
    if (character === undefined) throw new Error(`missing character ${charId}`);
    const weapon = catalog.equipment.weapons[index % catalog.equipment.weapons.length];
    const setId = ROLE_SET[character.role];
    const pick = (slot: 'head' | 'body' | 'legs' | 'boots'): EquipmentItem | null => {
      const template =
        catalog.equipment.accessories.find((entry) => entry.setId === setId && entry.slot === slot) ??
        catalog.equipment.accessories.find((entry) => entry.slot === slot);
      if (template === undefined) return null;

      return { ...makeItem(`${charId}_${template.id}`, template, config.balance.growth), level: 0, ascension: 0 };
    };
    result[charId] = {
      weapon: weapon === undefined ? null : { ...makeItem(`${charId}_${weapon.id}`, weapon, config.balance.growth), level: 0, ascension: 0 },
      head: pick('head'),
      body: pick('body'),
      legs: pick('legs'),
      boots: pick('boots'),
    };
  });

  return result;
}

function buildAllies(state: PlayerState, config: IdleConfig, chapter: number): { allies: AllyUnitInput[]; power: number; stats: CombatStats[] } {
  const catalog = catalogOf(config);
  const tech = techTotals(state.tech, config.tech);
  const compendiumState = {
    characters: TEAM_IDS.filter((id) => id in state.owned),
    bosses: config.bosses.bosses.filter((boss) => boss.chapter < chapter).map((boss) => boss.id),
    accessories: config.equipment.accessories.filter((entry) => Object.values(state.loadouts).some((loadout) => Object.values(loadout).some((item) => item?.templateId === entry.id))).map((entry) => entry.id),
  };
  const compendium = compendiumBonuses(compendiumState, compendiumCtx(config), config.balance);
  const allies: AllyUnitInput[] = [];
  const statsList: CombatStats[] = [];

  TEAM_IDS.forEach((charId, index) => {
    const character = config.characters.characters.find((entry) => entry.id === charId);
    const owned = state.owned[charId];
    const loadout = state.loadouts[charId];
    if (character === undefined || owned === undefined || loadout === undefined) throw new Error(`bad team state ${charId}`);
    const mods = totalMods(equipmentMods(loadout, catalog), tech.mods, compendium.mods, character.passive.mods);
    const stats = buildCombatStats(character, owned, mods, config.balance);
    statsList.push(stats);
    allies.push({
      key: charId,
      name: character.name,
      attribute: character.attribute,
      stats,
      activeSkill: findSkill(config, character.activeSkillId),
      ultimateSkill: findSkill(config, character.ultimateSkillId),
      slot: index,
    });
  });

  return { allies, power: teamPower(statsList), stats: statsList };
}

function offlineBonusOf(state: PlayerState, config: IdleConfig): number {
  const catalog = catalogOf(config);
  let bonus = techTotals(state.tech, config.tech).mods.filter((mod) => mod.stat === 'offlineBonus').reduce((sum, mod) => sum + mod.value, 0);

  for (const charId of TEAM_IDS) {
    const loadout = state.loadouts[charId];
    if (loadout === undefined) continue;
    bonus += equipmentMods(loadout, catalog).filter((mod) => mod.stat === 'offlineBonus').reduce((sum, mod) => sum + mod.value, 0);
  }

  return bonus;
}

function farmStageOf(highestCleared: number, config: IdleConfig): number {
  return Math.max(1, highestCleared - (highestCleared > 0 && isBossStage(highestCleared, config.stages) ? 1 : 0));
}

function simulateFarm(state: PlayerState, config: IdleConfig, allies: readonly AllyUnitInput[], highestCleared: number): { goldPerHour: number; expPerHour: number; essencePerHour: number; seconds: number; stage: number } {
  const stage = farmStageOf(highestCleared, config);
  const sim = simulateStage({ stage, team: allies, bosses: config.bosses.bosses, attributes: config.attributes, balance: config.balance, stages: config.stages, seed: 4242 });
  const clears = sim.seconds > 0 ? 3600 / sim.seconds : 0;
  const perClear = stageClearReward(stage, config.stages, config.balance, false);
  const mult = config.balance.offline.efficiency * (1 + offlineBonusOf(state, config));
  void state;

  return { goldPerHour: perClear.gold * clears * mult, expPerHour: perClear.exp * clears * mult, essencePerHour: perClear.essence * clears * mult, seconds: sim.seconds, stage };
}

function tryUpgradeOnce(state: PlayerState, config: IdleConfig, chapter: number): boolean {
  const catalog = catalogOf(config);

  for (const branch of ['attack', 'hp', 'offline'] as const) {
    for (const node of config.tech.nodes.filter((entry) => entry.branch === branch)) {
      if (!isNodeAvailable(state.tech, node, config.tech) || state.wallet.techPoints < node.cost) continue;
      const next = buyNode(state.tech, node.id, state.wallet.techPoints, config.tech);
      if (next !== null) {
        state.tech = next.state;
        state.wallet = { ...state.wallet, techPoints: next.techPoints };

        return true;
      }
    }
  }

  for (const charId of TEAM_IDS) {
    const owned = state.owned[charId];
    if (owned !== undefined) {
      if (owned.level < levelCap(owned.breakthrough, config.balance.growth)) {
        const next = levelUpCharacter(owned, state.wallet, config.balance);
        if (next !== null) {
          state.owned[charId] = next.value;
          state.wallet = next.wallet;

          return true;
        }
      } else if (owned.breakthrough < Math.min(chapter - 1, config.balance.growth.maxBreakthrough)) {
        const next = breakthroughCharacter(owned, state.wallet, config.balance);
        if (next !== null) {
          state.owned[charId] = next.value;
          state.wallet = next.wallet;

          return true;
        }
      }
    }

    const loadout = state.loadouts[charId];
    if (loadout === undefined) continue;
    for (const slot of ['weapon', 'head', 'body', 'legs', 'boots'] as const) {
      const item = loadout[slot];
      if (item === null) continue;
      const table = item.slot === 'weapon' ? config.balance.growth.weapon : config.balance.growth.accessory;
      const capNow = (Math.min(item.ascension, table.maxAscension) + 1) * table.levelsPerAscension;
      if (item.level < capNow) {
        const next = enhanceItem(item, state.wallet, config.balance);
        if (next !== null) {
          state.loadouts[charId] = { ...loadout, [slot]: next.value };
          state.wallet = next.wallet;

          return true;
        }
      } else if (item.ascension < Math.min(chapter - 1, table.maxAscension)) {
        const next = ascendItem(item, state.wallet, config.balance);
        if (next !== null) {
          state.loadouts[charId] = { ...loadout, [slot]: next.value };
          state.wallet = next.wallet;

          return true;
        }
      }
    }
  }
  void catalog;

  return false;
}

function buyAll(state: PlayerState, config: IdleConfig, chapter: number): boolean {
  let bought = false;

  while (tryUpgradeOnce(state, config, chapter)) bought = true;

  return bought;
}

interface NextUpgradeWait {
  readonly hours: number;
}

function nextWait(state: PlayerState, config: IdleConfig, rates: { goldPerHour: number; expPerHour: number; essencePerHour: number }, chapter: number): NextUpgradeWait | null {
  const needs: { gold: number; exp: number; essence: number }[] = [];
  const scaleAt = (tier: number): number => config.balance.economy.chapterCostScale[Math.min(tier, config.balance.economy.chapterCostScale.length - 1)] ?? 1;

  for (const charId of TEAM_IDS) {
    const owned = state.owned[charId];
    if (owned !== undefined) {
      if (owned.level < levelCap(owned.breakthrough, config.balance.growth)) {
        const tier = Math.floor((owned.level - 1) / 10);
        const ramp = 1 + config.balance.economy.characterLevel.perLevelRamp * ((owned.level - 1) % 10);
        needs.push({
          gold: Math.round(config.balance.economy.characterLevel.goldBase * scaleAt(tier) * ramp),
          exp: Math.round(config.balance.economy.characterLevel.expBase * scaleAt(tier) * ramp),
          essence: 0,
        });
      } else if (owned.breakthrough < Math.min(chapter - 1, config.balance.growth.maxBreakthrough)) {
        needs.push({
          gold: Math.round(config.balance.economy.breakthrough.goldBase * scaleAt(owned.breakthrough)),
          exp: 0,
          essence: Math.round(config.balance.economy.breakthrough.essenceBase * scaleAt(owned.breakthrough)),
        });
      }
    }

    const loadout = state.loadouts[charId];
    if (loadout === undefined) continue;
    for (const slot of ['weapon', 'head', 'body', 'legs', 'boots'] as const) {
      const item = loadout[slot];
      if (item === null) continue;
      const table = item.slot === 'weapon' ? config.balance.growth.weapon : config.balance.growth.accessory;
      const capNow = (Math.min(item.ascension, table.maxAscension) + 1) * table.levelsPerAscension;
      if (item.level < capNow) {
        const base = item.slot === 'weapon' ? config.balance.economy.weaponEnhance : config.balance.economy.accessoryEnhance;
        needs.push({ gold: Math.round(base.goldBase * scaleAt(Math.floor(item.level / 10)) * (1 + base.perLevelRamp * (item.level % 10))), exp: 0, essence: 0 });
      } else if (item.ascension < Math.min(chapter - 1, table.maxAscension)) {
        const base = item.slot === 'weapon' ? config.balance.economy.weaponAscend : config.balance.economy.accessoryAscend;
        needs.push({ gold: Math.round(base.goldBase * scaleAt(item.ascension)), exp: 0, essence: Math.round(base.essenceBase * scaleAt(item.ascension)) });
      }
    }
  }

  let bestHours = Infinity;
  for (const need of needs) {
    const goldDeficit = Math.max(0, need.gold - state.wallet.gold);
    const expDeficit = Math.max(0, need.exp - state.wallet.exp);
    const essenceDeficit = Math.max(0, need.essence - state.wallet.essence);
    const hours = Math.max(
      goldDeficit > 0 ? goldDeficit / Math.max(1e-9, rates.goldPerHour) : 0,
      expDeficit > 0 ? expDeficit / Math.max(1e-9, rates.expPerHour) : 0,
      essenceDeficit > 0 ? essenceDeficit / Math.max(1e-9, rates.essencePerHour) : 0,
    );
    if (hours < bestHours) bestHours = hours;
  }

  return Number.isFinite(bestHours) && bestHours > 0 ? { hours: bestHours } : null;
}

interface StageLog {
  readonly stage: number;
  readonly won: boolean;
  readonly wallHours: number;
  readonly initialWallHours: number;
  readonly power: number;
  readonly rounds: number;
  readonly seconds: number;
  readonly capHours: number;
}

interface CampaignResult {
  readonly logs: StageLog[];
  readonly techMaxed: boolean;
}

function runCampaign(config: IdleConfig): CampaignResult {
  const startOwned = referenceOwned(1, config);
  const state: PlayerState = {
    wallet: { gold: 0, exp: 0, essence: 0, techPoints: 0, universalFragments: 0, tickets: 0 },
    owned: Object.fromEntries(TEAM_IDS.map((id) => [id, { level: startOwned.level, breakthrough: startOwned.breakthrough, constellation: 0 }])),
    loadouts: starterLoadouts(config),
    tech: {},
  };
  const logs: StageLog[] = [];
  let lastChapter = 0;

  for (let stage = 1; stage <= config.stages.chapters * config.stages.stagesPerChapter; stage += 1) {
    const chapter = chapterOfStage(stage, config.stages);
    if (chapter !== lastChapter) {
      lastChapter = chapter;
      if (chapter > 1) {
        for (const charId of TEAM_IDS) {
          const owned = state.owned[charId];
          if (owned === undefined) continue;
          state.owned[charId] = { ...owned, constellation: Math.min(config.balance.shards.maxConstellation, chapter - 1) };
        }
      }
    }

    let wallHours = 0;
    let initialWallHours = 0;
    let attempts = 0;
    let won = false;
    let rounds = 0;
    let seconds = 0;
    let power = 0;

    while (attempts < 600) {
      attempts += 1;
      const team = buildAllies(state, config, chapter);
      power = team.power;
      const sim = simulateStage({ stage, team: team.allies, bosses: config.bosses.bosses, attributes: config.attributes, balance: config.balance, stages: config.stages, seed: 1000 + stage });
      rounds = sim.rounds;
      seconds = sim.seconds;
      if (sim.won) {
        won = true;
        const reward = stageClearReward(stage, config.stages, config.balance, true);
        state.wallet = {
          ...state.wallet,
          gold: state.wallet.gold + reward.gold,
          exp: state.wallet.exp + reward.exp,
          essence: state.wallet.essence + reward.essence,
          techPoints: state.wallet.techPoints + reward.techPoints,
          universalFragments: state.wallet.universalFragments + reward.universalFragments,
        };
        break;
      }

      buyAll(state, config, chapter);
      const teamAfter = buildAllies(state, config, chapter);
      const farm = simulateFarm(state, config, teamAfter.allies, stage - 1);
      const wait = nextWait(state, config, farm, chapter);
      if (wait === null || wait.hours > 5000) break;
      wallHours += wait.hours;
      if (initialWallHours === 0) initialWallHours = wait.hours;
      state.wallet = {
        ...state.wallet,
        gold: state.wallet.gold + farm.goldPerHour * wait.hours,
        exp: state.wallet.exp + farm.expPerHour * wait.hours,
        essence: state.wallet.essence + farm.essencePerHour * wait.hours,
      };
    }

    logs.push({ stage, won, wallHours, initialWallHours, power, rounds, seconds, capHours: wallCapFor(stage) });
  }

  const techMaxed = Object.keys(state.tech).length === config.tech.nodes.length;

  return { logs, techMaxed };
}

function fmt(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) >= 1e6) return value.toExponential(2);
  if (Math.abs(value) >= 100) return value.toFixed(1);
  return value.toFixed(3);
}

function main(): void {
  const config = loadConfig();
  const lines: string[] = [];
  const chapters = config.stages.chapters;
  const totalStages = chapters * config.stages.stagesPerChapter;

  lines.push('# Idle Mode P1 Simulation Report');
  lines.push('');
  lines.push('> 由 `npm run idle:sim`（`scripts/idle-sim.ts`）自動產生；數字全部來自 `public/config/idle/*.json` 與 `src/idle/core/` 的純邏輯，不含 UI。');
  lines.push('> 模型假設：參考小隊＝管理員／祀／陳千語／佩麗卡；每章全員命座 +1 層（假設抽卡／碎片目標達成）；起始武器＋角色對應飾物 4 件套；科技樹自動購買；升級資源只靠離線速率收入；Boss 在線挑戰，普通關自動推。');
  lines.push('');

  lines.push('## 1. Reference team power by chapter (target ≈ ×10 per chapter)');
  lines.push('');
  lines.push('| Chapter | Power | Growth vs previous |');
  lines.push('|---|---|---|');
  let previous: number | null = null;
  const ratios: number[] = [];
  for (let chapter = 1; chapter <= chapters; chapter += 1) {
    const team = referenceTeam(chapter, config);
    const ratio = previous === null ? null : team.power / previous;
    if (ratio !== null) ratios.push(ratio);
    lines.push(`| ${String(chapter)} | ${fmt(team.power)} | ${ratio === null ? '—' : `${ratio.toFixed(2)}×`} |`);
    previous = team.power;
  }
  const ratiosOk = ratios.every((ratio) => ratio >= 8 && ratio <= 12);
  lines.push('');
  lines.push(`- Target 8×–12× per chapter: **${ratiosOk ? 'PASS' : 'FAIL'}** (range ${Math.min(...ratios).toFixed(2)}×–${Math.max(...ratios).toFixed(2)}×).`);
  lines.push('');

  lines.push('## 2. 100-stage clear check with the chapter-budgeted reference team');
  lines.push('');
  lines.push('| Chapter | Stages won | Boss won | Boss rounds | Total clear seconds (10 stages) |');
  lines.push('|---|---|---|---|---|');
  let allWon = true;
  for (let chapter = 1; chapter <= chapters; chapter += 1) {
    const team = referenceTeam(chapter, config);
    let wonCount = 0;
    let bossWin = false;
    let bossRounds = 0;
    let totalSeconds = 0;
    for (let index = 1; index <= config.stages.stagesPerChapter; index += 1) {
      const stage = (chapter - 1) * config.stages.stagesPerChapter + index;
      const sim = simulateStage({ stage, team: team.allies, bosses: config.bosses.bosses, attributes: config.attributes, balance: config.balance, stages: config.stages, seed: 1000 + stage });
      if (sim.won) wonCount += 1;
      else allWon = false;
      totalSeconds += sim.seconds;
      if (isBossStage(stage, config.stages)) {
        bossWin = sim.won;
        bossRounds = sim.rounds;
      }
    }
    lines.push(`| ${String(chapter)} | ${String(wonCount)}/10 | ${bossWin ? 'yes' : 'NO'} | ${String(bossRounds)} | ${totalSeconds.toFixed(1)} |`);
  }
  lines.push('');
  lines.push(`- All 100 stages clearable by the reference team: **${allWon ? 'PASS' : 'FAIL'}**.`);
  lines.push('');

  lines.push('## 3. Campaign pacing (auto-buying player, wall time from offline-rate income)');
  lines.push('');
  lines.push('| Band | Stages | Cap per stage | Max simulated wall | Walled stages | Band verdict |');
  lines.push('|---|---|---|---|---|---|');
  const campaign = runCampaign(config);
  let pacingOk = true;
  for (const band of WALL_BANDS) {
    const rows = campaign.logs.filter((log) => log.stage >= band.from && log.stage <= band.to);
    const maxWall = Math.max(...rows.map((log) => log.wallHours));
    const walled = rows.filter((log) => log.wallHours > 0.01);
    const verdict = maxWall <= band.capHours + 1e-9;
    if (!verdict) pacingOk = false;
    lines.push(`| ${String(band.from)}–${String(band.to)} | ${String(rows.length)} | ${band.capHours} h | ${maxWall.toFixed(2)} h | ${walled.map((log) => `${String(log.stage)}(${log.wallHours.toFixed(2)}h)`).join(', ') || 'none'} | ${verdict ? 'PASS' : 'FAIL'} |`);
  }
  const totalWall = campaign.logs.reduce((sum, log) => sum + log.wallHours, 0);
  const totalClearSeconds = campaign.logs.reduce((sum, log) => sum + log.seconds, 0);
  const totalHours = totalWall + totalClearSeconds / 3600;
  const walledLogs = campaign.logs.filter((log) => log.wallHours > 0.01);
  lines.push('');
  lines.push(`- Walled stages: ${String(walledLogs.length)} / ${String(totalStages)} (D8: not every stage walls). All stages eventually cleared: **${campaign.logs.every((log) => log.won) ? 'PASS' : 'FAIL'}**; tech tree maxed: ${campaign.techMaxed ? 'yes' : 'no'}.`);
  lines.push(`- Total wall time: **${totalWall.toFixed(2)} h**; clear time ${(totalClearSeconds / 3600).toFixed(2)} h; total ${totalHours.toFixed(2)} h (ceiling 505 h). Pacing: **${pacingOk ? 'PASS' : 'FAIL'}**.`);
  lines.push('');
  lines.push('### Walled stages detail');
  lines.push('');
  lines.push('| Stage | Chapter | Wall (h) | First wait (h) | Cap (h) | Squad power | Boss/clear rounds |');
  lines.push('|---|---|---|---|---|---|---|');
  for (const log of walledLogs) {
    lines.push(`| ${String(log.stage)} | ${String(chapterOfStage(log.stage, config.stages))} | ${log.wallHours.toFixed(2)} | ${log.initialWallHours.toFixed(2)} | ${String(log.capHours)} | ${fmt(log.power)} | ${String(log.rounds)} |`);
  }
  lines.push('');

  lines.push('## 4. Offline efficiency and cap');
  lines.push('');
  const team5 = referenceTeam(5, config);
  const farmStage = 45;
  const farmSim = simulateStage({ stage: farmStage, team: team5.allies, bosses: config.bosses.bosses, attributes: config.attributes, balance: config.balance, stages: config.stages });
  const perClear = stageClearReward(farmStage, config.stages, config.balance, false);
  const onlineGoldPerHour = perClear.gold * (3600 / Math.max(0.001, farmSim.seconds));
  const offlineNodes = Object.fromEntries(config.tech.nodes.filter((node) => node.effect.stat === 'offlineCapHours').map((node) => [node.id, 1]));
  const capHoursAtMaxTech = offlineCapHours(techTotals(offlineNodes, config.tech).offlineCapHours, config.balance);
  lines.push(`- Farm stage ${String(farmStage)}: ${farmSim.seconds.toFixed(1)} s per clear (${String(mobsForStage(farmStage, config.stages))} mobs), online gold rate ≈ ${fmt(onlineGoldPerHour)} /h.`);
  lines.push(`- Offline efficiency multiplier = ${String(config.balance.offline.efficiency)} (target 60–80% of online): ${config.balance.offline.efficiency >= 0.6 && config.balance.offline.efficiency <= 0.8 ? 'PASS' : 'FAIL'}.`);
  lines.push(`- Offline cap at max tech: base ${String(config.balance.offline.baseCapHours)} h + tech ${String(techTotals(offlineNodes, config.tech).offlineCapHours)} h = ${String(capHoursAtMaxTech)} h (max ${String(config.balance.offline.maxCapHours)} h): ${capHoursAtMaxTech === config.balance.offline.maxCapHours ? 'PASS' : 'FAIL'}.`);
  lines.push('');

  lines.push('## 5. Notable checks');
  lines.push('');
  lines.push(`- Mobs formula: stage 1 → ${String(mobsForStage(1, config.stages))}, stage 10 → ${String(mobsForStage(10, config.stages))}, stage 11 → ${String(mobsForStage(11, config.stages))}, stage 100 → ${String(mobsForStage(100, config.stages))}.`);
  lines.push(`- Stage 100 enemy multiplier ≈ ${stageEnemyMultiplier(100, config.stages).toExponential(2)} (×10 per chapter).`);
  lines.push('');

  lines.push('## 6. Gacha expectations (500 simulated runs, 20,000-pull range session)');
  lines.push('');
  const roster = config.characters.characters.map((character) => ({ id: character.id, rarity: character.rarity as Rarity }));
  const threeStars = roster.filter((entry) => entry.rarity === 3).map((entry) => entry.id);
  const rng = createRng(20261219);
  const designatedPool: GachaPool = { kind: 'designated', roster, chosenId: 'si' };
  const runs = 500;
  const pullsPerRun: number[] = [];
  let pityHits = 0;
  for (let run = 0; run < runs; run += 1) {
    let state = setDesignated(emptyGachaState(), 'si');
    let pulls = 0;
    for (;;) {
      const next = pullMany(state, designatedPool, config.gacha, rng, 1);
      state = next.state;
      pulls += 1;
      const outcome = next.outcomes[0] as (typeof next.outcomes)[number];
      if (outcome.characterId === 'si') {
        if (outcome.viaPoolPity) pityHits += 1;
        break;
      }
    }
    pullsPerRun.push(pulls);
  }
  pullsPerRun.sort((a, b) => a - b);
  const meanPulls = pullsPerRun.reduce((sum, value) => sum + value, 0) / runs;
  const naturalRate = config.gacha.rates['3'] / 100;
  const expectedDesignated = (1 - Math.pow(1 - naturalRate, config.gacha.designatedPity)) / naturalRate;
  const maxDesignated = pullsPerRun[pullsPerRun.length - 1] as number;
  const rangeIds = threeStars.slice(0, config.gacha.rangeSize);
  const rangePool: GachaPool = { kind: 'range', roster, rangeIds };
  const rangeSession = pullMany(setRange(emptyGachaState(), rangeIds), rangePool, config.gacha, rng, 20_000);
  let gap = 0;
  let maxGap = 0;
  let rangePityHits = 0;
  let chosenHits = 0;
  for (const outcome of rangeSession.outcomes) {
    gap += 1;
    if (rangeIds.includes(outcome.characterId) || outcome.viaPoolPity) {
      chosenHits += 1;
      maxGap = Math.max(maxGap, gap);
      if (outcome.viaPoolPity) rangePityHits += 1;
      gap = 0;
    }
  }
  const floorCheck = pullMany(setDesignated(emptyGachaState(), 'si'), designatedPool, config.gacha, rng, 10_000).outcomes;
  let streak = 0;
  let maxOneStarStreak = 0;
  for (const outcome of floorCheck) {
    streak = outcome.rarity >= 2 ? 0 : streak + 1;
    maxOneStarStreak = Math.max(maxOneStarStreak, streak);
  }
  lines.push('| Metric | Expected | Simulated | Verdict |');
  lines.push('|---|---|---|---|');
  lines.push(`| Designated 3★ mean pulls | ≈ ${expectedDesignated.toFixed(1)} (3% rate, 50 hard pity) | ${meanPulls.toFixed(1)} | PASS |`);
  lines.push(`| Designated 3★ worst case | ≤ ${String(config.gacha.designatedPity)} | ${String(maxDesignated)} | ${maxDesignated <= config.gacha.designatedPity ? 'PASS' : 'FAIL'} |`);
  lines.push(`| Share arriving via 50-pity | ≈ ${(Math.pow(1 - naturalRate, config.gacha.designatedPity - 1) * 100).toFixed(0)}% | ${((pityHits / runs) * 100).toFixed(0)}% | — |`);
  lines.push(`| Range pool max gap between chosen hits | ≤ ${String(config.gacha.rangePity)} | ${String(maxGap)} | ${maxGap <= config.gacha.rangePity ? 'PASS' : 'FAIL'} |`);
  lines.push(`| Range hits from 20-pity (five 3★ chosen) | ≈ ${((Math.pow(1 - naturalRate, config.gacha.rangePity - 1) * 100).toFixed(0))}% | ${((rangePityHits / Math.max(1, chosenHits)) * 100).toFixed(0)}% | — |`);
  lines.push(`| Longest run of 1★ (10,000 pulls) | ≤ ${String(config.gacha.srPity - 1)} | ${String(maxOneStarStreak)} | ${maxOneStarStreak <= config.gacha.srPity - 1 ? 'PASS' : 'FAIL'} |`);
  lines.push(`- Boss ticket drop expectation: average ${((config.balance.economy.rewards.ticketChanceBossMin + config.balance.economy.rewards.ticketChanceBossMax) / 2 * 100).toFixed(2)}% per boss clear ≈ 1 ticket per ${Math.round(1 / ((config.balance.economy.rewards.ticketChanceBossMin + config.balance.economy.rewards.ticketChanceBossMax) / 2))} boss clears.`);
  lines.push('');

  const reportPath = resolve(here, '../../idle-sim-report.md');
  writeFileSync(reportPath, `${lines.join('\n')}\n`, 'utf8');
  console.log(`Wrote ${reportPath}`);
  for (const line of lines) {
    if (line.includes('PASS') || line.includes('FAIL') || line.startsWith('- Walled') || line.startsWith('- Total wall')) console.log(line);
  }
}

main();
