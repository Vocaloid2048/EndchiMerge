/**
 * 鍛造畫面：左側／上方選擇部位與圖像化模板卡片、即時預覽主詞條與套裝效果，下方管理備用背包。
 * Forge screen: visual slot tabs & template cards, live main-stat/set preview, and spare inventory list.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { craftCost, enhanceCost, ensureFourSubstats, rerollSubstatsCost } from '../../core/equipment';
import {
  advanceSeed,
  craftEquipment,
  dismantleEquipment,
  enhanceEquipment,
  equipmentCatalogOf,
  rerollUnlockedSubstats,
  toggleEquipmentLock,
  toggleSubstatLock,
  type IdleSave,
} from '../../core/player';
import { createRng } from '../../core/rng';
import type { EquipmentItem, SlotId } from '../../core/types';
import type { IdleConfig } from '../../data/config';
import type { IdleUiContext } from '../context';
import { itemMods, itemName, modText, modsText, num, setName, slotName, statValue, templateName } from '../format';
import { collectOwned, openWearerPicker, type OwnedEntry } from '../gearpanel';
import { localGearModalText } from '../i18nData';
import { gearIcon, resourceIcon, slotIcon } from '../icons';

let craftSlot: SlotId = 'weapon';
let craftTemplateId: string | null = null;

const CRAFT_SLOTS: readonly SlotId[] = ['weapon', 'head', 'body', 'legs', 'boots'];

function openSpareGearModal(ctx: IdleUiContext, uid: string): void {
  const config = ctx.config;
  const renderModal = (): void => {
    const latestSave = ctx.getSave();
    const latestItem: EquipmentItem | undefined = latestSave.inventory.find((entry) => entry.uid === uid);
    if (latestItem === undefined) {
      ctx.closeModal();
      return;
    }
    const catalog = equipmentCatalogOf(config);
    const substats = ensureFourSubstats(latestItem, catalog, createRng(latestSave.seed));
    const rerollPrice = rerollSubstatsCost(substats.filter((s) => s.locked === true).length);

    const modalBody = el('div', 'idle-gmodal');

    const top = el('div', 'idle-gmodal__head');
    const iconBox = el('span', 'idle-gmodal__icon');
    iconBox.append(gearIcon(latestItem.templateId, latestItem.slot));
    const headInfo = el('div', 'idle-gmodal__headinfo');
    const titleRow = el('div', 'idle-gmodal__titlerow');
    titleRow.append(el('span', 'idle-gmodal__name', itemName(config, latestItem)));
    headInfo.append(
      titleRow,
      el('div', 'idle-muted idle-gmodal__meta', `${slotName(latestItem.slot)} · Lv.${String(latestItem.level)} / 20`),
    );
    top.append(iconBox, headInfo);
    modalBody.append(top);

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

    const subsWrap = el('div', 'idle-gmodal__subs');
    substats.forEach((sub, idx) => {
      const def = config.equipment.affixes.find((a) => a.stat === sub.stat);
      const isMax = def !== undefined && def.max > 0 && sub.value >= def.max * 0.999;
      const subRow = el('div', `idle-gmodal__sub${sub.locked === true ? ' idle-gmodal__sub--locked' : ''}`);
      const textWrap = el('div', 'idle-gmodal__subtext');
      textWrap.append(el('span', 'idle-gmodal__subval', modText(sub)));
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
    rerollBtn.append(el('div', 'idle-gmodal__menutitle', t('idle.roster.reroll')), rerollCostWrap);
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
    if (latestItem.level >= 20) enhCostWrap.textContent = 'MAX';
    else enhCostWrap.append(resourceIcon('gold'), document.createTextNode(num(enhPrice)));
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
      enhMaxBtn.append(el('div', 'idle-gmodal__menutitle', localGearModalText('enhanceTo', targetLv)), maxCostWrap);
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

    const foot = el('div', 'idle-gmodal__foot idle-gmodal__foot--triple');
    const equipBtn = el('button', 'idle-btn idle-btn--sm idle-btn--primary', t('idle.gear.equip'));
    equipBtn.type = 'button';
    equipBtn.addEventListener('click', (): void => {
      openWearerPicker(ctx, latestItem);
    });
    const protectBtn = el('button', `idle-btn idle-btn--sm${latestItem.locked === true ? ' idle-btn--primary' : ''}`, t(latestItem.locked === true ? 'idle.roster.locked' : 'idle.roster.lock'));
    protectBtn.type = 'button';
    protectBtn.addEventListener('click', (): void => {
      const next = toggleEquipmentLock(ctx.getSave(), latestItem.uid);
      if (next !== null) {
        ctx.commit(next);
        renderModal();
      }
    });
    const dismantleBtn = el('button', 'idle-btn idle-btn--sm', t('idle.gear.dismantle'));
    dismantleBtn.type = 'button';
    dismantleBtn.disabled = latestItem.locked === true;
    dismantleBtn.addEventListener('click', (): void => {
      const result = dismantleEquipment(ctx.getSave(), latestItem.uid, config);
      if (result !== null) {
        ctx.closeModal();
        ctx.commit(result.save);
      }
    });
    foot.append(equipBtn, protectBtn, dismantleBtn);
    modalBody.append(foot);

    ctx.openModal({
      title: `${slotName(latestItem.slot)} · ${itemName(config, latestItem)}`,
      body: modalBody,
      actions: [],
    });
  };
  renderModal();
}

function buildItemTile(ctx: IdleUiContext, entry: OwnedEntry): HTMLButtonElement {
  const item = entry.item;
  const tile = el('button', 'idle-forge__tile');
  tile.type = 'button';
  tile.title = `${itemName(ctx.config, item)} · Lv.${String(item.level)}`;

  const slotBadge = el('span', 'idle-forge__tileslot');
  slotBadge.append(slotIcon(item.slot));
  tile.append(slotBadge);

  if (item.locked === true) {
    tile.append(el('span', 'idle-forge__tilelock', '🔒'));
  }

  const iconWrap = el('span', 'idle-forge__tileico');
  iconWrap.append(gearIcon(item.templateId, item.slot));
  tile.append(iconWrap);

  tile.append(el('span', 'idle-forge__tilelv', `Lv.${String(item.level)}`));

  tile.addEventListener('click', (): void => {
    openSpareGearModal(ctx, item.uid);
  });

  return tile;
}

function craftTemplates(config: IdleConfig, slot: SlotId): { id: string; label: string; setName?: string }[] {
  if (slot === 'weapon') return config.equipment.weapons.map((weapon) => ({ id: weapon.id, label: templateName(config, weapon.id) }));

  return config.equipment.accessories
    .filter((entry) => entry.slot === slot)
    .map((entry) => ({
      id: entry.id,
      label: templateName(config, entry.id),
      setName: (() => {
        const s = config.sets.sets.find((st) => st.id === entry.setId);
        return s === undefined ? undefined : setName(s.id, s.name);
      })(),
    }));
}

function buildPreview(config: IdleConfig, slot: SlotId, templateId: string | null): HTMLElement {
  const box = el('div', 'idle-forge__preview');
  if (templateId === null) return box;
  const iconWrap = el('div', 'idle-forge__previewicon');
  iconWrap.append(gearIcon(templateId, slot));
  const textWrap = el('div', 'idle-forge__previewtext');
  if (slot === 'weapon') {
    const weapon = config.equipment.weapons.find((w) => w.id === templateId);
    if (weapon !== undefined) {
      textWrap.append(
        el('div', 'idle-forge__previewname', templateName(config, weapon.id)),
        el('div', 'idle-forge__previewmain', t('idle.forge.mainStat', { mods: modsText([{ stat: 'atkPct', value: weapon.atkPctBase }]) })),
      );
    }
  } else {
    const acc = config.equipment.accessories.find((a) => a.id === templateId);
    if (acc !== undefined) {
      const setDef = config.sets.sets.find((s) => s.id === acc.setId);
      textWrap.append(
        el('div', 'idle-forge__previewname', templateName(config, acc.id)),
        el('div', 'idle-forge__previewmain', t('idle.forge.mainStat', { mods: modsText([{ stat: acc.main.pct.stat, value: acc.main.pct.base }]) })),
      );
      if (setDef !== undefined) {
        textWrap.append(el('div', 'idle-item__set', `${setName(setDef.id, setDef.name)}: 2pc ${modsText(setDef.twoPiece)}・4pc ${modsText(setDef.fourPiece)}`));
      }
    }
  }
  box.append(iconWrap, textWrap);

  return box;
}

function buildCraftCard(ctx: IdleUiContext, save: IdleSave): HTMLElement {
  const config = ctx.config;
  const card = el('div', 'idle-card idle-gear__craft');
  card.append(el('h3', 'idle-card__title', t('idle.gear.craft')));

  const tabs = el('div', 'idle-tabs');
  for (const slot of CRAFT_SLOTS) {
    const button = el('button', `idle-tab${craftSlot === slot ? ' idle-tab--active' : ''}`);
    button.type = 'button';
    button.append(slotIcon(slot), el('span', undefined, slotName(slot)));
    button.addEventListener('click', (): void => {
      craftSlot = slot;
      craftTemplateId = null;
      ctx.rerender();
    });
    tabs.append(button);
  }
  card.append(tabs);

  const templates = craftTemplates(config, craftSlot);
  if (craftTemplateId === null || !templates.some((entry) => entry.id === craftTemplateId)) {
    craftTemplateId = templates[0]?.id ?? null;
  }

  const grid = el('div', 'idle-forge__templates');
  for (const entry of templates) {
    const active = entry.id === craftTemplateId;
    const tpl = el('button', `idle-forge__tpl${active ? ' idle-forge__tpl--active' : ''}`);
    tpl.type = 'button';
    const ico = el('span', 'idle-forge__tplico');
    ico.append(gearIcon(entry.id, craftSlot));
    const txt = el('div', 'idle-forge__tpltxt');
    txt.append(el('div', 'idle-forge__tplname', entry.label));
    if (entry.setName !== undefined) txt.append(el('div', 'idle-muted idle-forge__tplset', entry.setName));
    tpl.append(ico, txt);
    tpl.addEventListener('click', (): void => {
      craftTemplateId = entry.id;
      ctx.rerender();
    });
    grid.append(tpl);
  }
  card.append(grid, buildPreview(config, craftSlot, craftTemplateId));

  const cost = craftCost(config.equipment);
  const costRow = el('div', 'idle-forge__costrow');
  const matChip = el('span', `idle-forge__costchip${save.materials < cost.materials ? ' idle-forge__costchip--low' : ''}`);
  matChip.append(resourceIcon('materials'), document.createTextNode(`${t('idle.res.materials')} ${num(cost.materials)}`));
  const goldChip = el('span', `idle-forge__costchip${save.wallet.gold < cost.gold ? ' idle-forge__costchip--low' : ''}`);
  goldChip.append(resourceIcon('gold'), document.createTextNode(`${t('idle.res.gold')} ${num(cost.gold)}`));
  costRow.append(matChip, goldChip);

  const button = el('button', 'idle-btn idle-btn--primary idle-forge__btn', t('idle.gear.craftButton'));
  button.type = 'button';
  button.disabled = craftTemplateId === null || save.materials < cost.materials || save.wallet.gold < cost.gold;
  button.addEventListener('click', (): void => {
    const target = craftTemplateId;
    if (target === null) return;
    const result = craftEquipment(ctx.getSave(), target, config);
    if (result !== null) {
      ctx.commit(result.save);
      ctx.toast(t('idle.forge.crafted', { name: itemName(config, result.item) }));
    }
  });
  card.append(costRow, button);

  return card;
}

/** 渲染鍛造畫面。 / Renders the forge screen. */
export function renderGear(ctx: IdleUiContext): HTMLElement {
  const save = ctx.getSave();
  const spare = collectOwned(save).filter((entry) => entry.wearerId === null);
  const screen = el('div', 'idle-screen idle-gear');

  const head = el('div', 'idle-screen__head');
  const materials = el('span', 'idle-gear__materials');
  materials.append(resourceIcon('materials'), document.createTextNode(t('idle.gear.materials', { count: save.materials })));
  appendChildren(head, el('h2', 'idle-screen__title', t('idle.gear.title')), materials);
  screen.append(head);

  const layout = el('div', 'idle-gear__layout');
  const listCard = el('div', 'idle-card idle-gear__listcard');
  listCard.append(el('h3', 'idle-card__title', t('idle.forge.spareTitle', { count: spare.length })));
  if (spare.length === 0) {
    listCard.append(el('p', 'idle-muted', t('idle.forge.spareEmpty')));
  } else {
    const list = el('div', 'idle-forge__grid');
    for (const entry of spare) list.append(buildItemTile(ctx, entry));
    listCard.append(list);
  }
  appendChildren(layout, buildCraftCard(ctx, save), listCard);
  screen.append(layout);

  return screen;
}
