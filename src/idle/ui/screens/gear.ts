/**
 * 鍛造畫面：左側／上方選擇部位與圖像化模板卡片、即時預覽主詞條與套裝效果，下方管理備用背包。
 * Forge screen: visual slot tabs & template cards, live main-stat/set preview, and spare inventory list.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { craftCost } from '../../core/equipment';
import { craftEquipment, type IdleSave } from '../../core/player';
import type { SlotId } from '../../core/types';
import type { IdleConfig } from '../../data/config';
import type { IdleUiContext } from '../context';
import { itemMods, itemName, modsText, num, setName, slotName, templateName } from '../format';
import { buildGearActions, collectOwned, type OwnedEntry } from '../gearpanel';
import { gearIcon, resourceIcon, slotIcon } from '../icons';

let craftSlot: SlotId = 'weapon';
let craftTemplateId: string | null = null;

const CRAFT_SLOTS: readonly SlotId[] = ['weapon', 'head', 'body', 'legs', 'boots'];

function buildItemRow(ctx: IdleUiContext, save: IdleSave, entry: OwnedEntry): HTMLElement {
  const config = ctx.config;
  const item = entry.item;
  const row = el('div', 'idle-item idle-forge__item');
  const icon = el('div', 'idle-item__icon');
  icon.append(gearIcon(item.templateId, item.slot));
  const body = el('div', 'idle-item__body');
  const info = el('div', 'idle-item__info');
  const titleRow = el('div', 'idle-item__titlerow');
  titleRow.append(
    el('span', 'idle-item__name', `${itemName(config, item)}${item.locked === true ? ' 🔒' : ''}`),
    el('span', 'idle-muted', `${slotName(item.slot)} · Lv.${String(item.level)} / 20`),
  );
  const acc = item.slot === 'weapon' ? undefined : config.equipment.accessories.find((a) => a.id === item.templateId);
  const setDef = acc === undefined ? undefined : config.sets.sets.find((s) => s.id === acc.setId);
  appendChildren(info, titleRow, el('div', 'idle-muted idle-item__mods', modsText(itemMods(config, item))));
  if (setDef !== undefined) {
    info.append(el('div', 'idle-muted idle-item__set', `${setName(setDef.id, setDef.name)}: 2pc ${modsText(setDef.twoPiece)}・4pc ${modsText(setDef.fourPiece)}`));
  }
  body.append(info, buildGearActions(ctx, save, item, null));
  row.append(icon, body);

  return row;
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
    const list = el('div', 'idle-gear__list');
    for (const entry of spare) list.append(buildItemRow(ctx, save, entry));
    listCard.append(list);
  }
  appendChildren(layout, buildCraftCard(ctx, save), listCard);
  screen.append(layout);

  return screen;
}
