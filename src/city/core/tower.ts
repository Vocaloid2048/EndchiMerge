/**
 * 單棟樓的建造狀態機：固定擺錘、拋物線投放、落點判定、機會、技能點與三項技能、倒塌與完工。
 * One building attempt: fixed swing, projectile drop, landing settlement, chances, skill points and three skills, collapse and completion.
 */

import { DEFAULT_CITY_CONFIG, type CityBuildingType, type CityConfig } from './config';
import { advancePhase, cranePose } from './crane';
import {
  DEFAULT_CRANE_MOTION,
  motionForMode,
  type CityGameMode,
  type CraneMotion,
} from './mode';
import { landingX } from './projectile';
import { accuracyFor, classifyLanding, isCollapsed, landedX, settleLean, type LandingVerdict } from './landing';
import { buildingPopulation } from './score';

export type TowerPhase = 'ready' | 'falling' | 'collapsing' | 'over';
export type TowerEndReason = 'complete' | 'miss' | 'collapse';
export type TowerSkillId = 'immune' | 'fix' | 'chance';
export type PlacedVerdict = Exclude<LandingVerdict, 'miss'>;
export type CollapseDirection = 1 | -1;

export interface TowerFloor {
  readonly x: number;
  /** 落地時相對塔頂的偏移（供重算 lean）。 */
  /** Offset from the tower top when landed (kept for recomputing lean). */
  readonly distance: number;
  readonly character: string;
  readonly verdict: PlacedVerdict;
  readonly accuracy: number;
}

export interface TowerRelease {
  readonly x0: number;
  readonly vx: number;
  readonly bobY: number;
  readonly topX: number;
  readonly character: string;
}

export interface TowerFloorDetail {
  readonly floor: number;
  readonly accuracy: number;
  readonly residents: number;
}

export type TowerEvent =
  | {
      readonly type: 'placed';
      readonly verdict: PlacedVerdict;
      readonly distance: number;
      readonly accuracy: number;
      readonly floor: number;
      readonly character: string;
      readonly population: number;
    }
  | {
      readonly type: 'miss';
      readonly distance: number;
      readonly character: string;
      readonly misses: number;
      readonly chancesLeft: number;
    }
  | { readonly type: 'skill'; readonly skill: TowerSkillId }
  | { readonly type: 'collapseStart'; readonly direction: CollapseDirection; readonly durationMs: number }
  | { readonly type: 'complete' }
  | { readonly type: 'failed'; readonly reason: 'miss' | 'collapse' };

export type TowerEventListener = (event: TowerEvent) => void;

export interface TowerSessionOptions {
  readonly config?: CityConfig;
  readonly buildingType: CityBuildingType;
  readonly group: readonly string[];
  readonly ringMultiplier: number;
  /** 預設新模式：有技能，吊臂預設鐘擺。Traditional has no skills and a fixed pendulum. */
  readonly mode?: CityGameMode;
  /** 新模式的吊臂運動；傳統模式忽略此值，一律鐘擺。 */
  /** New-mode crane motion; traditional ignores it and always uses the pendulum. */
  readonly motion?: CraneMotion;
  readonly onEvent?: TowerEventListener;
}

/** 免死金牌期間的 lean 上限：不會觸發倒塌。 */
/** Lean ceiling while the immunity skill is active: collapse cannot trigger. */
const IMMUNE_LEAN_CAP = 0.99;

interface TowerState {
  phase: TowerPhase;
  floors: TowerFloor[];
  drops: number;
  misses: number;
  chancesLeft: number;
  chanceCap: number;
  skillPoints: number;
  lean: number;
  swingPhase: number;
  motion: CraneMotion;
  release: TowerRelease | null;
  flightElapsedMs: number;
  collapseElapsedMs: number;
  collapseDirection: CollapseDirection | null;
  endReason: TowerEndReason | null;
  immuneRemainingMs: number;
}

