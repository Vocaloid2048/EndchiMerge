/**
 * 角色畫面：左側角色網格（排序篩選）、中央大立繪、右側數值技能養成與穿戴裝備。
 * Roster screen: character grid on the left, large portrait in the centre, stats, skills, growth and worn gear on the right.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import {
  advanceSeed,
  assignTeamSlot,
  autoEquipCharacter,
  breakthroughCharacterOnce,
  enhanceEquipment,
  equipmentCatalogOf,
  levelUpCharacterBy,
  memberView,
  rerollUnlockedSubstats,
  TEAM_SIZE,
  toggleEquipmentLock,
  toggleSubstatLock,
  unequipItem,
  useUniversalOn,
  type IdleSave,
} from '../../core/player';
import { enhanceCost, ensureFourSubstats, rerollSubstatsCost } from '../../core/equipment';
import { createRng } from '../../core/rng';
import { breakthroughCost, characterLevelCost, levelCap } from '../../core/progression';
import { EQUIP_SLOT_IDS } from '../../core/player';
import type { CombatStats } from '../../core/stats';
import type { CharacterDef, EquipmentItem, ModStat, Role, SkillDef, StatMod } from '../../core/types';
import type { IdleUiContext } from '../context';
import { renderCharGrid } from '../chargrid';
import { attrName, charName, itemMods, itemName, modText, modsText, num, passiveName, pct, portraitUrl, rarityClass, setName, skillName, slotName, statValue, stars } from '../format';
import { openSlotGearPicker } from '../gearpanel';
import { ATTRIBUTE_PALETTE, attrIcon, gearIcon, resourceIcon, slotIcon, tabIcon, uiIcon } from '../icons';
import { localCharBtnText, localGearModalText, localSetBonusLabel, localSkillPhrase } from '../i18nData';
import { attrBadge } from '../scene';

let selectedId: string | null = null;

function statRows(stats: CombatStats): { key: string; value: string }[] {
  return [
    { key: 'atk', value: num(stats.atk) },
    { key: 'hp', value: num(stats.hp) },
    { key: 'def', value: num(stats.def) },
    { key: 'atkSpeed', value: num(stats.atkSpeed) },
    { key: 'skillDmg', value: pct(stats.skillDmg) },
    { key: 'ultCharge', value: pct(stats.ultCharge, 0) },
    { key: 'critRate', value: pct(stats.critRate, 0) },
    { key: 'critDamage', value: pct(stats.critDamage, 0) },
    { key: 'healBonus', value: pct(stats.healBonus) },
    { key: 'breakBonus', value: pct(stats.breakBonus) },
    { key: 'startEnergy', value: num(stats.startEnergy) },
    { key: 'cooldownReduce', value: num(stats.cooldownReduce) },
    { key: 'offlineBonus', value: pct(stats.offlineBonus) },
    { key: 'dropBonus', value: pct(stats.dropBonus) },
  ];
}

function rarityFrame(character: CharacterDef, className: string): HTMLElement {
  const frame = el('div', `idle-charframe idle-charframe--r${String(character.rarity)} ${className}`);
  const img = el('img', 'idle-charframe__img');
  img.src = portraitUrl(character.portrait);
  img.alt = character.name;
  img.decoding = 'async';
  img.draggable = false;
  frame.append(img);

  return frame;
}

function constellationPips(level: number, max: number): HTMLElement {
  const pips = el('div', 'idle-pips');
  for (let i = 0; i < max; i += 1) {
    pips.append(el('span', `idle-pip${i < level ? ' idle-pip--on' : ''}`));
  }

  return pips;
}

function describeSkill(skill: SkillDef | undefined): string {
  if (skill === undefined) return '';
  const parts: string[] = [];
  for (const eff of skill.effects) {
    switch (eff.kind) {
      case 'damage':
        parts.push(localSkillPhrase('damage', { all: eff.target === 'allEnemies', pct: Math.round(eff.multiplier * 100), shieldMult: eff.shieldMult }));
        break;
      case 'heal':
        parts.push(localSkillPhrase('heal', { all: eff.target === 'allAllies', pct: Math.round(eff.multiplier * 100) }));
        break;
      case 'shield':
        parts.push(localSkillPhrase('shield', { all: eff.target === 'allAllies', pct: Math.round(eff.multiplier * 100) }));
        break;
      case 'taunt':
        parts.push(localSkillPhrase('taunt', { rounds: eff.rounds }));
        break;
      case 'stun':
        parts.push(localSkillPhrase('stun', { rounds: eff.rounds }));
        break;
      case 'dot':
        parts.push(localSkillPhrase('dot', { pct: Math.round(eff.multiplier * 100), rounds: eff.rounds }));
        break;
      case 'energy':
        parts.push(localSkillPhrase('energy', { amount: eff.amount }));
        break;
      case 'status':
        parts.push(localSkillPhrase('status', { all: eff.target === 'allAllies', stat: eff.stat, amount: eff.amount }));
        break;
      default:
        break;
    }
  }
  const cd = skill.cooldown > 0 ? localSkillPhrase('cd', { cd: skill.cooldown }) : '';

  return `${parts.join(' · ')}${cd}`;
}

function buildHero(ctx: IdleUiContext, save: IdleSave, charId: string): HTMLElement {
  const config = ctx.config;
  const balance = config.balance;
  const view = memberView(save, config, charId);
  const stage = el('div', 'idle-roster__stage');
  if (view === null) return stage;
  const character = view.character;
  const owned = view.owned;
  const deployed = save.team.includes(character.id);
  const cap = levelCap(owned.breakthrough, balance.growth);

  const art = el('div', `idle-roster__art idle-roster__art--r${String(character.rarity)}`);
  art.style.setProperty('--attr-glow', ATTRIBUTE_PALETTE[character.attribute].main);
  art.append(rarityFrame(character, 'idle-charframe--hero'));
  stage.append(art);

  const nameRow = el('div', 'idle-roster__namerow');
  nameRow.append(
    el('h3', `idle-roster__name ${rarityClass(character.rarity)}`, charName(config, character.id)),
    el('span', 'idle-roster__stars', stars(character.rarity)),
  );
  const chips = el('div', 'idle-roster__chips');
  chips.append(
    attrBadge(character.attribute, attrName(config, character.attribute)),
    el('span', 'idle-chip idle-roster__role', t(`idle.role.${character.role}` as Parameters<typeof t>[0])),
    el('span', 'idle-chip', `Lv.${String(owned.level)} / ${String(cap)}`),
    el('span', 'idle-chip', t('idle.roster.breakthroughLabel', { bt: owned.breakthrough })),
  );
  stage.append(nameRow, chips);

  const constellation = el('div', 'idle-roster__constellation');
  constellation.append(el('span', 'idle-muted', t('idle.roster.constellation', { level: owned.constellation, max: balance.shards.maxConstellation })), constellationPips(owned.constellation, balance.shards.maxConstellation));
  const shardsRow = el('div', 'idle-roster__shardsrow');
  shardsRow.append(el('span', 'idle-muted idle-roster__shards', t('idle.roster.shards', { count: save.ledger.shards[charId] ?? 0, need: balance.shards.shardsPerConstellation })));
  if (save.ledger.universalConstellations >= 1 && owned.constellation < balance.shards.maxConstellation) {
    const plus = el('button', 'idle-roster__constplus', '+');
    plus.type = 'button';
    plus.title = t('idle.roster.useUniversal');
    plus.addEventListener('click', (): void => {
      const next = useUniversalOn(ctx.getSave(), charId, config);
      if (next !== null) ctx.commit(next);
    });
    shardsRow.append(plus);
  }
  stage.append(constellation, shardsRow);

  if (deployed) {
    const chip = el('span', 'idle-roster__deployed');
    chip.append(uiIcon('check'), el('span', undefined, t('idle.roster.deployed')));
    stage.append(chip);
  } else if (save.team.length < TEAM_SIZE) {
    const deploy = el('button', 'idle-btn idle-btn--primary idle-roster__deploy');
    deploy.type = 'button';
    deploy.append(uiIcon('star'), el('span', undefined, t('idle.roster.deploy')));
    deploy.addEventListener('click', (): void => {
      const next = assignTeamSlot(ctx.getSave(), ctx.getSave().team.length, charId);
      if (next !== null) ctx.commit(next);
    });
    stage.append(deploy);
  } else {
    const full = el('button', 'idle-btn idle-roster__deploy', t('idle.roster.teamFull'));
    full.type = 'button';
    full.addEventListener('click', (): void => {
      ctx.navigate('team');
    });
    stage.append(full);
  }

  return stage;
}

const ROLE_WEIGHTS: Readonly<Record<Role, Partial<Record<ModStat, number>>>> = {
  dps: { atkPct: 1, critRate: 1, critDamage: 1, skillDmg: 0.9, atkSpeedPct: 0.85, flatAtk: 0.7, ultCharge: 0.6, flatAtkSpeed: 0.5, breakBonus: 0.4 },
  tank: { hpPct: 1, defPct: 1, flatHp: 0.8, flatDef: 0.8, breakBonus: 0.65, healBonus: 0.5, ultCharge: 0.45, cooldownReduce: 0.4 },
  healer: { healBonus: 1, hpPct: 0.9, ultCharge: 0.9, cooldownReduce: 0.9, flatHp: 0.65, startEnergy: 0.6, defPct: 0.5 },
  support: { ultCharge: 1, startEnergy: 0.9, cooldownReduce: 0.9, atkPct: 0.75, hpPct: 0.7, atkSpeedPct: 0.7, defPct: 0.5 },
  control: { atkSpeedPct: 1, ultCharge: 0.9, breakBonus: 0.9, cooldownReduce: 0.85, critRate: 0.7, atkPct: 0.7, startEnergy: 0.6 },
};

/** 裝備契合度評分（嚴格制 1–120：未強化低分、100 小畢業、120 大畢業）。 / Strict gear fit score (1–120). */
function scoreGearForRole(config: IdleUiContext['config'], item: EquipmentItem, role: Role): number {
  const weights = ROLE_WEIGHTS[role];
  const mods = itemMods(config, item);
  let relevanceSum = 0;
  for (const mod of mods) {
    relevanceSum += weights[mod.stat] ?? 0.1;
  }
  const avgRel = mods.length > 0 ? relevanceSum / mods.length : 0.1;
  const lvFactor = Math.min(1, item.level / 20);
  const ascFactor = Math.min(1, item.ascension / 5);
  let affixScore = 0;
  if (item.affix !== null) {
    const def = config.equipment.affixes.find((a) => a.stat === item.affix?.stat);
    const ratio = def !== undefined && def.max > 0 ? Math.min(1, item.affix.value / def.max) : 0.4;
    const rel = weights[item.affix.stat] ?? 0.1;
    affixScore = Math.pow(ratio, 1.35) * rel;
  }
  /* 嚴格權重：主屬契合 30 + 等級 38 + 突破 14 + 詞條品質與契合 38 = 滿分 120 */
  const raw = avgRel * 30 + lvFactor * 38 + ascFactor * 14 + affixScore * 38;

  return Math.max(1, Math.min(120, Math.round(raw)));
}

