/**
 * 戰鬥舞台美術：章節背景、首領與小怪（Endchi 立繪）、粒子與屬性徽章。
 * Battle stage art: chapter backdrops, Endchi-portrait bosses and mobs, particles and attribute badges.
 */

import { el } from '../../ui/dom';
import type { AttributeId } from '../core/types';
import { ATTRIBUTE_PALETTE, attrIcon, type AttributePalette } from './icons';

/** 各章首領對應的 Endchi 立繪角色（按屬性配對）。 / Endchi portrait character per chapter boss (matched by attribute). */
const BOSS_PORTRAITS: readonly string[] = [
  '賽希', // boss_1: frost / 凍原守衛
  '艾維文娜', // boss_2: thunder / 鳴雷巨像
  '湯湯', // boss_3: storm / 裂風魔像
  '佩麗卡', // boss_4: tide / 潮汐巨獸
  '弭弗', // boss_5: stone / 磐巖戰像
  '法索', // boss_6: dawn / 晨曦裁判官
  '訣', // boss_7: shade / 黯淵行者
  '厄什栗', // boss_8: flame / 煉獄領主
  '陳千語', // boss_9: thunder / 雷獄天罰
  '阿芙', // boss_10: shade / 團圓終焉
];

/** 各屬性小怪對應的 Endchi 立繪池。 / Endchi portrait pools per mob attribute. */
const MOB_PORTRAITS: Readonly<Record<AttributeId, readonly string[]>> = {
  dawn: ['莊方宜', '法索', '管理員'],
  shade: ['訣', '阿芙', '艾爾黛拉'],
  flame: ['萊萬汀', '提弗洛斯', '厄什栗'],
  tide: ['洛茜', '晝雪', '佩麗卡'],
  thunder: ['卡繆', '黎風', '艾維文娜'],
  storm: ['梨諾', '湯湯'],
  frost: ['伊馮', '餘燼', '潔爾佩塔', '賽希'],
  stone: ['別禮', '弭弗'],
};

/** 角色立繪路徑。 / Character portrait URL. */
function portraitUrl(name: string): string {
  return `${import.meta.env.BASE_URL}assets/character/${name}_img.webp`;
}

/** 章節場景背景圖路徑。 / Chapter backdrop image URL. */
export function chapterBgUrl(chapter: number): string {
  const index = Math.max(1, Math.min(10, Math.floor(chapter)));

  return `${import.meta.env.BASE_URL}assets/idle/bg/chapter_${String(index)}.webp`;
}

/** 首領立繪路徑（改用對應屬性的 Endchi 角色立繪；無盡首領循環借用）。 / Boss art URL mapped to matching Endchi portraits (endless bosses cycle). */
export function bossArtUrl(bossId: string): string {
  const digits = Number(bossId.replace(/\D+/g, ''));
  const index = Number.isFinite(digits) && digits > 0 ? (digits - 1) % BOSS_PORTRAITS.length : 0;

  return portraitUrl(BOSS_PORTRAITS[index] ?? '賽希');
}

/** 屬性色票。 / Palette for one attribute. */
export function attributePalette(attribute: AttributeId): AttributePalette {
  return ATTRIBUTE_PALETTE[attribute];
}

/** 屬性徽章（圖示＋名稱）。 / Attribute badge (icon plus label). */
export function attrBadge(attribute: AttributeId, label: string): HTMLElement {
  const palette = ATTRIBUTE_PALETTE[attribute];
  const badge = el('span', 'idle-attrbadge');
  badge.style.setProperty('--attr', palette.main);
  badge.style.setProperty('--attr-soft', palette.soft);
  badge.append(attrIcon(attribute), el('span', 'idle-attrbadge__label', label));

  return badge;
}

/** 舞台環境粒子（依屬性配色，固定種子避免每次重排亂跳）。 / Ambient stage particles coloured by attribute. */
export function buildParticles(attribute: AttributeId, count = 12): HTMLElement {
  const palette = ATTRIBUTE_PALETTE[attribute];
  const layer = el('div', 'idle-stage__fx');
  for (let i = 0; i < count; i += 1) {
    const dot = el('span', 'idle-particle');
    const x = (i * 37 + 11) % 100;
    const size = 3 + ((i * 13) % 5);
    dot.style.setProperty('--x', `${String(x)}%`);
    dot.style.setProperty('--size', `${String(size)}px`);
    dot.style.setProperty('--dur', `${String(7 + (i % 5))}s`);
    dot.style.setProperty('--delay', `${String(-((i * 1.7) % 8))}s`);
    dot.style.setProperty('--drift', `${String(((i % 3) - 1) * 26)}px`);
    dot.style.background = i % 2 === 0 ? palette.soft : palette.main;
    layer.append(dot);
  }

  return layer;
}

/**
 * 屬性小怪（Endchi 立繪＋敵方暗紅濾鏡）；`variant` 在同屬性角色池間切換。
 * Elemental mob using an Endchi portrait with enemy tinting; `variant` cycles through the attribute pool.
 */
export function buildMobSprite(attribute: AttributeId, variant: number): HTMLElement {
  const palette = ATTRIBUTE_PALETTE[attribute];
  const pool = MOB_PORTRAITS[attribute];
  const name = pool[((variant % pool.length) + pool.length) % pool.length] ?? '管理員';
  const wrap = el('div', 'idle-mob');
  wrap.style.setProperty('--attr', palette.main);
  const img = el('img', 'idle-mob__img');
  img.src = portraitUrl(name);
  img.alt = name;
  img.decoding = 'async';
  img.draggable = false;
  wrap.append(img);

  return wrap;
}
