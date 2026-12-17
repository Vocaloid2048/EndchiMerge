/**
 * 城市畫面的直向設計幾何：1080×1920 舞台上的棋盤、工地與 HUD 常數。
 * Portrait design geometry for the city screen: board, site and HUD constants on a 1080×1920 stage.
 */

export const CITY_STAGE_WIDTH = 1080;
export const CITY_STAGE_HEIGHT = 1920;

/** 棋盤與 HUD 的版面矩形。 */
/** Layout rectangles for the board and HUD. */
export const CITY_BOARD_RECTS = {
  back: { x: 44, y: 44, width: 96, height: 96 },
  music: { x: 940, y: 44, width: 96, height: 96 },
  stats: { x: 44, y: 170, width: 992, height: 176 },
  board: { x: 44, y: 380, width: 992, height: 992 },
  card: { x: 44, y: 1400, width: 992, height: 400 },
} as const;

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