function buildModLines(config: IdleUiContext['config'], item: EquipmentItem, role: Role): HTMLElement {
  const weights = ROLE_WEIGHTS[role];
  const wrap = el('div', 'idle-roster__gmods');
  const allMods = itemMods(config, item);
  const subCount = item.substats !== undefined && item.substats.length > 0 ? item.substats.length : item.affix !== null ? 1 : 0;
  const rawMains = allMods.slice(0, Math.max(0, allMods.length - subCount));
  const singleMain = rawMains.find((m) => m.stat.endsWith('Pct')) ?? rawMains[0];
  const subs = allMods.slice(Math.max(0, allMods.length - subCount));

  if (singleMain !== undefined) {
    const mainRow = el('div', 'idle-roster__gmain');
    mainRow.append(el('span', 'idle-roster__gmaintag', t('idle.roster.mainStat')), el('span', 'idle-roster__gmainval', modText(singleMain)));
    wrap.append(mainRow);
  }

  const subWrap = el('div', 'idle-roster__gsubs');
  for (const mod of subs) {
    const matched = (weights[mod.stat] ?? 0) >= 0.7;
    const line = el('div', `idle-roster__gmodline${matched ? ' idle-roster__gmodline--match' : ''}`);
    const def = config.equipment.affixes.find((a) => a.stat === mod.stat);
    const isMax = def !== undefined && def.max > 0 && mod.value >= def.max * 0.999;
    line.textContent = modText(mod);
    if (isMax) {
      line.append(document.createTextNode(' '), el('span', 'idle-gmodal__max', t('idle.roster.maxTag')));
    } else if (def !== undefined && def.max > 0) {
      line.append(document.createTextNode(t('idle.roster.cap', { max: statValue(mod.stat, def.max) })));
    }
    subWrap.append(line);
  }
  wrap.append(subWrap);

  return wrap;
}

