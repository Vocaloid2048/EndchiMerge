/**
 * 掛機應用外殼：資源列、分頁導覽、畫面切換、離線回歸模態框、提示與倒數計時。
 * Idle app shell: resource bar, tab navigation, screen switching, offline summary modal, toast and countdowns.
 */

import type { PreferencesStore } from '../../game/preferences';
import { t, type MessageKey } from '../../i18n';
import { appendChildren, el } from '../../ui/dom';
import { nextStageInfo, settleOffline, squadPower, teamViews, touchSave, type IdleSave, type OfflineSummary } from '../core/player';
import type { IdleConfig } from '../data/config';
import type { IdleSaveStore } from '../save/store';
import { IDLE_TABS, type IdleTab, type IdleUiContext, type ModalOptions } from './context';
import { attrName, duration as fmtDuration, num } from './format';
import { closeModal, createToast, hideToast, showModal, showToast } from './modal';
import { createBattleController, type BattleController } from './screens/battle';
import { renderCompendium } from './screens/compendium';
import { renderDispatch } from './screens/dispatch';
import { renderGacha } from './screens/gacha';
import { renderGear } from './screens/gear';
import { renderMore } from './screens/more';
import { renderRoster } from './screens/roster';
import { renderTech } from './screens/tech';

export interface IdleAppOptions {
  readonly host: HTMLElement;
  readonly config: IdleConfig;
  readonly store: IdleSaveStore;
  readonly notice: { readonly zh: string; readonly en: string };
  readonly preferences: PreferencesStore;
}

function rewardText(summary: OfflineSummary): string {
  const reward = summary.reward;
  const parts: string[] = [];
  if (reward.gold > 0) parts.push(`${t('idle.res.gold')} +${num(reward.gold)}`);
  if (reward.exp > 0) parts.push(`${t('idle.res.exp')} +${num(reward.exp)}`);
  if (reward.essence > 0) parts.push(`${t('idle.res.essence')} +${num(reward.essence)}`);
  if (reward.techPoints > 0) parts.push(`${t('idle.res.techPoints')} +${num(reward.techPoints)}`);
  if (reward.universalFragments > 0) parts.push(`${t('idle.res.fragments')} +${num(reward.universalFragments)}`);

  return parts.join('、');
}

/**
 * 建立掛機應用並掛到宿主；載入存檔、結算離線收益、掛上分頁與計時器。
 * Builds the idle app into the host: loads the save, settles offline gains and wires tabs and timers.
 */
