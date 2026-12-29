/**
 * 方團團大作戰（merge）單局進度本機保存與還原。
 * Local save/restore for an in-progress merge run.
 */

import type { ModeId } from './mode';

export interface SavedMergeBody {
  readonly levelId: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly angle: number;
}

export interface MergeRunSnapshot {
  readonly version: 1;
  readonly score: number;
  readonly mergedCount: number;
  readonly totalDrops: number;
  readonly elapsedMs: number;
  readonly bodies: readonly SavedMergeBody[];
  readonly savedAt: number;
}

function keyFor(mode: ModeId): string {
  return `endchimerge:run-save:${mode}`;
}

export function loadMergeSave(mode: ModeId): MergeRunSnapshot | null {
  try {
    const raw = window.localStorage.getItem(keyFor(mode));
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as Partial<MergeRunSnapshot>;
    if (
      parsed.version !== 1 ||
      typeof parsed.score !== 'number' ||
      typeof parsed.mergedCount !== 'number' ||
      typeof parsed.totalDrops !== 'number' ||
      typeof parsed.elapsedMs !== 'number' ||
      !Array.isArray(parsed.bodies)
    ) {
      return null;
    }

    return parsed as MergeRunSnapshot;
  } catch {
    return null;
  }
}

export function writeMergeSave(mode: ModeId, snapshot: MergeRunSnapshot): void {
  try {
    window.localStorage.setItem(keyFor(mode), JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota / private mode errors.
  }
}

export function clearMergeSave(mode: ModeId): void {
  try {
    window.localStorage.removeItem(keyFor(mode));
  } catch {
    // Ignore storage errors.
  }
}