function buildGearSlots(ctx: IdleUiContext, save: IdleSave, charId: string): HTMLElement {
  const config = ctx.config;
  const role: Role = config.characters.characters.find((c) => c.id === charId)?.role ?? 'dps';
  const wrap = el('div', 'idle-roster__gear');
  for (const slot of EQUIP_SLOT_IDS) {
    const item = save.loadouts[charId]?.[slot] ?? null;
    const cell = el('div', `idle-roster__gslot${item === null ? ' idle-roster__gslot--empty' : ''}`);
    const head = el('div', 'idle-roster__gslothead');
    head.append(item === null ? slotIcon(slot) : gearIcon(item.templateId, slot), el('span', 'idle-muted', slotName(slot)));
    const catalog = equipmentCatalogOf(config);
    const cardSubstats = item !== null ? ensureFourSubstats(item, catalog, createRng(save.seed)) : null;
    const cardItem = item !== null && cardSubstats !== null ? { ...item, substats: cardSubstats } : item;
    if (cardItem !== null) {
      const score = scoreGearForRole(config, cardItem, role);
      const tier = score >= 120 ? ' idle-gscore--max' : score >= 100 ? ' idle-gscore--great' : '';
      const badge = el('span', `idle-gscore${tier}`, t('idle.roster.scoreUnit', { score }));
      badge.title = score >= 120 ? '大畢業' : score >= 100 ? '小畢業' : '裝備評分';
      head.append(badge);
    }
    cell.append(head);
    if (item === null || cardItem === null) {
      const addBtn = el('button', 'idle-roster__gadd');
      addBtn.type = 'button';
      addBtn.title = t('idle.roster.pickGear', { slot: slotName(slot) });
      addBtn.setAttribute('aria-label', t('idle.roster.pickGear', { slot: slotName(slot) }));
      addBtn.append(el('span', 'idle-roster__gaddplus', '+'));
      addBtn.addEventListener('click', (): void => {
        openSlotGearPicker(ctx, charId, slot);
      });
      cell.append(addBtn, el('div', 'idle-roster__gempty', t('idle.roster.gearEmpty')));
    } else {
      const title = el('div', 'idle-roster__gname');
      const lvLabel = `Lv.${String(item.level)} / 20`;
      title.append(
        el('span', 'idle-roster__gitemname', `${itemName(config, item)} · ${lvLabel}${item.locked === true ? ' 🔒' : ''}`),
        buildModLines(config, cardItem, role),
      );
      const compactBtn = el('button', 'idle-roster__gcompact');
      compactBtn.type = 'button';
      compactBtn.title = `${slotName(slot)} · ${itemName(config, item)}`;
      const cIcon = el('span', 'idle-roster__gcompactico');
      cIcon.append(gearIcon(item.templateId, slot));
      const allCMods = itemMods(config, cardItem);
      const rawCMains = allCMods.slice(0, Math.max(0, allCMods.length - (cardSubstats?.length ?? 0)));
      const cMain = rawCMains.find((m) => m.stat.endsWith('Pct')) ?? rawCMains[0];
      compactBtn.append(
        cIcon,
        el('span', 'idle-roster__gcompactlv', `Lv.${String(item.level)}${item.locked === true ? ' 🔒' : ''}`),
      );
      if (cMain !== undefined) {
        compactBtn.append(el('span', 'idle-roster__gcompactstat', modText(cMain)));
      }
      compactBtn.addEventListener('click', (): void => {
        const renderModal = (): void => {
          const latestSave = ctx.getSave();
          const latestItem = latestSave.loadouts[charId]?.[slot] ?? null;
          if (latestItem === null) {
            ctx.closeModal();

            return;
          }
          const catalog = equipmentCatalogOf(config);
          const substats = ensureFourSubstats(latestItem, catalog, createRng(latestSave.seed));
          const lockedCount = substats.filter((s) => s.locked === true).length;
          const rerollPrice = rerollSubstatsCost(lockedCount);
          const score = scoreGearForRole(config, { ...latestItem, substats }, role);
          const tier = score >= 120 ? ' idle-gscore--max' : score >= 100 ? ' idle-gscore--great' : '';

          const modalBody = el('div', 'idle-gmodal');
          const top = el('div', 'idle-gmodal__top');
          const iconBox = el('span', 'idle-gmodal__icon');
          iconBox.append(gearIcon(latestItem.templateId, slot));
          const headInfo = el('div', 'idle-gmodal__headinfo');
          const titleRow = el('div', 'idle-gmodal__titlerow');
          titleRow.append(
            el('span', 'idle-gmodal__name', itemName(config, latestItem)),
            el('span', 'idle-gmodal__worn', t('idle.roster.equipped')),
            el('span', `idle-gscore${tier}`, t('idle.roster.scoreUnit', { score })),
          );
          headInfo.append(
            titleRow,
            el('div', 'idle-muted idle-gmodal__meta', `${slotName(slot)} · Lv.${String(latestItem.level)} / 20`),
          );
          const swapBtn = el('button', 'idle-btn idle-btn--sm idle-gmodal__swap', t('idle.roster.swap'));
          swapBtn.type = 'button';
          swapBtn.addEventListener('click', (): void => {
            ctx.closeModal();
            openSlotGearPicker(ctx, charId, slot);
          });
          top.append(iconBox, headInfo, swapBtn);
          modalBody.append(top);

          // 主詞條單獨顯示（只取 1 個主詞條，與 4 條副詞條明確區分）
          const allMods = itemMods(config, { ...latestItem, substats });
          const rawMains = allMods.slice(0, Math.max(0, allMods.length - substats.length));
          const singleMain = rawMains.find((m) => m.stat.endsWith('Pct')) ?? rawMains[0];
          if (singleMain !== undefined) {
            const mainBox = el('div', 'idle-gmodal__main');
            mainBox.append(
              el('span', 'idle-gmodal__maintag', t('idle.roster.mainStat')),
              el('span', 'idle-gmodal__mainval', modText(singleMain)),
            );
            modalBody.append(mainBox);
          }

          // 4 條副詞條卡片（每條附鎖定鈕與「頂」標記）
          const subsWrap = el('div', 'idle-gmodal__subs');
          substats.forEach((sub, idx) => {
            const def = config.equipment.affixes.find((a) => a.stat === sub.stat);
            const isMax = def !== undefined && def.max > 0 && sub.value >= def.max * 0.999;
            const matched = (ROLE_WEIGHTS[role][sub.stat] ?? 0) >= 0.7;
            const subRow = el('div', `idle-gmodal__sub${sub.locked === true ? ' idle-gmodal__sub--locked' : ''}`);
            const textWrap = el('div', 'idle-gmodal__subtext');
            textWrap.append(
              el('span', `idle-gmodal__subval${matched ? ' idle-roster__gmodline--match' : ''}`, modText(sub)),
            );
            if (isMax) {
              textWrap.append(el('span', 'idle-gmodal__max', t('idle.roster.maxTag')));
            } else if (def !== undefined && def.max > 0) {
              textWrap.append(el('span', 'idle-muted idle-gmodal__cap', t('idle.roster.cap', { max: statValue(sub.stat, def.max) })));
            }
            const lockSub = el('button', `idle-gmodal__sublock${sub.locked === true ? ' idle-gmodal__sublock--on' : ''}`, sub.locked === true ? '🔒' : '🔓');
            lockSub.type = 'button';
            lockSub.title = t(sub.locked === true ? 'idle.roster.unlockAffix' : 'idle.roster.lockAffix');
            lockSub.addEventListener('click', (): void => {
              const next = toggleSubstatLock(ctx.getSave(), latestItem.uid, idx, config);
              if (next !== null) {
                ctx.commit(next);
                renderModal();
              }
            });
            subRow.append(textWrap, lockSub);
            subsWrap.append(subRow);
          });
          modalBody.append(subsWrap);

          // 重鑄與強化選單（取消突破，直接升到 Lv.20）
          modalBody.append(el('div', 'idle-gmodal__section', t('idle.roster.reforgeMenu')));
          const menuBox = el('div', 'idle-gmodal__menu');

          const rerollBtn = el('button', 'idle-gmodal__menubtn');
          rerollBtn.type = 'button';
          rerollBtn.disabled = rerollPrice === null || latestSave.wallet.universalFragments < rerollPrice;
          const rerollCostWrap = el('span', 'idle-gmodal__menucost');
          if (rerollPrice === null) {
            rerollCostWrap.textContent = t('idle.roster.allLocked');
          } else {
            rerollCostWrap.append(resourceIcon('fragments'), document.createTextNode(num(rerollPrice)));
          }
          rerollBtn.append(
            el('div', 'idle-gmodal__menutitle', t('idle.roster.reroll')),
            rerollCostWrap,
          );
          rerollBtn.addEventListener('click', (): void => {
            const current = ctx.getSave();
            const res = rerollUnlockedSubstats(current, latestItem.uid, config, createRng(current.seed));
            if (res !== null) {
              ctx.commit(advanceSeed(res.save));
              renderModal();
            }
          });
          menuBox.append(rerollBtn);

          const enhPrice = enhanceCost(latestItem, config.balance);
          const enhanceBtn = el('button', 'idle-gmodal__menubtn');
          enhanceBtn.type = 'button';
          enhanceBtn.disabled = latestItem.level >= 20 || latestSave.wallet.gold < enhPrice;
          const enhCostWrap = el('span', 'idle-gmodal__menucost');
          if (latestItem.level >= 20) {
            enhCostWrap.textContent = 'MAX';
          } else {
            enhCostWrap.append(resourceIcon('gold'), document.createTextNode(num(enhPrice)));
          }
          enhanceBtn.append(
            el('div', 'idle-gmodal__menutitle', latestItem.level >= 20 ? localGearModalText('maxed') : localGearModalText('levelUpOne')),
            enhCostWrap,
          );
          enhanceBtn.addEventListener('click', (): void => {
            const res = enhanceEquipment(ctx.getSave(), latestItem.uid, config);
            if (res !== null) {
              ctx.commit(res.save);
              renderModal();
            }
          });
          menuBox.append(enhanceBtn);

          if (latestItem.level < 20) {
            let maxLevel = latestItem.level;
            let maxGold = 0;
            let budget = latestSave.wallet.gold;
            while (maxLevel < 20) {
              const stepCost = enhanceCost({ ...latestItem, level: maxLevel }, config.balance);
              if (budget < stepCost) break;
              budget -= stepCost;
              maxGold += stepCost;
              maxLevel += 1;
            }
            const canReachAny = maxLevel > latestItem.level;
            const targetLv = canReachAny ? maxLevel : latestItem.level + 1;
            const shownCost = canReachAny ? maxGold : enhPrice;
            const enhMaxBtn = el('button', 'idle-gmodal__menubtn idle-gmodal__menubtn--gold');
            enhMaxBtn.type = 'button';
            enhMaxBtn.disabled = !canReachAny;
            const maxCostWrap = el('span', 'idle-gmodal__menucost');
            maxCostWrap.append(resourceIcon('gold'), document.createTextNode(num(shownCost)));
            enhMaxBtn.append(
              el('div', 'idle-gmodal__menutitle', localGearModalText('enhanceTo', targetLv)),
              maxCostWrap,
            );
            enhMaxBtn.addEventListener('click', (): void => {
              let current = ctx.getSave();
              let count = 0;
              for (let i = 0; i < 20; i += 1) {
                const res = enhanceEquipment(current, latestItem.uid, config);
                if (res === null) break;
                current = res.save;
                count += 1;
              }
              if (count > 0) {
                ctx.commit(current);
                renderModal();
              }
            });
            menuBox.append(enhMaxBtn);
          }
          modalBody.append(menuBox);

          // 底部：鎖定 + 卸下
          const foot = el('div', 'idle-gmodal__foot');
          const protectBtn = el('button', `idle-btn idle-btn--sm${latestItem.locked === true ? ' idle-btn--primary' : ''}`, t(latestItem.locked === true ? 'idle.roster.locked' : 'idle.roster.lock'));
          protectBtn.type = 'button';
          protectBtn.addEventListener('click', (): void => {
            const next = toggleEquipmentLock(ctx.getSave(), latestItem.uid);
            if (next !== null) {
              ctx.commit(next);
              renderModal();
            }
          });
          const unequipBtn = el('button', 'idle-btn idle-btn--sm', t('idle.roster.unequip'));
          unequipBtn.type = 'button';
          unequipBtn.addEventListener('click', (): void => {
            const next = unequipItem(ctx.getSave(), charId, slot);
            if (next !== null) {
              ctx.closeModal();
              ctx.commit(next);
            }
          });
          foot.append(protectBtn, unequipBtn);
          modalBody.append(foot);

          ctx.openModal({
            title: `${slotName(slot)} · ${itemName(config, latestItem)}`,
            body: modalBody,
            actions: [],
          });
        };
        renderModal();
      });
      const cardActions = el('div', 'idle-actions idle-actions--tight idle-roster__gcardactions');
      const detailBtn = el('button', 'idle-btn idle-btn--sm idle-btn--primary', t('idle.roster.detail'));
      detailBtn.type = 'button';
      detailBtn.addEventListener('click', (): void => {
        compactBtn.click();
      });
      const unequipBtn = el('button', 'idle-btn idle-btn--sm', t('idle.roster.unequip'));
      unequipBtn.type = 'button';
      unequipBtn.addEventListener('click', (): void => {
        const next = unequipItem(ctx.getSave(), charId, slot);
        if (next !== null) ctx.commit(next);
      });
      cardActions.append(detailBtn, unequipBtn);
      cell.append(title, compactBtn, cardActions);
      title.style.cursor = 'pointer';
      title.title = t('idle.roster.detailTip');
      title.addEventListener('click', (): void => {
        compactBtn.click();
      });
    }
    wrap.append(cell);
  }

  return wrap;
}

