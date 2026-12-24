/**
 * 掛機介面圖示：屬性徽記、資源、分頁、裝備欄位、科技分支與通用圖示，全部是簡單的 vector 線稿。
 * Idle UI icons: attribute emblems, resources, tabs, gear slots, tech branches and generic glyphs, all simple vector line art.
 */

import { el } from '../../ui/dom';
import type { AttributeId, SlotId, TechBranch } from '../core/types';

export interface AttributePalette {
  readonly main: string;
  readonly soft: string;
  readonly deep: string;
}

export const ATTRIBUTE_PALETTE: Record<AttributeId, AttributePalette> = {
  flame: { main: '#ff7a59', soft: '#ffd2c2', deep: '#b23a2e' },
  frost: { main: '#7fd4ff', soft: '#d9f2ff', deep: '#2f7fb8' },
  thunder: { main: '#ffd84a', soft: '#fff3b8', deep: '#9a7a12' },
  storm: { main: '#6fe0c2', soft: '#d2fff3', deep: '#1f7f6d' },
  tide: { main: '#5aa9ff', soft: '#cfe4ff', deep: '#1f4f9c' },
  stone: { main: '#f0b45a', soft: '#ffe6c2', deep: '#8a5a1f' },
  dawn: { main: '#ffe7a0', soft: '#fff8e0', deep: '#a8862c' },
  shade: { main: '#b28bff', soft: '#e2d4ff', deep: '#4d2f8f' },
};

/** 圖示繪製框（24×24 網格，線稿用 currentColor）。 / Icon drawing box: a 24×24 grid stroked with currentColor. */
const VIEW_BOX = '0 0 24 24';

/** 屬性實心圖示。 / Attribute solid silhouettes. */
const ATTR_ART: Record<AttributeId, string> = {
  flame: '<path fill-rule="evenodd" d="M12 2.2c3.5 3.6 1.8 5.5 3.9 6.5 1.5.7 2.6 2.1 2.6 4.1a6.5 6.5 0 0 1-13 0c0-2.4 1.2-4.2 2.8-5.6.3 1.3 1.1 2.1 2.1 2.3.2-2.6.7-5 1.6-7.3Zm0 9.6c-1.3 1.5-1.9 2.4-1.9 3.3a1.9 1.9 0 1 0 3.8 0c0-.9-.6-1.8-1.9-3.3Z"/>',
  frost: '<path fill="none" stroke="currentColor" stroke-width="2.2" d="M12 2.6v18.8M3.7 7.3l16.6 9.4M20.3 7.3 3.7 16.7"/><path fill="none" stroke="currentColor" stroke-width="2" d="M12 6.6 9.4 4.1M12 6.6l2.6-2.5M12 17.4l-2.6 2.5M12 17.4l2.6 2.5M6.5 9.7 3.2 9.3M6.5 9.7l-.6-3.3M17.5 14.3l3.3-.4M17.5 14.3l.6-3.3"/><circle cx="12" cy="12" r="2.2"/>',
  thunder: '<path d="M13.6 2.2 5.8 13.4h5.1l-.6 8.4 7.9-11.2h-5.1l.5-8.4Z"/>',
  storm: '<path fill="none" stroke="currentColor" stroke-width="2.3" d="M3 8.4h8.8a2.8 2.8 0 1 0-2.8-2.8"/><path fill="none" stroke="currentColor" stroke-width="2.3" d="M3 12.6h12a3 3 0 1 1-3 3"/><path fill="none" stroke="currentColor" stroke-width="2.3" d="M3 16.8h6.4"/>',
  tide: '<path fill="none" stroke="currentColor" stroke-width="2.4" d="M2.8 9.2c1.8-2.3 3.6-2.3 5.4 0s3.6 2.3 5.4 0 3.6-2.3 5.4 0"/><path fill="none" stroke="currentColor" stroke-width="2.4" d="M2.8 15.2c1.8-2.3 3.6-2.3 5.4 0s3.6 2.3 5.4 0 3.6-2.3 5.4 0"/>',
  stone: '<path d="M2.4 19.6 9.4 7.2l4.2 7.3 2.3-3.3 5.7 8.4H2.4Z"/>',
  dawn: '<circle cx="12" cy="12" r="4.8"/><path fill="none" stroke="currentColor" stroke-width="2.2" d="M12 2.4v2.8M12 18.8v2.8M2.4 12h2.8M18.8 12h2.8M5.2 5.2l2 2M16.8 16.8l2 2M18.8 5.2l-2 2M7.2 16.8l-2 2"/>',
  shade: '<path d="M20.4 14.8A8.8 8.8 0 0 1 9.2 3.6a8.8 8.8 0 1 0 11.2 11.2Z"/>',
};

