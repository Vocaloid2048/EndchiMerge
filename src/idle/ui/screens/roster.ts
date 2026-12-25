/**
 * 角色畫面：左側角色網格（排序篩選）、中央大立繪、右側數值技能養成與穿戴裝備。
 * Roster screen: character grid on the left, large portrait in the centre, stats, skills, growth and worn gear on the right.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import {
  assignTeamSlot,
  autoEquipCharacter,
  breakthroughCharacterOnce,
  levelUpCharacterBy,
  memberView,
  TEAM_SIZE,
  useUniversalOn,
  type IdleSave,
} from '../../core/player';
import { breakthroughCost, characterLevelCost, levelCap } from '../../core/progression';
import { EQUIP_SLOT_IDS } from '../../core/player';
import type { CombatStats } from '../../core/stats';
import type { CharacterDef, EquipmentItem, ModStat, Role, SkillDef, StatMod } from '../../core/types';
import type { IdleUiContext } from '../context';
import { renderCharGrid } from '../chargrid';
import { attrName, itemLevelText, itemMods, itemName, modText, modsText, num, pct, portraitUrl, rarityClass, skillName, slotName, statValue, stars } from '../format';
import { buildGearActions, openSlotGearPicker } from '../gearpanel';
import { ATTRIBUTE_PALETTE, attrIcon, gearIcon, slotIcon, tabIcon, uiIcon } from '../icons';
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
      case 'damage': {
        const tgt = eff.target === 'allEnemies' ? '全體' : '敵方';
        const shield = eff.shieldMult !== undefined && eff.shieldMult > 1 ? `（破盾×${eff.shieldMult}）` : '';
        parts.push(`${tgt}${Math.round(eff.multiplier * 100)}%傷害${shield}`);
        break;
      }
      case 'heal': {
        const tgt = eff.target === 'allAllies' ? '全體' : '最低血隊友';
        parts.push(`回復${tgt}${Math.round(eff.multiplier * 100)}%`);
        break;
      }
      case 'shield': {
        const tgt = eff.target === 'allAllies' ? '全體' : '自身';
        parts.push(`${tgt}${Math.round(eff.multiplier * 100)}%護盾`);
        break;
      }
      case 'taunt':
        parts.push(`嘲諷${String(eff.rounds)}回合`);
        break;
      case 'stun':
        parts.push(`暈眩${String(eff.rounds)}回合`);
        break;
      case 'dot':
        parts.push(`灼傷${Math.round(eff.multiplier * 100)}%×${String(eff.rounds)}回合`);
        break;
      case 'energy':
        parts.push(`氣力+${String(eff.amount)}`);
        break;
      case 'status': {
        const who = eff.target === 'allAllies' ? '全隊' : '敵方';
        const sign = eff.amount >= 0 ? '+' : '';
        parts.push(`${who}${eff.stat}${sign}${Math.round(eff.amount * 100)}%`);
        break;
      }
      default:
        break;
    }
  }
  const cd = skill.cooldown > 0 ? `（冷卻 ${String(skill.cooldown)}）` : '';

  return `${parts.join('・')}${cd}`;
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
    el('h3', `idle-roster__name ${rarityClass(character.rarity)}`, character.name),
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
  const list = el('div', 'idle-roster__gmods');
  const mods = itemMods(config, item);
  for (const mod of mods) {
    const matched = (weights[mod.stat] ?? 0) >= 0.7;
    const line = el('div', `idle-roster__gmodline${matched ? ' idle-roster__gmodline--match' : ''}`);
    let suffix = '';
    if (item.affix !== null && mod === mods[mods.length - 1] && mod.stat === item.affix.stat) {
      const def = config.equipment.affixes.find((a) => a.stat === mod.stat);
      if (def !== undefined && def.max > 0) {
        suffix = mod.value >= def.max * 0.999 ? ' ⭐' : `（最高 ${statValue(mod.stat, def.max)}）`;
      }
    }
    line.textContent = `${modText(mod)}${suffix}`;
    list.append(line);
  }

  return list;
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
    if (item !== null) {
      const score = scoreGearForRole(config, item, role);
      const tier = score >= 120 ? ' idle-gscore--max' : score >= 100 ? ' idle-gscore--great' : '';
      const badge = el('span', `idle-gscore${tier}`, `${String(score)}分`);
      badge.title = score >= 120 ? '大畢業' : score >= 100 ? '小畢業' : '裝備評分';
      head.append(badge);
    }
    cell.append(head);
    if (item === null) {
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
      title.append(el('span', undefined, itemLevelText(item)), buildModLines(config, item, role));
      const compactBtn = el('button', 'idle-roster__gcompact');
      compactBtn.type = 'button';
      compactBtn.title = `${slotName(slot)} · ${itemName(config, item)}`;
      compactBtn.append(el('span', 'idle-roster__gcompactlv', itemLevelText(item)));
      compactBtn.addEventListener('click', (): void => {
        const renderModal = (): void => {
          const latestSave = ctx.getSave();
          const latestItem = latestSave.loadouts[charId]?.[slot] ?? null;
          if (latestItem === null) {
            ctx.closeModal();

            return;
          }
          const score = scoreGearForRole(config, latestItem, role);
          const tier = score >= 120 ? ' idle-gscore--max' : score >= 100 ? ' idle-gscore--great' : '';
          const modalBody = el('div', 'idle-gearmodal');
          const summary = el('div', 'idle-gearmodal__head');
          const iconBox = el('span', 'idle-gearmodal__icon');
          iconBox.append(gearIcon(latestItem.templateId, slot));
          const info = el('div', 'idle-gearmodal__info');
          const lvRow = el('div', 'idle-gearmodal__level');
          lvRow.append(
            document.createTextNode(itemLevelText(latestItem)),
            el('span', `idle-gscore${tier}`, `${String(score)}分`),
          );
          info.append(lvRow, buildModLines(config, latestItem, role));
          summary.append(iconBox, info);

          const swapBtn = el('button', 'idle-btn idle-btn--sm idle-btn--primary idle-gearmodal__swap', '更換');
          swapBtn.type = 'button';
          swapBtn.addEventListener('click', (): void => {
            ctx.closeModal();
            openSlotGearPicker(ctx, charId, slot);
          });
          summary.append(swapBtn);

          modalBody.append(
            summary,
            buildGearActions(ctx, latestSave, latestItem, charId, {
              grid: true,
              closeOnUnequip: true,
              onChanged: renderModal,
            }),
          );
          ctx.openModal({
            title: `${slotName(slot)} · ${itemName(config, latestItem)}${latestItem.locked === true ? ' 🔒' : ''}`,
            body: modalBody,
            actions: [{ label: t('common.close') }],
          });
        };
        renderModal();
      });
      cell.append(title, compactBtn, buildGearActions(ctx, save, item, charId));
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
  addSkill(t('idle.roster.passive'), character.passive.name, modsText(passiveMods));
  panel.append(skillsTitle, skills);

  const actions = el('div', 'idle-actions idle-roster__actions');
  const levelCost = characterLevelCost(owned.level, balance);
  const levelUp = el('button', 'idle-btn idle-btn--sm idle-btn--primary', `${t('idle.roster.levelUp')}（${t('idle.roster.cost', { gold: num(levelCost.gold), exp: num(levelCost.exp) })}）`);
  levelUp.type = 'button';
  levelUp.disabled = atCap || save.wallet.gold < levelCost.gold || save.wallet.exp < levelCost.exp;
  levelUp.addEventListener('click', (): void => {
    const result = levelUpCharacterBy(ctx.getSave(), charId, config, 1);
    if (result !== null) ctx.commit(result.save);
  });
  actions.append(levelUp);

  const levelMax = el('button', 'idle-btn idle-btn--sm', t('idle.roster.levelUpMax'));
  levelMax.type = 'button';
  levelMax.disabled = levelUp.disabled;
  levelMax.addEventListener('click', (): void => {
    const result = levelUpCharacterBy(ctx.getSave(), charId, config, 1000);
    if (result !== null) ctx.commit(result.save);
  });
  actions.append(levelMax);

  const breakCost = breakthroughCost(owned.breakthrough, balance);
  const breakthrough = el('button', 'idle-btn idle-btn--sm', `${t('idle.roster.breakthrough')}（${t('idle.roster.breakCost', { gold: num(breakCost.gold), essence: num(breakCost.essence) })}）`);
  breakthrough.type = 'button';
  breakthrough.disabled = !canBreak || !atCap || save.wallet.gold < breakCost.gold || save.wallet.essence < breakCost.essence;
  breakthrough.title = atCap ? '' : t('idle.roster.needBreakthrough');
  breakthrough.addEventListener('click', (): void => {
    const next = breakthroughCharacterOnce(ctx.getSave(), charId, config);
    if (next !== null) ctx.commit(next);
  });
  actions.append(breakthrough);

  const universal = el('button', 'idle-btn idle-btn--sm', `${t('idle.roster.useUniversal')}（${save.ledger.universalConstellations}）`);
  universal.type = 'button';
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
      el('div', 'idle-roster__sethead', `${setDef.name}（${String(count)} / 4）`),
      el('div', `idle-roster__setline${count >= 2 ? ' idle-roster__setline--on' : ''}`, `2件套：${modsText(setDef.twoPiece)}`),
      el('div', `idle-roster__setline${count >= 4 ? ' idle-roster__setline--on' : ''}`, `4件套：${modsText(setDef.fourPiece)}`),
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