function buildPanel(ctx: IdleUiContext, save: IdleSave, charId: string): HTMLElement {
  const config = ctx.config;
  const balance = config.balance;
  const view = memberView(save, config, charId);
  const panel = el('div', 'idle-card idle-roster__panel');
  if (view === null) {
    panel.append(el('p', 'idle-muted', t('idle.roster.empty')));

    return panel;
  }
  const character = view.character;
  const owned = view.owned;
  const cap = levelCap(owned.breakthrough, balance.growth);
  const atCap = owned.level >= cap;
  const canBreak = owned.breakthrough < balance.growth.maxBreakthrough;

  const statsTitle = el('h4', 'idle-subtitle idle-roster__subtitle', t('idle.roster.stats'));
  const statsGrid = el('div', 'idle-stats idle-stats--compact');
  for (const row of statRows(view.stats)) {
    const cell = el('div', 'idle-stats__cell');
    appendChildren(cell, el('span', 'idle-muted', t(`idle.stat.${row.key}` as Parameters<typeof t>[0])), el('span', 'idle-stats__value', row.value));
    statsGrid.append(cell);
  }
  panel.append(statsTitle, statsGrid);

  const skillsTitle = el('h4', 'idle-subtitle idle-roster__subtitle', t('idle.roster.skills'));
  const skills = el('div', 'idle-skills idle-skills--compact');
  const passiveMods: readonly StatMod[] = character.passive.mods;
  const addSkill = (label: string, name: string, note: string): void => {
    const details = el('details', 'idle-skills__item');
    const summary = el('summary', 'idle-skills__summary idle-fold__summary');
    summary.append(el('span', 'idle-chip idle-skills__tag', label), el('span', 'idle-skills__name', name));
    details.append(summary);
    if (note !== '') details.append(el('div', 'idle-muted idle-skills__note', note));
    skills.append(details);
  };
  const activeSkill = config.skills.skills.find((s) => s.id === character.activeSkillId);
  const ultSkill = config.skills.skills.find((s) => s.id === character.ultimateSkillId);
  addSkill(t('idle.roster.activeSkill'), skillName(config, character.activeSkillId), describeSkill(activeSkill));
  addSkill(t('idle.roster.ultimateSkill'), skillName(config, character.ultimateSkillId), describeSkill(ultSkill));
  addSkill(t('idle.roster.passive'), passiveName(character.id, character.passive.name), modsText(passiveMods));
  panel.append(skillsTitle, skills);

  const actions = el('div', 'idle-actions idle-roster__actions');
  const levelCost = characterLevelCost(owned.level, balance);
  const makeCostChip = (kind: 'gold' | 'exp' | 'essence' | 'universal', value: string): HTMLElement => {
    const chip = el('span', 'idle-roster__costchip');
    chip.append(resourceIcon(kind), document.createTextNode(value));
    return chip;
  };

  const levelUp = el('button', 'idle-btn idle-btn--sm idle-btn--primary idle-roster__actbtn');
  levelUp.type = 'button';
  const lvOneCosts = el('span', 'idle-roster__actcost');
  lvOneCosts.append(makeCostChip('gold', num(levelCost.gold)), makeCostChip('exp', num(levelCost.exp)));
  levelUp.append(el('span', 'idle-roster__actlabel', localCharBtnText('levelUpOne')), lvOneCosts);
  levelUp.disabled = atCap || save.wallet.gold < levelCost.gold || save.wallet.exp < levelCost.exp;
  levelUp.addEventListener('click', (): void => {
    const result = levelUpCharacterBy(ctx.getSave(), charId, config, 1);
    if (result !== null) ctx.commit(result.save);
  });
  actions.append(levelUp);

  let maxLv = owned.level;
  let maxGold = 0;
  let maxExp = 0;
  let budgetGold = save.wallet.gold;
  let budgetExp = save.wallet.exp;
  while (maxLv < cap) {
    const step = characterLevelCost(maxLv, balance);
    if (budgetGold < step.gold || budgetExp < step.exp) break;
    budgetGold -= step.gold;
    budgetExp -= step.exp;
    maxGold += step.gold;
    maxExp += step.exp;
    maxLv += 1;
  }
  const canMulti = maxLv > owned.level;
  const shownMaxLv = canMulti ? maxLv : Math.min(cap, owned.level + 1);
  const shownMaxGold = canMulti ? maxGold : levelCost.gold;
  const shownMaxExp = canMulti ? maxExp : levelCost.exp;

  const levelMax = el('button', 'idle-btn idle-btn--sm idle-roster__actbtn');
  levelMax.type = 'button';
  const lvMaxCosts = el('span', 'idle-roster__actcost');
  lvMaxCosts.append(makeCostChip('gold', num(shownMaxGold)), makeCostChip('exp', num(shownMaxExp)));
  levelMax.append(el('span', 'idle-roster__actlabel', localCharBtnText('levelUpTo', shownMaxLv)), lvMaxCosts);
  levelMax.disabled = !canMulti;
  levelMax.addEventListener('click', (): void => {
    const result = levelUpCharacterBy(ctx.getSave(), charId, config, 1000);
    if (result !== null) ctx.commit(result.save);
  });
  actions.append(levelMax);

  const breakCost = breakthroughCost(owned.breakthrough, balance);
  const breakthrough = el('button', 'idle-btn idle-btn--sm idle-roster__actbtn');
  breakthrough.type = 'button';
  const brkCosts = el('span', 'idle-roster__actcost');
  brkCosts.append(makeCostChip('gold', num(breakCost.gold)), makeCostChip('essence', num(breakCost.essence)));
  breakthrough.append(el('span', 'idle-roster__actlabel', localCharBtnText('breakthrough')), brkCosts);
  breakthrough.disabled = !canBreak || !atCap || save.wallet.gold < breakCost.gold || save.wallet.essence < breakCost.essence;
  breakthrough.title = atCap ? '' : t('idle.roster.needBreakthrough');
  breakthrough.addEventListener('click', (): void => {
    const next = breakthroughCharacterOnce(ctx.getSave(), charId, config);
    if (next !== null) ctx.commit(next);
  });
  actions.append(breakthrough);

  const universal = el('button', 'idle-btn idle-btn--sm idle-roster__actbtn');
  universal.type = 'button';
  const uniCosts = el('span', 'idle-roster__actcost');
  uniCosts.append(makeCostChip('universal', String(save.ledger.universalConstellations)));
  universal.append(el('span', 'idle-roster__actlabel', localCharBtnText('universal')), uniCosts);
  universal.disabled = save.ledger.universalConstellations < 1 || owned.constellation >= balance.shards.maxConstellation;
  universal.addEventListener('click', (): void => {
    const next = useUniversalOn(ctx.getSave(), charId, config);
    if (next !== null) ctx.commit(next);
  });
  actions.append(universal);
  panel.append(actions);

  return panel;
}

