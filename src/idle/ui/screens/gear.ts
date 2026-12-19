/**
 * 裝備畫面：角色裝備欄、背包、強化／突破／洗詞條／分解與合成。
 * Gear screen: character slots, inventory, enhance/ascend/reroll/dismantle and crafting.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { ascensionCost, craftCost, enhanceCost, itemLevelCap } from '../../core/equipment';
import {
  advanceSeed,
  ascendEquipment,
  craftEquipment,
  dismantleEquipment,
  enhanceEquipment,
  equipItem,
  rerollEquipmentAffix,
  unequipItem,
  type IdleSave,
} from '../../core/player';
import { createRng } from '../../core/rng';
import type { EquipmentItem, SlotId } from '../../core/types';
import type { IdleConfig } from '../../data/config';
import type { IdleUiContext } from '../context';
import { charName, itemLevelText, itemMods, itemName, modsText, num, slotName } from '../format';

let selectedCharId: string | null = null;
let craftSlot: SlotId = 'head';
let craftTemplateId: string | null = null;

const CRAFT_SLOTS: readonly SlotId[] = ['weapon', 'head', 'body', 'legs', 'boots'];

function selectCharacter(ctx: IdleUiContext, save: IdleSave, value: string): void {
  selectedCharId = value;
  ctx.commit(save, true);
}

function buildActionButtons(ctx: IdleUiContext, save: IdleSave, item: EquipmentItem, charId: string | null, slot: SlotId | null): HTMLElement {
  const config = ctx.config;
  const balance = config.balance;
  const row = el('div', 'idle-actions idle-actions--tight');

  if (charId !== null && slot !== null) {
    const unequip = el('button', 'idle-btn idle-btn--sm', t('idle.gear.unequip'));
    unequip.type = 'button';
    unequip.addEventListener('click', (): void => {
      const next = unequipItem(ctx.getSave(), charId, slot);
      if (next !== null) ctx.commit(next);
    });
    row.append(unequip);
  } else {
    const equip = el('button', 'idle-btn idle-btn--sm idle-btn--primary', t('idle.gear.equip'));
    equip.type = 'button';
    equip.disabled = selectedCharId === null || save.ledger.owned[selectedCharId] === undefined;
    equip.addEventListener('click', (): void => {
      const target = selectedCharId;
      if (target === null) return;
      const next = equipItem(ctx.getSave(), target, item.uid);
      if (next !== null) ctx.commit(next);
    });
    row.append(equip);
  }

  const cap = itemLevelCap(item, balance.growth);
  const enhancePrice = enhanceCost(item, balance);
  const enhance = el('button', 'idle-btn idle-btn--sm', `${t('idle.gear.enhance')}（${num(enhancePrice)}）`);
  enhance.type = 'button';
  enhance.disabled = item.level >= cap || save.wallet.gold < enhancePrice;
  enhance.addEventListener('click', (): void => {
    const result = enhanceEquipment(ctx.getSave(), item.uid, config);
    if (result !== null) ctx.commit(result.save);
  });
  row.append(enhance);

  const table = item.slot === 'weapon' ? balance.growth.weapon : balance.growth.accessory;
  const ascPrice = ascensionCost(item, balance);
  const ascend = el('button', 'idle-btn idle-btn--sm', `${t('idle.gear.ascend')}（${t('idle.roster.breakCost', { gold: num(ascPrice.gold), essence: num(ascPrice.essence) })}）`);
  ascend.type = 'button';
  ascend.disabled = item.level < cap || item.ascension >= table.maxAscension || save.wallet.gold < ascPrice.gold || save.wallet.essence < ascPrice.essence;
  ascend.addEventListener('click', (): void => {
    const result = ascendEquipment(ctx.getSave(), item.uid, config);
    if (result !== null) ctx.commit(result.save);
  });
  row.append(ascend);

  const rerollCost = balance.shards.rerollCostFragments;
  const reroll = el('button', 'idle-btn idle-btn--sm', `${t('idle.gear.reroll')}（${t('idle.gear.rerollCost', { cost: rerollCost })}）`);
  reroll.type = 'button';
  reroll.disabled = save.wallet.universalFragments < rerollCost;
  reroll.addEventListener('click', (): void => {
    const current = ctx.getSave();
    const result = rerollEquipmentAffix(current, item.uid, config, createRng(current.seed));
    if (result === null) return;
    ctx.commit(advanceSeed(result.save));
  });
  row.append(reroll);

  if (charId === null) {
    const dismantle = el('button', 'idle-btn idle-btn--sm', t('idle.gear.dismantle'));
    dismantle.type = 'button';
    dismantle.addEventListener('click', (): void => {
      const result = dismantleEquipment(ctx.getSave(), item.uid, config);
      if (result !== null) ctx.commit(result.save);
    });
    row.append(dismantle);
  }

  return row;
}

function buildItemRow(ctx: IdleUiContext, save: IdleSave, item: EquipmentItem, charId: string | null, slot: SlotId | null): HTMLElement {
  const config = ctx.config;
  const row = el('div', 'idle-item');
  const info = el('div', 'idle-item__info');
  appendChildren(
    info,
    el('div', 'idle-item__name', `${slotName(item.slot)} · ${itemName(config, item)}`),
    el('div', 'idle-muted', itemLevelText(item)),
    el('div', 'idle-muted idle-item__mods', modsText(itemMods(config, item))),
  );
  row.append(info, buildActionButtons(ctx, save, item, charId, slot));

  return row;
}

function buildEquippedCard(ctx: IdleUiContext, save: IdleSave, charId: string): HTMLElement {
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', t('idle.gear.equipped')));
  const loadout = save.loadouts[charId];
  for (const slot of ['weapon', 'head', 'body', 'legs', 'boots'] as const) {
    const item = loadout?.[slot] ?? null;
    if (item === null) {
      const empty = el('div', 'idle-item idle-item--empty');
      appendChildren(empty, el('span', 'idle-muted', `${slotName(slot)}：${t('idle.gear.empty')}`));
      card.append(empty);
      continue;
    }
    card.append(buildItemRow(ctx, save, item, charId, slot));
  }

  return card;
}

function buildInventoryCard(ctx: IdleUiContext, save: IdleSave): HTMLElement {
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', t('idle.gear.inventory', { count: save.inventory.length })));
  if (save.inventory.length === 0) {
    card.append(el('p', 'idle-muted', t('idle.gear.empty')));

    return card;
  }
  for (const item of save.inventory) card.append(buildItemRow(ctx, save, item, null, null));

  return card;
}

function craftTemplates(config: IdleConfig, slot: SlotId): { id: string; label: string }[] {
  if (slot === 'weapon') return config.equipment.weapons.map((weapon) => ({ id: weapon.id, label: weapon.name }));

  return config.equipment.accessories.filter((entry) => entry.slot === slot).map((entry) => ({ id: entry.id, label: `${entry.name}` }));
}

function buildCraftCard(ctx: IdleUiContext, save: IdleSave): HTMLElement {
  const config = ctx.config;
  const card = el('div', 'idle-card');
  card.append(el('h3', 'idle-card__title', t('idle.gear.craft')));
  const tabs = el('div', 'idle-tabs');
  for (const slot of CRAFT_SLOTS) {
    const button = el('button', `idle-tab${craftSlot === slot ? ' idle-tab--active' : ''}`, slotName(slot));
    button.type = 'button';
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
  const label = el('label', 'idle-field');
  label.append(el('span', 'idle-muted', t('idle.gear.pickTemplate')));
  const select = el('select', 'idle-select');
  for (const entry of templates) {
    const option = el('option', undefined, entry.label);
    option.value = entry.id;
    option.selected = entry.id === craftTemplateId;
    select.append(option);
  }
  select.addEventListener('change', (): void => {
    craftTemplateId = select.value;
    ctx.rerender();
  });
  label.append(select);
  card.append(label);

  const cost = craftCost(config.equipment);
  card.append(el('p', 'idle-muted', t('idle.gear.craftNeed', { materials: cost.materials, gold: num(cost.gold) })));
  const button = el('button', 'idle-btn idle-btn--primary', t('idle.gear.craftButton'));
  button.type = 'button';
  button.disabled = craftTemplateId === null || save.materials < cost.materials || save.wallet.gold < cost.gold;
  button.addEventListener('click', (): void => {
    const target = craftTemplateId;
    if (target === null) return;
    const result = craftEquipment(ctx.getSave(), target, config);
    if (result !== null) ctx.commit(result.save);
  });
  card.append(button);
  return card;
}

/** 渲染裝備畫面。 / Renders the gear screen. */
export function renderGear(ctx: IdleUiContext): HTMLElement {
  const config = ctx.config;
  const save = ctx.getSave();
  const ownedIds = Object.keys(save.ledger.owned);
  if (selectedCharId === null || !ownedIds.includes(selectedCharId)) selectedCharId = save.team[0] ?? ownedIds[0] ?? null;
  const screen = el('div', 'idle-screen idle-gear');

  const head = el('div', 'idle-screen__head');
  appendChildren(head, el('h2', 'idle-screen__title', t('idle.gear.title')), el('span', 'idle-muted', t('idle.gear.materials', { count: save.materials })));
  screen.append(head);

  const picker = el('label', 'idle-field');
  picker.append(el('span', 'idle-muted', t('idle.gear.character')));
  const select = el('select', 'idle-select');
  for (const id of ownedIds) {
    const option = el('option', undefined, charName(config, id));
    option.value = id;
    option.selected = id === selectedCharId;
    select.append(option);
  }
  select.addEventListener('change', (): void => {
    selectCharacter(ctx, ctx.getSave(), select.value);
  });
  picker.append(select);
  screen.append(picker);

  const layout = el('div', 'idle-gear__layout');
  const left = el('div', 'idle-stack');
  if (selectedCharId !== null) left.append(buildEquippedCard(ctx, save, selectedCharId));
  left.append(buildCraftCard(ctx, save));
  const right = el('div', 'idle-stack');
  right.append(buildInventoryCard(ctx, save));
  appendChildren(layout, left, right);
  screen.append(layout);

  return screen;
}
