/**
 * 角色列表元件：四欄卡片網格（立繪、屬性、等級、名稱、戰力）加排序與篩選工具列；隊伍頁與角色頁共用。
 * Shared character grid: a four-column card grid (portrait, element, level, name, power) with sorting and filtering, used by the team and roster screens.
 */

import { t } from '../../i18n';
import { el } from '../../ui/dom';
import { memberView, type IdleSave } from '../core/player';
import { combatPower } from '../core/stats';
import type { AttributeId, CharacterDef, OwnedCharacter } from '../core/types';
import type { IdleUiContext } from './context';
import { attrName, portraitUrl, rarityClass } from './format';
import { localCharName } from './i18nData';
import { attrIcon } from './icons';

export type CharSortKey = 'power' | 'level' | 'rarity' | 'unlock';

const SORT_KEYS: readonly CharSortKey[] = ['power', 'level', 'rarity', 'unlock'];

const SORT_LABEL_KEYS: Readonly<Record<CharSortKey, string>> = {
  power: 'idle.grid.sortPower',
  level: 'idle.grid.sortLevel',
  rarity: 'idle.grid.sortRarity',
  unlock: 'idle.grid.sortUnlock',
};

export interface CharGridEntry {
  readonly character: CharacterDef;
  readonly owned: OwnedCharacter;
  readonly level: number;
  readonly power: number;
  readonly deployed: boolean;
  readonly equipped: boolean;
  readonly unlockIndex: number;
}

export interface CharGridOptions {
  readonly ctx: IdleUiContext;
  readonly save: IdleSave;
  /** 目前聚焦的角色（角色頁用來決定中間的大立繪）。 */
  readonly selectedId?: string | null;
  /** 快速編隊草稿：位置保留空格，`null` 代表該格空著。 */
  readonly draft?: readonly (string | null)[];
  /** 點角色卡片。 */
  readonly onPick?: (charId: string) => void;
  /** 點右上角的移除鈕（把角色移出隊伍）。 */
  readonly onRemove?: (charId: string) => void;
}

let sortKey: CharSortKey = 'power';
let filterAttributes: AttributeId[] = [];
let filterRoles: string[] = [];
let filterEquippedOnly = false;
/** 目前展開的篩選面板（點面板外自動收合）。 / The open filter panel, closed when clicking outside. */
let openFilterMenu: { panel: HTMLElement; toggle: HTMLElement } | null = null;

function closeFilterMenu(): void {
  const open = openFilterMenu;
  openFilterMenu = null;
  if (open === null) return;
  open.panel.hidden = true;
  open.toggle.setAttribute('aria-expanded', 'false');
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', (event): void => {
    const open = openFilterMenu;
    if (open === null) return;
    const target = event.target;
    if (target instanceof Node && (open.panel.contains(target) || open.toggle.contains(target))) return;
    closeFilterMenu();
  });
}

/** 目前生效的篩選條件（供外部重設）。 / The active filters, so callers can reset them. */
export function resetCharGridFilters(): void {
  sortKey = 'power';
  filterAttributes = [];
  filterRoles = [];
  filterEquippedOnly = false;
}

function isEquipped(save: IdleSave, charId: string): boolean {
  const loadout = save.loadouts[charId];
  if (loadout === undefined) return false;

  return Object.values(loadout).some((item) => item !== null && item !== undefined);
}

function collectEntries(ctx: IdleUiContext, save: IdleSave): CharGridEntry[] {
  const unlockOrder = Object.keys(save.ledger.owned);
  const entries: CharGridEntry[] = [];

  for (const character of ctx.config.characters.characters) {
    const owned = save.ledger.owned[character.id];
    if (owned === undefined) continue;
    const view = memberView(save, ctx.config, character.id);
    entries.push({
      character,
      owned,
      level: owned.level,
      power: view === null ? 0 : Math.round(combatPower(view.stats)),
      deployed: save.team.includes(character.id),
      equipped: isEquipped(save, character.id),
      unlockIndex: Math.max(0, unlockOrder.indexOf(character.id)),
    });
  }

  return entries;
}

function matchesFilter(entry: CharGridEntry): boolean {
  if (entry.deployed) return true;
  if (filterAttributes.length > 0 && !filterAttributes.includes(entry.character.attribute)) return false;
  if (filterRoles.length > 0 && !filterRoles.includes(entry.character.role)) return false;
  if (filterEquippedOnly && !entry.equipped) return false;

  return true;
}