function buildSetEffects(ctx: IdleUiContext, save: IdleSave, charId: string): HTMLElement | null {
  const loadout = save.loadouts[charId];
  if (loadout === undefined) return null;
  const counts = new Map<string, number>();
  for (const slot of EQUIP_SLOT_IDS) {
    const item = loadout[slot];
    if (item === null || item === undefined || item.slot === 'weapon') continue;
    const acc = ctx.config.equipment.accessories.find((entry) => entry.id === item.templateId);
    if (acc !== undefined) counts.set(acc.setId, (counts.get(acc.setId) ?? 0) + 1);
  }
  if (counts.size === 0) return null;

  const box = el('div', 'idle-roster__sets');
  for (const [setId, count] of counts.entries()) {
    const setDef = ctx.config.sets.sets.find((entry) => entry.id === setId);
    if (setDef === undefined) continue;
    const row = el('div', 'idle-roster__setrow');
    row.append(
      el('div', 'idle-roster__sethead', `${setName(setDef.id, setDef.name)}（${String(count)} / 4）`),
      el('div', `idle-roster__setline${count >= 2 ? ' idle-roster__setline--on' : ''}`, `${localSetBonusLabel(2)}${modsText(setDef.twoPiece)}`),
      el('div', `idle-roster__setline${count >= 4 ? ' idle-roster__setline--on' : ''}`, `${localSetBonusLabel(4)}${modsText(setDef.fourPiece)}`),
    );
    box.append(row);
  }

  return box;
}

