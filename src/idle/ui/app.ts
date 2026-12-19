/**
 * 掛機應用外殼：資源列、分頁導覽、畫面切換、離線回歸模態框、提示與倒數計時。
 * Idle app shell: resource bar, tab navigation, screen switching, offline summary modal, toast and countdowns.
 */

import type { PreferencesStore } from '../../game/preferences';
import { t, type MessageKey } from '../../i18n';
import { appendChildren, el } from '../../ui/dom';
import { nextStageInfo, settleOffline, squadPower, teamViews, touchSave, yieldPerMinute, type IdleSave, type OfflineSummary } from '../core/player';
import type { IdleConfig } from '../data/config';
import type { IdleSaveStore } from '../save/store';
import { IDLE_TABS, type IdleTab, type IdleUiContext, type ModalOptions } from './context';
import { buildAttrIcons } from './attricons';
import { charName, duration as fmtDuration, num, portraitUrl } from './format';
import { attrIcon, resourceIcon, tabIcon, uiIcon } from './icons';
import { chapterBgUrl } from './scene';
import { closeModal, createToast, hideToast, showModal, showToast } from './modal';
import { createBattleController, type BattleController } from './screens/battle';
import { renderCompendium } from './screens/compendium';
import { renderGacha } from './screens/gacha';
import { renderGear } from './screens/gear';
import { renderMore } from './screens/more';
import { renderRoster } from './screens/roster';
import { renderTeam } from './screens/team';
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
  if (reward.tickets > 0) parts.push(`${t('idle.res.tickets')} +${num(reward.tickets)}`);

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
  let resetting = false;
  let navList: HTMLElement | null = null;
  let navButtons = new Map<IdleTab, HTMLButtonElement>();
  let moreButton: HTMLButtonElement | null = null;
  let overflowTabs: IdleTab[] = [];
  const backdropImg = el('img', 'idle-backdrop__img');
  backdropImg.alt = '';
  backdropImg.decoding = 'async';
  backdropImg.draggable = false;
  const backdrop = el('div', 'idle-backdrop');
  backdrop.append(backdropImg);

  const app = el('div', 'idle-app');
  const top = el('header', 'idle-top');
  const body = el('div', 'idle-body');
  const nav = el('nav', 'idle-nav');
  const main = el('main', 'idle-main');
  const side = el('aside', 'idle-side');
  const toastNode = createToast();
  appendChildren(body, nav, main, side);
  appendChildren(app, backdrop, top, body, toastNode);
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
      if (tab === 'battle') renderSide();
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
      resetting = true;
      store.clear();
      window.location.reload();
    },
  };

  battle = createBattleController(ctx);

  function addRes(parent: HTMLElement, kind: 'gold' | 'exp' | 'essence' | 'materials' | 'tickets' | 'fragments' | 'universal' | 'techPoints', labelKey: MessageKey, value: string): void {
    const item = el('button', 'idle-res__item');
    item.type = 'button';
    item.title = t(labelKey);
    item.setAttribute('aria-label', `${t(labelKey)} ${value}`);
    item.append(resourceIcon(kind), el('span', 'idle-res__value', value));
    item.addEventListener('click', (): void => {
      const infoKey = `idle.resInfo.${kind}` as MessageKey;
      ctx.openModal({
        title: `${t(labelKey)}（${value}）`,
        lines: t(infoKey).split('\n'),
        actions: [{ label: t('common.close'), primary: true }],
      });
    });
    parent.append(item);
  }

  function renderTop(): void {
    top.replaceChildren();
    const back = el('button', 'idle-top__back');
    back.type = 'button';
    back.title = t('chrome.back');
    back.setAttribute('aria-label', t('chrome.back'));
    back.append(uiIcon('back'));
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

    const brand = el('div', 'idle-brand');
    brand.append(el('span', 'idle-brand__name', t('game.idle.name')));
    if (!preferences.locale.startsWith('zh')) brand.append(el('span', 'idle-brand__zh', '方團團：團圓遠征'));
    const res = el('div', 'idle-res');
    addRes(res, 'gold', 'idle.res.gold', num(save.wallet.gold));
    addRes(res, 'exp', 'idle.res.exp', num(save.wallet.exp));
    addRes(res, 'essence', 'idle.res.essence', num(save.wallet.essence));
    addRes(res, 'materials', 'idle.res.materials', num(save.materials));
    addRes(res, 'tickets', 'idle.res.tickets', num(save.wallet.tickets));
    addRes(res, 'fragments', 'idle.res.fragments', num(save.wallet.universalFragments));
    addRes(res, 'universal', 'idle.res.universal', num(save.ledger.universalConstellations));
    addRes(res, 'techPoints', 'idle.res.techPoints', num(save.wallet.techPoints));

    appendChildren(top, back, brand, res);
  }

  function renderNav(): void {
    nav.replaceChildren();
    const list = el('div', 'idle-nav__list');
    navButtons = new Map<IdleTab, HTMLButtonElement>();
    for (const entry of IDLE_TABS) {
      const button = el('button', `idle-nav__btn${entry.id === tab ? ' idle-nav__btn--active' : ''}`);
      button.type = 'button';
      button.dataset['tab'] = entry.id;
      button.append(tabIcon(entry.id), el('span', 'idle-nav__label', t(entry.key)));
      button.addEventListener('click', (): void => ctx.navigate(entry.id));
      list.append(button);
      navButtons.set(entry.id, button);
    }
    const overflow = el('button', 'idle-nav__btn idle-nav__btn--more');
    overflow.type = 'button';
    overflow.append(tabIcon('more'), el('span', 'idle-nav__label', t('idle.nav.more')));
    overflow.addEventListener('click', showOverflowMenu);
    list.append(overflow);
    nav.append(list);
    navList = list;
    moreButton = overflow;
    fitNav();
  }

  /** 導覽列放不下時，把尾端的分頁收進「更多」選單。 / When the bar cannot fit every tab, the trailing ones collapse into a More menu. */
  function fitNav(): void {
    const list = navList;
    if (list === null) return;
    const vertical = window.matchMedia('(min-width: 900px) and (orientation: landscape)').matches;
    for (const button of navButtons.values()) button.hidden = false;
    overflowTabs = [];
    let guard = 0;
    while (guard < 12) {
      guard += 1;
      if (moreButton !== null) moreButton.hidden = overflowTabs.length === 0;
      const overflows = vertical
        ? list.scrollHeight > list.clientHeight + 1
        : list.scrollWidth > list.clientWidth + 1 ||
          [...navButtons.values()].some((btn) => !btn.hidden && btn.scrollWidth > btn.clientWidth + 1);
      const visible = [...navButtons.values()].filter((button) => !button.hidden);
      const tooManyMobile = !vertical && visible.length > 4 && IDLE_TABS.length > 5;
      if (!overflows && !tooManyMobile) break;
      if (visible.length <= 1) break;
      const last = visible[visible.length - 1] as HTMLButtonElement;
      last.hidden = true;
      overflowTabs.unshift(last.dataset['tab'] as IdleTab);
    }
    if (moreButton !== null) moreButton.hidden = overflowTabs.length === 0;
  }

  function showOverflowMenu(): void {
    const body = el('div', 'idle-overflowmenu');
    for (const id of overflowTabs) {
      const entry = IDLE_TABS.find((item) => item.id === id);
      if (entry === undefined) continue;
      const button = el('button', `idle-overflowmenu__item${id === tab ? ' idle-overflowmenu__item--active' : ''}`);
      button.type = 'button';
      button.append(tabIcon(id), el('span', undefined, t(entry.key)));
      button.addEventListener('click', (): void => {
        ctx.closeModal();
        ctx.navigate(id);
      });
      body.append(button);
    }
    ctx.openModal({ title: t('idle.nav.more'), body, actions: [{ label: t('common.cancel') }] });
  }

  function renderSide(): void {
    side.replaceChildren();
    const saveNow = save;
    const teamCard = el('div', 'idle-card idle-sidecard');
    teamCard.append(el('h3', 'idle-card__title', t('idle.battle.teamTitle')));
    teamCard.append(el('div', 'idle-side__power', `${t('idle.power')} ${num(squadPower(saveNow, config))}`));
    const list = el('div', 'idle-side__team');
    for (const view of teamViews(saveNow, config)) {
      const row = el('div', 'idle-side__member');
      const img = el('img', 'idle-portrait idle-portrait--tiny');
      img.src = portraitUrl(view.character.portrait);
      img.alt = view.character.name;
      img.decoding = 'async';
      img.draggable = false;
      const textWrap = el('div', 'idle-side__membertext');
      const nameRow = el('span', 'idle-side__name');
      nameRow.append(attrIcon(view.character.attribute), document.createTextNode(view.character.name));
      textWrap.append(nameRow, el('span', 'idle-muted', `Lv.${String(view.owned.level)} · ${t('idle.stat.atk')} ${num(view.stats.atk)}`));
      row.append(img, textWrap);
      list.append(row);
    }
    teamCard.append(list);
    side.append(teamCard);

    const info = nextStageInfo(saveNow, config);
    const plan = yieldPerMinute(saveNow, config);
    const yieldCard = el('div', 'idle-card idle-sidecard');
    yieldCard.append(el('h3', 'idle-card__title', t('idle.battle.yieldTitle')));
    const yieldRows = el('div', 'idle-side__yields');
    const yieldRow = (icon: HTMLElement, label: string, value: number): void => {
      const row = el('div', 'idle-side__yieldrow');
      row.append(icon, el('span', 'idle-side__yieldlabel', label), el('span', 'idle-side__yieldvalue', `${num(value)} / ${t('idle.battle.perMinute')}`));
      yieldRows.append(row);
    };
    yieldRow(resourceIcon('gold'), t('idle.res.gold'), plan.gold);
    yieldRow(resourceIcon('exp'), t('idle.res.exp'), plan.exp);
    yieldRow(resourceIcon('essence'), t('idle.res.essence'), plan.essence);
    yieldRow(resourceIcon('fragments'), t('idle.res.fragments'), plan.universalFragments);
    yieldCard.append(yieldRows);
    side.append(yieldCard);

    const teamAttrs = teamViews(saveNow, config).map((view) => view.character.attribute);
    const attrCard = el('div', 'idle-card idle-sidecard');
    attrCard.append(el('h3', 'idle-card__title', t('idle.battle.attrRing')));
    attrCard.append(buildAttrIcons(config, { active: teamAttrs, target: info.bossDef?.attribute ?? null }));
    side.append(attrCard);
  }

  function renderMain(): void {
    let screen: HTMLElement;

    switch (tab) {
      case 'battle':
        screen = battle.render();
        break;
      case 'team':
        screen = renderTeam(ctx);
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
      case 'more':
        screen = renderMore(ctx);
        break;
    }
    main.classList.toggle('idle-main--fit', tab === 'battle' || tab === 'team' || tab === 'roster');
    main.classList.toggle('idle-main--battle', tab === 'battle');
    main.replaceChildren(screen);
  }

  function renderAll(): void {
    app.dataset['tab'] = tab;
    app.dataset['side'] = tab === 'battle' ? 'on' : 'off';
    backdropImg.src = chapterBgUrl(save.progress.chapter);
    renderTop();
    renderNav();
    if (tab === 'battle') renderSide();
    else side.replaceChildren();
    renderMain();
  }

  function offlineLines(summary: OfflineSummary): string[] {
    const lines = [t('idle.offline.time', { time: fmtDuration(summary.elapsedSeconds), cap: summary.capHours })];
    if (summary.stagesPushed > 0) lines.push(t('idle.offline.pushed', { stage: summary.highestCleared }));
    if (summary.bossesCleared > 0) lines.push(t('idle.offline.bosses', { count: summary.bossesCleared }));
    if (summary.giftedCharIds.length > 0) lines.push(t('idle.offline.gifts', { names: summary.giftedCharIds.map((id) => charName(config, id)).join('、') }));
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

  window.addEventListener('resize', fitNav);
  window.addEventListener('keydown', (event): void => {
    if (event.key === 'Escape') closeModal();
  });
  const flush = (): void => {
    if (resetting) return;
    store.write(touchSave(save, Date.now()));
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', (): void => {
    if (document.hidden) flush();
  });

}