function initialState(config: CityConfig, motion: CraneMotion): TowerState {
  return {
    phase: 'ready',
    floors: [],
    drops: 0,
    misses: 0,
    chancesLeft: config.chances.start,
    chanceCap: config.chances.start,
    skillPoints: 0,
    lean: 0,
    swingPhase: 0,
    motion,
    release: null,
    flightElapsedMs: 0,
    collapseElapsedMs: 0,
    collapseDirection: null,
    endReason: null,
    immuneRemainingMs: 0,
  };
}

function clampLean(lean: number): number {
  return Math.max(-IMMUNE_LEAN_CAP, Math.min(IMMUNE_LEAN_CAP, lean));
}

/**
 * 一次建造（一棟樓）的狀態機；`step(dtMs)` 推進時間，`drop()` 放手，`complete()` 為無盡樓收工。
 * State machine of one attempt (one building); `step(dtMs)` advances time, `drop()` releases and `complete()` closes an endless tower.
 */
export class TowerSession {
  readonly config: CityConfig;
  readonly buildingType: CityBuildingType;
  readonly mode: CityGameMode;
  private readonly group: readonly string[];
  private readonly ringMultiplier: number;
  private readonly listeners = new Set<TowerEventListener>();
  private state: TowerState;

  constructor(options: TowerSessionOptions) {
    this.config = options.config ?? DEFAULT_CITY_CONFIG;
    this.buildingType = options.buildingType;
    this.mode = options.mode ?? 'new';
    this.group = options.group;
    this.ringMultiplier = options.ringMultiplier;
    this.state = initialState(
      this.config,
      motionForMode(this.mode, options.motion ?? DEFAULT_CRANE_MOTION),
    );
    if (options.onEvent !== undefined) this.listeners.add(options.onEvent);
  }

  /**
   * 訂閱事件；回傳取消訂閱的函式。
   * Subscribes to events; returns an unsubscribe function.
   */
  onEvent(listener: TowerEventListener): () => void {
    this.listeners.add(listener);
    return (): void => {
      this.listeners.delete(listener);
    };
  }

  get phase(): TowerPhase {
    return this.state.phase;
  }

  get floors(): readonly TowerFloor[] {
    return this.state.floors;
  }

  get floorCount(): number {
    return this.state.floors.length;
  }

  /** 本次建造的總投放數（含 MISS）。 */
  /** Total drops in this attempt, MISSes included. */
  get drops(): number {
    return this.state.drops;
  }

  get misses(): number {
    return this.state.misses;
  }

  get chancesLeft(): number {
    return this.state.chancesLeft;
  }

  get chanceCap(): number {
    return this.state.chanceCap;
  }

  get skillPoints(): number {
    return this.state.skillPoints;
  }

  /** 傳統模式沒有技能點與技能可用。 */
  /** Traditional mode has no skill points and no usable skills. */
  get skillsEnabled(): boolean {
    return this.mode === 'new';
  }

  get motion(): CraneMotion {
    return this.state.motion;
  }

  get lean(): number {
    return this.state.lean;
  }

  /** 是否在免死金牌有效期間。 */
  /** Whether the immunity skill is currently active. */
  get isImmune(): boolean {
    return this.state.immuneRemainingMs > 0;
  }

  get immuneRemainingMs(): number {
    return this.state.immuneRemainingMs;
  }

  get accuracySum(): number {
    let sum = 0;
    for (const floor of this.state.floors) sum += floor.accuracy;
    return sum;
  }

  /**
   * 每層明細：依各層準確率把總人口按比例分配給各層（四捨五入差額按餘數補齊，總和等於總人口）。
   * Per-floor detail: distributes total population across floors in proportion to each floor's accuracy
   * (rounding remainder goes to the largest fractions, so the sum equals the total).
   */
  get floorDetails(): readonly TowerFloorDetail[] {
    const floors = this.state.floors;
    if (floors.length === 0) return [];

    const total = this.population;
    const sum = this.accuracySum;
    if (total <= 0 || sum <= 0) {
      return floors.map((floor, index) => ({ floor: index + 1, accuracy: floor.accuracy, residents: 0 }));
    }

    const exact = floors.map((floor) => (total * floor.accuracy) / sum);
    const counts = exact.map((value) => Math.floor(value));
    const assigned = counts.reduce((acc, value) => acc + value, 0);
    const order = floors
      .map((_, index) => index)
      .sort((a, b) => exact[b]! - counts[b]! - (exact[a]! - counts[a]!));

    for (let i = 0; i < total - assigned && i < order.length; i += 1) {
      const index = order[i]!;
      counts[index] = counts[index]! + 1;
    }

    return floors.map((floor, index) => ({
      floor: index + 1,
      accuracy: floor.accuracy,
      residents: counts[index]!,
    }));
  }