function buildGearCard(ctx: IdleUiContext, save: IdleSave, charId: string | null): HTMLElement {
  const card = el('div', 'idle-card idle-roster__gearcard');
  const head = el('div', 'idle-roster__gearhead');
  head.append(el('h3', 'idle-card__title', t('idle.roster.gear')));
  if (charId !== null) {
    const autoBtn = el('button', 'idle-btn idle-btn--sm idle-btn--primary idle-roster__autoequip', t('idle.roster.autoEquip'));
    autoBtn.type = 'button';
    autoBtn.addEventListener('click', (): void => {
      const next = autoEquipCharacter(ctx.getSave(), charId);
      if (next === null) ctx.toast(t('idle.roster.autoEquipNone'));
      else {
        ctx.commit(next);
        ctx.toast(t('idle.roster.autoEquipDone'));
      }
    });
    head.append(autoBtn);
  }
  card.append(head);
  if (charId !== null) {
    card.append(buildGearSlots(ctx, save, charId));
    const sets = buildSetEffects(ctx, save, charId);
    if (sets !== null) card.append(sets);
  }

  return card;
}

function buildCharStrip(ctx: IdleUiContext, save: IdleSave, currentId: string | null): HTMLElement {
  const strip = el('div', 'idle-roster__strip');
  let dragging = false;
  let moved = false;
  let startX = 0;
  let startScrollLeft = 0;
  strip.addEventListener('pointerdown', (event): void => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    dragging = true;
    moved = false;
    startX = event.clientX;
    startScrollLeft = strip.scrollLeft;
    strip.classList.add('idle-roster__strip--dragging');
  });
  strip.addEventListener('pointermove', (event): void => {
    if (!dragging) return;
    const dx = event.clientX - startX;
    if (Math.abs(dx) > 5) moved = true;
    if (moved) {
      event.preventDefault();
      strip.scrollLeft = startScrollLeft - dx;
    }
  });
  const endDrag = (): void => {
    dragging = false;
    strip.classList.remove('idle-roster__strip--dragging');
  };
  strip.addEventListener('pointerup', endDrag);
  strip.addEventListener('pointercancel', endDrag);
  strip.addEventListener('pointerleave', endDrag);

  const owned = ctx.config.characters.characters
    .filter((entry) => save.ledger.owned[entry.id] !== undefined)
    .sort((a, b) => {
      const aTeam = save.team.indexOf(a.id);
      const bTeam = save.team.indexOf(b.id);
      if (aTeam >= 0 && bTeam >= 0) return aTeam - bTeam;
      if (aTeam >= 0) return -1;
      if (bTeam >= 0) return 1;

      return 0;
    });
  for (const character of owned) {
    const ownedEntry = save.ledger.owned[character.id];
    if (ownedEntry === undefined) continue;
    const inTeam = save.team.includes(character.id);
    const btn = el('button', `idle-roster__stripitem${inTeam ? ' idle-roster__stripitem--team' : ''}${character.id === currentId ? ' idle-roster__stripitem--active' : ''}`);
    btn.type = 'button';
    btn.title = `${character.name} Lv.${String(ownedEntry.level)}`;
    const img = el('img', 'idle-roster__stripimg');
    img.src = portraitUrl(character.portrait);
    img.alt = character.name;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.draggable = false;
    const attr = el('span', 'idle-roster__stripattr');
    attr.append(attrIcon(character.attribute));
    const lv = el('span', 'idle-roster__striplv', String(ownedEntry.level));
    btn.append(img, attr, lv);
    btn.addEventListener('click', (event): void => {
      if (moved) {
        event.preventDefault();
        moved = false;

        return;
      }
      selectedId = character.id;
      ctx.rerender();
    });
    strip.append(btn);
  }

  return strip;
}

