/**
 * 裝備畫面：列出全部持有裝備（含穿戴者）、強化／突破／洗詞條／分解／合成。
 * Gear screen: lists every owned item with its wearer, plus enhance/ascend/reroll/dismantle and crafting.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { craftCost } from '../../core/equipment';
import { craftEquipment, type IdleSave } from '../../core/player';
import type { SlotId } from '../../core/types';
import type { IdleConfig } from '../../data/config';
import type { IdleUiContext } from '../context';
import { itemLevelText, itemMods, itemName, modsText, num, slotName } from '../format';
import { buildGearActions, collectOwned, wearerTag, type OwnedEntry } from '../gearpanel';
import { gearIcon, resourceIcon, slotIcon } from '../icons';

let craftSlot: SlotId = 'head';
let craftTemplateId: string | null = null;

const CRAFT_SLOTS: readonly SlotId[] = ['weapon', 'head', 'body', 'legs', 'boots'];

function buildItemRow(ctx: IdleUiContext, save: IdleSave, entry: OwnedEntry): HTMLElement {
  const config = ctx.config;
  const item = entry.item;
  const row = el('div', `idle-item${entry.wearerId !== null ? ' idle-item--worn' : ''}`);
  const icon = el('div', `idle-item__icon${item.ascension > 0 ? ' idle-item__icon--up' : ''}`);
  icon.append(gearIcon(item.templateId, item.slot));
  const body = el('div', 'idle-item__body');
  const info = el('div', 'idle-item__info');
  const titleRow = el('div', 'idle-item__titlerow');
  titleRow.append(el('span', 'idle-item__name', `${slotName(item.slot)} · ${itemName(config, item)}`), el('span', 'idle-muted', itemLevelText(item)));
  const acc = item.slot === 'weapon' ? undefined : config.equipment.accessories.find((entry) => entry.id === item.templateId);
  const setDef = acc === undefined ? undefined : config.sets.sets.find((entry) => entry.id === acc.setId);
  appendChildren(info, titleRow, wearerTag(ctx, entry.wearerId), el('div', 'idle-muted idle-item__mods', modsText(itemMods(config, item))));
  if (setDef !== undefined) {
    info.append(el('div', 'idle-muted idle-item__set', `${setDef.name}：2件 ${modsText(setDef.twoPiece)}・4件 ${modsText(setDef.fourPiece)}`));
  }
  body.append(info, buildGearActions(ctx, save, item, entry.wearerId));
  row.append(icon, body);

  return row;
}

function craftTemplates(config: IdleConfig, slot: SlotId): { id: string; label: string }[] {
  if (slot === 'weapon') return config.equipment.weapons.map((weapon) => ({ id: weapon.id, label: weapon.name }));

  return config.equipment.accessories.filter((entry) => entry.slot === slot).map((entry) => ({ id: entry.id, label: `${entry.name}` }));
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
  const save = ctx.getSave();
  const entries = collectOwned(save);
  const screen = el('div', 'idle-screen idle-gear');

  const head = el('div', 'idle-screen__head');
  const materials = el('span', 'idle-gear__materials');
  materials.append(resourceIcon('materials'), document.createTextNode(t('idle.gear.materials', { count: save.materials })));
  appendChildren(head, el('h2', 'idle-screen__title', t('idle.gear.title')), materials);
  screen.append(head);

  const layout = el('div', 'idle-gear__layout');
  const listCard = el('div', 'idle-card idle-gear__listcard');
  listCard.append(el('h3', 'idle-card__title', t('idle.gear.ownedTitle', { count: entries.length })));
  if (entries.length === 0) {
    listCard.append(el('p', 'idle-muted', t('idle.gear.noOwned')));
  } else {
    const list = el('div', 'idle-gear__list');
    for (const entry of entries) list.append(buildItemRow(ctx, save, entry));
    listCard.append(list);
  }
  appendChildren(layout, listCard, buildCraftCard(ctx, save));
  screen.append(layout);

  return screen;
}
