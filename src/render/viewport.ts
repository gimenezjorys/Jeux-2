/** Mesures d'écran (GDD 4, D12). PUR. Toutes les longueurs en px CSS sauf mention. */
export interface Viewport {
  cssW: number;
  cssH: number;
  dpr: number;
  portrait: boolean;
  /** px CSS par mètre au repos */
  pxPerMeterRest: number;
  /** px CSS par mètre au dézoom maximal (chapeau de palier 1 ≥ 40 px CSS) */
  pxPerMeterMin: number;
  /** ordonnée du sol à l'écran, px CSS depuis le haut */
  groundY: number;
  /** bas du HUD du haut en vol (piste + distance), px CSS : la graine reste dessous */
  hudBottom: number;
  /** diamètre minimal de la graine dessinée, px CSS */
  seedMinPx: number;
  /** tirage : zone morte et longueur maximale, px CSS */
  deadZone: number;
  maxDrag: number;
}

export const TIER1_CAP_M = 2.4;
export const CAP_MIN_CSS = 40;

export function computeViewport(cssW: number, cssH: number, dpr: number): Viewport {
  const portrait = cssH > cssW;
  let rest: number;
  if (portrait) {
    rest = (TIER1_CAP_M * cssW) / 20 >= CAP_MIN_CSS ? cssW / 20 : cssW / 18;
  } else {
    rest = Math.min(cssW / 32, cssH / 14);
  }
  const maxVisible = Math.min(36, (TIER1_CAP_M * cssW) / CAP_MIN_CSS);
  const min = Math.min(rest, cssW / maxVisible);
  return {
    cssW,
    cssH,
    dpr,
    portrait,
    pxPerMeterRest: rest,
    pxPerMeterMin: min,
    groundY: cssH * (portrait ? 0.7 : 0.82),
    // marge 8 % + piste 34 + écart 10 + rangée 44 (ui/layout.ts) + 8 de respiration
    hudBottom: Math.round(cssH * 0.08) + 96,
    seedMinPx: 24,
    deadZone: 24,
    maxDrag: 0.3 * Math.min(cssW, cssH),
  };
}
