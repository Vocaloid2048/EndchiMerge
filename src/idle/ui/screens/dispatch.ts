/**
 * 派遣畫面：按章節解鎖的隊伍格、1–24 小時派遣、倒數與獎勵領取。
 * Dispatch screen: chapter-unlocked slots, 1–24 hour dispatches, countdowns and claim.
 */

import { t } from '../../../i18n';
import { appendChildren, el } from '../../../ui/dom';
import { isDispatchDue, unlockedSlots, type DispatchSlotState } from '../../core/dispatch';
import { advanceSeed, claimDispatchAction, startDispatchAction } from '../../core/player';
import { createRng } from '../../core/rng';
import type { IdleUiContext } from '../context';
import { duration as fmtDuration, num } from '../format';

let chosenDuration: Record<number, number> = {};

/** 渲染派遣畫面。 / Renders the dispatch screen. */
export function renderDispatch(ctx: IdleUiContext): HTMLElement {
  const config = ctx.config;
  const save = ctx.getSave();
  const cfg = config.dispatch;
  const now = Date.now();
  const chapter = save.progress.chapter;
  const unlocked = unlockedSlots(chapter, cfg);
  const screen = el('div', 'idle-screen idle-dispatch');
  const head = el('div', 'idle-screen__head');
  appendChildren(head, el('h2', 'idle-screen__title', t('idle.dispatch.title')), el('span', 'idle-muted', `${chapter} / ${config.stages.chapters}`));
  screen.append(head);

  const grid = el('div', 'idle-dispatch__grid');
  save.dispatch.forEach((slot: DispatchSlotState, index: number) => {
    const card = el('div', 'idle-card');
    card.append(el('h3', 'idle-card__title', t('idle.dispatch.slot', { slot: index + 1 })));
    if (index >= unlocked) {
      let unlockChapter = config.stages.chapters;
      for (let ch = 1; ch <= config.stages.chapters; ch += 1) {
        if (unlockedSlots(ch, cfg) > index) {
          unlockChapter = ch;
          break;
        }
      }
      card.append(el('p', 'idle-muted', t('idle.dispatch.locked', { chapter: unlockChapter })));
      grid.append(card);
      return;
    }

    if (slot.startedAt === null || slot.durationH === null) {
      card.append(el('p', 'idle-muted', t('idle.dispatch.idle')));
      const row = el('div', 'idle-row idle-row--wrap');
      const select = el('select', 'idle-select');
      const selected = chosenDuration[index] ?? cfg.durations[0] ?? 1;
      for (const hours of cfg.durations) {
        const option = el('option', undefined, t('idle.dispatch.hours', { hours }));
        option.value = String(hours);
        option.selected = hours === selected;
        select.append(option);
      }
      select.addEventListener('change', (): void => {
        chosenDuration = { ...chosenDuration, [index]: Number(select.value) };
      });
      const start = el('button', 'idle-btn idle-btn--primary', t('idle.dispatch.start'));
      start.type = 'button';
      start.addEventListener('click', (): void => {
        const next = startDispatchAction(ctx.getSave(), index, selected, config, Date.now());
        if (next !== null) ctx.commit(next);
      });
      appendChildren(row, select, start);
      card.append(row);
    } else if (isDispatchDue(slot, now)) {
      card.append(el('p', 'idle-result__line', t('idle.dispatch.due')));
      const claim = el('button', 'idle-btn idle-btn--primary', t('idle.dispatch.claim'));
      claim.type = 'button';
      claim.addEventListener('click', (): void => {
        const current = ctx.getSave();
        const result = claimDispatchAction(current, index, config, Date.now(), createRng(current.seed));
        if (result === null) return;
        ctx.toast(t('idle.dispatch.reward', {
          gold: num(result.reward.gold),
          exp: num(result.reward.exp),
          materials: num(result.reward.materials),
          tech: num(result.reward.techPoints),
          fragments: num(result.reward.universalFragments),
          tickets: num(result.reward.tickets),
        }));
        ctx.commit(advanceSeed(result.save));
      });
      card.append(claim);
    } else {
      const until = slot.startedAt + slot.durationH * 3600 * 1000;
      const remaining = Math.max(0, (until - now) / 1000);
      const countdown = el('p', 'idle-muted', t('idle.dispatch.running', { time: fmtDuration(remaining) }));
      countdown.dataset['idleUntil'] = String(until);
      card.append(countdown);
      card.append(el('p', 'idle-muted', t('idle.dispatch.hours', { hours: slot.durationH })));
    }
    grid.append(card);
  });
  screen.append(grid);

  return screen;
}
