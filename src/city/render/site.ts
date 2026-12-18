/**
 * 工地場景的 Canvas 2D 繪製（像素風）：天空、天際線、工地、吊臂、方團團、傾斜塔身、預判與倒塔。
 * Pixel-style Canvas 2D rendering of the construction site: sky, skyline, ground, crane, blocks, tilting tower, preview and collapse.
 */

import { CITY_SITE, CITY_SPRITE, CITY_STAGE_HEIGHT, CITY_STAGE_WIDTH } from '../design';
import type { CityConfig } from '../core/config';
import { collapsePoseAt } from '../core/collapse';
import { flightAt } from '../core/projectile';
import type { TowerSession } from '../core/tower';
import type { CityArtMap } from './assets';
import { balanceState, dangerTint, trembleOffset, type DangerTint } from './balance';

export interface SiteWobble {
  ageMs: number;
  readonly direction: 1 | -1;
}

export interface SiteFlash {
  ageMs: number;
}

export interface SiteMiss {
  readonly x: number;
  readonly character: string;
  ageMs: number;
  readonly durationMs: number;
}

export interface SiteFrame {
  readonly config: CityConfig;
  readonly tower: TowerSession;
  readonly art: CityArtMap;
  readonly reducedMotion: boolean;
  readonly aimPreview: boolean;
  /** 世界在畫面中的垂直位移（≥ 0，塔升高時把世界往下推，塔頂平面釘在 anchor）。 */
  /** Vertical world shift on screen (>= 0; as the tower rises the world moves down so the top plane sticks to the anchor). */
  readonly cameraY: number;
  /** 動畫時鐘（毫秒）：驅動依傾斜加劇的震動（暫停時不推進）。 */
  /** Animation clock in ms: drives the lean-based tremble (does not advance while paused). */
  readonly elapsedMs: number;
  /** 舞台設計寬度（直向 ≥ 1080）；比 1080 寬時把世界置中並把天空、地面延伸到兩側。 */
  /** Design stage width (>= 1080 in portrait); when wider than 1080 the world stays centred while sky and ground extend to both sides. */
  readonly viewWidth: number;
  readonly wobble: SiteWobble | null;
  readonly flash: SiteFlash | null;
  readonly miss: SiteMiss | null;
}

const FONT_STACK = "'MiSans TC', system-ui, -apple-system, 'Segoe UI', sans-serif";
const ACCENT = '#f9ff51';
const CRANE_STEEL = '#8794ad';

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * 落地未停定的水平晃動位移（px）：由 `wobbleDeg` 換算幅度並衰減；方塊本身保持水平貼合下層表面。
 * Horizontal wobble shift (px) after landing, scaled from `wobbleDeg` and decaying; blocks stay level and flush on the surface below.
 */
