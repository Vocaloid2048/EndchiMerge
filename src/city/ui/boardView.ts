/**
 * 棋盤縮放與拖曳的純計算：1×–3×、以錨點縮放、限制拖曳邊界。
 * Pure board zoom/pan math: 1x–3x, zoom around an anchor and clamp panning to the board.
 */

export const BOARD_ZOOM_MIN = 1;
export const BOARD_ZOOM_MAX = 3;

export interface BoardViewSize {
  readonly width: number;
  readonly height: number;
}

export interface BoardViewState {
  readonly zoom: number;
  /** 棋盤原點在版面內的位移（layout px）。 */
  /** Translation of the board origin in layout pixels. */
  readonly panX: number;
  readonly panY: number;
}

export const BOARD_VIEW_RESET: BoardViewState = { zoom: BOARD_ZOOM_MIN, panX: 0, panY: 0 };

/** 夾在合法縮放範圍；非有限值退回 1×。 */
/** Clamps into the legal zoom range; non-finite values fall back to 1x. */
export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return BOARD_ZOOM_MIN;
  return Math.min(BOARD_ZOOM_MAX, Math.max(BOARD_ZOOM_MIN, zoom));
}

/** 單軸拖曳範圍：內容比可視範圍大時，不露出棋盤外的空白。 */
/** Single-axis pan limit: when the scaled board is larger than the viewport, no blank space is revealed. */
export function clampPan(pan: number, viewport: number, zoom: number): number {
  const overflow = Math.max(0, viewport * clampZoom(zoom) - viewport);
  if (overflow <= 0 || !Number.isFinite(pan)) return 0;
  return Math.min(0, Math.max(-overflow, pan));
}

/** 正規化整個視角（先夾縮放，再按棋盤尺寸夾兩軸位移）。 */
/** Normalizes the whole view (clamp zoom first, then both pan axes against the board size). */
export function normalizeView(view: BoardViewState, size: BoardViewSize): BoardViewState {
  const zoom = clampZoom(view.zoom);
  return {
    zoom,
    panX: clampPan(view.panX, size.width, zoom),
    panY: clampPan(view.panY, size.height, zoom),
  };
}

/**
 * 以版面內的錨點 (anchorX, anchorY) 縮放到 `nextZoom`，錨點下的棋盤內容保持不動。
 * Zooms to `nextZoom` around the layout anchor (anchorX, anchorY) so the content under it stays put.
 */
export function zoomAt(
  view: BoardViewState,
  size: BoardViewSize,
  anchorX: number,
  anchorY: number,
  nextZoom: number,
): BoardViewState {
  const current = normalizeView(view, size);
  const zoom = clampZoom(nextZoom);
  const ratio = zoom / current.zoom;
  return normalizeView(
    {
      zoom,
      panX: anchorX - (anchorX - current.panX) * ratio,
      panY: anchorY - (anchorY - current.panY) * ratio,
    },
    size,
  );
}

/**
 * 拖曳增量換算後的視角；位移以版面像素計。
 * View after a drag delta; the offset is measured in layout pixels.
 */
export function panBy(view: BoardViewState, size: BoardViewSize, dx: number, dy: number): BoardViewState {
  return normalizeView({ zoom: view.zoom, panX: view.panX + dx, panY: view.panY + dy }, size);
}