  get perfectCount(): number {
    return this.countPerfect();
  }

  get allPerfect(): boolean {
    const count = this.state.floors.length;
    return count > 0 && this.countPerfect() === count;
  }

  /** 目前樓層的估計人口（即時顯示用）。 */
  /** Current population estimate for the live HUD. */
  get population(): number {
    return buildingPopulation(
      {
        floors: this.state.floors.length,
        accuracySum: this.accuracySum,
        perfectCount: this.countPerfect(),
        allPerfect: this.allPerfect,
        ringMultiplier: this.ringMultiplier,
        base: this.buildingType.base,
      },
      this.config.scoring,
    );
  }

  /** 下一層的落點中心：空塔為吊臂中心，其餘為塔頂層的 x。 */
  /** Landing centre for the next floor: crane centre on an empty tower, otherwise the top floor's x. */
  get topX(): number {
    const last = this.state.floors[this.state.floors.length - 1];
    return last === undefined ? this.config.crane.centerX : last.x;
  }

  get swingPhase(): number {
    return this.state.swingPhase;
  }

  get periodMs(): number {
    return this.config.crane.periodMs;
  }

  get cranePosition(): number {
    return this.cranePose().x;
  }

  get craneVelocity(): number {
    return this.cranePose().vx;
  }

  /** 目前吊塊相對中性高度的垂直偏移（負值＝抬高）；左右移動恆為 0。 */
  /** Current vertical offset of the hanging block from neutral (negative lifts); 0 while sliding. */
  get craneBobY(): number {
    return this.cranePose().bobY;
  }

  /** 此刻放手的拋物線落點。 */
  /** Projected landing point were the block released now. */
  get aimLandingX(): number {
    return landingX(this.cranePosition, this.craneVelocity, this.config.block.fallMs);
  }

  private cranePose(): { readonly x: number; readonly vx: number; readonly bobY: number } {
    return cranePose(this.state.swingPhase, this.config.crane.periodMs, this.config.crane, this.state.motion);
  }

  get nextCharacter(): string {
    if (this.group.length === 0) return '';
    return this.group[this.state.floors.length % this.group.length]!;
  }

  get release(): TowerRelease | null {
    return this.state.release;
  }

  get flightElapsedMs(): number {
    return this.state.flightElapsedMs;
  }

  get collapseElapsedMs(): number {
    return this.state.collapseElapsedMs;
  }

  get collapseDirection(): CollapseDirection | null {
    return this.state.collapseDirection;
  }

  get endReason(): TowerEndReason | null {
    return this.state.endReason;
  }

  /** 是否已投放過（供返回鍵五秒閘門）。 */
  /** Whether anything has been dropped yet (for the back button's five-second gate). */
  get hasStarted(): boolean {
    return this.state.drops > 0;
  }

  /** 需要顯示的目標層數；無盡樓回 0。 */
  /** Target floor count; an endless tower reports 0. */
  get targetFloors(): number {
    return this.buildingType.endless ? 0 : this.buildingType.floors;
  }

  /**
   * 放手：只在 `ready` 接受；記下釋放快照並進入 `falling`。
   * Releases the block: accepted only in `ready`; records the release snapshot and enters `falling`.
   */
  drop(): boolean {
    if (this.state.phase !== 'ready') return false;

    const state = this.state;
    const pose = this.cranePose();
    state.release = {
      x0: pose.x,
      vx: pose.vx,
      bobY: pose.bobY,
      topX: this.topX,
      character: this.nextCharacter,
    };
    state.drops += 1;
    state.phase = 'falling';
    state.flightElapsedMs = 0;
    return true;
  }

