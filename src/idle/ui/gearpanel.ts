/**
 * 裝備操作共用元件：持有裝備收集、強化／突破／洗詞條／脫下按鈕，以及選擇穿戴者的面板。
 * Shared gear widgets: owned-item collection, enhance/ascend/reroll/unequip buttons and the wearer picker.
 */

import { t } from '../../i18n';
import { appendChildren, el } from '../../ui/dom';
import { ascensionCost, enhanceCost, itemLevelCap } from '../core/equipment';
import {
  advanceSeed,
  ascendEquipment,
  dismantleEquipment,
  enhanceEquipment,
  equipItem,
  EQUIP_SLOT_IDS,
  memberView,
  rerollEquipmentAffix,
  toggleEquipmentLock,
  unequipItem,
  type IdleSave,
} from '../core/player';
import { createRng } from '../core/rng';
import type { EquipmentItem, SlotId } from '../core/types';
import type { IdleUiContext } from './context';
import { charName, itemLevelText, itemMods, itemName, modsText, num, portraitUrl, slotName } from './format';
import { gearIcon, slotIcon } from './icons';

export interface OwnedEntry {
  readonly item: EquipmentItem;
  readonly wearerId: string | null;
}

/** 收集所有持有裝備（含已穿戴者）。 / Collects every owned item with its wearer. */
export function collectOwned(save: IdleSave): OwnedEntry[] {
  const entries: OwnedEntry[] = [];
  for (const charId of Object.keys(save.ledger.owned)) {
    const loadout = save.loadouts[charId];
    if (loadout === undefined) continue;
    for (const slot of EQUIP_SLOT_IDS) {
      const item = loadout[slot];
      if (item !== null && item !== undefined) entries.push({ item, wearerId: charId });
    }
  }
  for (const item of save.inventory) entries.push({ item, wearerId: null });

  return entries;
}

/** 為角色指定欄位選擇背包裝備的彈出面板。 / Opens a modal to pick an inventory item for one gear slot. */
export function openSlotGearPicker(ctx: IdleUiContext, charId: string, slot: SlotId): void {
  const config = ctx.config;
  const save = ctx.getSave();
  const candidates = save.inventory.filter((item) => item.slot === slot);
  const body = el('div', 'idle-wearerpick');

  if (candidates.length === 0) {
    ctx.openModal({
      title: t('idle.roster.pickGear', { slot: slotName(slot) }),
      lines: [t('idle.roster.noGearForSlot', { slot: slotName(slot) })],
      actions: [{ label: t('common.close'), primary: true }],
    });

    return;
  }

  for (const item of candidates) {
    const row = el('button', 'idle-wearerrow');
    row.type = 'button';
    const iconWrap = el('span', 'idle-wearerrow__slot');
    iconWrap.append(gearIcon(item.templateId, item.slot));
    const info = el('div', 'idle-wearerrow__info');
    info.append(
      el('div', 'idle-wearerrow__name', `${itemName(config, item)} · ${itemLevelText(item)}`),
      el('div', 'idle-muted idle-wearerrow__current', modsText(itemMods(config, item))),
    );
    row.append(iconWrap, info, el('span', 'idle-wearerrow__pick', t('idle.gear.equip')));
    row.addEventListener('click', (): void => {
      ctx.closeModal();
      const next = equipItem(ctx.getSave(), charId, item.uid);
      if (next !== null) ctx.commit(next);
    });
    body.append(row);
  }

  ctx.openModal({
    title: t('idle.roster.pickGear', { slot: slotName(slot) }),
    lines: [`${charName(config, charId)} · ${slotName(slot)}`],
    body,
    actions: [{ label: t('common.cancel') }],
  });
}

/** 選擇穿戴者的彈出面板。 / Opens the wearer picker modal. */
export function openWearerPicker(ctx: IdleUiContext, item: EquipmentItem): void {
  const config = ctx.config;
  const save = ctx.getSave();
  const body = el('div', 'idle-wearerpick');
  const owned = config.characters.characters.filter((entry) => save.ledger.owned[entry.id] !== undefined);
  for (const character of owned) {
    const view = memberView(save, config, character.id);
    if (view === null) continue;
    const current = save.loadouts[character.id]?.[item.slot] ?? null;
    const row = el('button', 'idle-wearerrow');
    row.type = 'button';
    const frame = el('div', `idle-charframe idle-charframe--r${String(character.rarity)} idle-charframe--pickrow`);
    const img = el('img', 'idle-charframe__img');
    img.src = portraitUrl(character.portrait);
    img.alt = charName(ctx.config, character.id);
    img.decoding = 'async';
    img.draggable = false;
    frame.append(img);
    const info = el('div', 'idle-wearerrow__info');
    const nameRow = el('div', 'idle-wearerrow__name', `${character.name} · Lv.${String(view.owned.level)}`);
    const currentText = current === null ? t('idle.gear.unequipped') : `${slotName(item.slot)}：${itemName(config, current)} ${itemLevelText(current)}`;
    info.append(nameRow, el('div', 'idle-muted idle-wearerrow__current', currentText));
    row.append(frame, info, el('span', 'idle-wearerrow__pick', t('idle.gear.equip')));
    row.addEventListener('click', (): void => {
      ctx.closeModal();
      const next = equipItem(ctx.getSave(), character.id, item.uid);
      if (next !== null) ctx.commit(next);
    });
    body.append(row);
  }
  ctx.openModal({
    title: t('idle.gear.pickWearer'),
    lines: [t('idle.gear.pickWearerHint'), `${slotName(item.slot)} · ${itemName(config, item)}`],
    body,
    actions: [{ label: t('common.cancel') }],
  });
}