function sortEntries(entries: CharGridEntry[]): CharGridEntry[] {
  const compare = (left: CharGridEntry, right: CharGridEntry): number => {
    switch (sortKey) {
      case 'level':
        return right.level - left.level;
      case 'rarity':
        return right.character.rarity - left.character.rarity || right.level - left.level;
      case 'unlock':
        return left.unlockIndex - right.unlockIndex;
      default:
        return right.power - left.power;
    }
  };

  return [...entries].sort((left, right) => {
    if (left.deployed !== right.deployed) return left.deployed ? -1 : 1;

    return compare(left, right) || left.character.name.localeCompare(right.character.name);
  });
}

function buildToolbar(ctx: IdleUiContext, refresh: () => void): { bar: HTMLElement; menu: HTMLElement } {
  const bar = el('div', 'idle-cgrid__bar');

  const sortLabel = el('label', 'idle-cgrid__sort');
  sortLabel.append(el('span', 'idle-muted', t('idle.grid.sort')));
  const select = el('select', 'idle-select idle-cgrid__sortselect');
  for (const key of SORT_KEYS) {
    const option = el('option', undefined, t(SORT_LABEL_KEYS[key] as Parameters<typeof t>[0]));
    option.value = key;
    option.selected = key === sortKey;
    select.append(option);
  }
  select.addEventListener('change', (): void => {
    const next = select.value;
    if (!SORT_KEYS.includes(next as CharSortKey)) return;
    sortKey = next as CharSortKey;
    refresh();
  });
  sortLabel.append(select);
  bar.append(sortLabel);

  const menu = buildFilterMenu(ctx, refresh);
  bar.append(menu.toggle);

  return { bar, menu: menu.panel };
}

/** 篩選面板：屬性、定位、是否已穿裝備，全部收在一個下拉選單裡。 / Filter menu: attribute, role and equipped filters in one dropdown. */
function buildFilterMenu(ctx: IdleUiContext, refresh: () => void): { toggle: HTMLElement; panel: HTMLElement } {
  const panel = el('div', 'idle-cgrid__filterpanel');
  panel.hidden = true;

  const toggle = el('button', 'idle-btn idle-btn--sm idle-cgrid__filtertoggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  const count = el('span', 'idle-cgrid__filtercount');
  const syncToggle = (): void => {
    const active = filterAttributes.length + filterRoles.length + (filterEquippedOnly ? 1 : 0);
    count.textContent = active > 0 ? String(active) : '';
    count.hidden = active === 0;
    toggle.classList.toggle('idle-btn--on', active > 0);
  };
  toggle.append(el('span', undefined, t('idle.grid.filter')), count);
  toggle.addEventListener('click', (): void => {
    const willOpen = panel.hidden;
    closeFilterMenu();
    panel.hidden = !willOpen;
    toggle.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) openFilterMenu = { panel, toggle };
  });

  const chipRow = (): HTMLElement => el('div', 'idle-cgrid__filterrow');

  const attrGroup = el('div', 'idle-cgrid__filtergroup');
  attrGroup.append(el('h4', 'idle-cgrid__filtertitle', t('idle.grid.filterAttrs')));
  const attrRow = chipRow();
  for (const attribute of ctx.config.attributes.order) {
    const chip = el('button', 'idle-chip idle-chip--filter');
    chip.type = 'button';
    const sync = (): void => {
      const on = filterAttributes.includes(attribute);
      chip.classList.toggle('idle-chip--accent', on);
      chip.setAttribute('aria-pressed', String(on));
    };
    chip.append(attrIcon(attribute), el('span', undefined, attrName(ctx.config, attribute)));
    chip.addEventListener('click', (): void => {
      filterAttributes = filterAttributes.includes(attribute) ? filterAttributes.filter((id) => id !== attribute) : [...filterAttributes, attribute];
      sync();
      syncToggle();
      refresh();
    });
    sync();
    attrRow.append(chip);
  }
  attrGroup.append(attrRow);

  const roles = [...new Set(ctx.config.characters.characters.map((entry) => entry.role))];
  const roleGroup = el('div', 'idle-cgrid__filtergroup');
  roleGroup.append(el('h4', 'idle-cgrid__filtertitle', t('idle.grid.filterRoles')));
  const roleRow = chipRow();
  for (const role of roles) {
    const chip = el('button', 'idle-chip idle-chip--filter');
    chip.type = 'button';
    const sync = (): void => {
      const on = filterRoles.includes(role);
      chip.classList.toggle('idle-chip--accent', on);
      chip.setAttribute('aria-pressed', String(on));
    };
    chip.append(el('span', undefined, t(`idle.role.${role}` as Parameters<typeof t>[0])));
    chip.addEventListener('click', (): void => {
      filterRoles = filterRoles.includes(role) ? filterRoles.filter((item) => item !== role) : [...filterRoles, role];
      sync();
      syncToggle();
      refresh();
    });
    sync();
    roleRow.append(chip);
  }
  roleGroup.append(roleRow);

  const equipped = el('button', 'idle-chip idle-chip--filter');
  equipped.type = 'button';
  const syncEquipped = (): void => {
    equipped.classList.toggle('idle-chip--accent', filterEquippedOnly);
    equipped.setAttribute('aria-pressed', String(filterEquippedOnly));
  };
  equipped.append(el('span', undefined, t('idle.grid.filterEquipped')));
  equipped.addEventListener('click', (): void => {
    filterEquippedOnly = !filterEquippedOnly;
    syncEquipped();
    syncToggle();
    refresh();
  });
  syncEquipped();

  const reset = el('button', 'idle-btn idle-btn--sm idle-cgrid__filterreset', t('idle.grid.reset'));
  reset.type = 'button';
  reset.addEventListener('click', (): void => {
    filterAttributes = [];
    filterRoles = [];
    filterEquippedOnly = false;
    for (const chip of panel.querySelectorAll('.idle-chip--filter')) {
      chip.classList.remove('idle-chip--accent');
      chip.setAttribute('aria-pressed', 'false');
    }
    syncToggle();
    refresh();
  });

  const foot = el('div', 'idle-cgrid__filterfoot');
  foot.append(equipped, reset);
  panel.append(attrGroup, roleGroup, foot);
  syncToggle();

  return { toggle, panel };
}