export function createIdleApp(options: IdleAppOptions): void {
  const { host, config, store, notice, preferences } = options;
  host.replaceChildren();

  const loaded = store.load();
  const settled = settleOffline(loaded.save, config, Date.now());
  let save: IdleSave = settled.save;
  store.write(save);

  let tab: IdleTab = 'battle';
  let toastTimer: number | null = null;
  let battle: BattleController;

  const app = el('div', 'idle-app');
  const top = el('header', 'idle-top');
  const body = el('div', 'idle-body');
  const nav = el('nav', 'idle-nav');
  const main = el('main', 'idle-main');
  const side = el('aside', 'idle-side');
  const toastNode = createToast();
  appendChildren(body, nav, main, side);
  appendChildren(app, top, body, toastNode);
  host.append(app);

  const ctx: IdleUiContext = {
    config,
    appRoot: app,
    notice,
    preferences,
    getSave: (): IdleSave => save,
    commit(next: IdleSave, render = true): void {
      save = touchSave(next, Date.now());
      store.write(save);
      if (render) renderAll();
      else renderTop();
    },
    refreshChrome(): void {
      renderTop();
    },
    rerender(): void {
      renderAll();
    },
    toast(text: string): void {
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      showToast(toastNode, text);
      toastTimer = window.setTimeout((): void => hideToast(toastNode), 2800);
    },
    openModal(modal: ModalOptions): void {
      showModal(app, modal);
    },
    closeModal(): void {
      closeModal();
    },
    navigate(next: IdleTab): void {
      if (next === tab) {
        renderAll();

        return;
      }
      if (tab === 'battle') battle.onHide();
      tab = next;
      renderAll();
      if (tab === 'battle') battle.onShow();
    },
    getTab: (): IdleTab => tab,
    resetSave(): void {
      store.clear();
      window.location.reload();
    },
  };

  battle = createBattleController(ctx);

  function addRes(parent: HTMLElement, labelKey: MessageKey, value: string): void {
    const item = el('span', 'idle-res__item');
    item.append(el('span', 'idle-res__label', t(labelKey)), el('span', 'idle-res__value', value));
    parent.append(item);
  }

  function renderTop(): void {
    top.replaceChildren();
    const brand = el('div', 'idle-brand');
    brand.append(el('span', 'idle-brand__name', t('game.idle.name')));
    if (!preferences.locale.startsWith('zh')) brand.append(el('span', 'idle-brand__zh', '方團團：團圓遠征'));
    const res = el('div', 'idle-res');
    addRes(res, 'idle.res.gold', num(save.wallet.gold));
    addRes(res, 'idle.res.exp', num(save.wallet.exp));
    addRes(res, 'idle.res.essence', num(save.wallet.essence));
    addRes(res, 'idle.res.materials', num(save.materials));
    addRes(res, 'idle.res.tickets', num(save.wallet.tickets));
    addRes(res, 'idle.res.fragments', num(save.wallet.universalFragments));
    addRes(res, 'idle.res.universal', num(save.ledger.universalConstellations));
    addRes(res, 'idle.res.techPoints', num(save.wallet.techPoints));

    const back = el('button', 'idle-btn idle-btn--sm idle-top__back', t('chrome.back'));
    back.type = 'button';
    back.addEventListener('click', (): void => {
      const leave = (): void => {
        window.location.assign(window.location.pathname);
      };
      if (save.stats.bestCleared > 0) {
        ctx.openModal({
          title: t('back.title'),
          lines: [t('back.message')],
          actions: [{ label: t('common.cancel') }, { label: t('back.confirm'), primary: true, onClick: leave }],
        });
      } else {
        leave();
      }
    });
    appendChildren(top, brand, res, back);
  }

  function renderNav(): void {
    nav.replaceChildren();
    const list = el('div', 'idle-nav__list');
    for (const entry of IDLE_TABS) {
      const button = el('button', `idle-nav__btn${entry.id === tab ? ' idle-nav__btn--active' : ''}`, t(entry.key));
      button.type = 'button';
      button.dataset['tab'] = entry.id;
      button.addEventListener('click', (): void => ctx.navigate(entry.id));
      list.append(button);
    }
    nav.append(list);
  }

  function renderSide(): void {
    side.replaceChildren();
    const saveNow = save;
    const teamCard = el('div', 'idle-card');
    teamCard.append(el('h3', 'idle-card__title', t('idle.battle.teamTitle')));
    teamCard.append(el('div', 'idle-side__power', `${t('idle.power')} ${num(squadPower(saveNow, config))}`));
    const list = el('div', 'idle-side__team');
    for (const view of teamViews(saveNow, config)) {
      const row = el('div', 'idle-side__member');
      appendChildren(
        row,
        el('span', 'idle-side__name', view.character.name),
        el('span', 'idle-muted', `Lv.${String(view.owned.level)} · ${attrName(config, view.character.attribute)} · ${t('idle.stat.atk')} ${num(view.stats.atk)}`),
      );
      list.append(row);
    }
    teamCard.append(list);
    side.append(teamCard);

    const info = nextStageInfo(saveNow, config);
    const stageCard = el('div', 'idle-card');
    stageCard.append(el('h3', 'idle-card__title', t('idle.battle.stageTitle')));
    if (info.mainCleared) {
      stageCard.append(el('p', 'idle-muted', t('idle.battle.cleared')));
    } else {
      stageCard.append(
        el('p', 'idle-result__line', info.boss ? t('idle.battle.bossStage', { chapter: info.chapter }) : t('idle.battle.chapter', { chapter: info.chapter, stage: info.stage })),
        el('p', 'idle-muted', t('idle.battle.mobs', { count: info.mobs })),
        info.bossDef !== null ? el('p', 'idle-muted', `${info.bossDef.name} · ${attrName(config, info.bossDef.attribute)}`) : el('span'),
      );
    }
    const tipCard = el('div', 'idle-card');
    tipCard.append(el('p', 'idle-muted idle-tip', t('idle.battle.tip')));
    side.append(stageCard, tipCard);
  }

  function renderMain(): void {
    let screen: HTMLElement;

    switch (tab) {
      case 'battle':
        screen = battle.render();
        break;
      case 'roster':
        screen = renderRoster(ctx);
        break;
      case 'gacha':
        screen = renderGacha(ctx);
        break;
      case 'gear':
        screen = renderGear(ctx);
        break;
      case 'compendium':
        screen = renderCompendium(ctx);
        break;
      case 'tech':
        screen = renderTech(ctx);
        break;
      case 'dispatch':
        screen = renderDispatch(ctx);
        break;
      case 'more':
        screen = renderMore(ctx);
        break;
    }
    main.replaceChildren(screen);
  }

  function renderAll(): void {
    renderTop();
    renderNav();
    renderSide();
    renderMain();
  }

  function offlineLines(summary: OfflineSummary): string[] {
    const lines = [t('idle.offline.time', { time: fmtDuration(summary.elapsedSeconds), cap: summary.capHours })];
    if (summary.stagesPushed > 0) lines.push(t('idle.offline.pushed', { stage: summary.highestCleared }));
    lines.push(t('idle.offline.farm', { stage: summary.farmStage }));
    const reward = rewardText(summary);
    if (reward !== '') lines.push(`${t('idle.offline.reward')}：${reward}`);

    return lines;
  }

  renderAll();
  if (settled.summary !== null) {
    ctx.openModal({
      title: t('idle.offline.title'),
      lines: offlineLines(settled.summary),
      actions: [{ label: t('idle.offline.claim'), primary: true }],
    });
  }
  battle.onShow();

  window.addEventListener('keydown', (event): void => {
    if (event.key === 'Escape') closeModal();
  });
  const flush = (): void => {
    store.write(touchSave(save, Date.now()));
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', (): void => {
    if (document.hidden) flush();
  });

  window.setInterval((): void => {
    const nodes = app.querySelectorAll<HTMLElement>('[data-idle-until]');
    if (nodes.length === 0) return;
    let due = false;
    const now = Date.now();
    for (const node of nodes) {
      const until = Number(node.dataset['idleUntil'] ?? '0');
      const remain = Math.max(0, (until - now) / 1000);
      if (remain <= 0) due = true;
      node.textContent = t('idle.dispatch.running', { time: fmtDuration(remain) });
    }
    if (due && tab === 'dispatch') ctx.rerender();
  }, 1000);
}