/** 資源線稿與配色。 / Resource line art and colours. */
const RES_ART: Record<string, { art: string; color: string }> = {
  gold: { art: '<circle cx="12" cy="12" r="8.6"/><path d="M9.4 8.4 12 12.6l2.6-4.2M9.4 13.4h5.2M9.4 16h5.2"/>', color: '#ffd76a' },
  exp: { art: '<path d="M4 4.6h5.3A2.7 2.7 0 0 1 12 7.3v13a2.1 2.1 0 0 0-2.1-2.1H4Z"/><path d="M20 4.6h-5.3A2.7 2.7 0 0 0 12 7.3v13a2.1 2.1 0 0 1 2.1-2.1H20Z"/>', color: '#8fd3ff' },
  essence: { art: '<path d="M12 2.8 20.2 9.4 12 21.2 3.8 9.4 12 2.8Z"/><path d="M3.8 9.4h16.4M12 2.8v18.4"/>', color: '#ff9bd2' },
  materials: { art: '<path d="M4 9.4 12 4.8l8 4.6v5.2l-8 4.6-8-4.6Z"/><path d="M12 19.2v4M4 14.6l8 4.6 8-4.6"/>', color: '#c9a37a' },
  tickets: { art: '<path d="M3.4 8.4a2 2 0 0 1 2-2h13.2a2 2 0 0 1 2 2v1.4a2 2 0 0 0 0 3.4v1.4a2 2 0 0 1-2 2H5.4a2 2 0 0 1-2-2v-1.4a2 2 0 0 0 0-3.4Z"/><path d="M9.6 7.4v9.2"/>', color: '#ffb35c' },
  fragments: { art: '<path d="M13.6 3.4 20 9.6l-4.6 5.2-6.6-5.2 4.8-6.2Z"/><path d="M6.6 13.4 10 19.2 4.4 20.8l-.6-5.2Z"/>', color: '#8fe6a8' },
  universal: { art: '<path d="M12 2.6c.7 4.9 2 6.2 6.9 6.9-4.9.7-6.2 2-6.9 6.9-.7-4.9-2-6.2-6.9-6.9 4.9-.7 6.2-2 6.9-6.9Z"/>', color: '#c9a8ff' },
  techPoints: { art: '<rect x="6.6" y="6.6" width="10.8" height="10.8" rx="2.2"/><path d="M9.6 3.4v3.2M14.4 3.4v3.2M9.6 17.4v3.2M14.4 17.4v3.2M3.4 9.6h3.2M3.4 14.4h3.2M17.4 9.6h3.2M17.4 14.4h3.2"/>', color: '#7fe6d2' },
};