function buildCell(ctx: IdleUiContext, options: CharGridOptions, entry: CharGridEntry): HTMLElement {
  const { character, owned } = entry;
  const inDraft = options.draft !== undefined && options.draft.includes(character.id);
  const isSelected = options.selectedId === character.id;
  const cell = el('div', `idle-cgrid__cell idle-cgrid__cell--r${String(character.rarity)}${entry.deployed ? ' idle-cgrid__cell--deployed' : ''}${isSelected ? ' idle-cgrid__cell--selected' : ''}${inDraft ? ' idle-cgrid__cell--picked' : ''}`);

  const pick = el('button', 'idle-cgrid__pick');
  pick.type = 'button';
  const frame = el('div', `idle-charframe idle-charframe--r${String(character.rarity)} idle-charframe--cgrid`);
  const img = el('img', 'idle-charframe__img');
  img.src = portraitUrl(character.portrait);
  img.alt = localCharName(character.id, character.name);
  img.decoding = 'async';
  img.draggable = false;
  frame.append(img);
  pick.append(frame);

  const attrBadge = el('span', 'idle-cgrid__attr');
  attrBadge.append(attrIcon(character.attribute));
  attrBadge.title = attrName(ctx.config, character.attribute);

  const footer = el('div', 'idle-cgrid__footer');
  const name = el('span', `idle-cgrid__name ${rarityClass(character.rarity)}`, localCharName(character.id, character.name));
  const level = el('span', 'idle-cgrid__level');
  level.title = `Lv.${String(owned.level)}`;
  level.append(el('span', 'idle-cgrid__lvlabel', 'Lv.'), el('span', 'idle-cgrid__lvnum', String(owned.level)));
  footer.append(name, level);

  const barline = el('span', `idle-cgrid__raritybar idle-cgrid__raritybar--r${String(character.rarity)}`);

  pick.append(attrBadge, footer, barline);
  pick.addEventListener('click', (): void => {
    options.onPick?.(character.id);
  });

  cell.append(pick);

  if (entry.deployed && options.onRemove !== undefined) {
    const remove = el('button', 'idle-cgrid__remove');
    remove.type = 'button';
    remove.title = t('idle.grid.remove');
    remove.setAttribute('aria-label', t('idle.grid.remove'));
    remove.append(el('span', undefined, '✕'));
    remove.addEventListener('click', (event): void => {
      event.stopPropagation();
      options.onRemove?.(character.id);
    });
    cell.append(remove);
  }

  return cell;
}

/**
 * 渲染角色列表（工具列＋卡片網格）。
 * Renders the character list: toolbar plus the card grid.
 */
export function renderCharGrid(ctx: IdleUiContext, options: CharGridOptions): HTMLElement {
  const wrap = el('div', 'idle-cgrid');
  const grid = el('div', 'idle-cgrid__grid');
  const refresh = (): void => {
    const entries = sortEntries(collectEntries(ctx, options.save)).filter(matchesFilter);
    grid.replaceChildren();
    if (entries.length === 0) {
      grid.append(el('p', 'idle-muted idle-cgrid__empty', t('idle.grid.empty')));
    } else {
      for (const entry of entries) grid.append(buildCell(ctx, options, entry));
    }
  };
  const toolbar = buildToolbar(ctx, refresh);
  wrap.append(toolbar.bar, toolbar.menu, grid);
  refresh();

  return wrap;
}