  /**
   * 無盡樓手動完工：只在 `ready` 且至少放了一層時成功。
   * Manual finish for an endless tower: only in `ready` with at least one floor.
   */
  complete(): boolean {
    if (!this.buildingType.endless || this.state.phase !== 'ready' || this.state.floors.length === 0) return false;
    this.finish('complete');
    return true;
  }

  /**
   * 推進 `dtMs` 毫秒：吊臂相位永續前進，免死計時衰減，再處理飛行或倒塔。
   * Advances `dtMs` milliseconds: the crane phase always moves, the immunity timer decays, then the flight or collapse is served.
   */
  step(dtMs: number): void {
    if (!Number.isFinite(dtMs) || dtMs <= 0) return;

    const state = this.state;
    state.swingPhase = advancePhase(state.swingPhase, dtMs, this.periodMs);

    if (state.immuneRemainingMs > 0) state.immuneRemainingMs = Math.max(0, state.immuneRemainingMs - dtMs);
    if (state.phase === 'over') return;

    if (state.phase === 'falling') {
      state.flightElapsedMs += dtMs;
      if (state.flightElapsedMs >= this.config.block.fallMs) this.resolveFalling();
      return;
    }

    if (state.phase === 'collapsing') {
      state.collapseElapsedMs += dtMs;
      if (state.collapseElapsedMs >= this.config.collapse.ms) this.finish('collapse');
    }
  }

  /**
   * 切換吊臂運動：只限新模式、`ready` 狀態且真的換了；切換後相位歸零回中線。
   * Switches crane motion: new mode only, only while `ready`, and only to a different one; the phase resets to centre.
   */
  setMotion(motion: CraneMotion): boolean {
    const state = this.state;
    if (this.mode !== 'new' || state.phase !== 'ready' || motion === state.motion) return false;
    state.motion = motion;
    state.swingPhase = 0;
    return true;
  }

  canUseSkill(skill: TowerSkillId): boolean {
    const state = this.state;
    if (!this.skillsEnabled || state.phase !== 'ready' || state.skillPoints <= 0) return false;
    switch (skill) {
      case 'immune':
        return true;
      case 'fix':
        return state.floors.length > 0;
      case 'chance':
        return state.chanceCap < this.config.chances.maxCap || state.chancesLeft < state.chanceCap;
    }
  }

  /**
   * 使用技能：消耗 1 點技能點並即時生效（只限本次建造）。
   * Uses a skill: spends one skill point and applies immediately (this attempt only).
   */
  useSkill(skill: TowerSkillId): boolean {
    if (!this.canUseSkill(skill)) return false;

    const state = this.state;
    state.skillPoints -= 1;

    switch (skill) {
      case 'immune':
        state.immuneRemainingMs = this.config.skills.immuneMs;
        break;
      case 'fix':
        this.fixRecentFloors();
        break;
      case 'chance':
        if (state.chanceCap < this.config.chances.maxCap) {
          state.chanceCap = Math.min(this.config.chances.maxCap, state.chanceCap + this.config.skills.chanceAdd);
        }
        state.chancesLeft = state.chanceCap;
        break;
    }

    this.emit({ type: 'skill', skill });
    return true;
  }

  private countPerfect(): number {
    let count = 0;
    for (const floor of this.state.floors) if (floor.verdict === 'perfect') count += 1;
    return count;
  }