/** 分頁線稿。 / Tab line art. */
const TAB_ART: Record<string, string> = {
  battle: '<path d="M12 3 20 6v6c0 4.5-3.2 7.8-8 9.2-4.8-1.4-8-4.7-8-9.2V6Z"/><path d="M12 8.4v6M9.4 10.8h5.2"/>',
  team: '<circle cx="12" cy="7.4" r="3"/><circle cx="4.8" cy="9.2" r="2.2"/><circle cx="19.2" cy="9.2" r="2.2"/><path d="M7 19.4c0-3 2.2-5 5-5s5 2 5 5"/><path d="M2.4 17.6c.4-2 2-3.3 3.7-3.5M21.6 17.6c-.4-2-2-3.3-3.7-3.5"/>',
  roster: '<circle cx="8.2" cy="7.8" r="3.2"/><path d="M2.6 19c0-3.1 2.5-5 5.6-5s5.6 1.9 5.6 5"/><path d="M15.4 7.6h6M15.4 12.2h6M15.4 16.8h4"/>',
  gacha: '<circle cx="12" cy="12" r="8.6"/><path d="m12 7.2 1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5Z"/>',
  gear: '<path d="M6.4 8.6a6 6 0 0 1 11.2 0v10a2 2 0 0 1-2 2H8.4a2 2 0 0 1-2-2Z"/><path d="M9.8 8.6V6.6a2.2 2.2 0 0 1 4.4 0v2"/>',
  shop: '<path d="M4 9.5h16l-1.4-4.5H5.4Z"/><path d="M5 9.5v9.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/><path d="M9.5 20v-5.5h5V20"/>',
  dungeon: '<path d="M4 20V8l4-3 4 3 4-3 4 3v12"/><path d="M9 20v-5a3 3 0 0 1 6 0v5"/>',
  compendium: '<path d="M5 4.6h10.4a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3Z"/><path d="M8 4.6v15M11.4 9.4h4.2"/>',
  tech: '<circle cx="12" cy="5.4" r="2.6"/><circle cx="5.8" cy="18.2" r="2.6"/><circle cx="18.2" cy="18.2" r="2.6"/><path d="M12 8v4.2M12 12.2 7.4 16.4M12 12.2l4.6 4.2"/>',
  settings: '<circle cx="12" cy="12" r="3.4"/><path d="M12 2.8v3.2M12 18v3.2M2.8 12H6M18 12h3.2M5.5 5.5 7.7 7.7M16.3 16.3l2.2 2.2M18.5 5.5l-2.2 2.2M7.7 16.3l-2.2 2.2"/>',
  more: '<circle cx="5.6" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18.4" cy="12" r="1.9"/>',
};

/** 分頁配色（導覽列的辨識色）。 / Tab colours used by the navigation bar. */
const TAB_COLORS: Record<string, string> = {
  battle: '#ff8a6b',
  team: '#ffd76a',
  roster: '#8fd3ff',
  gacha: '#ffb35c',
  gear: '#8fe6a8',
  shop: '#ffcf6b',
  dungeon: '#ff9e6b',
  compendium: '#c9a8ff',
  tech: '#7fe6d2',
  settings: '#9fb0d0',
  more: '#9fb0d0',
};

/** 裝備欄位線稿。 / Gear slot line art. */
const SLOT_ART: Record<SlotId, string> = {
  weapon: '<path d="M20.4 3.6v4.8L10 18.8l-3.6-3.6L16.8 3.6Z"/><path d="m6.4 15.2-3.2 3.2M4.8 14l3.4 3.4"/>',
  head: '<path d="M4.6 12.6a7.4 7.4 0 0 1 14.8 0v2.8H4.6Z"/><path d="M9.6 15.4v5h4.8v-5"/>',
  body: '<path d="m8.6 3.6 3.4 2.6 3.4-2.6 4.6 2.6-2.2 4.2-2-.9v11.5H7.8V9.5l-2 .9L3.6 6.2Z"/>',
  legs: '<path d="M6.6 3.6h10.8l-1 16.8h-4l-.4-8-.4 8h-4Z"/>',
  boots: '<path d="M7.4 3.6h4.6v9.6l6.4 3.2c1.2.6 1.6 1.3 1.6 2.3v1.7H7.4Z"/><path d="M7.4 15.4h4.6"/>',
};

