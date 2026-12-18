/**
 * 城市畫面幾何：手機直向（1080×1920）與 PC 橫向（1920×1080）兩套舞台，以及工地場景常數。
 * City screen geometry: a portrait 1080×1920 stage and a desktop 1920×1080 stage, plus site constants.
 */

export const CITY_STAGE_WIDTH = 1080;
export const CITY_STAGE_HEIGHT = 1920;
export const CITY_DESKTOP_WIDTH = 1920;
export const CITY_DESKTOP_HEIGHT = 1080;

/** 手機直向用 `portrait`，寬螢幕（PC／平板橫向）用 `desktop` 的獨立排版。 */
/** Portrait phones use `portrait`; wide screens (PC / landscape tablets) use the separate `desktop` layout. */
export type CityLayout = 'portrait' | 'desktop';

/** 棋盤與 HUD 的直向版面矩形。 */
/** Portrait layout rectangles for the board and HUD. */
export const CITY_BOARD_RECTS = {
  back: { x: 44, y: 44, width: 96, height: 96 },
  music: { x: 940, y: 44, width: 96, height: 96 },
  stats: { x: 44, y: 164, width: 992, height: 164 },
  board: { x: 60, y: 352, width: 960, height: 960 },
  card: { x: 44, y: 1336, width: 992, height: 488 },
} as const;

export interface CityBoardLayout {
  readonly top: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly stats: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly board: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly card: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
}

/** 兩套舞台的棋盤版面：PC 把棋盤放左側、統計與格卡放右側，尺寸以設計像素放大。 */
/** Board layouts for both stages: desktop puts the grid on the left with stats and the cell card on the right. */
export const CITY_BOARD_LAYOUTS: Readonly<Record<CityLayout, CityBoardLayout>> = {
  portrait: {
    top: { x: 44, y: 44, width: 992, height: 96 },
    stats: CITY_BOARD_RECTS.stats,
    board: CITY_BOARD_RECTS.board,
    card: CITY_BOARD_RECTS.card,
  },
  desktop: {
    top: { x: 64, y: 44, width: 1792, height: 96 },
    stats: { x: 1040, y: 160, width: 816, height: 184 },
    board: { x: 80, y: 160, width: 860, height: 860 },
    card: { x: 1040, y: 364, width: 816, height: 656 },
  },
};

/**
 * 依舞台實際設計寬度算出棋盤版面矩形；舞台被拉寬時把多出的寬度分配給兩側，
 * 令左右內容不貼邊、也不在寬螢幕留下兩條背景空白。
 * Board layout rects for the actual design stage width; extra width on wide stages is split evenly,
 * so content stays off the edges without leaving two background bars on wide screens.
 */
export function cityBoardLayout(layout: CityLayout, stageWidth?: number): CityBoardLayout {
  const base = CITY_BOARD_LAYOUTS[layout];
  const baseWidth = layout === 'desktop' ? CITY_DESKTOP_WIDTH : CITY_STAGE_WIDTH;
  const width =
    typeof stageWidth === 'number' && Number.isFinite(stageWidth) && stageWidth > baseWidth
      ? stageWidth
      : baseWidth;
  const extra = width - baseWidth;
  if (extra <= 0.5) return base;

  if (layout === 'desktop') {
    const half = extra / 2;
    return {
      top: { x: 64, y: 44, width: width - 128, height: 96 },
      stats: { ...base.stats, x: base.stats.x + half },
      board: { ...base.board, x: base.board.x + half },
      card: { ...base.card, x: base.card.x + half },
    };
  }

  return {
    top: { x: 44, y: 44, width: width - 88, height: 96 },
    stats: { ...base.stats, width: width - 88 },
    board: { ...base.board, x: (width - base.board.width) / 2 },
    card: { ...base.card, width: width - 88 },
  };
}

/** 工地場景的固定幾何（設計像素）。 */
/** Fixed geometry of the construction site (design pixels). */
export const CITY_SITE = {
  /** 初始地面線的 y；塔升高後世界由相機上移，塔頂平面釘在 `planeAnchorY`。 */
  /** Initial ground-line y; as the tower rises the world shifts so the top plane sticks to `planeAnchorY`. */
  groundY: 1660,
  planeAnchorY: 960,
  /** 吊住的方團團底部與塔頂平面的固定距離。 */
  /** Fixed distance from the hanging block's bottom to the tower top plane. */
  craneGap: 280,
  /** 吊臂橫樑的 y。 */
  /** Y of the crane's gantry beam. */
  beamY: 408,
  /** 塔底旋轉樞紐的 x（吊臂中心）。 */
  /** X of the tower's base pivot (the crane centre). */
  pivotX: 540,
} as const;

/** 角色立繪內部本體方框的像素（見角色立繪管線：304px、中心 (256, 328)）。 */
/** Pixel geometry of the body square inside a character portrait (see the sprite pipeline: 304px, centre (256, 328)). */
export const CITY_SPRITE = {
  canvas: 512,
  body: 304,
  centerX: 256,
  centerY: 328,
} as const;