function wobbleShift(frame: SiteFrame): number {
  const { config, wobble, reducedMotion } = frame;
  if (wobble === null || reducedMotion || config.lean.wobbleMs <= 0) return 0;
  const progress = Math.min(Math.max(wobble.ageMs / config.lean.wobbleMs, 0), 1);
  const amplitude = config.lean.wobbleDeg * 5;
  return amplitude * wobble.direction * Math.sin(2 * Math.PI * progress) * (1 - progress);
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  art: CityArtMap,
  name: string,
  centerX: number,
  centerY: number,
  size: number,
  angleRad: number,
  tint: DangerTint | null = null,
): void {
  ctx.save();
  ctx.translate(centerX, centerY);
  if (angleRad !== 0) ctx.rotate(angleRad);

  const entry = art.get(name);
  if (entry !== undefined && entry.ok) {
    const scale = size / CITY_SPRITE.body;
    ctx.drawImage(
      entry.image,
      -CITY_SPRITE.centerX * scale,
      -CITY_SPRITE.centerY * scale,
      CITY_SPRITE.canvas * scale,
      CITY_SPRITE.canvas * scale,
    );
  } else {
    roundedRectPath(ctx, -size / 2 + 6, -size / 2 + 6, size - 12, size - 12, 22);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.font = `700 ${String(Math.round(size * 0.42))}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.slice(0, 1) === '' ? '?' : name.slice(0, 1), 0, 2);
  }

  /* 傾斜警示：在方團團本體方框上疊一層半透明警示色（琥珀→橙→紅），方塊本身保持原位。 */
  /* Tilt warning: a translucent warning wash (amber → orange → red) over the block's body square, keeping its position. */
  if (tint !== null) {
    ctx.save();
    ctx.globalAlpha = ctx.globalAlpha * tint.alpha;
    ctx.fillStyle = tint.color;
    roundedRectPath(ctx, -size / 2, -size / 2, size, size, 22);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawSky(ctx: CanvasRenderingContext2D, viewWidth: number): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, CITY_STAGE_HEIGHT);
  gradient.addColorStop(0, '#101827');
  gradient.addColorStop(0.55, '#24344c');
  gradient.addColorStop(1, '#3c4f66');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, viewWidth, CITY_STAGE_HEIGHT);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  const stars = Math.max(26, Math.ceil(viewWidth / 42));
  for (let i = 0; i < stars; i += 1) {
    const x = (i * 197 + 31) % viewWidth;
    const y = 60 + ((i * 131) % 520);
    const size = i % 3 === 0 ? 4 : 2;
    ctx.fillRect(x, y, size, size);
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
  const clouds = Math.max(5, Math.ceil((viewWidth - 40) / 230));
  for (let i = 0; i < clouds; i += 1) {
    const x = 60 + i * 230;
    const y = 250 + (i % 2) * 140;
    ctx.fillRect(x, y, 150, 22);
    ctx.fillRect(x + 26, y - 20, 92, 22);
    ctx.fillRect(x + 44, y + 22, 62, 18);
  }
}

function drawSkyline(ctx: CanvasRenderingContext2D, cameraY: number, viewWidth: number): void {
  const baseY = CITY_SITE.groundY + cameraY * 0.25 - 30;
  if (baseY < 0) return;

  const layers: readonly { readonly color: string; readonly minH: number; readonly spanH: number; readonly windows: boolean }[] = [
    { color: '#1a2739', minH: 240, spanH: 240, windows: false },
    { color: '#131c2b', minH: 140, spanH: 200, windows: true },
  ];

  layers.forEach((layer, layerIndex) => {
    ctx.fillStyle = layer.color;
    let x = -40;
    const buildings = Math.max(16, Math.ceil(viewWidth / 85));
    for (let index = 0; index < buildings; index += 1) {
      const width = 72 + ((index * 37 + layerIndex * 19) % 54);
      const height = layer.minH + ((index * 53 + layerIndex * 29) % layer.spanH);
      ctx.fillRect(x, baseY - height, width, height);
      if (index % 3 === 0) ctx.fillRect(x + width / 2 - 8, baseY - height - 26, 16, 26);

      if (layer.windows) {
        ctx.fillStyle = 'rgba(249, 255, 120, 0.42)';
        for (let wy = baseY - height + 22; wy < baseY - 26; wy += 42) {
          for (let wx = x + 14; wx < x + width - 18; wx += 30) {
            if ((wx + wy + index) % 5 < 2) ctx.fillRect(wx, wy, 12, 16);
          }
        }
        ctx.fillStyle = layer.color;
      }

      x += width + 10 + ((index * 17 + layerIndex * 7) % 18);
      if (x > viewWidth + 40) break;
    }
  });
}

function drawGround(
  ctx: CanvasRenderingContext2D,
  cameraY: number,
  centerX: number,
  safeHalfWidth: number,
  leftBound: number,
  viewWidth: number,
): void {
  const groundY = CITY_SITE.groundY + cameraY;
  if (groundY >= CITY_STAGE_HEIGHT) return;

  /* 泥地 / earth below the ground line */
  ctx.fillStyle = '#231f1c';
  ctx.fillRect(leftBound, groundY, viewWidth, CITY_STAGE_HEIGHT - groundY);

  /* 安全區：地基平台與斜紋只在半寬內 / safety zone: pad and hazard stripes only span the half-width */
  const left = centerX - safeHalfWidth;
  const width = safeHalfWidth * 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(left, groundY, width, 46);
  ctx.clip();

  ctx.fillStyle = '#2f2924';
  ctx.fillRect(left, groundY, width, 18);

  for (let x = left - 30; x < left + width + 40; x += 56) {
    ctx.fillStyle = '#d8a033';
    ctx.beginPath();
    ctx.moveTo(x, groundY + 18);
    ctx.lineTo(x + 26, groundY + 18);
    ctx.lineTo(x + 50, groundY + 44);
    ctx.lineTo(x + 24, groundY + 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a2b31';
    ctx.beginPath();
    ctx.moveTo(x + 26, groundY + 18);
    ctx.lineTo(x + 56, groundY + 18);
    ctx.lineTo(x + 80, groundY + 44);
    ctx.lineTo(x + 50, groundY + 44);
    ctx.closePath();
    ctx.fill();
  }

  /* 地基平台：塔底所在的混凝土座 / the foundation pad the tower stands on */
  ctx.fillStyle = '#59616d';
  ctx.fillRect(left, groundY, width, 22);
  ctx.fillStyle = '#3c434e';
  ctx.fillRect(left, groundY + 22, width, 14);
  ctx.fillStyle = '#7d8796';
  for (let i = 0; i < 9; i += 1) {
    const studX = left + 30 + (i * (width - 60)) / 8;
    ctx.fillRect(studX - 4, groundY + 6, 8, 8);
  }

  ctx.restore();

  /* 交通錐 / traffic cones */
  for (const cx of [centerX - safeHalfWidth - 120, centerX + safeHalfWidth + 120]) {
    ctx.fillStyle = '#e06a2b';
    ctx.fillRect(cx - 14, groundY - 26, 28, 12);
    ctx.fillRect(cx - 9, groundY - 46, 18, 20);
    ctx.fillStyle = '#f3f3f3';
    ctx.fillRect(cx - 13, groundY - 36, 26, 6);
    ctx.fillStyle = '#e06a2b';
    ctx.fillRect(cx - 22, groundY + 4, 44, 8);
  }
}

function drawCrane(
  ctx: CanvasRenderingContext2D,
  frame: SiteFrame,
  hookY: number,
  planeY: number,
  size: number,
): void {
  const { config, tower } = frame;
  const centerX = config.crane.centerX;
  const beamY = CITY_SITE.beamY;
  const left = centerX - 470;
  const width = 940;
  const craneX = tower.cranePosition;

  /* 橫樑桁架：兩條弦杆 + 斜撐 / gantry truss: two chords with diagonal braces */
  ctx.fillStyle = CRANE_STEEL;
  ctx.fillRect(left, beamY - 34, width, 8);
  ctx.fillRect(left, beamY, width, 20);
  ctx.strokeStyle = CRANE_STEEL;
  ctx.lineWidth = 6;
  for (let x = left + 12; x < left + width - 20; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, beamY);
    ctx.lineTo(x + 32, beamY - 34);
    ctx.lineTo(x + 64, beamY);
    ctx.stroke();
  }
  ctx.fillStyle = '#65728a';
  ctx.fillRect(left - 16, beamY - 42, 26, 62);
  ctx.fillRect(left + width - 10, beamY - 42, 26, 62);

  /* 滑車與纜線 / trolley and cable */
  ctx.fillStyle = '#d7dde8';
  ctx.fillRect(craneX - 30, beamY + 18, 60, 22);
  ctx.fillStyle = '#2b3240';
  ctx.fillRect(craneX - 8, beamY + 40, 16, 12);
  ctx.strokeStyle = '#e8edf5';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(craneX, beamY + 52);
  ctx.lineTo(craneX, hookY);
  ctx.stroke();

  if (frame.aimPreview && tower.phase === 'ready') {
    const landing = tower.aimLandingX;
    const ghostY = planeY - size / 2;
    ctx.save();
    ctx.globalAlpha = 0.26;
    drawCharacter(ctx, frame.art, tower.nextCharacter, landing, ghostY, size, 0);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(249, 255, 81, 0.85)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(landing, ghostY + size / 2);
    ctx.lineTo(landing, planeY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(249, 255, 81, 0.9)';
    ctx.fillRect(landing - 26, planeY - 5, 52, 10);
    ctx.restore();
  }
}

function drawTower(ctx: CanvasRenderingContext2D, frame: SiteFrame): void {
  const { config, tower, art } = frame;
  const size = config.block.artSize;
  const groundY = CITY_SITE.groundY + frame.cameraY;
  const floors = tower.floors;

  if (tower.phase === 'collapsing' && tower.collapseDirection !== null) {
    const count = floors.length;
    for (let i = 0; i < count; i += 1) {
      const floor = floors[i]!;
      const startX = floor.x;
      const startY = CITY_SITE.groundY - (i + 0.5) * size + frame.cameraY;
      const heightRatio = count <= 1 ? 0 : i / (count - 1);
      const pose = collapsePoseAt(
        { index: i, heightRatio, x: startX, y: startY },
        tower.collapseDirection,
        config.collapse,
        tower.collapseElapsedMs,
      );
      drawCharacter(ctx, art, floor.character, pose.x, pose.y, size, (pose.angleDeg * Math.PI) / 180);
    }
    return;
  }

  /* 每層保持水平並貼合下層頂面：不隨 lean 旋轉整座塔，偏移只體現在各層的落點 x。 */
  /* 傾斜越接近倒塌，方塊震動越大並疊上警示色（琥珀→橙→紅）；平衡時完全靜止不染色。 */
  /* Floors stay level and flush on the floor below: lean never rotates the stack, only the landed x offsets differ. */
  /* The closer to collapse, the more the blocks tremble and take a warning wash (amber → orange → red); balanced blocks stay still and clean. */
  const shift = wobbleShift(frame);
  const balance = balanceState(tower.lean);
  const tint = dangerTint(balance.danger);
  const shaking = !frame.reducedMotion && (tower.phase === 'ready' || tower.phase === 'falling');
  for (let i = 0; i < floors.length; i += 1) {
    const floor = floors[i]!;
    const tremble = shaking ? trembleOffset(frame.elapsedMs, balance.danger, i) : { x: 0, y: 0 };
    drawCharacter(
      ctx,
      art,
      floor.character,
      floor.x + shift + tremble.x,
      groundY - (i + 0.5) * size + tremble.y,
      size,
      0,
      tint,
    );
  }
}

/**
 * 繪製一格工地畫面；`ctx` 已設好 1080×1920 設計座標與 DPR。
 * Draws one construction-site frame; `ctx` is already set to 1080×1920 design coordinates with DPR.
 */
export function drawCitySite(ctx: CanvasRenderingContext2D, frame: SiteFrame): void {
  const { config, tower, art, flash, miss } = frame;
  const size = config.block.artSize;
  const centerX = config.crane.centerX;
  const groundY = CITY_SITE.groundY + frame.cameraY;
  const planeY = CITY_SITE.groundY - tower.floorCount * size + frame.cameraY;
  const hangCenterY = planeY - CITY_SITE.craneGap - size / 2;

  const viewWidth = Math.max(
    CITY_STAGE_WIDTH,
    Number.isFinite(frame.viewWidth) ? frame.viewWidth : CITY_STAGE_WIDTH,
  );
  const offsetX = (viewWidth - CITY_STAGE_WIDTH) / 2;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, viewWidth, CITY_STAGE_HEIGHT);

  drawSky(ctx, viewWidth);
  drawSkyline(ctx, frame.cameraY, viewWidth);

  /* 世界座標仍以 1080 寬設計稿為準（吊臂中心 540）；舞台加寬時整體置中，天空與地面延伸到兩側。 */
  /* The world keeps the 1080 design coordinates (crane centre 540); a wider stage centres it and extends sky/ground to the sides. */
  ctx.save();
  ctx.translate(offsetX, 0);
  drawGround(ctx, frame.cameraY, centerX, config.landing.groundSafeHalfWidth, -offsetX, viewWidth);
  drawTower(ctx, frame);

  /* 吊住的方團團或飛行中的方團團 / the hanging block or the falling one */
  const isCollapsing = tower.phase === 'collapsing';
  const bobY = tower.phase === 'ready' ? tower.craneBobY : 0;
  const hookY = isCollapsing ? planeY - size / 2 : hangCenterY + bobY - size / 2;
  drawCrane(ctx, frame, hookY, planeY, size);

  if (tower.phase === 'ready' && !isCollapsing) {
    drawCharacter(ctx, art, tower.nextCharacter, tower.cranePosition, hangCenterY + bobY, size, 0);
  } else if (tower.phase === 'falling' && tower.release !== null) {
    const release = tower.release;
    const startY = hangCenterY + release.bobY;
    const gap = CITY_SITE.craneGap - release.bobY;
    const position = flightAt(
      release.x0,
      startY,
      release.vx,
      gap,
      config.block.fallMs,
      tower.flightElapsedMs,
    );
    drawCharacter(ctx, art, release.character, position.x, position.y, size, 0);
  }

  if (miss !== null) {
    const progress = Math.min(Math.max(miss.ageMs / miss.durationMs, 0), 1);
    const startY = planeY - size / 2;
    const y = startY + progress * progress * (CITY_STAGE_HEIGHT - startY + 160);
    ctx.save();
    ctx.globalAlpha = 1 - progress * 0.65;
    drawCharacter(ctx, art, miss.character, miss.x, y, size, progress * 0.9);
    ctx.restore();
  }

  if (flash !== null) {
    const progress = Math.min(Math.max(flash.ageMs / 800, 0), 1);
    ctx.save();
    ctx.globalAlpha = 1 - progress;
    ctx.font = `800 64px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(12, 16, 24, 0.85)';
    ctx.strokeText('PERFECT!', centerX, planeY - size - 46 - progress * 40);
    ctx.fillStyle = ACCENT;
    ctx.fillText('PERFECT!', centerX, planeY - size - 46 - progress * 40);
    ctx.restore();
  }

  /* 地面在最底時仍要畫在地基之下，避免遮住地面線；此處只補一條淺色接地線。 */
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  if (groundY < CITY_STAGE_HEIGHT) ctx.fillRect(-offsetX, groundY - 2, viewWidth, 3);
  ctx.restore();
}