  private emit(event: TowerEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  private finish(reason: TowerEndReason): void {
    const state = this.state;
    state.phase = 'over';
    state.endReason = reason;
    state.release = null;
    state.collapseDirection = null;

    if (reason === 'complete') this.emit({ type: 'complete' });
    else this.emit({ type: 'failed', reason });
  }

  /**
   * 把最新 `fixFloors` 層校正為 PERFECT 並對齊其下的錨定層（第 4 層，或第一層的實際落點），再重算 lean。
   * Snaps the newest `fixFloors` floors to PERFECT aligned to the anchor below them (4th floor from top, or the first floor's actual x), then recomputes lean.
   */
  private fixRecentFloors(): void {
    const state = this.state;
    const count = Math.min(this.config.skills.fixFloors, state.floors.length);
    const start = state.floors.length - count;
    const anchor = start > 0 ? state.floors[start - 1]! : state.floors[0]!;
    const anchorX = anchor.x;

    for (let i = start; i < state.floors.length; i += 1) {
      const floor = state.floors[i]!;
      state.floors[i] = {
        ...floor,
        x: anchorX,
        distance: 0,
        verdict: 'perfect',
        accuracy: this.config.accuracy.perfect,
      };
    }

    let lean = 0;
    for (let i = 1; i < state.floors.length; i += 1) {
      const floor = state.floors[i]!;
      lean = settleLean(lean, floor.verdict, floor.distance, this.config.landing, this.config.lean);
    }
    state.lean = this.isImmune ? clampLean(lean) : lean;
  }

  private resolveFalling(): void {
    const state = this.state;
    const release = state.release;
    if (release === null) {
      state.phase = 'ready';
      return;
    }

    const xLand = landingX(release.x0, release.vx, this.config.block.fallMs);
    const distance = xLand - release.topX;
    const groundFloor = state.floors.length === 0;
    /* 底層以地基安全區為接住範圍；上層以碰撞核的實際重疊為準，超越地基範圍亦可。 */
    /* The bottom floor accepts the ground safety pad; upper floors only need the collision cores to overlap, even outside the pad. */
    const catchTol = groundFloor
      ? this.config.landing.groundSafeHalfWidth
      : this.config.block.artSize * this.config.block.coreRatio;
    const rawVerdict = classifyLanding(distance, this.config.landing, catchTol);
    /* 第一層落在這塊地基平台上永遠是 PERFECT（準確率 100%），保留實際落點不置中；超出地基才算落空。 */
    /* A first floor landing anywhere on the foundation pad is always PERFECT (100% accuracy) and keeps its actual landing x; past the pad is a miss. */
    const verdict = groundFloor && rawVerdict !== 'miss' ? 'perfect' : rawVerdict;
    state.release = null;

    if (verdict === 'miss') {
      state.misses += 1;
      if (!this.isImmune) state.chancesLeft = Math.max(0, state.chancesLeft - 1);

      this.emit({
        type: 'miss',
        distance,
        character: release.character,
        misses: state.misses,
        chancesLeft: state.chancesLeft,
      });

      if (state.chancesLeft <= 0) this.finish('miss');
      else state.phase = 'ready';
      return;
    }

    const accuracy = groundFloor
      ? this.config.accuracy.perfect
      : accuracyFor(verdict, distance, this.config.landing, this.config.accuracy);
    state.floors.push({
      x: groundFloor ? xLand : landedX(verdict, xLand, release.topX),
      distance,
      character: release.character,
      verdict,
      accuracy,
    });

    /* 底層只落在安全區內就不計傾斜；上層偏離才累積 lean。 */
    /* A bottom floor within the safety pad adds no lean; only upper-floor offsets accumulate it. */
    const settled = groundFloor
      ? state.lean
      : settleLean(state.lean, verdict, distance, this.config.landing, this.config.lean);
    state.lean = this.isImmune ? clampLean(settled) : settled;

    const floorsPlaced = state.floors.length;
    if (this.skillsEnabled && floorsPlaced % this.config.skills.rewardEveryFloors === 0) state.skillPoints += 1;

    this.emit({
      type: 'placed',
      verdict,
      distance,
      accuracy,
      floor: floorsPlaced,
      character: release.character,
      population: this.population,
    });

    if (!this.isImmune && isCollapsed(state.lean)) {
      if (this.config.collapse.ms <= 0) {
        this.finish('collapse');
        return;
      }
      state.phase = 'collapsing';
      state.collapseElapsedMs = 0;
      state.collapseDirection = state.lean >= 0 ? 1 : -1;
      this.emit({ type: 'collapseStart', direction: state.collapseDirection, durationMs: this.config.collapse.ms });
      return;
    }

    if (!this.buildingType.endless && floorsPlaced >= this.buildingType.floors) {
      this.finish('complete');
      return;
    }

    state.phase = 'ready';
  }
}
