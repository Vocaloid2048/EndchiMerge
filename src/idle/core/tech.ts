/**
 * 科技樹：四分支（離線、攻擊、生命、掉落），逐級解鎖，節點效果加進角色加成。
 * Tech tree: four branches (offline, attack, hp, drop) unlocked tier by tier; node effects feed the stat mods.
 */

import type { StatMod, TechConfig, TechNodeDef } from './types';

export type TechState = Readonly<Record<string, number>>;

export interface TechTotals {
  readonly mods: StatMod[];
  readonly offlineCapHours: number;
}

/** 已購節點總加成：離線上限定往上加，其餘按 StatMod 累加。 / Totals from bought nodes: offline cap adds up, the rest sum into StatMods. */
export function techTotals(state: TechState, cfg: TechConfig): TechTotals {
  const mods: StatMod[] = [];
  let offlineCapHours = 0;

  for (const node of cfg.nodes) {
    if ((state[node.id] ?? 0) <= 0) continue;
    if (node.effect.stat === 'offlineCapHours') offlineCapHours += node.effect.value;
    else mods.push({ stat: node.effect.stat, value: node.effect.value });
  }

  return { mods, offlineCapHours };
}

/** 節點是否可買：前一同分支階級必須已買（第一級無前置），且未買過。 / Whether a node is buyable: previous tier in the branch must be owned (tier 1 has none) and it is not owned yet. */
export function isNodeAvailable(state: TechState, node: TechNodeDef, cfg: TechConfig): boolean {
  if ((state[node.id] ?? 0) > 0) return false;
  if (node.tier <= 1) return true;
  const previous = cfg.nodes.find((entry) => entry.branch === node.branch && entry.tier === node.tier - 1);

  return previous !== undefined && (state[previous.id] ?? 0) > 0;
}

/** 買一個節點；科技點不足或前置未滿回 `null`。 / Buys one node; returns `null` when points are short or the tier is locked. */
export function buyNode(state: TechState, nodeId: string, techPoints: number, cfg: TechConfig): { state: TechState; techPoints: number } | null {
  const node = cfg.nodes.find((entry) => entry.id === nodeId);

  if (node === undefined || techPoints < node.cost || !isNodeAvailable(state, node, cfg)) return null;

  return { state: { ...state, [nodeId]: 1 }, techPoints: techPoints - node.cost };
}

/** 全樹科技點總成本。 / Total tech points needed to max the tree. */
export function totalTechCost(cfg: TechConfig): number {
  return cfg.nodes.reduce((sum, node) => sum + node.cost, 0);
}
