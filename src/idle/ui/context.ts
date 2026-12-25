/**
 * 掛機 UI 共用：畫面分頁、控制器介面與模態框選項。
 * Shared idle UI contracts: screen tabs, controller interface and modal options.
 */

import type { PreferencesStore } from '../../game/preferences';
import type { MessageKey } from '../../i18n';
import type { IdleSave } from '../core/player';
import type { IdleConfig } from '../data/config';

export type IdleTab = 'battle' | 'team' | 'roster' | 'gacha' | 'gear' | 'shop' | 'dungeon' | 'compendium' | 'tech' | 'more';

export const IDLE_TABS: readonly { readonly id: IdleTab; readonly key: MessageKey }[] = [
  { id: 'battle', key: 'idle.nav.battle' },
  { id: 'team', key: 'idle.nav.team' },
  { id: 'roster', key: 'idle.nav.roster' },
  { id: 'gacha', key: 'idle.nav.gacha' },
  { id: 'gear', key: 'idle.nav.gear' },
  { id: 'shop', key: 'idle.nav.shop' },
  { id: 'dungeon', key: 'idle.nav.dungeon' },
  { id: 'compendium', key: 'idle.nav.compendium' },
  { id: 'tech', key: 'idle.nav.tech' },
  { id: 'more', key: 'idle.nav.settings' },
];

export interface ModalAction {
  readonly label: string;
  readonly primary?: boolean;
  readonly onClick?: () => void;
}

export interface ModalOptions {
  readonly title: string;
  readonly lines?: readonly string[];
  readonly body?: HTMLElement;
  readonly actions: readonly ModalAction[];
}

export interface IdleUiContext {
  readonly config: IdleConfig;
  readonly appRoot: HTMLElement;
  readonly notice: { readonly zh: string; readonly en: string };
  readonly preferences: PreferencesStore;
  getSave(): IdleSave;
  /**
   * 寫入新存檔；預設會重新渲染整個介面，`render: false` 只寫入與刷新資源列。
   * Writes a new save; by default the whole UI re-renders, `render: false` only writes and refreshes the resource bar.
   */
  commit(next: IdleSave, render?: boolean): void;
  refreshChrome(): void;
  rerender(): void;
  toast(text: string): void;
  openModal(options: ModalOptions): void;
  closeModal(): void;
  navigate(tab: IdleTab): void;
  getTab(): IdleTab;
  resetSave(): void;
}
