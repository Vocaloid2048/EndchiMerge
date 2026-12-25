/**
 * 屬性相剋循環圖：八個屬性依剋制順序圍成圓環，無背景圖示，標亮隊伍屬性並框出目標屬性。
 * Attribute counter ring: eight attributes in counter order around a circle, no icon backgrounds, highlighting squad attributes and ringing the target.
 */

import { el } from '../../ui/dom';
import type { AttributeId } from '../core/types';
import type { IdleConfig } from '../data/config';
import { attrName } from './format';
import { ATTRIBUTE_PALETTE, attrIcon } from './icons';

export interface AttrIconOptions {
  /** 我方隊伍出現過的屬性（會被標亮）。 / Attributes present in the player's squad, highlighted. */
  readonly active?: readonly AttributeId[];
  /** 目前要打的屬性（加外圈）。 / The attribute currently fought, ringed. */
  readonly target?: AttributeId | null;
}

/**
 * 建立屬性相剋循環圖。
 * Builds the circular attribute counter diagram.
 */
export function buildAttrIcons(config: IdleConfig, options: AttrIconOptions = {}): HTMLElement {
  const active = new Set(options.active ?? []);
  const order = config.attributes.order;
  const count = order.length;
  const wrap = el('div', 'idle-attrring');

  /* 圓環與順時針箭頭 SVG（指示剋制方向）。 / Ring and clockwise arrows indicating counter direction. */
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 200 200');
  svg.setAttribute('class', 'idle-attrring__svg');
  svg.setAttribute('aria-hidden', 'true');
  const cx = 100;
  const cy = 100;
  const rArc = 68;
  for (let i = 0; i < count; i += 1) {
    const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / count + 0.19;
    const a1 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / count - 0.19;
    const x0 = cx + rArc * Math.cos(a0);
    const y0 = cy + rArc * Math.sin(a0);
    const x1 = cx + rArc * Math.cos(a1);
    const y1 = cy + rArc * Math.sin(a1);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${String(rArc)} ${String(rArc)} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'rgba(255,255,255,0.22)');
    path.setAttribute('stroke-width', '1.6');
    svg.append(path);

    /* 箭頭尖端。 / Arrowhead at arc end. */
    const tangent = a1 + Math.PI / 2;
    const tipX = x1 + 3 * Math.cos(tangent);
    const tipY = y1 + 3 * Math.sin(tangent);
    const leftX = x1 - 4.5 * Math.cos(tangent - 0.55);
    const leftY = y1 - 4.5 * Math.sin(tangent - 0.55);
    const rightX = x1 - 4.5 * Math.cos(tangent + 0.55);
    const rightY = y1 - 4.5 * Math.sin(tangent + 0.55);
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    arrow.setAttribute('points', `${tipX.toFixed(1)},${tipY.toFixed(1)} ${leftX.toFixed(1)},${leftY.toFixed(1)} ${rightX.toFixed(1)},${rightY.toFixed(1)}`);
    arrow.setAttribute('fill', 'rgba(255,255,255,0.34)');
    svg.append(arrow);
  }
  wrap.append(svg);

  order.forEach((id, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    const xPct = 50 + 34 * Math.cos(angle);
    const yPct = 50 + 34 * Math.sin(angle);
    const on = active.has(id);
    const isTarget = options.target === id;
    const cell = el('span', `idle-attrring__node${on ? ' idle-attrring__node--on' : ''}${isTarget ? ' idle-attrring__node--target' : ''}`);
    cell.style.left = `${xPct.toFixed(2)}%`;
    cell.style.top = `${yPct.toFixed(2)}%`;
    cell.style.setProperty('--attr-main', ATTRIBUTE_PALETTE[id].main);
    const label = attrName(config, id);
    cell.append(attrIcon(id));
    cell.title = label;
    cell.setAttribute('aria-label', label);
    wrap.append(cell);
  });

  return wrap;
}