/** 渲染角色畫面。 / Renders the roster screen. */
export function renderRoster(ctx: IdleUiContext): HTMLElement {
  const config = ctx.config;
  const save = ctx.getSave();
  const owned = config.characters.characters.filter((entry) => save.ledger.owned[entry.id] !== undefined);
  const ownedIds = owned.map((entry) => entry.id);
  if (selectedId === null || !ownedIds.includes(selectedId)) selectedId = save.team[0] ?? ownedIds[0] ?? null;
  const screen = el('div', 'idle-screen idle-roster');

  const head = el('div', 'idle-screen__head idle-roster__head');
  appendChildren(
    head,
    el('h2', 'idle-screen__title', t('idle.roster.title')),
    el('span', 'idle-muted', t('idle.roster.owned', { owned: ownedIds.length, total: config.characters.characters.length })),
  );
  screen.append(head);

  const layout = el('div', 'idle-roster__layout');
  const strip = buildCharStrip(ctx, save, selectedId);
  const hero = selectedId === null ? el('div', 'idle-roster__stage') : buildHero(ctx, save, selectedId);
  const panel = selectedId === null ? el('div', 'idle-card idle-roster__panel') : buildPanel(ctx, save, selectedId);
  const gearCard = buildGearCard(ctx, save, selectedId);
  const mainGrid = el('div', 'idle-roster__body');
  appendChildren(mainGrid, panel, hero, gearCard);
  appendChildren(layout, strip, mainGrid);
  screen.append(layout);

  const fab = el('button', 'idle-roster__fab');
  fab.type = 'button';
  fab.title = t('idle.roster.title');
  fab.setAttribute('aria-label', t('idle.roster.title'));
  fab.append(tabIcon('roster'));
  fab.addEventListener('click', (): void => {
    const body = el('div', 'idle-roster__modalgrid');
    body.append(renderCharGrid(ctx, {
      ctx,
      save: ctx.getSave(),
      selectedId,
      onPick: (charId): void => {
        selectedId = charId;
        ctx.closeModal();
        ctx.rerender();
      },
    }));
    ctx.openModal({
      title: t('idle.roster.title'),
      body,
      actions: [{ label: t('common.close') }],
    });
  });
  screen.append(fab);

  return screen;
}