/** 科技分支線稿。 / Tech branch line art. */
const BRANCH_ART: Record<TechBranch, string> = {
  offlineCap: '<circle cx="12" cy="12" r="8.6"/><path d="M12 6.8V12l3.6 2.2"/>',
  offlineYield: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.5v9M9.5 10c0-1.1 1.1-2 2.5-2s2.5.9 2.5 2-1.1 1.8-2.5 2-2.5.9-2.5 2 1.1 2 2.5 2 2.5-.9 2.5-2"/>',
  attack: '<path d="M17.2 3.4 20.6 6.8 11 16.4 7.6 13 17.2 3.4Z"/><path d="m6.6 14 -3.2 3.2M5 12.4 8.6 16"/>',
  hp: '<path d="M12 20.2S4.4 15.7 4.4 10.6A4.2 4.2 0 0 1 12 8a4.2 4.2 0 0 1 7.6 2.6c0 5.1-7.6 9.6-7.6 9.6Z"/>',
  drop: '<path d="M12 3.4v10M8.2 9.8 12 13.6l3.8-3.8M4.4 18.6h15.2"/>',
  breakBonus: '<path d="M12 3.4 19 6.6v5.2c0 4.2-2.8 7.4-7 8.8-4.2-1.4-7-4.6-7-8.8V6.6Z"/><path d="m10 9 4 3-3 3 3 3"/>',
  healBonus: '<path d="M12 5v14M5 12h14"/>',
  critRate: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
  critDamage: '<path d="m13 2.5-7 11h5l-1 8 8-11h-5Z"/>',
  skillDmg: '<path d="m12 3 2.5 5.5 6 .8-4.4 4.2 1 6-5.1-2.8-5.1 2.8 1-6L3.5 9.3l6-.8Z"/>',
  ultCharge: '<path d="M12 3a9 9 0 1 0 8.5 6"/><path d="M20.5 3.5V9H15"/><path d="M12 8v5l3 2"/>',
  atkSpeed: '<path d="M4 12h12M12 7l5 5-5 5M19 6v12"/>',
  defPct: '<path d="M12 3 19.5 6v5.8c0 4.6-3.1 7.9-7.5 9.2-4.4-1.3-7.5-4.6-7.5-9.2V6Z"/>',
  startEnergy: '<circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  cooldownReduce: '<path d="M6 4h12M6 20h12M8 4v4l4 4-4 4v4M16 4v4l-4 4 4 4v4"/>',
};

/** 實色填滿的武器與裝備向量圖（依模板／套裝配色）。 / Solid-filled vector art for weapons and accessories. */
const SOLID_SLOT_ART: Record<SlotId, string> = {
  weapon: '<path d="M19.8 3.2 20.8 7l-9.6 9.6-3.8-3.8L17 3.2Z"/><path d="M6.4 13.8 10.2 17.6 8.8 19l-1.4-1.4-3.2 3.2-1-1 3.2-3.2L5 15.2Z"/>',
  head: '<path d="M12 4.2a7.2 7.2 0 0 1 7.2 7.2v3.8H4.8v-3.8A7.2 7.2 0 0 1 12 4.2Z"/><path d="M9.2 15.2h5.6v4.6H9.2Z"/>',
  body: '<path d="m8.4 3.6 3.6 2.6 3.6-2.6 4.8 2.8-2.2 4.4-2.2-1V20.4H8V9.8l-2.2 1-2.2-4.4Z"/>',
  legs: '<path d="M6.4 3.6h11.2l-1.2 16.8h-3.8l-.6-7.6-.6 7.6H7.6Z"/>',
  boots: '<path d="M7.2 3.6h5v9.2l6.4 3c1.2.6 1.8 1.4 1.8 2.5v2.1H7.2Z"/>',
};