/**
 * 裝備操作按鈕列：強化、突破、洗詞條、脫下。
 * Action row for one item: enhance, ascend, reroll and unequip.
 */
export function buildGearActions(
  ctx: IdleUiContext,
  save: IdleSave,
  item: EquipmentItem,
  wearerId: string | null,
  options: { readonly grid?: boolean; readonly closeOnUnequip?: boolean; readonly onChanged?: () => void } = {},
): HTMLElement {
  const config = ctx.config;
  const balance = config.balance;
  const row = el('div', `idle-actions idle-actions--tight${options.grid === true ? ' idle-actions--grid' : ''}`);

  if (wearerId !== null) {
    const unequip = el('button', 'idle-btn idle-btn--sm', t('idle.gear.unequip'));
    unequip.type = 'button';
    unequip.addEventListener('click', (): void => {
      const next = unequipItem(ctx.getSave(), wearerId, item.slot);
      if (next !== null) {
        if (options.closeOnUnequip === true) ctx.closeModal();
        ctx.commit(next);
      }
    });
    row.append(unequip);
  } else {
    const equip = el('button', 'idle-btn idle-btn--sm idle-btn--primary', t('idle.gear.equip'));
    equip.type = 'button';
    equip.addEventListener('click', (): void => {
      openWearerPicker(ctx, item);
    });
    row.append(equip);
  }

  const cap = itemLevelCap(item, balance.growth);
  const enhancePrice = enhanceCost(item, balance);
  const enhance = el('button', 'idle-btn idle-btn--sm', `${t('idle.gear.enhance')}（${t('idle.res.gold')} ${num(enhancePrice)}）`);
  enhance.type = 'button';
  enhance.disabled = item.level >= cap || save.wallet.gold < enhancePrice;
  enhance.addEventListener('click', (): void => {
    const result = enhanceEquipment(ctx.getSave(), item.uid, config);
    if (result !== null) {
      ctx.commit(result.save);
      options.onChanged?.();
    }
  });
  row.append(enhance);

  const table = item.slot === 'weapon' ? balance.growth.weapon : balance.growth.accessory;
  const ascPrice = ascensionCost(item, balance);
  const ascend = el('button', 'idle-btn idle-btn--sm', `${t('idle.gear.ascend')}（${t('idle.roster.breakCost', { gold: num(ascPrice.gold), essence: num(ascPrice.essence) })}）`);
  ascend.type = 'button';
  ascend.disabled = item.level < cap || item.ascension >= table.maxAscension || save.wallet.gold < ascPrice.gold || save.wallet.essence < ascPrice.essence;
  ascend.addEventListener('click', (): void => {
    const result = ascendEquipment(ctx.getSave(), item.uid, config);
    if (result !== null) {
      ctx.commit(result.save);
      options.onChanged?.();
    }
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
    options.onChanged?.();
  });
  row.append(reroll);

  const lockBtn = el('button', `idle-btn idle-btn--sm${item.locked === true ? ' idle-btn--primary' : ''}`, t(item.locked === true ? 'idle.roster.locked' : 'idle.roster.lock'));
  lockBtn.type = 'button';
  lockBtn.addEventListener('click', (): void => {
    const next = toggleEquipmentLock(ctx.getSave(), item.uid);
    if (next !== null) {
      ctx.commit(next);
      options.onChanged?.();
    }
  });
  row.append(lockBtn);

  if (wearerId === null) {
    const dismantle = el('button', 'idle-btn idle-btn--sm', t('idle.gear.dismantle'));
    dismantle.type = 'button';
    dismantle.disabled = item.locked === true;
    dismantle.title = item.locked === true ? '已鎖定的裝備無法分解' : '';
    dismantle.addEventListener('click', (): void => {
      const result = dismantleEquipment(ctx.getSave(), item.uid, config);
      if (result !== null) {
        ctx.commit(result.save);
        options.onChanged?.();
      }
    });
    row.append(dismantle);
  }

  return row;
}

/** 裝備穿戴者標記（名字＋已穿戴標籤）。 / Wearer tag showing the name and the equipped chip. */
export function wearerTag(ctx: IdleUiContext, wearerId: string | null): HTMLElement {
  const wearer = el('div', 'idle-item__wearer');
  if (wearerId === null) {
    wearer.append(el('span', 'idle-chip idle-item__unanchored', t('idle.gear.unequipped')));

    return wearer;
  }
  const character = ctx.config.characters.characters.find((entry) => entry.id === wearerId);
  if (character !== undefined) {
    const img = el('img', 'idle-wearer__portrait');
    img.src = portraitUrl(character.portrait);
    img.alt = charName(ctx.config, character.id);
    img.decoding = 'async';
    img.draggable = false;
    wearer.append(img);
  }
  appendChildren(wearer, el('span', 'idle-wearer__name', t('idle.gear.wearer', { name: charName(ctx.config, wearerId) })), el('span', 'idle-chip idle-chip--accent idle-wearer__tag', t('idle.gear.worn')));

  return wearer;
}

/** 裝備欄位圖示。 / Gear slot icon. */
export function gearSlotIcon(item: EquipmentItem): HTMLElement {
  return slotIcon(item.slot);
}
