/**
 * 戰鬥舞台美術：章節背景、首領立繪、屬性小怪、粒子與屬性徽章。
 * Battle stage art: chapter backdrops, boss portraits, element-themed mobs, particles and attribute badges.
 */

import { el } from '../../ui/dom';
import type { AttributeId } from '../core/types';
import { ATTRIBUTE_PALETTE, attrIcon, type AttributePalette } from './icons';

let mobSerial = 0;

/** 章節場景背景圖路徑。 / Chapter backdrop image URL. */
export function chapterBgUrl(chapter: number): string {
  const index = Math.max(1, Math.min(10, Math.floor(chapter)));

  return `${import.meta.env.BASE_URL}assets/idle/bg/chapter_${String(index)}.webp`;
}

/** 首領立繪路徑（無盡首領循環借用章節首領）。 / Boss art URL (endless bosses borrow chapter art). */
export function bossArtUrl(bossId: string): string {
  const digits = Number(bossId.replace(/\D+/g, ''));
  const index = Number.isFinite(digits) && digits > 0 ? ((digits - 1) % 10) + 1 : 1;

  return `${import.meta.env.BASE_URL}assets/idle/boss/boss_${String(index)}.webp`;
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
 * 屬性小怪 SVG；`variant` 換耳角造型，`scale` 供不同體型。
 * Elemental mob SVG; `variant` swaps the horn shape and `scale` varies the body size.
 */
export function buildMobSprite(attribute: AttributeId, variant: number): HTMLElement {
  const palette = ATTRIBUTE_PALETTE[attribute];
  const id = `idle-mob-grad-${String(mobSerial)}`;
  mobSerial += 1;
  const wrap = el('div', 'idle-mob');
  const kind = ((variant % 4) + 4) % 4;
  let crest = '';
  if (kind === 0) {
    crest = `<circle cx="38" cy="24" r="10" fill="${palette.main}" stroke="${palette.deep}" stroke-width="5"/><circle cx="82" cy="24" r="10" fill="${palette.main}" stroke="${palette.deep}" stroke-width="5"/>`;
  } else if (kind === 1) {
    crest = `<path d="M34 30 42 8l10 20zM86 30 78 8 68 28z" fill="${palette.soft}" stroke="${palette.deep}" stroke-width="5" stroke-linejoin="round"/>`;
  } else if (kind === 2) {
    crest = `<path d="M60 4c8 8 12 16 0 26-12-10-8-18 0-26zM36 30c-2-8 2-13 10-16-2 7 0 12 6 16H36zM84 30c2-8-2-13-10-16 2 7 0 12-6 16h16z" fill="${palette.main}" stroke="${palette.deep}" stroke-width="5" stroke-linejoin="round"/>`;
  } else {
    crest = `<path d="M60 2 72 26H48L60 2z" fill="${palette.soft}" stroke="${palette.deep}" stroke-width="5" stroke-linejoin="round"/>`;
  }
  wrap.innerHTML = `
    <svg viewBox="0 0 120 110" width="100%" height="100%" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${palette.main}"/>
          <stop offset="1" stop-color="${palette.deep}"/>
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="101" rx="34" ry="7" fill="rgba(0,0,0,0.38)"/>
      ${crest}
      <path d="M20 64c0-22 16-38 40-38s40 16 40 38c0 20-18 32-40 32S20 84 20 64z" fill="url(#${id})" stroke="${palette.deep}" stroke-width="5"/>
      <path d="M32 60c2-14 12-24 28-26-10 7-14 16-14 28-6 0-10-1-14-2z" fill="#ffffff" opacity=".22"/>
      <ellipse cx="60" cy="78" rx="22" ry="11" fill="${palette.soft}" opacity=".45"/>
      <path d="M36 52 49 57M84 52 71 57" stroke="${palette.deep}" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="44" cy="63" r="11" fill="#ffffff" stroke="${palette.deep}" stroke-width="4.5"/>
      <circle cx="76" cy="63" r="11" fill="#ffffff" stroke="${palette.deep}" stroke-width="4.5"/>
      <circle cx="46" cy="65" r="5.4" fill="${palette.deep}"/>
      <circle cx="74" cy="65" r="5.4" fill="${palette.deep}"/>
      <circle cx="48" cy="62" r="1.8" fill="#ffffff"/>
      <circle cx="76" cy="62" r="1.8" fill="#ffffff"/>
      <path d="M52 78c3 3 5 3 8 0s5-3 8 0" fill="none" stroke="${palette.deep}" stroke-width="4" stroke-linecap="round"/>
    </svg>`;

  return wrap;
}