const WEAPON_ART: Record<string, { art: string; color: string }> = {
  w_ember: { art: '<path d="M20 3.2 19.2 8.4 11 16.6 7.4 13 15.6 4.8Z"/><path d="M6.2 14.2 9.8 17.8 8.4 19.2 7 17.8 4 20.8l-1-1 3-3-1.4-1.4Z"/>', color: '#ff7a59' },
  w_frost: { art: '<path d="M18.6 2.8 21 5.2 11.4 16.8 7.2 12.6Z"/><path d="M5.8 14 10 18.2 4.2 21l-1.2-1.2Z"/>', color: '#7fd4ff' },
  w_thunder: { art: '<path d="M13.5 2.4 8 11.2h4l-1.2 4.2 5.4-8.4h-4Z"/><rect x="10.8" y="14.6" width="2.4" height="7" rx="1"/>', color: '#ffd84a' },
  w_storm: { art: '<path d="M12 14.6 3.6 8.2a10.4 10.4 0 0 1 16.8 0Z"/><rect x="10.9" y="14.2" width="2.2" height="6.8" rx="1"/>', color: '#6fe0c2' },
  w_tide: { art: '<circle cx="12" cy="9.4" r="5.6"/><path d="M10.4 14.8h3.2l1 6.2h-5.2Z"/>', color: '#5aa9ff' },
  w_stone: { art: '<path d="M6.2 5.2h11.6v6.4c0 4.2-2.6 7.2-5.8 8.6-3.2-1.4-5.8-4.4-5.8-8.6Z"/>', color: '#f0b45a' },
  w_dawn: { art: '<rect x="5.2" y="3.8" width="13.6" height="16.4" rx="2.2"/><path d="M9 3.8v16.4" stroke="#181a24" stroke-width="1.6"/>', color: '#ffe7a0' },
  w_shade: { art: '<path d="M6.2 4.2C12.8 2.4 18.6 5.2 20 10.4c-3.8-1.8-7.4-1.6-10.8.4l-3-6.6Z"/><rect x="8.2" y="9.2" width="2.4" height="12" rx="1" transform="rotate(-12 8.2 9.2)"/>', color: '#b28bff' },
  w_star: { art: '<path d="m12 2.6 1.8 3.8 4.2.6-3 3 .7 4.2-3.7-2-3.7 2 .7-4.2-3-3 4.2-.6Z"/><rect x="10.8" y="13.6" width="2.4" height="7.8" rx="1"/>', color: '#c9a8ff' },
  w_moon: { art: '<path d="M16.8 3.4A8.6 8.6 0 1 0 18.8 18a6.8 6.8 0 1 1-2-14.6Z"/><rect x="7.6" y="14.2" width="2.4" height="6.8" rx="1" transform="rotate(35 7.6 14.2)"/>', color: '#9fe8ff' },
};

const SET_COLORS: Record<string, string> = {
  set_ember: '#ff7a59',
  set_tide: '#5aa9ff',
  set_stone: '#f0b45a',
  set_star: '#c9a8ff',
};

const UI_KINDS = ['back', 'expand', 'trophy', 'clock', 'flag', 'rotate', 'play', 'crown', 'lock', 'check', 'swap', 'star', 'bolt', 'gift'] as const;
export type UiIconKind = (typeof UI_KINDS)[number];

/** 通用介面線稿。 / Generic UI line art. */
const UI_ART: Record<UiIconKind, string> = {
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  expand: '<path d="M4.4 9.4V4.4h5M19.6 9.4V4.4h-5M4.4 14.6v5h5M19.6 14.6v5h-5"/>',
  trophy: '<path d="M8 3.8h8v5.4a4 4 0 0 1-8 0Z"/><path d="M8 5.6H5.4a3.4 3.4 0 0 0 3.4 3.4M16 5.6h2.6a3.4 3.4 0 0 1-3.4 3.4M12 13.2v3.6M8.6 20.2h6.8l-.8-3.4H9.4Z"/>',
  clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 6.8V12l3.6 2.2"/>',
  flag: '<path d="M6 3.4v17.2M6 4.4h11.4l-2 3.6 2 3.6H6"/>',
  rotate: '<path d="M19.8 12a7.8 7.8 0 1 1-2.4-5.6"/><path d="M19.8 3.8v4.4h-4.4"/>',
  play: '<path d="M8 5.4 18.4 12 8 18.6Z"/>',
  crown: '<path d="M4 17.6h16L18.4 6.8l-3.4 3.8L12 4.8 9 10.6 5.6 6.8Z"/><path d="M4.6 20.2h14.8"/>',
  lock: '<rect x="5.8" y="10.4" width="12.4" height="9.8" rx="2"/><path d="M8.8 10.4V7.8a3.2 3.2 0 0 1 6.4 0v2.6"/>',
  check: '<path d="m5 12.6 4.8 4.8L19 6.8"/>',
  swap: '<path d="M3.8 9h13.6l-3.6-3.6M20.2 15H6.6l3.6 3.6"/>',
  star: '<path d="m12 3.4 2.7 5.5 6 .9-4.4 4.3 1 6-5.3-2.8-5.3 2.8 1-6L3.3 9.8l6-.9Z"/>',
  bolt: '<path d="M13.4 2.6 6.2 13.4h4.9l-.5 8 7.2-10.8h-4.9Z"/>',
  gift: '<path d="M4.2 10.8h15.6v9.6H4.2Z"/><path d="M3 7.2h18v3.6H3Z"/><path d="M12 7.2v13.2"/><path d="M12 7.2S9.6 3 7.4 4.2 9 7.2 12 7.2ZM12 7.2s2.4-4.2 4.6-3S15 7.2 12 7.2Z"/>',
};

