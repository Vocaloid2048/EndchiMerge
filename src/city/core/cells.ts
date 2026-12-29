/**
 * 棋盤格點：圈層計算、圈層加乘與每格固定四隻方團團（座標 hash）。
 * Board cells: ring index, ring multiplier and the fixed four-block group of a cell (coordinate hash).
 */

import type { CityRingConfig } from './config';

/**
 * 以中心 2×2 為第 1 圈，向外每圈 +1；座標須在棋盤內。
 * Centre 2×2 is ring 1 and each step outwards adds one; coordinates must be inside the board.
 */
export function ringOf(x: number, y: number, boardSize: number): number {
  const centre = (boardSize - 1) / 2;
  const offset = Math.max(Math.abs(x - centre), Math.abs(y - centre)) - 0.5;
  return Math.ceil(offset) + 1;
}

/**
 * 某格的人口圈層加乘；圈數超出表長度時用 `floor` 保底。
 * Population multiplier of a cell; past the end of the table the `floor` value applies.
 */
export function ringMultiplier(x: number, y: number, boardSize: number, ring: CityRingConfig): number {
  const index = Math.max(0, ringOf(x, y, boardSize) - 1);
  return ring.multipliers[index] ?? ring.floor;
}

function cellHash(x: number, y: number): number {
  let hash = (Math.imul(x + 0x9e37, 73856093) ^ Math.imul(y + 0x85eb, 19349663)) >>> 0;
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x7feb352d) >>> 0;
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x846ca68b) >>> 0;
  hash ^= hash >>> 16;
  return hash >>> 0;
}

function nextUint32(state: number): { readonly value: number; readonly next: number } {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: (t ^ (t >>> 14)) >>> 0, next };
}

/**
 * 每格固定的四隻方團團：以座標為種子，由名冊抽 4 個不重複的名字；同名冊同座標必定同結果。
 * Fixed four-block group of a cell: seeded by the coordinates, draws four distinct names from the roster; same roster and cell give the same result.
 */
export function cellGroup(x: number, y: number, roster: readonly string[], count = 4): readonly string[] {
  const pool = [...roster];
  const take = Math.min(Math.max(1, Math.floor(count)), pool.length);
  let state = cellHash(x, y);
  const picked: string[] = [];

  for (let i = 0; i < take; i += 1) {
    const draw = nextUint32(state);
    state = draw.next;
    const remaining = pool.length - i;
    const pick = i + (draw.value % remaining);
    const chosen = pool[pick]!;
    pool[pick] = pool[i]!;
    pool[i] = chosen;
    picked.push(chosen);
  }

  return picked;
}
