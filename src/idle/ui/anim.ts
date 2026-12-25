/**
 * 戰鬥演出工具：浮動數字、技能橫幅與 Web Animations 驅動的衝刺／受擊。
 * Battle effect helpers: floating numbers, skill callouts and WAAPI lunge/hit motion.
 */

import { el } from '../../ui/dom';

export type FloatKind = 'dmg' | 'crit' | 'shield' | 'heal' | 'dot' | 'gold' | 'info';
export type CalloutKind = 'skill' | 'ultimate' | 'alert' | 'break';

/** 系統是否要求減弱動態。 / Whether the user prefers reduced motion. */
export function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function canAnimate(node: HTMLElement): boolean {
  return typeof node.animate === 'function';
}

/** 在指定容器上浮出一個數字或短字，播完自動移除。 / Float a number or label on a host and clean it up afterwards. */
export function floatText(host: HTMLElement, text: string, kind: FloatKind, delay = 0, dx = 0): void {
  const node = el('span', `idle-float idle-float--${kind}`, text);
  node.style.animationDelay = `${String(delay)}ms`;
  const jitter = ((host.childElementCount % 3) - 1) * 16;
  node.style.setProperty('--dx', `${String(Math.round(dx + jitter))}px`);
  host.append(node);
  window.setTimeout(() => {
    node.remove();
  }, delay + 1100);
}

/** 舞台頂部的技能／警告橫幅。 / Skill or alert banner at the top of the stage. */
export function callout(layer: HTMLElement, text: string, kind: CalloutKind, delay = 0): void {
  const node = el('div', `idle-callout idle-callout--${kind}`, text);
  node.style.animationDelay = `${String(delay)}ms`;
  /* 只留三道橫幅，避免快速回合時疊成一堆。 / Keep three banners max so fast rounds do not pile up. */
  while (layer.childElementCount >= 3) layer.firstElementChild?.remove();
  node.style.setProperty('--slot', String(layer.childElementCount % 3));
  layer.append(node);
  window.setTimeout(() => {
    node.remove();
  }, delay + 1250);
}

/** 向目標方向衝刺再回到原位。 / Lunge toward the target and return. */
export function lunge(node: HTMLElement | null | undefined, dx: number, delay: number, duration: number): void {
  if (node == null || !canAnimate(node)) return;
  node.animate(
    [
      { transform: 'translateX(0) scale(1)' },
      { transform: `translateX(${String(dx)}px) scale(1.07)`, offset: 0.38 },
      { transform: 'translateX(0) scale(1)' },
    ],
    { duration, delay, easing: 'ease-out' },
  );
}

/** 受擊：閃白、左右震動。 / Hit reaction: white flash and a short shake. */
export function hit(node: HTMLElement | null | undefined, delay: number, duration = 320): void {
  if (node == null || !canAnimate(node)) return;
  node.animate(
    [
      { filter: 'brightness(1)', transform: 'translateX(0)' },
      { filter: 'brightness(2.4) saturate(0.5)', transform: 'translateX(-8px)', offset: 0.25 },
      { filter: 'brightness(1.5)', transform: 'translateX(7px)', offset: 0.55 },
      { filter: 'brightness(1)', transform: 'translateX(0)' },
    ],
    { duration, delay, easing: 'ease-out' },
  );
}

/** 施法光暈。 / Caster glow. */
export function glow(node: HTMLElement | null | undefined, color: string, delay: number, duration = 520): void {
  if (node == null || !canAnimate(node)) return;
  node.animate(
    [
      { filter: `drop-shadow(0 0 0 ${color}) brightness(1)` },
      { filter: `drop-shadow(0 0 14px ${color}) brightness(1.35)`, offset: 0.45 },
      { filter: `drop-shadow(0 0 0 ${color}) brightness(1)` },
    ],
    { duration, delay, easing: 'ease-out' },
  );
}

/** 施放技能時從施法者飛向目標的屬性光球。 / Throws an element-coloured orb from caster to target on skill cast. */
export function throwOrb(
  stage: HTMLElement | null | undefined,
  fromEl: HTMLElement | null | undefined,
  toEl: HTMLElement | null | undefined,
  color: string,
  ultimate: boolean,
  delay = 0,
  duration = 320,
): void {
  if (stage == null || fromEl == null || toEl == null) return;
  const stageRect = stage.getBoundingClientRect();
  const fromRect = fromEl.getBoundingClientRect();
  const toRect = toEl.getBoundingClientRect();
  if (stageRect.width <= 0 || fromRect.width <= 0 || toRect.width <= 0) return;

  const startX = fromRect.left + fromRect.width * 0.65 - stageRect.left;
  const startY = fromRect.top + fromRect.height * 0.4 - stageRect.top;
  const endX = toRect.left + toRect.width * 0.45 - stageRect.left;
  const endY = toRect.top + toRect.height * 0.45 - stageRect.top;
  const midX = (startX + endX) / 2;
  const midY = Math.min(startY, endY) - (ultimate ? 42 : 24);

  const orb = el('span', `idle-orb${ultimate ? ' idle-orb--ult' : ''}`);
  orb.style.left = `${String(Math.round(startX))}px`;
  orb.style.top = `${String(Math.round(startY))}px`;
  orb.style.background = color;
  orb.style.boxShadow = `0 0 ${ultimate ? '18px' : '12px'} ${color}, 0 0 4px #ffffff`;
  orb.style.opacity = '0';
  stage.append(orb);

  if (canAnimate(orb)) {
    orb.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.5)', opacity: 0 },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.12 },
        { transform: `translate(${String(Math.round(midX - startX))}px, ${String(Math.round(midY - startY))}px) translate(-50%, -50%) scale(${ultimate ? '1.28' : '1.05'})`, opacity: 1, offset: 0.52 },
        { transform: `translate(${String(Math.round(endX - startX))}px, ${String(Math.round(endY - startY))}px) translate(-50%, -50%) scale(1.15)`, opacity: 0.95, offset: 0.9 },
        { transform: `translate(${String(Math.round(endX - startX))}px, ${String(Math.round(endY - startY))}px) translate(-50%, -50%) scale(1.6)`, opacity: 0 },
      ],
      { duration, delay, easing: 'ease-out', fill: 'forwards' },
    );
  }
  window.setTimeout(() => {
    orb.remove();
  }, delay + duration + 60);
}

/** 蓄力／破盾時的首領抖動。 / Boss wobble for charging or being staggered. */
export function wobble(node: HTMLElement | null | undefined, delay: number, duration = 480, strength = 6): void {
  if (node == null || !canAnimate(node)) return;
  node.animate(
    [
      { transform: 'translate(0, 0) rotate(0deg)' },
      { transform: `translate(${String(-strength)}px, 2px) rotate(-3deg)`, offset: 0.2 },
      { transform: `translate(${String(strength)}px, -2px) rotate(3deg)`, offset: 0.45 },
      { transform: `translate(${String(-strength / 2)}px, 0) rotate(-1.5deg)`, offset: 0.7 },
      { transform: 'translate(0, 0) rotate(0deg)' },
    ],
    { duration, delay, easing: 'ease-in-out' },
  );
}

/** 等待指定毫秒。 / Wait for a number of milliseconds. */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}