function draw(art: string, className: string, fill = 'none', strokeWidth = 1.7): HTMLElement {
  const wrap = el('span', `idle-ico ${className}`.trim());
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `<svg viewBox="${VIEW_BOX}" width="1em" height="1em" focusable="false" fill="${fill}" stroke="currentColor" stroke-width="${String(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`;

  return wrap;
}

/** 屬性徽記圖示（實色填充）。 / Attribute emblem icon (solid fill). */
export function attrIcon(id: AttributeId, className = ''): HTMLElement {
  const node = draw(ATTR_ART[id], `idle-ico--attr idle-ico--attr-${id} ${className}`.trim(), 'currentColor', 0);
  node.style.color = ATTRIBUTE_PALETTE[id].main;

  return node;
}

/** 資源圖示（金幣、經驗、素材、抽卡券等）。 / Resource icon (gold, exp, materials, tickets, etc.). */
export function resourceIcon(kind: string): HTMLElement {
  const entry = RES_ART[kind];
  if (entry === undefined) return fallbackIcon();
  const node = draw(entry.art, `idle-ico--res idle-ico--${kind}`);
  node.style.color = entry.color;

  return node;
}

/** 分頁導覽圖示。 / Navigation tab icon. */
export function tabIcon(tab: string): HTMLElement {
  const node = draw(TAB_ART[tab] ?? TAB_ART['more'] ?? '', 'idle-ico--tab');
  node.style.color = TAB_COLORS[tab] ?? TAB_COLORS['more'] ?? '#9fb0d0';

  return node;
}

/** 裝備欄位圖示。 / Gear slot icon. */
export function slotIcon(slot: SlotId): HTMLElement {
  return draw(SLOT_ART[slot] ?? SLOT_ART.weapon, `idle-ico--slot idle-ico--${slot}`);
}

/** 武器與裝備實色向量圖示（依模板／套裝著色）。 / Solid-filled gear icon coloured by weapon/set template. */
export function gearIcon(templateId: string, slot: SlotId): HTMLElement {
  if (slot === 'weapon') {
    const weapon = WEAPON_ART[templateId];
    const art = weapon?.art ?? SOLID_SLOT_ART.weapon;
    const node = draw(art, 'idle-ico--gear idle-ico--weapon', 'currentColor', 0);
    node.style.color = weapon?.color ?? '#ffd76a';

    return node;
  }
  const setMatch = Object.keys(SET_COLORS).find((setId) => templateId.includes(setId.replace('set_', '')));
  const node = draw(SOLID_SLOT_ART[slot] ?? SOLID_SLOT_ART.body, `idle-ico--gear idle-ico--${slot}`, 'currentColor', 0);
  node.style.color = setMatch !== undefined ? (SET_COLORS[setMatch] ?? '#9fb0d0') : '#9fb0d0';

  return node;
}

/** 科技分支圖示。 / Tech branch icon. */
export function branchIcon(branch: TechBranch): HTMLElement {
  return draw(BRANCH_ART[branch] ?? BRANCH_ART.offlineCap, `idle-ico--branch idle-ico--${branch}`);
}

/** 通用介面圖示。 / Generic UI icon. */
export function uiIcon(kind: UiIconKind): HTMLElement {
  return draw(UI_ART[kind] ?? UI_ART.star, `idle-ico--ui idle-ico--ui-${kind}`);
}

/** 圖示佔位節點（無對應圖示時退回）。 / Icon placeholder used when a sprite is missing. */
export function fallbackIcon(): HTMLElement {
  const wrap = el('span', 'idle-ico idle-ico--fallback');

  return wrap;
}
