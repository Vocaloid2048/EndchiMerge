/**
 * 可重現的偽隨機數：掛機結算、抽卡與戰鬥都用同一種種子化引擎。
 * Reproducible pseudo-random numbers: offline settlement, gacha and combat share one seeded engine.
 */

export interface Rng {
  /** 下一個 [0, 1) 的浮點數。 / Next float in [0, 1). */
  next(): number;
  /** 整數 [0, maxExclusive)。 / Integer in [0, maxExclusive). */
  int(maxExclusive: number): number;
  /** 區間 [min, max) 的浮點數。 / Float in [min, max). */
  range(min: number, max: number): number;
}

/**
 * Mulberry32：短小、確定性的 32 位 PRNG。
 * Mulberry32: a small deterministic 32-bit PRNG.
 *
 * @param seed 整數種子 / Integer seed.
 * @returns 隨機數產生器 / The generator.
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    int: (maxExclusive: number): number => Math.floor(next() * maxExclusive),
    range: (min: number, max: number): number => min + next() * (max - min),
  };
}

/**
 * 把多個字串與數字混成一個整數種子（FNV-1a）。
 * Mixes several strings and numbers into an integer seed (FNV-1a).
 */
export function hashSeed(...parts: readonly (string | number)[]): number {
  let hash = 2166136261;

  for (const part of parts) {
    const text = String(part);
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    hash ^= 124;
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}
